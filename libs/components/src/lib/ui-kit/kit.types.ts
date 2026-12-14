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
}

export type EfRow = Record<string, unknown>;
