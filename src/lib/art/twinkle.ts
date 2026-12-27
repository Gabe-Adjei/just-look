// Shared by every sky in the site: the sunrise, the painted sky, and the quiet backdrop.

/**
 * How bright a star looks at time `t`: air moving across it makes it
 * scintillate, a slow swell with a quicker, uneven shimmer on top, never a
 * steady pulse. `k` makes each star its own.
 */
export function twinkle(t: number, k: number) {
  const slow = Math.sin(t * 0.7 + k) * 0.5 + 0.5;
  const quick = Math.sin(t * 3.1 + k * 7.3) * Math.sin(t * 1.9 + k * 3.1);
  const flash = Math.pow(Math.max(0, Math.sin(t * 0.37 + k * 5)), 24) * 0.3; // the odd bright moment
  return Math.min(1, 0.45 + 0.3 * slow + 0.18 * quick + flash);
}
