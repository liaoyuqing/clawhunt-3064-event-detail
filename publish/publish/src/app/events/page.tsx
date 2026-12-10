import Link from 'next/link';
import { loadEvents } from '@/lib/data/events';
import { EVENT_TYPE_LABEL } from '@/lib/types';

export default function EventsPage() {
  const events = loadEvents();
  return (
    <div>
      <h1 style={{ fontSize: 24, margin: '24px 0 18px' }}>近期活动</h1>
      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {events.map((e) => (
          <li key={e.id} className="panel">
            <span className="badge type">{EVENT_TYPE_LABEL[e.type]}</span>
            <h2 style={{ fontSize: 17, margin: '10px 0 4px' }}>
              <Link href={`/events/${e.id}`}>{e.title}</Link>
            </h2>
            <p style={{ margin: 0, color: '#5b6b7b', fontSize: 13 }}>{e.space.name}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
