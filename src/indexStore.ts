import fs from "node:fs";
import path from "node:path";
import type MiniSearch from "minisearch";
import type { IndexedDocument } from "./searchEngine.js";
import type { AppConfig, IndexStatus, InterfaceRecord, StoredIndex } from "./types.js";

const INDEX_FILE = "index.json";
export const PARSER_VERSION = 3;

export function ensureIndexDir(indexDir: string): void {
  fs.mkdirSync(indexDir, { recursive: true });
}

export function indexFilePath(indexDir: string): string {
  return path.join(indexDir, INDEX_FILE);
}

export function saveIndex(
  config: AppConfig,
  records: InterfaceRecord[],
  miniSearch: MiniSearch<IndexedDocument>,
  files: Array<{ relativePath: string; mtimeMs: number }>,
  status: IndexStatus
): void {
  ensureIndexDir(config.indexDir);
  const stored: StoredIndex = {
    version: 1,
    parserVersion: PARSER_VERSION,
    generatedAt: new Date().toISOString(),
    docsDir: config.docsDir,
    files,
    records,
    miniSearchIndex: miniSearch.toJSON(),
    status
  };
  fs.writeFileSync(indexFilePath(config.indexDir), JSON.stringify(stored, null, 2), "utf8");
}

export function loadStoredIndex(indexDir: string): StoredIndex | undefined {
  const filePath = indexFilePath(indexDir);
  if (!fs.existsSync(filePath)) return undefined;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as StoredIndex;
}

export function needsRebuild(
  stored: StoredIndex | undefined,
  docsDir: string,
  files: Array<{ relativePath: string; mtimeMs: number }>
): boolean {
  if (!stored || stored.docsDir !== docsDir) return true;
  if (stored.parserVersion !== PARSER_VERSION) return true;
  if (stored.files.length !== files.length) return true;

  const previous = new Map(stored.files.map((file) => [file.relativePath, file.mtimeMs]));
  return files.some((file) => previous.get(file.relativePath) !== file.mtimeMs);
}
