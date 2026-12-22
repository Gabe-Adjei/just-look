// What the person made along the way, kept in memory only so later scenes can
// show it again: the sky they painted and how far they brought the sun up.
// Nothing here is stored or sent anywhere, and a reload forgets it.

let savedSky: HTMLCanvasElement | null = null;
let sunrise = 0;

export function saveSky(source: HTMLCanvasElement) {
  if (source.width === 0 || source.height === 0) return;
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d')?.drawImage(source, 0, 0);
  savedSky = copy;
}

export function getSavedSky(): HTMLCanvasElement | null {
  return savedSky;
}

export function saveSunrise(progress: number) {
  sunrise = progress;
}

export function getSunrise(): number {
  return sunrise;
}

export function forgetAll() {
  savedSky = null;
  sunrise = 0;
}
