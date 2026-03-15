#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { handleAnalyzePipeline } from "./tools/analyze-pipeline.js";

const server = new McpServer({
  name: "cicd-agent",
  version: "1.0.0",
}, {
  capabilities: { tools: {} },
});

server.registerTool(
  "analyze_pipeline",
  {
    title: "Analyze Pipeline",
    description: "Analyzes CI/CD pipeline configurations for optimization and best practices",
    inputSchema: {
      config: z.string().describe("YAML content of the pipeline config"),
      platform: z.string().optional().describe('Platform: "github-actions" | "gitlab-ci" | "auto"'),
      focus: z.string().optional().describe('Focus: "speed" | "security" | "reliability" | "all"'),
    },
  },
  async (input) => {
    try {
      const result = await handleAnalyzePipeline(input);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }] };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("cicd-agent MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
