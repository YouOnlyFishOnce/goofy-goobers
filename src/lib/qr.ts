import { env } from './env';

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

/** The web landing URL a doer's QR code points to. */
export function completionUrl(token: string) {
  return `${env.webUrl}/c/${token}`;
}

/** Pulls a completion token out of whatever a scanner read: a landing URL, a deep link or a bare token. */
export function parseCompletionToken(data: string): string | null {
  const trimmed = data.trim();
  if (TOKEN_PATTERN.test(trimmed)) return trimmed;
  const match = trimmed.match(/\/c\/([a-f0-9]{64})(?:[/?#]|$)/);
  return match ? match[1] : null;
}
