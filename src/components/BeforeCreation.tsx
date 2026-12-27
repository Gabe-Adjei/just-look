import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { createPlayback } from '../lib/art/creationPlayback';
import { currentWeekHash } from '../lib/data/week';
import soundtrack from '../assets/first-light.wav';
import content from '../content';
import SkipButton from './SkipButton';
import './BeforeCreation.css';

type Phase = 'auto' | 'replay' | 'question';
type Props = { opening: boolean; children: ReactNode };

export default function BeforeCreation({ opening, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const player = useRef<ReturnType<typeof createPlayback> | null>(null);
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<Phase>(() => {
    if (!opening || reduced || currentWeekHash()) return 'question';
    return window.matchMedia('(forced-colors: active)').matches ? 'question' : 'auto';
  });
  if (phase === 'auto' && reduced) setPhase('question');
  const intro = phase !== 'question';
  const mode = intro ? phase : reduced ? 'still' : 'drift';

  useEffect(() => {
    if (!canvas.current) return;
    const playback = createPlayback(canvas.current, audio.current, () => setPhase('question'));
    player.current = playback;
    return () => {
      playback.dispose();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    // Replay starts in the button handler so the click also authorizes sound.
    if (mode !== 'replay') player.current?.start(mode);
  }, [mode]);

  function replay() {
    player.current?.start('replay');
    setPhase('replay');
  }

  return (
    <>
      <div className={intro ? 'creation is-opening' : 'creation'} aria-hidden="true">
        <div className="creation-clouds" />
        <canvas ref={canvas} />
      </div>
      {/* Keep the answer mounted during a replay so visitors don't lose their words. */}
      {phase !== 'auto' && children}
      {opening && (
        <audio
          ref={audio}
          src={soundtrack}
          preload="none"
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
      )}
      {intro ? (
        <div className="creation-controls">
          <button type="button" className="skip creation-sound" onClick={() => player.current?.toggleSound()}>
            {playing ? content.question.muteSound : content.question.enableSound}
          </button>
          <SkipButton onSkip={() => setPhase('question')} />
        </div>
      ) : opening && (
        <button className="skip creation-replay" type="button" onClick={replay}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none"
            stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 5v6h6M3.5 11a8.5 8.5 0 1 1 1.4 6" />
          </svg>
          {content.question.replayOpening}
        </button>
      )}
    </>
  );
}
