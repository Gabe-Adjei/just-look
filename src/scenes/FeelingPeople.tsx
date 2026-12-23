// People from the Bible who felt what they're feeling, each in a few plain
// lines with a verse and a link to read the whole story.
// Part of the hard-time area. The screens there, and how back works:
//   HardTime (hub)  ->  Feeling  ->  FeelingVerse | FeelingPeople | Plans
//                   ->  Stories | Plans
// Each screen's "back" goes one step up this map (see parentOf in state.ts).

import content from '../content';
import BackLink from '../components/BackLink';
import CrossLinks from '../components/CrossLinks';
import ScreenHeading from '../components/ScreenHeading';
import StoryBody from '../components/StoryBody';
import { feelingByName, peopleFor, planFor, labelFor } from '../lib/feelings';

type Props = {
  name: string | null;
  onVerse: () => void;
  onWeek: () => void;
  onBack: () => void;
};

/** People in the Bible who felt the same thing, and what happened next. */
export default function FeelingPeople({ name, onVerse, onWeek, onBack }: Props) {
  const c = content.hardTime.feelingScreen;
  const feeling = feelingByName(name);
  // App only opens this screen with a known feeling
  if (!feeling) return null;

  return (
    <article className="hard-screen fade-in-slow">
      <BackLink label={labelFor(feeling)} onBack={onBack} />
      <ScreenHeading className="screen-small-title">{c.people}</ScreenHeading>
      <p className="path-intro">{c.peopleIntro}</p>

      {peopleFor(feeling.name).map((story) => (
        <section key={story.id} className="story path-story" aria-labelledby={`person-${story.id}`}>
          <h2 id={`person-${story.id}`} className="story-title">
            {story.person}
            <span className="story-sub"> · {story.title}</span>
          </h2>
          <StoryBody story={story} />
        </section>
      ))}

      <CrossLinks
        links={[
          { label: c.verse, onClick: onVerse },
          ...(planFor(feeling.name) ? [{ label: c.week, onClick: onWeek }] : []),
        ]}
      />
    </article>
  );
}
