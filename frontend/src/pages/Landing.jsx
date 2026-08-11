import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios.js';

const FEATURES = [
  { icon: '📰', bg: 'var(--safe-bg)', color: 'var(--safe)', title: 'Live news intelligence', body: 'Real-time news scoped to your destination, not generic global headlines.' },
  { icon: '🤖', bg: 'var(--moderate-bg)', color: 'var(--moderate)', title: 'AI risk scoring', body: 'Articles are classified for safety-relevant risk and rolled into one score.' },
  { icon: '🧭', bg: 'var(--info-bg)', color: 'var(--info)', title: 'Crowdsourced reports', body: 'Moderated tourist incident reports add a human signal to the data.' },
  { icon: '🚨', bg: 'var(--severe-bg)', color: 'var(--severe)', title: 'One-tap SOS', body: 'Share your location and alert TourGuard admins instantly, anywhere.' },
];

export default function Landing() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const navigate = useNavigate();

  const search = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearched(true);
    try {
      const { data } = await api.get('/destinations', { params: { search: query } });
      setResults(data.destinations);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div>
      <section className="hero-bg" style={{ padding: '84px 0 56px', textAlign: 'center' }}>
        <div className="container" style={{ maxWidth: 720 }}>
          <h1 style={{ fontSize: 46, lineHeight: 1.08 }}>
            Know before you go. <span style={{ color: 'var(--sos)' }}>Travel with a safety net.</span>
          </h1>
          <p style={{ color: 'var(--ink-soft)', fontSize: 17, marginTop: 12 }}>
            TourGuard combines live news intelligence, AI risk classification, and crowdsourced tourist
            reports into a single destination safety score — plus one-tap SOS when you need it most.
          </p>

          <form onSubmit={search} style={{ display: 'flex', gap: 10, marginTop: 32 }}>
            <input
              placeholder="Search a destination, e.g. Goa"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" style={{ whiteSpace: 'nowrap' }} disabled={searching}>
              {searching ? 'Searching…' : 'Check safety'}
            </button>
          </form>
        </div>
      </section>

      {searched && (
        <section className="container" style={{ paddingBottom: 40, maxWidth: 720 }}>
          <div className="card">
            {results.length === 0 ? (
              <p className="hint-text">No destinations matched "{query}" yet.</p>
            ) : (
              results.map((d) => (
                <div key={d._id} onClick={() => navigate(`/destination/${d._id}`)} className="list-row clickable">
                  <div>
                    <strong>{d.name}</strong>
                    <div className="hint-text">{d.region ? `${d.region}, ` : ''}{d.country}</div>
                  </div>
                  {d.latestRiskLevel && <span className={`badge badge-${d.latestRiskLevel}`}>{d.latestRiskLevel}</span>}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      <section className="container" style={{ paddingBottom: 80 }}>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="card">
              <div className="feature-icon" style={{ background: f.bg, color: f.color }}>{f.icon}</div>
              <h3 style={{ fontSize: 16, marginBottom: 6 }}>{f.title}</h3>
              <p className="hint-text" style={{ lineHeight: 1.5 }}>{f.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
