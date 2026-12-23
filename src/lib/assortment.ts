export const BATCH_SIZE = 20;
export const MAX_PREFERRED_SHARE = 0.75;
export const MAX_TOP_CATEGORY_SHARE = 0.5;

type Item = { id: string; category: string };

export type AssortmentContext = {
  /** Whether the user marked this objective or its category as a preference. */
  isPreferred: (item: Item) => boolean;
  /** Category the user has completed the most, if any. */
  topCategory: string | null;
  random?: () => number;
};

function shuffle<T>(list: T[], random: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Picks up to `size` random items, filling as much of the batch as allowed from the user's
 * preferences (at most 75%) and their most-completed category (at most 50%). When the pool
 * can't keep those shares at full size, the batch shrinks; once nothing else is left the
 * remaining items are returned so "find more" never dead-ends.
 */
export function pickAssortment<T extends Item>(pool: T[], ctx: AssortmentContext, size = BATCH_SIZE): T[] {
  const random = ctx.random ?? Math.random;
  const shuffled = shuffle(pool, random);
  const isTop = (o: T) => ctx.topCategory !== null && o.category === ctx.topCategory;
  const top = shuffled.filter(isTop);
  const preferred = shuffled.filter((o) => !isTop(o) && ctx.isPreferred(o));
  const rest = shuffled.filter((o) => !isTop(o) && !ctx.isPreferred(o));

  for (let n = Math.min(size, pool.length); n > 0; n--) {
    const maxPreferred = Math.floor(n * MAX_PREFERRED_SHARE);
    const maxTop = Math.floor(n * MAX_TOP_CATEGORY_SHARE);
    const picks: T[] = [];
    let preferredCount = 0;
    let topCount = 0;

    for (const o of top) {
      if (picks.length === n || topCount === maxTop) break;
      const pref = ctx.isPreferred(o);
      if (pref && preferredCount === maxPreferred) continue;
      picks.push(o);
      topCount++;
      if (pref) preferredCount++;
    }
    for (const o of preferred) {
      if (picks.length === n || preferredCount === maxPreferred) break;
      picks.push(o);
      preferredCount++;
    }
    for (const o of rest) {
      if (picks.length === n) break;
      picks.push(o);
    }
    if (picks.length === n) return shuffle(picks, random);
  }
  return shuffle(pool, random).slice(0, size);
}
