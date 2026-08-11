import { useEffect, useState } from 'react';
import api from '../api/axios.js';
import { useSocket } from '../hooks/useSocket.js';

export default function SOSButton() {
  const [activeAlert, setActiveAlert] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [resolving, setResolving] = useState(false);
  const socket = useSocket();

  useEffect(() => {
    let cancelled = false;
    api
      .get('/emergency/my-alerts')
      .then(({ data }) => {
        if (cancelled) return;
        // status field is gone - a resolved alert is deleted server-side, so
        // any alert still returned here is by definition still active.
        const active = data.alerts[0];
        if (active) setActiveAlert(active);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onAck = (payload) => setActiveAlert((prev) => (prev ? { ...prev, ...payload } : prev));
    const onResolved = () => setActiveAlert(null);
    socket.on('sos:acknowledged', onAck);
    socket.on('sos:resolved', onResolved);
    return () => {
      socket.off('sos:acknowledged', onAck);
      socket.off('sos:resolved', onResolved);
    };
  }, [socket]);

  const sendSos = async () => {
    setSending(true);
    setError('');

    const finish = async (coords) => {
      try {
        const { data } = await api.post('/emergency/sos', coords || {});
        setActiveAlert(data.alert);
        setShowConfirm(false);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not send SOS. Please try again.');
      } finally {
        setSending(false);
      }
    };

    if (!navigator.geolocation) {
      finish(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) =>
        finish({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      () => finish(null),
      { timeout: 8000 }
    );
  };

  const resolveOwnSos = async () => {
    if (!activeAlert) return;
    setResolving(true);
    try {
      await api.patch(`/emergency/${activeAlert.id || activeAlert._id}/resolve`);
      setActiveAlert(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resolve the alert.');
    } finally {
      setResolving(false);
    }
  };

  return (
    <>
      {activeAlert ? (
        <div style={styles.activePanel}>
          <div style={styles.pulseDot} />
          <div style={{ flex: 1 }}>
            <div style={styles.activeTitle}>SOS active — admins notified</div>
            <div className="hint-text">
              {activeAlert.acknowledgedAt ? 'Acknowledged by an admin' : 'Waiting for admin response'}
            </div>
          </div>
          <button className="btn btn-secondary" disabled={resolving} onClick={resolveOwnSos}>
            {resolving ? 'Resolving…' : "I'm safe"}
          </button>
        </div>
      ) : (
        <button style={styles.fab} onClick={() => setShowConfirm(true)} aria-label="Send SOS emergency alert">
          <span style={styles.fabIcon}>🚨</span>
          <span style={styles.fabLabel}>SOS</span>
        </button>
      )}

      {showConfirm && (
        <div style={styles.overlay} role="dialog" aria-modal="true">
          <div style={styles.modal} className="card">
            <h3 style={{ color: 'var(--sos)' }}>Send SOS alert?</h3>
            <p style={{ color: 'var(--ink-soft)', lineHeight: 1.5 }}>
              Your current location will be shared with the TourGuard emergency system and
              authorized administrators. If a location can't be obtained, the alert is still sent.
            </p>
            {error && <p className="error-text">{error}</p>}
            <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowConfirm(false)} disabled={sending}>
                Cancel
              </button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={sendSos} disabled={sending}>
                {sending ? 'Sending…' : 'Send SOS'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const styles = {
  fab: {
    position: 'fixed',
    right: 24,
    bottom: 24,
    zIndex: 30,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: 74,
    height: 74,
    borderRadius: '50%',
    border: 'none',
    background: 'var(--sos)',
    color: '#fff',
    boxShadow: '0 8px 24px rgba(232,84,62,0.5)',
    animation: 'tg-pulse 2.2s ease-in-out infinite',
  },
  fabIcon: { fontSize: 22, lineHeight: 1 },
  fabLabel: { fontSize: 11, fontWeight: 800, letterSpacing: '0.05em', marginTop: 2 },
  activePanel: {
    position: 'fixed',
    right: 24,
    bottom: 24,
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    background: '#fff',
    border: '1.5px solid var(--sos)',
    borderRadius: 16,
    padding: '14px 18px',
    boxShadow: '0 8px 24px rgba(232,84,62,0.35)',
    maxWidth: 340,
  },
  pulseDot: {
    width: 12,
    height: 12,
    borderRadius: '50%',
    background: 'var(--sos)',
    flexShrink: 0,
    animation: 'tg-pulse 1.4s ease-in-out infinite',
  },
  activeTitle: { fontWeight: 700, fontSize: 14, color: 'var(--sos-dark)' },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(18,33,59,0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
    padding: 20,
  },
  modal: { maxWidth: 420, width: '100%' },
};

// Inject the pulse keyframes once
if (typeof document !== 'undefined' && !document.getElementById('tg-sos-keyframes')) {
  const style = document.createElement('style');
  style.id = 'tg-sos-keyframes';
  style.textContent = `@keyframes tg-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }`;
  document.head.appendChild(style);
}
