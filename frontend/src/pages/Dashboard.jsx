import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import SafetyGauge from '../components/SafetyGauge.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/users/history')
      .then(({ data }) => setHistory(data.history))
      .finally(() => setLoading(false));
  }, []);

  const search = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    const { data } = await api.get('/destinations', { params: { search: query } });
    setResults(data.destinations);
  };

  const latest = history[0];

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 80 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24 }}>
        <div>
          <p className="hint-text" style={{ marginBottom: 4 }}>Welcome back</p>
          <h1 style={{ fontSize: 30 }}>{user?.name}</h1>
        </div>
      </div>

      <form onSubmit={search} style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
        <input placeholder="Search a destination to analyze" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      {results.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          {results.map((d) => (
            <div key={d._id} onClick={() => navigate(`/destination/${d._id}`)} className="list-row clickable">
              <strong>{d.name}</strong>
              {d.latestRiskLevel && <span className={`badge badge-${d.latestRiskLevel}`}>{d.latestRiskLevel}</span>}
            </div>
          ))}
        </div>
      )}

      <div className="grid-primary" style={{ marginBottom: 24 }}>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          {latest ? (
            <>
              <SafetyGauge score={latest.safetyScore} level={latest.riskLevel} size={130} />
              <div>
                <p className="hint-text" style={{ marginBottom: 2 }}>Last checked</p>
                <h3 style={{ marginBottom: 6 }}>{latest.destinationName}</h3>
              </div>
            </>
          ) : (
            <p className="hint-text">Search a destination above to see your first safety score.</p>
          )}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 10, background: 'var(--severe-bg)' }}>
          <span style={{ fontSize: 32 }}>🚨</span>
          <p style={{ textAlign: 'center', color: 'var(--severe)', fontWeight: 600, margin: 0 }}>
            In an emergency, use the SOS button in the bottom-right corner — it's always available.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ marginBottom: 0 }}>Recent history</h3>
            <Link to="/history" className="hint-text" style={{ fontWeight: 600 }}>View all</Link>
          </div>
          {loading ? (
            <p className="hint-text">Loading…</p>
          ) : history.length === 0 ? (
            <p className="hint-text">No searches yet.</p>
          ) : (
            history.slice(0, 5).map((h) => (
              <div key={h._id} onClick={() => navigate(`/destination/${h.destination}`)} className="list-row clickable">
                <span>{h.destinationName}</span>
                <span className={`badge badge-${h.riskLevel}`}>{h.riskLevel}</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ marginBottom: 0 }}>Community reports</h3>
            <Link to="/reports" className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: 13 }}>
              Report an incident
            </Link>
          </div>
          <p className="hint-text">
            Reported a scam, theft, or unsafe situation? Help other travelers by filing an incident
            report from any destination page.
          </p>
        </div>
      </div>
    </div>
  );
}
