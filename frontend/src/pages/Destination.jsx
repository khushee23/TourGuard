import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios.js';
import SafetyGauge from '../components/SafetyGauge.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Destination() {
  const { id } = useParams();
  const { user } = useAuth();
  const [destination, setDestination] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [articles, setArticles] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const loadReports = () => {
    api.get(`/reports/destination/${id}`, { params: { limit: 5 } }).then(({ data }) => setReports(data.reports));
  };

  const loadDestination = async () => {
    const { data } = await api.get(`/destinations/${id}`);
    setDestination(data.destination);
  };

  const runAnalysis = async () => {
    setAnalyzing(true);
    setError('');
    try {
      const { data } = await api.post(`/risk/analyze/${id}`);
      setDestination(data.destination);
      setAnalysis(data.analysis);
      setArticles(data.articles || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not run the safety analysis. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([loadDestination(), loadReports()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <div className="container" style={{ paddingTop: 60 }}>Loading…</div>;
  if (!destination) return <div className="container" style={{ paddingTop: 60 }}>Destination not found.</div>;

  const score = analysis?.safetyScore ?? destination.latestSafetyScore;
  const level = analysis?.riskLevel ?? destination.latestRiskLevel;
  const explanation = analysis?.explanation;

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 80, maxWidth: 820 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <p className="hint-text">{destination.region ? `${destination.region}, ` : ''}{destination.country}</p>
          <h1 style={{ fontSize: 32, marginBottom: 0 }}>{destination.name}</h1>
          {destination.description && (
            <p style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginTop: 8, maxWidth: 420 }}>{destination.description}</p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          {score != null ? (
            <SafetyGauge score={score} level={level} size={130} />
          ) : (
            <p className="hint-text">Not yet analyzed</p>
          )}
          <button className="btn btn-primary" onClick={runAnalysis} disabled={analyzing}>
            {analyzing ? 'Analyzing…' : score != null ? 'Analyze again' : 'Analyze now'}
          </button>
        </div>
      </div>

      {error && (
        <div className="card" style={{ marginBottom: 20, background: 'var(--severe-bg)' }}>
          <p style={{ color: 'var(--severe)', margin: 0, fontWeight: 600 }}>{error}</p>
        </div>
      )}

      {explanation?.dataQuality?.insufficientData && (
        <div className="card" style={{ marginBottom: 20, background: 'var(--sand, #f4efe6)' }}>
          <p style={{ margin: 0, fontWeight: 600 }}>Limited data for this score</p>
          <p className="hint-text" style={{ marginTop: 4, marginBottom: 0 }}>
            We couldn't find recent news, anomaly data, or reports for this destination. This score reflects that
            uncertainty rather than a confirmed "safe" result — treat it as informational only.
          </p>
        </div>
      )}

      {explanation && (
        <div className="card card-accent" style={{ marginBottom: 20 }}>
          <h3 style={{ marginBottom: 0 }}>Safety analysis breakdown</h3>
          <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))', marginTop: 12 }}>
            <Metric label="News risk" value={explanation.newsRiskScore} />
            <Metric label="Anomaly score" value={explanation.anomalyScore} />
            <Metric label="User reports" value={explanation.userReportScore} />
            <Metric label="Articles analyzed" value={explanation.articlesAnalyzed ?? articles.length} />
          </div>
          <p className="hint-text" style={{ marginTop: 14 }}>{explanation.note}</p>
        </div>
      )}

      {articles.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Recent news</h3>
          {articles.slice(0, 5).map((a, i) => (
            <a
              key={i}
              href={a.link}
              target="_blank"
              rel="noreferrer"
              className="list-row clickable"
              style={{ textDecoration: 'none', color: 'var(--ink)' }}
            >
              <div>
                <strong style={{ fontSize: 14.5 }}>{a.title}</strong>
                <div className="hint-text">{a.sourceId} · {a.pubDate}</div>
              </div>
            </a>
          ))}
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ marginBottom: 0 }}>Recent tourist reports</h3>
          <Link to={`/reports?destination=${id}&name=${encodeURIComponent(destination.name)}`} className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: 13 }}>
            Report an incident
          </Link>
        </div>

        {reports.length === 0 ? (
          <p className="hint-text">No approved reports for this destination yet.</p>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <strong style={{ fontSize: 15 }}>{r.category}</strong>
                <span className="hint-text">{new Date(r.createdAt).toLocaleDateString()}</span>
              </div>
              <p style={{ margin: '4px 0 0', color: 'var(--ink-soft)', fontSize: 14 }}>{r.title}</p>
              <p className="hint-text" style={{ marginTop: 4 }}>
                Reported by {r.reportedBy} {r.verified ? '· Reviewed by a TourGuard administrator' : ''}
              </p>
            </div>
          ))
        )}

        {user && (
          <p className="hint-text" style={{ marginTop: 14 }}>
            Reports are unverified user submissions until moderated — treat them as one signal among several, not a guarantee.
          </p>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div style={{ background: 'var(--sand)', borderRadius: 10, padding: '12px 14px' }}>
      <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>{value ?? '—'}</div>
      <div className="hint-text">{label}</div>
    </div>
  );
}
