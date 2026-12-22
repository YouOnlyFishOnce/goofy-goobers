import type { ScoringConfig } from './types';

/** Display-only preview. The real numbers come from complete_attempt_as_* on the server. */
export function previewPoints(base: number, cfg: ScoringConfig) {
  return {
    web: base,
    gooberDoer: Math.max(base + 1, Math.round(base * Number(cfg.goober_doer_multiplier))),
    gooberScanner: Math.max(1, Math.round(base * Number(cfg.scanner_multiplier))),
    together: Math.max(base + 1, Math.round(base * Number(cfg.together_multiplier))),
  };
}
