import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname2 = dirname(fileURLToPath(import.meta.url));

const { createMock } = vi.hoisted(() => {
  const createMock = vi.fn();
  return { createMock };
});

vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: class Anthropic {
      messages = { create: createMock };
    },
  };
});

import { handleAnalyzePipeline } from "../src/tools/analyze-pipeline.js";
import type { AnalyzePipelineOutput } from "../src/types/index.js";

function loadFixture(name: string): string {
  return readFileSync(join(__dirname2, "fixtures", name), "utf-8");
}

function mockResponse(output: AnalyzePipelineOutput) {
  createMock.mockResolvedValueOnce({
    content: [{ type: "text", text: JSON.stringify(output) }],
  });
}

describe("analyze_pipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns few findings for optimized pipeline", async () => {
    const fixture = loadFixture("optimized_pipeline.yaml");
    const expected: AnalyzePipelineOutput = {
      findings: [],
      pipeline_summary: { total_jobs: 3, parallel_jobs: 2, serial_jobs: 1, estimated_duration: "15-20 minutes" },
      optimization_potential: "low",
      summary: "Well-optimized pipeline with parallel jobs, caching, pinned versions, and proper timeouts.",
    };
    mockResponse(expected);

    const result = await handleAnalyzePipeline({ config: fixture, platform: "github-actions" });

    expect(result.findings).toHaveLength(0);
    expect(result.optimization_potential).toBe("low");
  });

  it("detects serial bottleneck in pipeline", async () => {
    const fixture = loadFixture("serial_pipeline.yaml");
    const expected: AnalyzePipelineOutput = {
      findings: [
        { category: "speed", severity: "high", issue: "All steps run sequentially in a single job", recommendation: "Split lint, test, and build into parallel jobs", estimated_impact: "Could reduce pipeline time by 40-60%", fixed_yaml: "jobs:\n  lint:\n    runs-on: ubuntu-latest\n    steps: ...\n  test:\n    runs-on: ubuntu-latest\n    steps: ..." },
        { category: "speed", severity: "medium", issue: "No dependency caching configured", recommendation: "Add cache: npm to actions/setup-node", estimated_impact: "Save 30-60 seconds per run" },
        { category: "reliability", severity: "medium", issue: "No timeout-minutes configured", recommendation: "Add timeout-minutes to prevent hung jobs", estimated_impact: "Prevents stuck pipelines consuming runner time" },
      ],
      pipeline_summary: { total_jobs: 1, parallel_jobs: 0, serial_jobs: 1, estimated_duration: "10-15 minutes" },
      optimization_potential: "high",
      summary: "Pipeline runs everything sequentially with no caching or timeouts. Significant optimization potential.",
    };
    mockResponse(expected);

    const result = await handleAnalyzePipeline({ config: fixture, focus: "speed" });

    expect(result.findings.length).toBeGreaterThanOrEqual(1);
    expect(result.findings.some((f) => f.category === "speed")).toBe(true);
    expect(result.optimization_potential).toBe("high");
  });

  it("flags security issues in pipeline", async () => {
    const fixture = loadFixture("insecure_pipeline.yaml");
    const expected: AnalyzePipelineOutput = {
      findings: [
        { category: "security", severity: "critical", issue: "AWS credentials hardcoded in pipeline config", recommendation: "Use GitHub Actions secrets or OIDC for AWS authentication", estimated_impact: "Prevents credential exposure in repository history" },
        { category: "security", severity: "critical", issue: "GitHub token hardcoded in pipeline config", recommendation: "Use ${{ secrets.DEPLOY_TOKEN }} instead", estimated_impact: "Prevents token exposure" },
        { category: "security", severity: "high", issue: "Unpinned action versions using @main and @master", recommendation: "Pin to specific versions: actions/checkout@v4, actions/setup-node@v4", estimated_impact: "Prevents supply chain attacks via compromised actions" },
        { category: "security", severity: "high", issue: "Overly permissive permissions: write-all", recommendation: "Set minimal permissions per job", estimated_impact: "Limits blast radius if pipeline is compromised" },
      ],
      pipeline_summary: { total_jobs: 1, parallel_jobs: 0, serial_jobs: 1, estimated_duration: null },
      optimization_potential: "high",
      summary: "Critical security issues: hardcoded credentials, unpinned actions, and overly permissive permissions.",
    };
    mockResponse(expected);

    const result = await handleAnalyzePipeline({ config: fixture, focus: "security" });

    expect(result.findings.length).toBeGreaterThanOrEqual(2);
    expect(result.findings.some((f) => f.severity === "critical")).toBe(true);
    expect(result.findings.some((f) => f.category === "security")).toBe(true);
  });

  it("detects missing timeouts and reliability issues", async () => {
    const fixture = loadFixture("no_timeout_pipeline.yaml");
    const expected: AnalyzePipelineOutput = {
      findings: [
        { category: "reliability", severity: "medium", issue: "No timeout-minutes on any job", recommendation: "Add timeout-minutes to all jobs to prevent runaway builds", estimated_impact: "Prevents stuck jobs from consuming runner hours" },
        { category: "reliability", severity: "medium", issue: "No concurrency control", recommendation: "Add concurrency group to cancel outdated runs", estimated_impact: "Saves runner time, prevents deployment conflicts" },
        { category: "reliability", severity: "low", issue: "No artifact upload for debugging failed builds", recommendation: "Upload build artifacts on failure for easier debugging", estimated_impact: "Faster debugging of failed pipelines" },
      ],
      pipeline_summary: { total_jobs: 3, parallel_jobs: 0, serial_jobs: 3, estimated_duration: null },
      optimization_potential: "medium",
      summary: "Pipeline lacks timeout controls, concurrency management, and debugging artifacts.",
    };
    mockResponse(expected);

    const result = await handleAnalyzePipeline({ config: fixture, focus: "reliability" });

    expect(result.findings.length).toBeGreaterThanOrEqual(1);
    expect(result.findings.some((f) => f.category === "reliability")).toBe(true);
  });

  it("validates output schema structure", async () => {
    const expected: AnalyzePipelineOutput = {
      findings: [{ category: "best-practice", severity: "info", issue: "Consider adding code coverage", recommendation: "Add coverage reporting", estimated_impact: "Better visibility into test quality" }],
      pipeline_summary: { total_jobs: 1, parallel_jobs: 0, serial_jobs: 1, estimated_duration: "5 minutes" },
      optimization_potential: "low",
      summary: "Minor suggestions.",
    };
    mockResponse(expected);

    const result = await handleAnalyzePipeline({ config: "name: CI\non: push" });

    expect(result).toHaveProperty("findings");
    expect(result).toHaveProperty("pipeline_summary");
    expect(result).toHaveProperty("optimization_potential");
    expect(result).toHaveProperty("summary");
    expect(Array.isArray(result.findings)).toBe(true);

    for (const finding of result.findings) {
      expect(finding).toHaveProperty("category");
      expect(finding).toHaveProperty("severity");
      expect(finding).toHaveProperty("issue");
      expect(finding).toHaveProperty("recommendation");
      expect(finding).toHaveProperty("estimated_impact");
      expect(["speed", "security", "reliability", "best-practice"]).toContain(finding.category);
      expect(["critical", "high", "medium", "low", "info"]).toContain(finding.severity);
    }

    expect(["high", "medium", "low", "none"]).toContain(result.optimization_potential);
  });
});
