// Scene 7: three equal ways forward: who God is, sit with the sunrise, or
// help for a hard time.

import { useEffect, useRef } from 'react';
import content from '../content';
import type { Scene } from '../state';
import { focusQuietly } from '../lib/focus';

type Props = { onPick: (scene: Scene) => void };

/** Three equal ways forward. Nothing is pre-selected or made to look more important. */
export default function Choice({ onPick }: Props) {
  const c = content.choice;
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    focusQuietly(headingRef.current);
  }, []);

  const options: { scene: Scene; label: string }[] = [
    { scene: 'god-is', label: c.bible },
    { scene: 'hard-time', label: c.hardTime },
    { scene: 'sit', label: c.sit },
  ];

  return (
    <div className="stack choice fade-in-slow">
      <h1 ref={headingRef} tabIndex={-1} className="visually-hidden">
        {c.label}
      </h1>
      <ul className="choice-list">
        {options.map((o) => (
          <li key={o.scene}>
            <button type="button" className="choice-option" onClick={() => onPick(o.scene)}>
              {o.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
