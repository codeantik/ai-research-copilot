export interface SessionCreate {
  company_name: string;
  website: string;
  objective: string;
}

export interface SessionSummary {
  id: string;
  company_name: string;
  website: string;
  objective: string;
  status: string;
  created_at: string;
}

export interface SourceItem {
  title: string;
  url: string;
}

export interface ReportSchema {
  company_overview: string;
  products_and_services: string;
  target_customers: string;
  business_signals: string;
  risks_and_challenges: string;
  suggested_discovery_questions: string[];
  suggested_outreach_strategy: string;
  unknowns: string[];
  sources: SourceItem[];
}

export interface SessionDetail {
  id: string;
  company_name: string;
  website: string;
  objective: string;
  status: string;
  report: ReportSchema | null;
  created_at: string;
  updated_at: string;
}

export interface MessageResponse {
  id: string;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  role: string;
  content: string;
}

export interface SSEEvent {
  node: string;
  status: 'running' | 'done' | 'failed' | string;
  message: string;
}

export interface CompareRequest {
  session_ids: string[];
}

export interface ComparisonCell {
  company: string;
  value: string;
}

export interface ComparisonRow {
  dimension: string;
  cells: ComparisonCell[];
}

export interface ComparisonResult {
  companies: string[];
  summary: string;
  rows: ComparisonRow[];
  recommendation: string;
}

export interface ComparisonSummary {
  id: string;
  company_names: string[];
  created_at: string;
}

export interface ComparisonDetail {
  id: string;
  session_ids: string[];
  company_names: string[];
  result: ComparisonResult;
  created_at: string;
}
