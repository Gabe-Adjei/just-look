// Scene 2: their answer to "Who is God?" is echoed back, held for a moment,
// then fades, leaving a few seconds of stillness before the sky. The quiet
// time is also used to prepare the sky and sunrise textures.

import { useEffect, useRef, useState } from 'react';
import content from '../../content';
import SkipButton from '../../components/SkipButton';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { warmUpSky } from '../../lib/art/skyPainter';
import { warmUpSunrise } from '../../lib/art/sunrise';
import { focusQuietly } from '../../lib/focus';

type Props = {
  answer: string | null;
  onDone: () => void;
  announce: (message: string) => void;
};

// Timings (ms). The stillness is the point, so reduced motion keeps these;
// only the fades themselves become instant (handled in CSS).
const ARRIVE = 1200; // answer fades in
const HOLD = 3000; // answer stays
const FADE = 2500; // answer slowly fades
// About 3 s of nothing in total. With motion on, the 1.4 s scene
// cross-fade in App adds to this, so the timer itself is shorter.
const STILL = 1600;
const STILL_REDUCED = 3000;

type Phase = 'show' | 'fading' | 'still';

export default function Pause({ answer, onDone, announce }: Props) {
  const [phase, setPhase] = useState<Phase>('show');
  const skipRef = useRef<HTMLButtonElement>(null);
  const still = useReducedMotion() ? STILL_REDUCED : STILL;
  const text = answer ?? content.pause.ratherNotSayEcho;

  useEffect(() => {
    announce(text);
    // Keyboard and screen reader users land somewhere useful.
    focusQuietly(skipRef.current);

    // Use the stillness to prepare the textures the next scenes need, so they open smoothly.
    const idle = (fn: () => void, wait: number) =>
      window.setTimeout(() => ('requestIdleCallback' in window ? window.requestIdleCallback(fn) : fn()), wait);
    const warm = [idle(warmUpSky, ARRIVE + 200), idle(warmUpSunrise, ARRIVE + HOLD + 400)];

    const timers = [...warm,
      window.setTimeout(() => setPhase('fading'), ARRIVE + HOLD),
      window.setTimeout(() => setPhase('still'), ARRIVE + HOLD + FADE),
      window.setTimeout(onDone, ARRIVE + HOLD + FADE + still),
    ];
    return () => timers.forEach(window.clearTimeout);
    // onDone and announce are stable callbacks from App, and text is fixed for
    // this visit, so this runs once per visit.
  }, [onDone, announce, text, still]);

  return (
    <>
      {/* Announced once through the live region, so hidden from screen readers here. */}
      <p className={`echo fade-in ${answer === null ? 'is-quiet' : ''}`} aria-hidden="true">
        <span className={`echo-text ${phase !== 'show' ? 'is-fading' : ''}`}>{text}</span>
      </p>
      <SkipButton ref={skipRef} onSkip={onDone} />
    </>
  );
}
