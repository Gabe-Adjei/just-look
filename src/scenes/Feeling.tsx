import content from '../content';
import BackLink from '../components/BackLink';
import ScreenHeading from '../components/ScreenHeading';
import { feelingByName, peopleFor, planFor, titleFor } from '../lib/feelings';

type Props = {
  name: string | null;
  onVerse: () => void;
  onPeople: () => void;
  onWeek: () => void;
  onBack: () => void;
};

/** Once they've named a feeling: three separate ways to stay with it. */
export default function Feeling({ name, onVerse, onPeople, onWeek, onBack }: Props) {
  const c = content.hardTime.feelingScreen;
  const feeling = feelingByName(name);
  // App only opens this screen with a known feeling
  if (!feeling) return null;
  const options = [
    { label: c.verse, onClick: onVerse, show: true },
    { label: c.people, onClick: onPeople, show: peopleFor(feeling.name).length > 0 },
    { label: c.week, onClick: onWeek, show: !!planFor(feeling.name) },
  ].filter((o) => o.show);

  return (
    <article className="hard-screen feeling-screen fade-in-slow">
      <BackLink label={c.different} onBack={onBack} />
      <p className="plan-kicker">{c.youSaid}</p>
      <ScreenHeading>{titleFor(feeling)}</ScreenHeading>
      <p className="encouragement">{feeling.encouragement}</p>
      <p id="feeling-options" className="feeling-question">
        {c.label}
      </p>
      <ul className="choice-list feeling-options" aria-labelledby="feeling-options">
        {options.map((o) => (
          <li key={o.label}>
            <button type="button" className="choice-option" onClick={o.onClick}>
              {o.label}
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}
