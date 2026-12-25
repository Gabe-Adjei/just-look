import { seededRandom } from './random';

// Positions in the artwork's native coordinates. The canvas covers its left half.
// Each small flame rises from a point in the crown, tapering as it curls.
const flames = [
  [432, 179, 151, 28], [385, 224, 116, 20], [474, 274, 116, 26],
  [325, 318, 144, 28], [413, 364, 173, 38], [501, 352, 126, 32],
  [274, 430, 144, 27], [353, 443, 151, 36], [468, 450, 183, 31],
  [551, 432, 130, 32], [240, 540, 138, 25], [573, 531, 123, 21],
  [277, 597, 112, 23], [525, 616, 149, 28],
];

export function animateFire(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const art = canvas.parentElement!;
  const random = seededRandom(51);
  const sparks = Array.from({ length: 46 }, () => ({
    phase: random(), speed: 0.1 + random() * 0.17, size: 0.7 + random() * 1.9,
    x: 195 + random() * 430, y: 240 + random() * 490, drift: 25 + random() * 45,
  }));

  const resize = new ResizeObserver(() => {
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = Math.min(1320, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.min(1480, Math.round(canvas.clientHeight * scale));
    ctx.setTransform(canvas.width / 836, 0, 0, canvas.height / 941, 0, 0);
  });
  resize.observe(canvas);

  let pointerX = 0, pointerY = 0, x = 0, y = 0;
  function move(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    pointerX = event.clientX / innerWidth - 0.5;
    pointerY = event.clientY / innerHeight - 0.5;
  }
  function center() { pointerX = pointerY = 0; }

  let frame = 0, previous = 0;
  function render(now: number) {
    frame = requestAnimationFrame(render);
    if (!ctx || now - previous < 32) return;
    previous = now;
    const t = now / 1000;
    x += (pointerX - x) * 0.07;
    y += (pointerY - y) * 0.07;
    art.style.setProperty('--pan-x', (x * 1.6).toFixed(3) + '%');
    art.style.setProperty('--pan-y', (y * 1.3).toFixed(3) + '%');

    ctx.clearRect(0, 0, 836, 941);
    ctx.globalCompositeOperation = 'lighter';
    const sway = 9 * Math.sin(t * 1.6) + x * 24;
    const halo = ctx.createRadialGradient(410, 385, 20, 410, 385, 380);
    halo.addColorStop(0, '#ffbd51');
    halo.addColorStop(1, '#ff910000');
    ctx.globalAlpha = 0.13 + 0.05 * Math.sin(t * 3) + 0.025 * Math.sin(t * 7.3);
    ctx.fillStyle = halo;
    ctx.fillRect(20, 0, 790, 790);

    flames.forEach(([left, base, height, width], i) => {
      const wave = t * (2.3 + i % 3 * 0.42) + i * 3.6;
      const h = height * (0.93 + 0.16 * Math.sin(wave));
      const curl = width * Math.cos(wave);
      const tip = left + sway + curl * 0.7;
      const fire = ctx.createLinearGradient(left, base, left, base - h);
      // brightest low in the tongue and gone at its tip, so it flickers inside the
      // painted fire instead of showing a hard pale point on top of it
      fire.addColorStop(0, '#ffab1700');
      fire.addColorStop(0.42, '#ffdd70');
      fire.addColorStop(1, '#fff8bc00');
      ctx.globalAlpha = 0.24 + 0.12 * Math.cos(wave);
      ctx.fillStyle = fire;
      ctx.beginPath();
      ctx.moveTo(left - width, base);
      ctx.bezierCurveTo(left - width + curl, base - h * 0.55, tip - curl * 1.7, base - h * 0.62, tip, base - h);
      ctx.bezierCurveTo(tip - curl, base - h * 0.58, left + width + curl, base - h * 0.5, left + width, base);
      ctx.fill();
    });

    ctx.shadowColor = '#ffb22d';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#fff9c7';
    for (const s of sparks) {
      const age = (t * s.speed + s.phase) % 1;
      const sx = s.x + age * (s.drift * Math.sin(age * 5 + s.phase * 20) + sway * 2);
      const sy = s.y - age * 510;
      ctx.globalAlpha = Math.sin(age * Math.PI) ** 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, s.size * 0.56, s.size * 1.85, Math.cos(t + s.phase * 30) * 0.6, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  window.addEventListener('pointermove', move, { passive: true });
  document.documentElement.addEventListener('pointerleave', center);
  frame = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    window.removeEventListener('pointermove', move);
    document.documentElement.removeEventListener('pointerleave', center);
  };
}
