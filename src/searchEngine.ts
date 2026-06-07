import MiniSearch, { type SearchResult as MiniSearchResult } from "minisearch";
import type { InterfaceRecord, Protocol, SearchInput, SearchResult } from "./types.js";

export type IndexedDocument = InterfaceRecord & {
  searchableText: string;
};

const SEARCH_FIELDS = [
  "interfaceName",
  "description",
  "domain",
  "subDomain",
  "system",
  "protocol",
  "pathOrMethod",
  "requestParamsText",
  "responseParamsText",
  "rawMarkdown",
  "searchableText"
];

const STORE_FIELDS = [
  "id",
  "domain",
  "subDomain",
  "system",
  "interfaceName",
  "description",
  "protocol",
  "pathOrMethod",
  "sourceFile",
  "rawMarkdown"
];

export function tokenize(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .match(/[\p{Script=Han}]{1,4}|[a-z0-9_./:-]+/gu) ?? []
    )
  );
}

function toIndexedDocument(record: InterfaceRecord): IndexedDocument {
  return {
    ...record,
    searchableText: [
      record.domain,
      record.subDomain,
      record.system,
      record.interfaceName,
      record.description,
      record.protocol,
      record.pathOrMethod,
      record.requestParamsText,
      record.responseParamsText,
      record.rawMarkdown
    ].filter(Boolean).join("\n")
  };
}

export function createMiniSearch(): MiniSearch<IndexedDocument> {
  return new MiniSearch<IndexedDocument>({
    fields: SEARCH_FIELDS,
    storeFields: STORE_FIELDS,
    tokenize,
    searchOptions: {
      boost: {
        interfaceName: 6,
        description: 4,
        domain: 3,
        system: 2,
        pathOrMethod: 5,
        rawMarkdown: 1
      },
      fuzzy: 0.2,
      prefix: true
    }
  });
}

export function buildSearchIndex(records: InterfaceRecord[]): MiniSearch<IndexedDocument> {
  const miniSearch = createMiniSearch();
  miniSearch.addAll(records.map(toIndexedDocument));
  return miniSearch;
}

export function loadSearchIndex(serialized: unknown): MiniSearch<IndexedDocument> {
  return MiniSearch.loadJSON(JSON.stringify(serialized), {
    fields: SEARCH_FIELDS,
    storeFields: STORE_FIELDS,
    tokenize,
    searchOptions: {
      boost: {
        interfaceName: 6,
        description: 4,
        domain: 3,
        system: 2,
        pathOrMethod: 5,
        rawMarkdown: 1
      },
      fuzzy: 0.2,
      prefix: true
    }
  });
}

function includesIgnoreCase(value: string | undefined, query: string): boolean {
  return Boolean(value && value.toLowerCase().includes(query.toLowerCase()));
}

function matchedFields(result: MiniSearchResult): string[] {
  const terms = Object.values(result.match ?? {}).flat();
  return Array.from(new Set(terms));
}

function makeSnippet(rawMarkdown: string, query: string): string {
  const compact = rawMarkdown.replace(/\s+/g, " ").trim();
  const queryPart = query.trim().split(/\s+/)[0] ?? "";
  const index = queryPart ? compact.toLowerCase().indexOf(queryPart.toLowerCase()) : -1;
  const start = index >= 0 ? Math.max(0, index - 80) : 0;
  return compact.slice(start, start + 220);
}

export function searchInterfaces(
  miniSearch: MiniSearch<IndexedDocument>,
  records: InterfaceRecord[],
  input: SearchInput,
  defaultLimit: number
): SearchResult[] {
  const limit = Math.max(1, Math.min(input.limit ?? defaultLimit, 20));
  const query = input.query.trim();
  const domain = input.domain?.toLowerCase();
  const protocol = input.protocol;
  const system = input.system?.toLowerCase();

  const searched = miniSearch.search(query || "*", {
    combineWith: "OR",
    boost: {
      interfaceName: 6,
      description: 4,
      domain: 3,
      system: 2,
      pathOrMethod: 5,
      rawMarkdown: 1
    },
    fuzzy: 0.2,
    prefix: true
  });

  const byId = new Map(records.map((record) => [record.id, record]));
  const directMatches = records
    .filter((record) => {
      if (!query) return true;
      return [
        record.interfaceName,
        record.description,
        record.pathOrMethod,
        record.requestParamsText,
        record.responseParamsText,
        record.rawMarkdown
      ].some((value) => includesIgnoreCase(value, query));
    })
    .map((record) => ({
      id: record.id,
      score: 1,
      match: { direct: ["direct"] },
      terms: [],
      queryTerms: []
    } as unknown as MiniSearchResult));

  const merged = new Map<string, MiniSearchResult>();
  for (const result of [...directMatches, ...searched]) {
    const existing = merged.get(result.id);
    if (!existing || result.score > existing.score) merged.set(result.id, result);
  }

  const mapped: SearchResult[] = [];

  for (const result of Array.from(merged.values())) {
      const record = byId.get(result.id);
      if (!record) continue;

      let score = result.score;
      if (domain && record.domain.toLowerCase() === domain) score += 10;
      if (system && record.system.toLowerCase() === system) score += 4;
      if (protocol && record.protocol === protocol) score += 3;
      if (includesIgnoreCase(record.interfaceName, query)) score += 5;
      if (includesIgnoreCase(record.description, query)) score += 3;
      if (includesIgnoreCase(record.pathOrMethod, query)) score += 5;

      const searchResult: SearchResult = {
        interfaceId: record.id,
        score: Number(score.toFixed(4)),
        domain: record.domain,
        subDomain: record.subDomain,
        system: record.system,
        interfaceName: record.interfaceName,
        description: record.description,
        protocol: record.protocol as Protocol,
        pathOrMethod: record.pathOrMethod,
        matchedFields: matchedFields(result),
        sourceFile: record.sourceFile,
        snippet: makeSnippet(record.rawMarkdown, query)
      };

      if (domain && searchResult.domain.toLowerCase() !== domain) continue;
      if (system && searchResult.system.toLowerCase() !== system) continue;
      if (protocol && searchResult.protocol !== protocol) continue;

      mapped.push(searchResult);
    }

  return mapped
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}
