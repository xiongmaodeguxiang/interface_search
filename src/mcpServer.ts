import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { InterfaceSearchService } from "./service.js";

const ProtocolSchema = z.enum(["http", "dubbo", "unknown"]);

function asText(content: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(content, null, 2)
      }
    ]
  };
}

export async function startMcpServer(): Promise<void> {
  const service = new InterfaceSearchService();
  await service.initialize();

  const server = new McpServer({
    name: "interface-search",
    version: "0.1.0"
  });

  server.tool(
    "search_interfaces",
    "Search local Markdown interface documents by business domain, interface name, description, protocol, path, params, or raw Markdown.",
    {
      query: z.string().describe("Search query, for example: 创建支付订单 or 提交借款申请"),
      domain: z.string().optional().describe("Optional business domain, usually from the folder name, for example payment or loan."),
      protocol: ProtocolSchema.optional().describe("Optional protocol filter."),
      system: z.string().optional().describe("Optional system/document name filter."),
      limit: z.number().int().min(1).max(20).optional().describe("Maximum results to return.")
    },
    async (input) => asText({
      query: input.query,
      results: service.search(input)
    })
  );

  server.tool(
    "get_interface_detail",
    "Get the full indexed detail and original Markdown block for an interface.",
    {
      interfaceId: z.string().describe("Interface id returned by search_interfaces.")
    },
    async ({ interfaceId }) => {
      const detail = service.getInterfaceDetail(interfaceId);
      return asText(detail ?? { error: "Interface not found.", interfaceId });
    }
  );

  server.tool(
    "list_domains",
    "List all business domains found in the indexed Markdown documents.",
    {},
    async () => asText({ domains: service.listDomains() })
  );

  server.tool(
    "refresh_index",
    "Pull latest docs when applicable and rebuild the local MiniSearch index.",
    {},
    async () => asText(await service.refreshIndex(true))
  );

  server.tool(
    "get_index_status",
    "Get current index status, including docs directory, file count, record count, and git pull status.",
    {},
    async () => asText(service.getStatus())
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
