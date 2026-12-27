import { createStarField, flightProgress, INTRO_SECONDS } from './creation.ts';

export type PlaybackMode = 'auto' | 'replay' | 'drift' | 'still';
const FRAME_MS = 1000 / 30;
const MAX_PIXELS = 3_000_000;

/** One player per canvas. Changing scenes within the opening reuses the artwork. */
export function createPlayback(
  canvas: HTMLCanvasElement,
  track: HTMLAudioElement | null,
  onFinish: () => void,
) {
  const ctx = canvas.getContext('2d');
  const backdrop = canvas.parentElement!;
  let mode: PlaybackMode = 'still';
  let seconds = INTRO_SECONDS;
  let last = 0;
  let frame = 0;
  let inView = false;
  let resumeAudio = false;
  let paint: ReturnType<typeof createStarField> | undefined;

  function draw() {
    if (!paint) return;
    paint(seconds);
    if (mode === 'auto' || mode === 'replay') {
      const progress = flightProgress(seconds);
      backdrop.style.setProperty('--arrival', String(1 - (1 - progress) ** 2));
    }
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!ctx || !w || !h) return;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paint = createStarField(ctx, w, h);
    draw();
  }

  function tick(now: number) {
    const delta = now - last;
    if (delta >= FRAME_MS - 1) {
      seconds += delta / 1000;
      last = now;
      draw();
      if (mode !== 'drift' && seconds >= INTRO_SECONDS) {
        onFinish();
        return;
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function playSound() {
    if (!track) return;
    track.currentTime = seconds;
    // Autoplay may be blocked. The sound control can retry on a user gesture.
    void track.play().catch(() => {});
  }

  function updateVisibility() {
    cancelAnimationFrame(frame);
    const visible = inView && !document.hidden;
    backdrop.classList.toggle('is-paused', !visible || mode === 'still');
    if (!visible || mode === 'still') {
      if (track && !track.paused) {
        resumeAudio = true;
        track.pause();
      }
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
    if (resumeAudio) {
      resumeAudio = false;
      playSound();
    }
  }

  const size = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateVisibility();
  });
  size.observe(canvas);
  visibility.observe(canvas);
  document.addEventListener('visibilitychange', updateVisibility);

  return {
    start(next: PlaybackMode) {
      if (!ctx) {
        frame = requestAnimationFrame(onFinish);
        return;
      }
      mode = next;
      const intro = mode === 'auto' || mode === 'replay';
      seconds = intro ? 0 : INTRO_SECONDS;
      resumeAudio = intro;
      if (!intro) track?.pause();
      draw();
      updateVisibility();
    },
    toggleSound() {
      if (track?.paused) playSound();
      else track?.pause();
    },
    dispose() {
      cancelAnimationFrame(frame);
      track?.pause();
      document.removeEventListener('visibilitychange', updateVisibility);
      visibility.disconnect();
      size.disconnect();
    },
  };
}
