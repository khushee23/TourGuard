import { useEffect, useState } from 'react';
import api from '../api/axios.js';
import { useSocket } from '../hooks/useSocket.js';

export default function AdminDashboard() {
  const [tab, setTab] = useState('emergencies');
  const [alerts, setAlerts] = useState([]);
  const [reports, setReports] = useState([]);
  const socket = useSocket({ admin: true });

  const loadAlerts = () => api.get('/admin/emergencies').then(({ data }) => setAlerts(data.alerts));
  const loadReports = () => api.get('/admin/reports', { params: { status: 'PENDING' } }).then(({ data }) => setReports(data.reports));

  useEffect(() => {
    loadAlerts();
    loadReports();
  }, []);

  useEffect(() => {
    const refresh = () => loadAlerts();
    socket.on('sos:created', refresh);
    socket.on('sos:acknowledged', refresh);
    socket.on('sos:resolved', refresh);
    return () => {
      socket.off('sos:created', refresh);
      socket.off('sos:acknowledged', refresh);
      socket.off('sos:resolved', refresh);
    };
  }, [socket]);

  const acknowledge = async (id) => {
    await api.patch(`/admin/emergencies/${id}/acknowledge`);
    loadAlerts();
  };
  const resolve = async (id) => {
    const note = prompt('Resolution note (optional):') || '';
    await api.patch(`/admin/emergencies/${id}/resolve`, { resolutionNote: note });
    loadAlerts();
  };
  const approve = async (id) => {
    await api.patch(`/admin/reports/${id}/approve`);
    loadReports();
  };
  const reject = async (id) => {
    await api.patch(`/admin/reports/${id}/reject`);
    loadReports();
  };

  // status field is gone: resolving an alert deletes it server-side, so
  // every alert returned by /admin/emergencies is inherently still open.
  // The only remaining distinction is whether it's been acknowledged yet.
  const activeAlerts = alerts;

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 60 }}>
      <h1 style={{ fontSize: 28, marginBottom: 4 }}>Admin dashboard</h1>
      <p className="hint-text" style={{ marginBottom: 20 }}>Emergency alerts and community report moderation.</p>

      <div style={{ display: 'flex', gap: 10, marginBottom: 22 }}>
        <button className={tab === 'emergencies' ? 'btn btn-primary' : 'btn btn-ghost'} onClick={() => setTab('emergencies')}>
          Emergency alerts {activeAlerts.length > 0 && `(${activeAlerts.length})`}
        </button>
        <button className={tab === 'reports' ? 'btn btn-primary' : 'btn btn-ghost'} onClick={() => setTab('reports')}>
          Pending reports {reports.length > 0 && `(${reports.length})`}
        </button>
      </div>

      {tab === 'emergencies' && (
        <div>
          <h3>Active</h3>
          {activeAlerts.length === 0 ? (
            <p className="hint-text" style={{ marginBottom: 20 }}>No active SOS alerts.</p>
          ) : (
            activeAlerts.map((a) => (
              <div key={a._id} className="card" style={{ marginBottom: 14, borderLeft: '4px solid var(--sos)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className={`badge badge-${a.acknowledgedAt ? 'ACKNOWLEDGED' : 'ACTIVE'}`} style={{ marginBottom: 8 }}>
                      {a.acknowledgedAt ? 'ACKNOWLEDGED' : 'ACTIVE'}
                    </span>
                    <h3 style={{ marginBottom: 4 }}>{a.user?.name}</h3>
                    <p className="hint-text">{a.user?.email} · {a.user?.phoneNumber || 'no phone on file'}</p>
                    <p className="mono hint-text" style={{ marginTop: 6 }}>
                      {a.locationAvailable ? `${a.latitude?.toFixed(5)}, ${a.longitude?.toFixed(5)}` : 'Location unavailable'}
                    </p>
                    {a.locationAvailable && (
                      <a href={`https://maps.google.com/?q=${a.latitude},${a.longitude}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 600 }}>
                        View on map →
                      </a>
                    )}
                    <p className="hint-text">Sent {new Date(a.createdAt).toLocaleString()}</p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {!a.acknowledgedAt && (
                      <button className="btn btn-secondary" onClick={() => acknowledge(a._id)}>Acknowledge</button>
                    )}
                    <button className="btn btn-danger" onClick={() => resolve(a._id)}>Resolve</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div>
          {reports.length === 0 ? (
            <p className="hint-text">No pending reports.</p>
          ) : (
            reports.map((r) => (
              <div key={r._id} className="card" style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="badge badge-PENDING" style={{ marginBottom: 8 }}>{r.category}</span>
                    <h3 style={{ marginBottom: 4 }}>{r.title}</h3>
                    <p className="hint-text">{r.destination?.name} · by {r.user?.name} ({r.user?.email})</p>
                    <p style={{ marginTop: 10, color: 'var(--ink-soft)' }}>{r.description}</p>
                    <p className="hint-text" style={{ marginTop: 8 }}>
                      Incident: {new Date(r.incidentDate).toLocaleString()} · Submitted {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button className="btn btn-primary" onClick={() => approve(r._id)}>Approve</button>
                    <button className="btn btn-ghost" onClick={() => reject(r._id)}>Reject</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
