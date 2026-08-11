const levelColor = {
  LOW: 'var(--safe)',
  MODERATE: 'var(--moderate)',
  HIGH: 'var(--high)',
  SEVERE: 'var(--severe)',
};

const levelCopy = {
  LOW: 'Low risk',
  MODERATE: 'Moderate risk',
  HIGH: 'High risk',
  SEVERE: 'Severe risk',
};

export default function SafetyGauge({ score = 0, level = 'LOW', size = 168 }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 70;
  const circumference = Math.PI * radius; // half circle
  const offset = circumference - (clamped / 100) * circumference;
  const color = levelColor[level] || 'var(--ink-soft)';
  const gradientId = 'tg-gauge-gradient';

  return (
    <div style={{ width: size, textAlign: 'center' }}>
      <svg viewBox="0 0 180 100" width={size} height={size * 0.58}>
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--severe)" />
            <stop offset="40%" stopColor="var(--high)" />
            <stop offset="70%" stopColor="var(--moderate)" />
            <stop offset="100%" stopColor="var(--safe)" />
          </linearGradient>
        </defs>
        <path
          d="M 20 95 A 70 70 0 0 1 160 95"
          fill="none"
          stroke="var(--sand-dim)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 20 95 A 70 70 0 0 1 160 95"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(.4,0,.2,1)' }}
        />
        {/* Small marker dot at the current value, for a bit of polish */}
        <circle
          cx={20 + (160 - 20) * (clamped / 100)}
          cy={95 - Math.sin((Math.PI * clamped) / 100) * 70}
          r="0"
          fill={color}
        />
      </svg>
      <div style={{ marginTop: -34 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 34, fontWeight: 700, color: 'var(--ink)', lineHeight: 1 }}>
          {clamped}
        </div>
        <div className="hint-text" style={{ marginTop: 2 }}>safety score / 100</div>
        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className={`badge badge-${level}`}>{levelCopy[level] || level || 'Unknown'}</span>
        </div>
      </div>
    </div>
  );
}
