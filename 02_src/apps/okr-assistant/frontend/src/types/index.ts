export interface User {
  id: number;
  username: string;
  display_name: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export type Phase =
  | "context"
  | "objectives"
  | "key_results"
  | "alignment"
  | "cadence"
  | "review";

export type ContourStatus = "draft" | "in_progress" | "agreed" | "exported";

export type Level = "company" | "bu" | "team" | "function" | "project";

export interface Contour {
  id: string;
  user_id: number;
  level: Level;
  horizon: string;
  title: string;
  phase: Phase;
  status: ContourStatus;
  created_at: string;
  updated_at: string;
}

export interface ContourSummary extends Contour {
  objectives_count: number;
  key_results_count: number;
}

export type ArtifactKind =
  | "context"
  | "objective"
  | "key_result"
  | "initiative"
  | "cadence"
  | "annotation";

export interface Artifact {
  id: string;
  contour_id: string;
  kind: ArtifactKind;
  data_json: Record<string, unknown>;
  parent_id: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: number;
  role: "user" | "assistant" | "tool";
  content: string;
  tool_calls?: unknown;
  tool_call_id?: string;
  created_at: string;
}

export interface ContourDetail {
  contour: Contour;
  artifacts: Artifact[];
  messages: Message[];
}

export interface ContourPatch {
  title?: string;
  status?: ContourStatus;
}

export interface ExportResponse {
  file_id: string;
  filename: string;
}

export type SseEvent =
  | { type: "message_delta"; delta: string }
  | {
      type: "tool_call_start";
      id: string;
      name: string;
      arguments_preview?: string;
    }
  | {
      type: "tool_call_end";
      id: string;
      name: string;
      result: Record<string, unknown>;
    }
  | { type: "artifact_upsert"; artifact: Artifact }
  | { type: "artifact_delete"; id: string }
  | { type: "phase_change"; phase: Phase }
  | { type: "message_saved"; message_id: number }
  | { type: "done" }
  | { type: "error"; message: string; recoverable: boolean };
