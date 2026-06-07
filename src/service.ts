import fs from "node:fs";
import type MiniSearch from "minisearch";
import { loadConfig } from "./config.js";
import { pullLatestIfGit } from "./git.js";
import { loadStoredIndex, needsRebuild, saveIndex } from "./indexStore.js";
import { parseMarkdownFile } from "./markdownParser.js";
import { scanMarkdownFiles } from "./scanner.js";
import { buildSearchIndex, loadSearchIndex, searchInterfaces } from "./searchEngine.js";
import type { IndexedDocument } from "./searchEngine.js";
import type { AppConfig, IndexStatus, InterfaceRecord, SearchInput, SearchResult } from "./types.js";

export class InterfaceSearchService {
  private readonly config: AppConfig;
  private records: InterfaceRecord[] = [];
  private miniSearch?: MiniSearch<IndexedDocument>;
  private status: IndexStatus;

  constructor(config = loadConfig()) {
    this.config = config;
    this.status = {
      docsDir: config.docsDir,
      indexDir: config.indexDir,
      isGitRepo: false,
      recordCount: 0,
      fileCount: 0,
      warnings: []
    };
  }

  async initialize(): Promise<void> {
    if (!fs.existsSync(this.config.docsDir)) {
      this.status.warnings.push(`Docs directory does not exist: ${this.config.docsDir}`);
      this.records = [];
      this.miniSearch = buildSearchIndex([]);
      return;
    }

    const gitResult = pullLatestIfGit(this.config.docsDir, this.config.autoPull);
    this.status.isGitRepo = gitResult.isGitRepo;
    this.status.lastGitPull = {
      attempted: gitResult.attempted,
      success: gitResult.success,
      message: gitResult.message
    };
    if (gitResult.attempted && !gitResult.success) {
      this.status.warnings.push(`git pull failed: ${gitResult.message}`);
    }

    const scannedFiles = scanMarkdownFiles(this.config.docsDir);
    const fileMetadata = scannedFiles.map(({ relativePath, mtimeMs }) => ({ relativePath, mtimeMs }));
    const stored = loadStoredIndex(this.config.indexDir);

    if (!this.config.autoRefreshOnStart && stored) {
      this.loadFromStored(stored);
      return;
    }

    if (!needsRebuild(stored, this.config.docsDir, fileMetadata) && stored) {
      this.loadFromStored(stored);
      return;
    }

    await this.refreshIndex(false);
  }

  async refreshIndex(runGitPull = true): Promise<IndexStatus> {
    this.status.warnings = [];

    if (!fs.existsSync(this.config.docsDir)) {
      this.records = [];
      this.miniSearch = buildSearchIndex([]);
      this.status = {
        ...this.status,
        generatedAt: new Date().toISOString(),
        recordCount: 0,
        fileCount: 0,
        warnings: [`Docs directory does not exist: ${this.config.docsDir}`]
      };
      return this.status;
    }

    if (runGitPull) {
      const gitResult = pullLatestIfGit(this.config.docsDir, this.config.autoPull);
      this.status.isGitRepo = gitResult.isGitRepo;
      this.status.lastGitPull = {
        attempted: gitResult.attempted,
        success: gitResult.success,
        message: gitResult.message
      };
      if (gitResult.attempted && !gitResult.success) {
        this.status.warnings.push(`git pull failed: ${gitResult.message}`);
      }
    }

    const scannedFiles = scanMarkdownFiles(this.config.docsDir);
    this.records = scannedFiles.flatMap(parseMarkdownFile);
    this.miniSearch = buildSearchIndex(this.records);

    this.status = {
      ...this.status,
      generatedAt: new Date().toISOString(),
      recordCount: this.records.length,
      fileCount: scannedFiles.length
    };

    saveIndex(
      this.config,
      this.records,
      this.miniSearch,
      scannedFiles.map(({ relativePath, mtimeMs }) => ({ relativePath, mtimeMs })),
      this.status
    );

    return this.status;
  }

  search(input: SearchInput): SearchResult[] {
    if (!this.miniSearch) {
      throw new Error("Search service has not been initialized.");
    }
    return searchInterfaces(this.miniSearch, this.records, input, this.config.defaultLimit);
  }

  getInterfaceDetail(interfaceId: string): InterfaceRecord | undefined {
    return this.records.find((record) => record.id === interfaceId);
  }

  listDomains(): string[] {
    return Array.from(new Set(this.records.map((record) => record.domain))).sort();
  }

  getStatus(): IndexStatus {
    return this.status;
  }

  getConfig(): AppConfig {
    return this.config;
  }

  private loadFromStored(stored: NonNullable<ReturnType<typeof loadStoredIndex>>): void {
    this.records = stored.records;
    this.miniSearch = loadSearchIndex(stored.miniSearchIndex);
    this.status = {
      ...stored.status,
      docsDir: this.config.docsDir,
      indexDir: this.config.indexDir,
      generatedAt: stored.generatedAt,
      recordCount: stored.records.length,
      fileCount: stored.files.length
    };
  }
}
