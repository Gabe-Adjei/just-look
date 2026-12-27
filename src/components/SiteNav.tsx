import { useEffect, useRef } from 'react';
import content from '../content';
import type { Palette } from '../hooks/usePalette';
import { dbConfigured } from '../lib/data/db';
import { feelingFromHash } from '../lib/data/feelings';
import { weekHash } from '../lib/data/week';
import { JOURNEY, type Scene } from '../state';

export type Panel = 'explore' | 'learn' | 'about' | 'menu';

type Props = {
  scene: Scene;
  leaving: boolean;
  panel: Panel | null;
  setPanel: (panel: Panel | null) => void;
  palette: Palette;
  togglePalette: () => void;
  onJourney: () => void;
  onPick: (scene: Scene, feeling?: string | null) => void;
};

const { nav, home } = content;
const links = ['explore', 'learn', 'about'] as const;

/** Shared navigation for every scene. Native dialogs contain focus and handle Escape. */
export default function SiteNav({ scene, leaving, panel, setPanel, palette, togglePalette, onJourney, onPick }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inJourney = JOURNEY.includes(scene);
  const themeLabel = palette === 'light' ? nav.dark : nav.light;

  useEffect(() => {
    const el = dialog.current;
    if (!el || !panel) return;
    el.showModal();
    return () => el.close();
  }, [panel]);

  function pick(next: Scene, feeling?: string) {
    setPanel(null);
    if (next !== scene || feeling) onPick(next, feeling ?? null);
    else window.scrollTo(0, 0);
  }

  function journey() {
    setPanel(null);
    onJourney();
  }

  const items = links.map(link => (
    <button type="button" key={link} aria-haspopup="dialog" onClick={() => setPanel(link)}>
      {nav[link]}
    </button>
  ));

  return (
    <header data-palette={palette}>
      <nav className={scene === 'home' ? 'site-nav on-home' : 'site-nav'} aria-label={nav.label} inert={leaving}>
        <button type="button" className="wordmark" onClick={() => pick('home')}
          aria-label={nav.brand + ' — ' + nav.home}>{nav.brand}</button>
        <div className="library-links">{items}</div>
        <button type="button" className="palette-toggle" title={themeLabel} aria-label={themeLabel} onClick={togglePalette}>
          <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {palette === 'light' ? <path d="M21 14.2A9.4 9.4 0 0 1 9.8 3 9.4 9.4 0 1 0 21 14.2Z" /> : (
              <><circle cx="12" cy="12" r="4.5" /><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4" /></>
            )}
          </svg>
        </button>
        <button type="button" className="library-menu" aria-label={nav.menu} aria-haspopup="dialog" onClick={() => setPanel('menu')}>
          <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M2 6h20M2 12h20M2 18h20" />
          </svg>
        </button>
      </nav>
      {panel && (
        <dialog ref={dialog} className="library-dialog" aria-labelledby="library-heading" key={panel}
          onCancel={() => setPanel(null)}
          onClick={e => { if (e.target === e.currentTarget) setPanel(null); }}
          onKeyDown={e => {
            // Prevent the underlying screen's Escape shortcut from firing too.
            if (e.key === 'Escape') e.stopPropagation();
          }}>
          <div className="library-sheet">
            <button type="button" className="library-close" onClick={() => setPanel(null)} aria-label={nav.close}>×</button>
            <h2 id="library-heading">{panel === 'learn' ? home.scripture : panel === 'about' ? nav.about + ' ' + nav.brand : nav[panel]}</h2>
            {panel === 'menu' && items}
            {panel === 'explore' && (
              <>
                <button type="button" onClick={journey} disabled={inJourney}>{home.journey}</button>
                <button type="button" onClick={() => pick('hard-time')}>{home.help}</button>
                <button type="button" onClick={() => pick('sit')}>{home.sit}</button>
                {dbConfigured && <button type="button" onClick={() => pick('answers')}>{home.answers}</button>}
              </>
            )}
            {panel === 'learn' && (
              <>
                <button type="button" onClick={() => pick('god-is')}>{home.godIs}</button>
                <button type="button" onClick={() => pick('verses')}>{home.verses}</button>
                <button type="button" onClick={() => pick('stories')}>{home.stories}</button>
                <details>
                  <summary>{home.readings}</summary>
                  {content.plans.list.map(plan => (
                    <button key={plan.id} type="button" onClick={() => {
                      const name = feelingFromHash(weekHash(plan.id));
                      if (name) pick('plans', name);
                    }}>{plan.name}</button>
                  ))}
                </details>
              </>
            )}
            {panel === 'about' && (
              <>
                {home.about.map(line => <p key={line}>{line}</p>)}
                <button type="button" onClick={journey} disabled={inJourney}>{home.journey}</button>
              </>
            )}
          </div>
        </dialog>
      )}
    </header>
  );
}
