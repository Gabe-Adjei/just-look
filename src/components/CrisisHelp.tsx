import content from '../content';

/**
 * People who can help right now, shown only when someone's words suggest they
 * may not be safe. Used wherever someone can type how they feel.
 */
export default function CrisisHelp() {
  const f = content.hardTime.feelings;
  return (
    <div className="crisis">
      <p className="crisis-message">{f.crisis.message}</p>
      <p>{f.crisis.us}</p>
      <p className="help-actions">
        <a className="help-link" href="tel:988">
          {f.crisis.call988}
        </a>
        <a className="help-link" href="sms:988">
          {f.crisis.text988}
        </a>
        <a className="help-link" href="tel:911">
          {f.crisis.call911}
        </a>
      </p>
      <p>
        {f.crisis.elsewhere}{' '}
        <a className="inline-link" href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
          {f.crisis.elsewhereLink}
        </a>
      </p>
      <blockquote className="verse small-verse">
        <p>{f.crisis.text}</p>
        <footer>
          <cite>{f.crisis.reference}</cite>
          <span className="verse-translation"> · {f.translation}</span>
        </footer>
      </blockquote>
    </div>
  );
}
