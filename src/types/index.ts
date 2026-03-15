export interface AnalyzePipelineInput {
  config: string;
  platform?: string;
  focus?: string;
}

export interface Finding {
  category: "speed" | "security" | "reliability" | "best-practice";
  severity: "critical" | "high" | "medium" | "low" | "info";
  issue: string;
  recommendation: string;
  estimated_impact: string;
  fixed_yaml?: string;
}

export interface PipelineSummary {
  total_jobs: number;
  parallel_jobs: number;
  serial_jobs: number;
  estimated_duration: string | null;
}

export interface AnalyzePipelineOutput {
  findings: Finding[];
  pipeline_summary: PipelineSummary;
  optimization_potential: "high" | "medium" | "low" | "none";
  summary: string;
}
