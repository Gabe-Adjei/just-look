import { useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

type Props = {
  /** What to do, in a few words: "Drag across the sky to paint it". */
  text: string;
  /** A small moving picture of the gesture, above the words. */
  icon?: ReactNode;
  /** On a touch screen before the scene is woken: "tap to begin", under the words. */
  prompt?: string;
  /** True once they've started doing it: the words drift up and away, and don't come back. */
  started: boolean;
};

/** How long the words take to drift away (keep in step with .scene-hint.is-leaving). */
const LEAVE_MS = 900;

/**
 * The instruction on an interactive scene, in the middle of the screen from
 * the start. It doesn't catch the finger: a press on it lands on the scene.
 * Screen readers get the scene's own instructions instead, so it's hidden from them.
 */
export default function SceneHint({ text, icon, prompt, started }: Props) {
  const reduced = useReducedMotion();
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => setGone(true), reduced ? 0 : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [started, reduced]);

  if (gone) return null;
  return (
    <div className={`scene-hint ${started ? 'is-leaving' : ''}`} aria-hidden="true">
      {icon}
      <p className="scene-hint-text">
        {text}
        {prompt && <span className="scene-hint-prompt">{prompt}</span>}
      </p>
    </div>
  );
}
