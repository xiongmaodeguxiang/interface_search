export type Protocol = "http" | "dubbo" | "unknown";

export interface AppConfig {
  docsDir: string;
  indexDir: string;
  autoPull: boolean;
  autoRefreshOnStart: boolean;
  defaultLimit: number;
}

export interface ScannedMarkdownFile {
  absolutePath: string;
  relativePath: string;
  domain: string;
  subDomain?: string;
  system: string;
  content: string;
  mtimeMs: number;
}

export interface InterfaceRecord {
  id: string;
  domain: string;
  subDomain?: string;
  system: string;
  interfaceName: string;
  description?: string;
  protocol: Protocol;
  pathOrMethod?: string;
  requestParamsText?: string;
  responseParamsText?: string;
  rawMarkdown: string;
  sourceFile: string;
  headingPath: string[];
  updatedAt: string;
}

export interface StoredIndex {
  version: 1;
  parserVersion: 3;
  generatedAt: string;
  docsDir: string;
  files: Array<{
    relativePath: string;
    mtimeMs: number;
  }>;
  records: InterfaceRecord[];
  miniSearchIndex: unknown;
  status: IndexStatus;
}

export interface IndexStatus {
  docsDir: string;
  indexDir: string;
  isGitRepo: boolean;
  lastGitPull?: {
    attempted: boolean;
    success: boolean;
    message: string;
  };
  generatedAt?: string;
  recordCount: number;
  fileCount: number;
  warnings: string[];
}

export interface SearchInput {
  query: string;
  domain?: string;
  protocol?: Protocol;
  system?: string;
  limit?: number;
}

export interface SearchResult {
  interfaceId: string;
  score: number;
  domain: string;
  subDomain?: string;
  system: string;
  interfaceName: string;
  description?: string;
  protocol: Protocol;
  pathOrMethod?: string;
  matchedFields: string[];
  sourceFile: string;
  snippet: string;
}
