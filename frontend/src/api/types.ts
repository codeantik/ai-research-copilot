export interface SessionCreate {
  company_name: string;
  website: string;
  objective: string;
  persona?: string;
}

export interface SessionSummary {
  id: string;
  company_name: string;
  website: string;
  objective: string;
  persona: string | null;
  status: string;
  created_at: string;
}

export interface SourceItem {
  title: string;
  url: string;
}

export interface SectionConfidence {
  company_overview: number;
  products_and_services: number;
  target_customers: number;
  business_signals: number;
  risks_and_challenges: number;
}

export interface ReportSchema {
  company_overview: string;
  products_and_services: string;
  target_customers: string;
  business_signals: string;
  risks_and_challenges: string;
  // Missing on reports saved before verdicts existed
  verdict?: string;
  points_for?: string[];
  points_against?: string[];
  suggested_discovery_questions: string[];
  suggested_outreach_strategy: string;
  unknowns: string[];
  sources: SourceItem[];
  section_confidence?: SectionConfidence;
}

export interface SessionDetail {
  id: string;
  company_name: string;
  website: string;
  objective: string;
  persona: string | null;
  status: string;
  report: ReportSchema | null;
  share_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicSessionDetail {
  company_name: string;
  website: string;
  objective: string;
  status: string;
  report: ReportSchema | null;
  created_at: string;
}

export interface ShareTokenResponse {
  share_token: string;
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
