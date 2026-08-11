import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios.js';

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    api
      .get('/users/history')
      .then(({ data }) => setHistory(data.history))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const clearAll = async () => {
    if (!confirm('Clear your entire search history? This cannot be undone.')) return;
    await api.delete('/users/history');
    setHistory([]);
  };

  const removeOne = async (id) => {
    await api.delete(`/users/history/${id}`);
    setHistory((h) => h.filter((x) => x._id !== id));
  };

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 60, maxWidth: 720 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, marginBottom: 4 }}>Recent searches</h1>
          <p className="hint-text">Your most recent {history.length} of up to 20 analyzed destinations.</p>
        </div>
        {history.length > 0 && (
          <button className="btn btn-ghost" onClick={clearAll}>Clear history</button>
        )}
      </div>

      {loading ? (
        <p className="hint-text">Loading…</p>
      ) : history.length === 0 ? (
        <div className="card"><p className="hint-text">No destinations analyzed yet. Search one from your dashboard.</p></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {history.map((h) => (
            <div key={h._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: 16 }}>{h.destinationName}</strong>
                <div className="hint-text" style={{ marginTop: 4 }}>
                  Safety score: {h.safetyScore}/100 &nbsp;·&nbsp; Analyzed {timeAgo(h.analyzedAt)}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className={`badge badge-${h.riskLevel}`}>{h.riskLevel}</span>
                <button className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: 13 }} onClick={() => navigate(`/destination/${h.destination}`)}>
                  View
                </button>
                <button className="btn btn-ghost" style={{ padding: '6px 10px', fontSize: 13 }} onClick={() => removeOne(h._id)}>
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
