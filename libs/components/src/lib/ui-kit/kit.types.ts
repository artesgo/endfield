/** Shared vocabulary for the originium holographic UI kit. */
export type EfTone = 'neutral' | 'originium' | 'holo' | 'amber' | 'danger' | 'ok';

export type EfVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type EfSize = 'sm' | 'md' | 'lg';

export interface EfOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface EfTab {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface EfColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  /** When true, cell renders an input bound to the row value (string-coerced). */
  editable?: boolean;
  /** Input type for editable cells (default text). */
  inputType?: 'text' | 'number';
}

export type EfRow = Record<string, unknown>;

/** One streamed result card: key and metadata are secondary, value is the pick. */
export interface EfSmartResult {
  key: string;
  value: string;
  metadata?: string;
}
