// Every Bible story in the site, to browse without naming a feeling first.
// Part of the hard-time area. The screens there, and how back works:
//   HardTime (hub)  ->  Feeling  ->  FeelingVerse | FeelingPeople | Plans
//                   ->  Stories | Plans
// Each screen's "back" goes one step up this map (see parentOf in state.ts).

import content from '../content';
import BackLink from '../components/BackLink';
import ScreenHeading from '../components/ScreenHeading';
import StoryBody from '../components/StoryBody';

/** Every story, to browse without naming a feeling first. */
export default function Stories({ onBack }: { onBack: () => void }) {
  const s = content.hardTime.stories;
  return (
    <article className="hard-screen fade-in-slow">
      <BackLink label={s.back} onBack={onBack} />
      <ScreenHeading>{s.heading}</ScreenHeading>
      <p className="stories-intro">{s.intro}</p>
      <ul className="story-list">
        {s.list.map((story) => (
          <li key={story.id}>
            <details className="story">
              <summary>
                <span className="story-title">{story.person}</span>
                <span className="story-sub">{story.title}</span>
                <span className="story-feelings">{story.feelings.join(' · ')}</span>
              </summary>
              <div className="story-open">
                <StoryBody story={story} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </article>
  );
}
