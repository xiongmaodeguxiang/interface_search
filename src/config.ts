import fs from "node:fs";
import path from "node:path";
import type { AppConfig } from "./types.js";

const CONFIG_FILE = ".interface-search.json";

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "y", "on"].includes(value.toLowerCase());
}

function resolveFromCwd(value: string): string {
  return path.resolve(process.cwd(), value);
}

export function loadConfig(): AppConfig {
  const configPath = path.resolve(process.cwd(), CONFIG_FILE);
  const fileConfig = fs.existsSync(configPath)
    ? JSON.parse(fs.readFileSync(configPath, "utf8")) as Partial<AppConfig>
    : {};

  const docsDir = process.env.INTERFACE_DOCS_DIR ?? fileConfig.docsDir ?? "./docs";
  const indexDir = process.env.INTERFACE_INDEX_DIR ?? fileConfig.indexDir ?? path.join(docsDir, ".mcp-interface-index");

  return {
    docsDir: resolveFromCwd(docsDir),
    indexDir: resolveFromCwd(indexDir),
    autoPull: parseBoolean(process.env.INTERFACE_AUTO_PULL, fileConfig.autoPull ?? true),
    autoRefreshOnStart: parseBoolean(
      process.env.INTERFACE_AUTO_REFRESH_ON_START,
      fileConfig.autoRefreshOnStart ?? true
    ),
    defaultLimit: Number(process.env.INTERFACE_DEFAULT_LIMIT ?? fileConfig.defaultLimit ?? 5)
  };
}
