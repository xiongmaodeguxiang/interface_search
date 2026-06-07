import fs from "node:fs";
import path from "node:path";
import type { ScannedMarkdownFile } from "./types.js";

function walk(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];

  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === ".mcp-interface-index" || entry.name === "node_modules") {
      continue;
    }

    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(absolutePath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      files.push(absolutePath);
    }
  }

  return files;
}

export function scanMarkdownFiles(docsDir: string): ScannedMarkdownFile[] {
  return walk(docsDir).map((absolutePath) => {
    const relativePath = path.relative(docsDir, absolutePath).replaceAll(path.sep, "/");
    const parts = relativePath.split("/");
    const fileName = parts.at(-1) ?? "unknown.md";
    const domain = parts[0] && parts.length > 1 ? parts[0] : "default";
    const subDomain = parts.length > 2 ? parts.slice(1, -1).join("/") : undefined;
    const system = fileName.replace(/\.md$/i, "");
    const stats = fs.statSync(absolutePath);

    return {
      absolutePath,
      relativePath,
      domain,
      subDomain,
      system,
      content: fs.readFileSync(absolutePath, "utf8"),
      mtimeMs: stats.mtimeMs
    };
  });
}
