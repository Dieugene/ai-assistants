export type DomainKind = 'global' | 'group' | 'project' | 'sketch';

export interface FolderChip {
  label: string;
  path: string;
  kind: 'code' | 'docs' | 'other';
}

export interface Deploy {
  label: string;
  url: string;
}

export interface SubDomain {
  id: string;
  name: string;
  continuity: string;
  session: string | null;
  branch: string | null;
  paths: FolderChip[];
  github?: string | null;
}

export interface CommItem {
  channel: string;
  who: string;
  gist: string;
  match: string;
}

export interface Domain {
  id: string;
  kind: DomainKind;
  name: string;
  continuity: string;
  systemPrompt?: string | null;
  parent_id?: string | null;
  paths: FolderChip[];
  github?: string | null;
  deploys: Deploy[];
  sessions: string[];
  sessionShared?: string | null;
  stale: boolean;
  children: SubDomain[];
  subtitle?: string | null;
  items: unknown[];
  order?: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  ts?: number;
}
