export type Tone =
  'neutral' | 'primary' | 'info' | 'ai' | 'success' | 'warning' | 'danger' | 'locked'

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-muted border-border',
  primary: 'bg-primary-soft text-primary-strong border-primary-border',
  info: 'bg-info-soft text-info border-info-border',
  ai: 'bg-ai-soft text-ai border-ai-border',
  success: 'bg-success-soft text-success border-success-border',
  warning: 'bg-warning-soft text-warning border-warning-border',
  danger: 'bg-danger-soft text-danger border-danger-border',
  locked: 'bg-locked-soft text-locked border-locked-border',
}
