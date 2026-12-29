export const TIMELINE_DAYS = 49;

/**
 * Where to draw pins so each can be tapped: as close as possible to its own day,
 * at least `gap` apart, and inside 0..width. `days` must be in ascending order.
 */
export function spreadPins(days: readonly number[], width: number, gap: number): number[] {
  const x = days.map((day) => (day / TIMELINE_DAYS) * width);
  for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i]!, x[i - 1]! + gap);
  for (let i = x.length - 1; i >= 0; i--) {
    x[i] = Math.min(x[i]!, i === x.length - 1 ? width : x[i + 1]! - gap);
  }
  return x;
}

/** More than this would not fit side by side. */
export const maxPins = (width: number, gap: number) => Math.floor(width / gap) + 1;
