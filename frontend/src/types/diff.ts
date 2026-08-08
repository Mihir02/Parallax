export type DiffKind = 'value' | 'object' | 'array';

export type DiffStatus = 'unchanged' | 'added' | 'removed' | 'modified' | 'type_changed';

export interface AggregatedChanges {
  added: number;
  removed: number;
  modified: number;
  structural: number;
}

export interface CandidateKeyInfo {
  key: string;
  score: number;
  confidence: number;
}

export interface ArrayMatchInfo {
  method: 'key' | 'similarity' | 'position' | 'value';
  key: string | null;
  confidence: number;
  candidates: CandidateKeyInfo[];
  manual: boolean;
}

export interface DiffNode {
  id: string;
  key: string;
  kind: DiffKind;
  status: DiffStatus;
  left?: any;
  right?: any;
  children: DiffNode[];
  agg: AggregatedChanges;
  moved?: boolean;
  match_score?: number;
  low_confidence?: boolean;
  match?: ArrayMatchInfo;
}

export interface CompareRequest {
  left: any;
  right: any;
  overrides?: Record<string, string>;
}

export interface CompareResponse {
  diff_tree: DiffNode;
}
