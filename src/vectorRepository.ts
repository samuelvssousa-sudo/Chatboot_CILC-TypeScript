import { DatabaseSync, type StatementSync } from "node:sqlite";
import { cosineSimilarity } from "./utils/cosineSimilarity.ts";
import { hybridScore } from "./utils/hybridScore.ts";
import { keywordScore } from "./utils/keywordScore.ts";

const DEFAULT_DB_PATH = "vectors.db";

export interface SearchOptions {
  /** Quantidade máxima de resultados. Padrão: 5. */
  readonly topK?: number;
  /**
   * Score híbrido mínimo, em [0, 1]. Padrão: 0.3.
   * Com `text-embedding-3-small`, textos relevantes costumam ter similaridade
   * cosseno entre 0.3 e 0.6. Um corte alto demais descarta tudo.
   */
  readonly minScore?: number;
  /** Peso do score semântico na combinação híbrida. Padrão: 0.7. */
  readonly alpha?: number;
  /** Considera só vetores gerados por este modelo (vetores de modelos diferentes não são comparáveis). */
  readonly model?: string;
}

export interface SearchResult {
  readonly source: string;
  readonly chunkIndex: number;
  readonly chunk: string;
  /** Similaridade cosseno entre a pergunta e o chunk. */
  readonly semantic: number;
  /** Fração dos termos da pergunta presentes no chunk. */
  readonly keyword: number;
  /** Combinação ponderada de `semantic` e `keyword`. */
  readonly score: number;
}

interface DocumentRow {
  readonly source: string;
  readonly chunkIndex: number;
  readonly chunk: string;
  readonly embedding: number[];
}

/**
 * Armazena chunks e embeddings em SQLite e faz busca híbrida (semântica + palavras-chave).
 *
 * A busca é força bruta: carrega todos os vetores e calcula a similaridade em
 * memória. Isso é suficiente para alguns milhares de chunks. Para volumes
 * maiores, use uma extensão vetorial (ex.: sqlite-vec) ou um banco vetorial.
 */
export class VectorRepository {
  private readonly db: DatabaseSync;
  private readonly insertStmt: StatementSync;
  private readonly deleteBySourceStmt: StatementSync;
  private readonly selectAllStmt: StatementSync;
  private readonly selectByModelStmt: StatementSync;

  constructor(dbPath = DEFAULT_DB_PATH) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        chunk TEXT NOT NULL,
        embedding TEXT NOT NULL,
        embedding_model TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (source, chunk_index)
      );
      CREATE INDEX IF NOT EXISTS idx_documents_model ON documents (embedding_model);
    `);

    this.insertStmt = this.db.prepare(
      `INSERT INTO documents (source, chunk_index, chunk, embedding, embedding_model)
       VALUES (?, ?, ?, ?, ?)`,
    );
    this.deleteBySourceStmt = this.db.prepare("DELETE FROM documents WHERE source = ?");
    this.selectAllStmt = this.db.prepare(
      "SELECT source, chunk_index, chunk, embedding FROM documents",
    );
    this.selectByModelStmt = this.db.prepare(
      "SELECT source, chunk_index, chunk, embedding FROM documents WHERE embedding_model = ?",
    );
  }

  /**
   * Substitui todos os chunks de `source` de forma atômica.
   * Rodar a ingestão de novo não duplica dados: o conteúdo antigo é trocado pelo novo.
   */
  replaceSource(
    source: string,
    chunks: readonly string[],
    embeddings: readonly (readonly number[])[],
    model: string,
  ): void {
    if (chunks.length !== embeddings.length) {
      throw new Error(
        `replaceSource: ${chunks.length} chunk(s) para ${embeddings.length} embedding(s).`,
      );
    }

    this.db.exec("BEGIN");
    try {
      this.deleteBySourceStmt.run(source);
      chunks.forEach((chunk, index) => {
        this.insertStmt.run(source, index, chunk, JSON.stringify(embeddings[index]), model);
      });
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  /** Devolve os chunks mais relevantes para a pergunta, do maior para o menor score. */
  search(
    query: string,
    queryEmbedding: readonly number[],
    options: SearchOptions = {},
  ): SearchResult[] {
    const { topK = 5, minScore = 0.3, alpha = 0.7, model } = options;

    const rows = model === undefined ? this.selectAllStmt.all() : this.selectByModelStmt.all(model);

    return rows
      .map(toDocumentRow)
      .map(({ source, chunkIndex, chunk, embedding }): SearchResult => {
        const semantic = cosineSimilarity(queryEmbedding, embedding);
        const keyword = keywordScore(query, chunk);
        return {
          source,
          chunkIndex,
          chunk,
          semantic,
          keyword,
          score: hybridScore(semantic, keyword, alpha),
        };
      })
      .filter((result) => result.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  count(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS total FROM documents").get();
    return Number(row?.total ?? 0);
  }

  close(): void {
    if (this.db.isOpen) this.db.close();
  }
}

function toDocumentRow(row: Record<string, unknown>): DocumentRow {
  const { source, chunk_index: chunkIndex, chunk, embedding } = row;
  if (
    typeof source !== "string" ||
    typeof chunk !== "string" ||
    typeof embedding !== "string" ||
    (typeof chunkIndex !== "number" && typeof chunkIndex !== "bigint")
  ) {
    throw new Error(`Registro inválido na tabela documents: ${JSON.stringify(row)}`);
  }

  const vector: unknown = JSON.parse(embedding);
  if (!Array.isArray(vector) || !vector.every((value) => typeof value === "number")) {
    throw new Error(`Embedding inválido para ${source}#${chunkIndex}.`);
  }

  return { source, chunkIndex: Number(chunkIndex), chunk, embedding: vector };
}
