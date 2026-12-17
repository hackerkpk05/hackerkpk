// Rank badge for the Student Portal: a shield in the rank's tier colour, the HACKER KPK wings and one chevron per rank step.
const TIERS = [['#8b97b3', '#4c566d'], ['#5eead4', '#0f766e'], ['#7db4ff', '#1d4ed8'], ['#b69cff', '#6d28d9'], ['#ffb066', '#c2410c'], ['#ffe08a', '#b7791f']];

export default function RankBadge({ idx = 0, name = '', size = 96 }) {
  const [a, b] = TIERS[Math.min(idx, TIERS.length - 1)];
  const gid = `rb${idx}`;
  const chev = Array.from({ length: Math.min(idx + 1, 6) }, (_, i) => i);
  return (
    <svg className="rank-badge" width={size} height={size * 1.12} viewBox="0 0 96 108" role="img" aria-label={`Rank: ${name}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
        <filter id={`${gid}g`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5" /></filter>
      </defs>
      <path d="M48 4 88 18v34c0 26-17 43-40 52C25 95 8 78 8 52V18z" fill={a} opacity=".45" filter={`url(#${gid}g)`} />
      <path d="M48 4 88 18v34c0 26-17 43-40 52C25 95 8 78 8 52V18z" fill="#0b0f17" stroke={`url(#${gid})`} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M48 11 81 22.5v29c0 22-14.5 37-33 45.2C29.500 88.500 15 73.500 15 51.500v-29z" fill={`url(#${gid})`} opacity=".16" />
      <image href="/logo-mark.png" x="17" y="24" width="62" height="22" preserveAspectRatio="xMidYMid meet" />
      <g fill="none" stroke={`url(#${gid})`} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
        {chev.map((i) => <path key={i} d={`M34 ${86 - i * 7.5 - 8}l14 8 14-8`} />)}
      </g>
    </svg>
  );
}
