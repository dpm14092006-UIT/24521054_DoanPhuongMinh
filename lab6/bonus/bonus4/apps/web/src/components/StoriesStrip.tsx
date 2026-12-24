export interface StoryProps {
  id: string;
  title: string;
  text: string;
}

export function StoriesStrip({ heading, stories }: { heading: string; stories: StoryProps[] }) {
  return (
    <section aria-label={heading}>
      <h2>{heading}</h2>
      <ul className="stories" tabIndex={0} aria-label={`${heading}, cuộn ngang`}>
        {stories.map((s) => (
          <li key={s.id} className="story">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
