import type { Story } from '../types/story';

export function StoriesStrip({ stories }: { stories: Story[] }) {
  return (
    <nav aria-label="Nhật ký sự cố người chơi" className="stories">
      <ul style={{ display: 'flex', gap: 12, overflowX: 'auto', listStyle: 'none', padding: 0 }}>
        {stories.map(s => (
          <li key={s._id}>
            <button type="button" aria-label={`Xem story của ${s.playerName}`}>
              <img src={s.thumbnailUrl} alt="" width={64} height={64} />
              <span>{s.playerName}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
