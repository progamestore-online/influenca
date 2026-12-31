// Limit decorative clip previews; capture and recording retain their own timing.
export function createFrameBudget(interval = 1000 / 30) {
 let last = -Infinity;
 return now => {
  if (!Number.isFinite(now) || now - last < interval) return false;
  last = now;
  return true;
 };
}
