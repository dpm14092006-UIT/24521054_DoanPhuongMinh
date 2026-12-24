import { useRef } from 'react';
import type { Story } from '../types/story';
import { relativeTime } from '../lib/time';

interface StoriesCarouselProps {
  stories: Story[];
  failed: boolean;
}

// Incident Stories carousel: a keyboard-scrollable region plus explicit Previous/Next buttons.
export function StoriesCarousel({ stories, failed }: StoriesCarouselProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const scroll = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="stories-heading" className="stories">
      <div className="stories__bar">
        <h2 id="stories-heading">Incident stories (24 h)</h2>
        <div className="stories__controls">
          <button type="button" onClick={() => scroll(-1)} aria-label="Previous stories" disabled={stories.length === 0}>
            ‹
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label="Next stories" disabled={stories.length === 0}>
            ›
          </button>
        </div>
      </div>
      {failed && <p role="alert">Stories could not be loaded.</p>}
      {!failed && stories.length === 0 && <p>No active stories.</p>}
      <ul ref={trackRef} className="stories__track" tabIndex={0} aria-label="Active stories, scroll horizontally">
        {stories.map((story) => (
          <li key={story._id} className="story">
            <figure>
              <img src={story.mediaUrl} alt={story.label} loading="lazy" decoding="async" width={120} height={200} />
              <figcaption>
                <strong>{story.label}</strong>
                <span>
                  {story.username} · <time dateTime={story.createdAt}>{relativeTime(story.createdAt)}</time>
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
