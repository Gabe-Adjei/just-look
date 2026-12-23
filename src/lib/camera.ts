// A slow, hand-held camera for the scenes, so near things move more than far
// things and the picture reads as deep rather than flat.
//
// It drifts on its own, very slowly, and leans toward a mouse (never a finger:
// on a phone the drift alone carries it). Values are roughly -1..1; each layer
// multiplies them by its own depth.

export class Camera {
  x = 0;
  y = 0;
  private aimX = 0;
  private aimY = 0;

  /** Point the camera from a mouse position inside a box. */
  aim(e: { clientX: number; clientY: number; pointerType?: string }, box: DOMRect) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    this.aimX = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1));
    this.aimY = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height) * 2 - 1));
  }

  /** The mouse has left: ease back to the middle. */
  release() {
    this.aimX = 0;
    this.aimY = 0;
  }

  /** Advance to time `t` (seconds); `dt` is the time since the last call. */
  update(t: number, dt: number) {
    // two slow, unrelated waves, so the drift never visibly repeats
    const driftX = Math.sin(t * 0.071) * 0.55 + Math.sin(t * 0.023 + 2) * 0.3;
    const driftY = Math.sin(t * 0.053 + 1) * 0.35;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 1.6); // eased, so it never snaps
    this.x += (driftX * 0.6 + this.aimX * 0.7 - this.x) * k;
    this.y += (driftY * 0.6 + this.aimY * 0.5 - this.y) * k;
  }
}
