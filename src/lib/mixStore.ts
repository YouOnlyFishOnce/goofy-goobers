/**
 * The Go tab's random mix, kept for the whole session so navigating away and back doesn't
 * reshuffle it. `epoch` records the user's finished, dropped and waived counts when the mix
 * was picked; a new mix is only drawn once one of those changes.
 */
type StoredMix = { userId: string; epoch: string; ids: string[] };

let stored: StoredMix | null = null;

export function readMix(userId: string, epoch: string) {
  return stored && stored.userId === userId && stored.epoch === epoch ? stored.ids : null;
}

export function writeMix(userId: string, epoch: string, ids: string[]) {
  stored = { userId, epoch, ids };
}
