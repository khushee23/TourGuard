import { useState } from 'react';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    phoneNumber: user?.phoneNumber || '',
    preferredLanguage: user?.preferredLanguage || 'en',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const { data } = await api.put('/users/profile', form);
      updateUser(data.user);
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 560, paddingTop: 40, paddingBottom: 60 }}>
      <h1 style={{ fontSize: 28 }}>Profile</h1>

      <form onSubmit={onSubmit} className="card">
        <div className="field">
          <label>Email</label>
          <input value={user?.email || ''} disabled style={{ opacity: 0.6 }} />
        </div>
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" value={form.name} onChange={onChange} required />
        </div>
        <div className="field">
          <label htmlFor="phoneNumber">Phone number</label>
          <input id="phoneNumber" name="phoneNumber" value={form.phoneNumber} onChange={onChange} />
        </div>
        <div className="field">
          <label htmlFor="preferredLanguage">Preferred language</label>
          <select id="preferredLanguage" name="preferredLanguage" value={form.preferredLanguage} onChange={onChange}>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="mr">Marathi</option>
            <option value="ta">Tamil</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
          </select>
        </div>

        {error && <p className="error-text">{error}</p>}
        {saved && <p style={{ color: 'var(--safe)', fontSize: 14, fontWeight: 600 }}>Profile updated.</p>}

        <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: 8 }}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}
