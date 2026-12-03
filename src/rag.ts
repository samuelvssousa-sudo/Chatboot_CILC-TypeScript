import { formatError } from "./utils/errors.ts";
import { ragAnswer } from "./utils/ragAnswer.ts";
import { ragDebug } from "./utils/ragDebug.ts";
import { VectorRepository } from "./vectorRepository.ts";

const DEFAULT_QUESTION = "Qual é o prazo de entrega do projeto?";

async function main(): Promise<void> {
  // `npm run rag -- "sua pergunta"`; sem argumento, usa a pergunta padrão.
  const question = process.argv.slice(2).join(" ").trim() || DEFAULT_QUESTION;
  const repository = new VectorRepository();

  try {
    if (repository.count() === 0) {
      console.warn("O repositório vetorial está vazio. Rode `npm run ingest` primeiro.");
      return;
    }

    console.log(`Pergunta: ${question}`);
    const { answer, sources, results } = await ragAnswer(question, repository);

    ragDebug(results);

    console.log("\n--------------- RESPOSTA FINAL ------------------");
    console.log(answer);
    if (sources.length > 0) {
      console.log("\nFontes:");
      sources.forEach((source, i) => console.log(`  [${i + 1}] ${source}`));
    }
  } finally {
    repository.close();
  }
}

main().catch((error: unknown) => {
  console.error(`✖ ${formatError(error)}`);
  process.exitCode = 1;
});
