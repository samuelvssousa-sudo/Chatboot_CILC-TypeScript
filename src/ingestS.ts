import {readFileSync} from "node:fs";
import {VectorRepository} from "./vectorRepository.ts";
import {ingest} from "./utils/ingest.ts";

const vectorRepository = new VectorRepository();

const source1 = "src/docs/doc1.txt";
const source2 = "src/docs/doc2.txt";
const source3 = "src/docs/doc3.txt";

const doc1 = readFileSync(source1, "utf-8");
const doc2 = readFileSync(source2, "utf-8");
const doc3 = readFileSync(source3, "utf-8");

await ingest(source1, doc1, vectorRepository);
await ingest(source2, doc2, vectorRepository);
await ingest(source3, doc3, vectorRepository);