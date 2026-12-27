import content from '../../content';

const f = content.hardTime.feelings;
const stories = content.hardTime.stories;
export type Story = (typeof stories.list)[number];

/** A person from the Bible, their story in a few plain lines, one verse, and a link to read it all. */
export default function StoryBody({ story }: { story: Story }) {
  return (
    <>
      <p className="story-text">{story.story}</p>
      <blockquote className="verse small-verse">
        <p>
          {story.text}
          {'continues' in story && story.continues && (
            <span className="verse-continues" role="img" aria-label={f.continues}>
              {' '}…
            </span>
          )}
        </p>
        <footer>
          <cite>{story.reference}</cite>
          <span className="verse-translation"> · {f.translation}</span>
        </footer>
      </blockquote>
      <a className="quiet-link chapter-link" href={story.url} target="_blank" rel="noopener noreferrer">
        {stories.readStory} <span className="story-passage">({story.passage})</span>
        <span aria-hidden="true"> ↗</span>
      </a>
    </>
  );
}
