import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "../prompt/system.js";
import type { AnalyzePipelineInput, AnalyzePipelineOutput } from "../types/index.js";

const client = new Anthropic();

function formatInput(input: AnalyzePipelineInput): string {
  let prompt = `Analyze the following CI/CD pipeline configuration:\n\n\`\`\`yaml\n${input.config}\n\`\`\``;
  if (input.platform) {
    prompt += `\n\nPlatform: ${input.platform}`;
  }
  if (input.focus) {
    prompt += `\n\nFocus area: ${input.focus}`;
  }
  return prompt;
}

function parseOutput(raw: string): AnalyzePipelineOutput {
  const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  return JSON.parse(cleaned) as AnalyzePipelineOutput;
}

export async function handleAnalyzePipeline(input: AnalyzePipelineInput): Promise<AnalyzePipelineOutput> {
  const msg = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: formatInput(input) }],
  });

  const raw = msg.content[0].type === "text" ? msg.content[0].text : "";
  return parseOutput(raw);
}
