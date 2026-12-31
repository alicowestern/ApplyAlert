/** "v1.0.0-beta.3" becomes [1, 0, 0, 3]; a final version counts as later than its betas. */
function parts(version: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(version);
  return match && [Number(match[1]), Number(match[2]), Number(match[3]), match[4] ? Number(match[4]) : Infinity];
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const a = parts(candidate);
  const b = parts(current);
  if (!a || !b) return false;
  const index = a.findIndex((part, i) => part !== b[i]);
  return index >= 0 && a[index]! > b[index]!;
}
