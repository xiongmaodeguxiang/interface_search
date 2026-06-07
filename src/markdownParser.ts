import crypto from "node:crypto";
import type { InterfaceRecord, Protocol, ScannedMarkdownFile } from "./types.js";

interface Block {
  title: string;
  level: number;
  headingPath: string[];
  markdown: string;
}

const FIELD_PATTERNS: Array<[keyof Pick<InterfaceRecord, "description" | "pathOrMethod">, RegExp]> = [
  ["description", /(?:接口介绍|接口描述|描述|说明)\s*[:：]\s*(.+)/i],
  ["pathOrMethod", /(?:请求地址|接口地址|HTTP地址|路径|URL|服务名|方法名|Dubbo方法|接口方法)\s*[:：]\s*(.+)/i]
];

function slug(value: string): string {
  const hash = crypto.createHash("sha1").update(value).digest("hex").slice(0, 8);
  const normalized = value
    .toLowerCase()
    .replace(/[`*_~#[\](){}<>]/g, "")
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .slice(0, 48);
  return normalized ? `${normalized}-${hash}` : hash;
}

function getProtocol(markdown: string): Protocol {
  if (/(?:接入方式|协议|调用方式)\s*[:：]\s*http/i.test(markdown) || /\b(?:GET|POST|PUT|DELETE|PATCH)\s+\/\S+/i.test(markdown)) {
    return "http";
  }
  if (/(?:接入方式|协议|调用方式)\s*[:：]\s*dubbo/i.test(markdown) || /dubbo/i.test(markdown)) {
    return "dubbo";
  }
  return "unknown";
}

function extractPathOrMethod(markdown: string): string | undefined {
  const httpPath = /\b(?:GET|POST|PUT|DELETE|PATCH)\s+\/\S+/i.exec(markdown)?.[0];
  if (httpPath) return httpPath;

  const serviceName = /(?:服务名|Dubbo服务|Service)\s*[:：]\s*(.+)/i.exec(markdown)?.[1]?.trim();
  const methodName = /(?:方法名|Dubbo方法|Method|接口方法)\s*[:：]\s*(.+)/i.exec(markdown)?.[1]?.trim();
  if (serviceName && methodName) return `${serviceName}#${methodName}`;
  if (serviceName) return serviceName;
  if (methodName) return methodName;

  return extractField(markdown, "pathOrMethod");
}

function extractSection(markdown: string, names: string[]): string | undefined {
  const lines = markdown.split(/\r?\n/);
  const starts = names.map((name) => new RegExp(`^#{2,6}\\s*${name}\\s*$|^[-*]\\s*${name}\\s*[:：]?\\s*$`, "i"));

  for (let index = 0; index < lines.length; index += 1) {
    if (!starts.some((pattern) => pattern.test(lines[index]?.trim() ?? ""))) continue;

    const collected: string[] = [];
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const line = lines[cursor] ?? "";
      if (/^#{2,6}\s+/.test(line) || /^[-*]\s*(?:入参|请求参数|出参|返回参数|响应参数)\s*[:：]?\s*$/i.test(line.trim())) {
        break;
      }
      collected.push(line);
    }

    const value = collected.join("\n").trim();
    if (value) return value;
  }

  return undefined;
}

function splitBlocks(content: string): Block[] {
  const lines = content.split(/\r?\n/);
  const blocks: Block[] = [];
  const headings = lines
    .map((line, index) => {
      const match = /^(#{2,4})\s+(.+?)\s*$/.exec(line);
      return match ? { index, level: match[1].length, title: match[2].trim() } : undefined;
    })
    .filter((heading): heading is { index: number; level: number; title: string } => Boolean(heading));

  if (headings.length === 0 && content.trim()) {
    blocks.push({
      title: "Document",
      level: 1,
      headingPath: ["Document"],
      markdown: content.trim()
    });
    return blocks;
  }

  const interfaceLevel = Math.min(...headings.map((heading) => heading.level));
  const interfaceHeadings = headings.filter((heading) => heading.level === interfaceLevel);

  for (let index = 0; index < interfaceHeadings.length; index += 1) {
    const heading = interfaceHeadings[index];
    const nextHeading = interfaceHeadings[index + 1];
    const markdown = lines.slice(heading.index, nextHeading?.index).join("\n").trim();

    if (markdown) {
      blocks.push({
        title: heading.title,
        level: heading.level,
        headingPath: [heading.title],
        markdown
      });
    }
  }

  return blocks;
}

function extractField(markdown: string, field: keyof Pick<InterfaceRecord, "description" | "pathOrMethod">): string | undefined {
  for (const [candidate, pattern] of FIELD_PATTERNS) {
    if (candidate !== field) continue;
    const match = pattern.exec(markdown);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

function isLikelyInterfaceBlock(block: Block): boolean {
  return /接口|api|http|dubbo|入参|请求参数|出参|返回参数|响应参数|方法名|服务名|URL|POST|GET|PUT|DELETE/i.test(block.markdown);
}

export function parseMarkdownFile(file: ScannedMarkdownFile): InterfaceRecord[] {
  return splitBlocks(file.content)
    .filter(isLikelyInterfaceBlock)
    .map((block) => {
      const protocol = getProtocol(block.markdown);
      const description = extractField(block.markdown, "description");
      const pathOrMethod = extractPathOrMethod(block.markdown);

      return {
        id: `${file.relativePath}#${slug(block.headingPath.join("-"))}`,
        domain: file.domain,
        subDomain: file.subDomain,
        system: file.system,
        interfaceName: block.title,
        description,
        protocol,
        pathOrMethod,
        requestParamsText: extractSection(block.markdown, ["入参", "请求参数", "请求入参", "Request"]),
        responseParamsText: extractSection(block.markdown, ["出参", "返回参数", "响应参数", "Response"]),
        rawMarkdown: block.markdown,
        sourceFile: file.relativePath,
        headingPath: block.headingPath,
        updatedAt: new Date(file.mtimeMs).toISOString()
      };
    });
}
