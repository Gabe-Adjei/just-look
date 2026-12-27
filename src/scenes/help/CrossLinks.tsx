import content from '../../content';

type Link = { label: string; onClick: () => void };

/** At the end of one path, the other ways to stay with the same feeling. */
export default function CrossLinks({ links }: { links: Link[] }) {
  if (!links.length) return null;
  return (
    <nav className="cross-links" aria-label={content.hardTime.feelingScreen.label}>
      <p className="story-label">{content.hardTime.feelingScreen.also}</p>
      {links.map((l) => (
        <button key={l.label} type="button" className="quiet-link cross-link" onClick={l.onClick}>
          {l.label}
          <span aria-hidden="true"> →</span>
        </button>
      ))}
    </nav>
  );
}
