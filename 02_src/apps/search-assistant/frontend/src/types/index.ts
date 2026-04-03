export interface User {
  id: number;
  username: string;
  display_name: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Session {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface FileAttachment {
  filename: string;
  url: string;
  size?: number;
}

export interface MessageMetadata {
  files?: FileAttachment[];
  [key: string]: unknown;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: MessageMetadata;
  created_at: string;
}

export interface ApiError {
  detail: string;
}

export interface SourceList {
  id: string;
  name: string;
  url_count: number;
  urls?: string[];
  created_at: string;
  updated_at: string;
}
