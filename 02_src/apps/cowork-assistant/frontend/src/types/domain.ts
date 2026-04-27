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
  /**
   * Унаследованное от 2-уровневой модели поле. После backend-flatten не заполняется.
   * Frontend строит дерево произвольной глубины через `parent_id`-связи —
   * см. `childrenOf(allDomains, parentId)` в utils/layout.ts.
   * Оставлено optional для обратной совместимости тестов / fixtures.
   */
  children?: SubDomain[];
  subtitle?: string | null;
  items: unknown[];
  order?: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  ts?: number;
}
