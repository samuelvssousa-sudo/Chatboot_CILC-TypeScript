import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { formatError } from "./utils/errors.ts";
import { ingest } from "./utils/ingest.ts";
import { VectorRepository } from "./vectorRepository.ts";

/** Pasta com os documentos .txt a indexar (relativa à raiz do projeto). */
const DOCS_DIR = process.argv[2]?.trim() || "data/docs";

async function main(): Promise<void> {
  const files = readdirSync(DOCS_DIR)
    .filter((file) => file.endsWith(".txt"))
    .sort();

  if (files.length === 0) {
    console.warn(`Nenhum arquivo .txt encontrado em ${DOCS_DIR}.`);
    return;
  }

  const repository = new VectorRepository();
  try {
    for (const file of files) {
      const source = join(DOCS_DIR, file).replaceAll("\\", "/");
      const chunks = await ingest(source, readFileSync(source, "utf-8"), repository);
      console.log(`✔ ${source}: ${chunks} chunk(s) indexado(s).`);
    }
    console.log(`\nTotal no repositório: ${repository.count()} chunk(s).`);
  } finally {
    repository.close();
  }
}

main().catch((error: unknown) => {
  console.error(`✖ ${formatError(error)}`);
  process.exitCode = 1;
});
