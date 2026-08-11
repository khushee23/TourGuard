import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios.js';

const CATEGORIES = [
  'Theft', 'Scam', 'Harassment', 'Unsafe area', 'Fake guide',
  'Overcharging', 'Assault', 'Pickpocketing', 'Transportation fraud', 'Other',
];

export default function Reports() {
  const [searchParams] = useSearchParams();
  const prefilledDestId = searchParams.get('destination') || '';
  const prefilledName = searchParams.get('name') || '';

  const [destinations, setDestinations] = useState([]);
  const [form, setForm] = useState({
    destination: prefilledDestId,
    category: '',
    title: '',
    description: '',
    incidentDate: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(Boolean(prefilledDestId));

  useEffect(() => {
    api.get('/destinations').then(({ data }) => setDestinations(data.destinations));
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/reports', form);
      setMessage(data.message);
      setForm({ destination: '', category: '', title: '', description: '', incidentDate: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 60, maxWidth: 640 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, marginBottom: 4 }}>Incident reports</h1>
          <p className="hint-text">
            {prefilledName ? `Reporting an incident at ${prefilledName}.` : 'Report something that happened to you at a destination.'}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Hide form' : 'Report an incident'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onSubmit} className="card" style={{ marginBottom: 24 }}>
          <div className="field">
            <label htmlFor="destination">Destination</label>
            <select id="destination" name="destination" required value={form.destination} onChange={onChange}>
              <option value="">Select a destination</option>
              {destinations.map((d) => (
                <option key={d._id} value={d._id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="category">Incident category</label>
            <select id="category" name="category" required value={form.category} onChange={onChange}>
              <option value="">Select a category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="title">Title</label>
            <input id="title" name="title" required maxLength={150} value={form.title} onChange={onChange} placeholder="Short summary of what happened" />
          </div>

          <div className="field">
            <label htmlFor="description">Description</label>
            <textarea id="description" name="description" required rows={5} value={form.description} onChange={onChange} placeholder="What happened, where exactly, and any other useful detail" />
          </div>

          <div className="field">
            <label htmlFor="incidentDate">Date/time of incident</label>
            <input id="incidentDate" name="incidentDate" type="datetime-local" required value={form.incidentDate} onChange={onChange} />
          </div>

          {error && <p className="error-text">{error}</p>}
          {message && <p style={{ color: 'var(--safe)', fontWeight: 600, fontSize: 14 }}>{message}</p>}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit report'}
          </button>
          <p className="hint-text" style={{ marginTop: 10 }}>
            Reports are reviewed by TourGuard administrators before appearing publicly.
          </p>
        </form>
      )}

      <div className="card">
        <p className="hint-text">
          Want to see reports for a specific place? Open that destination's page — the top 5
          approved reports are shown there. This page is for filing a new report.
        </p>
      </div>
    </div>
  );
}
