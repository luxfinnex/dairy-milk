// Lightweight SVG spline chart for monthly milk production.
// Pure SVG so it prints cleanly on A4 and needs no client-only chart lib.

export type TrendPoint = { day: number; total: number };

const W = 900;
const H = 300;
const PAD = { top: 16, right: 16, bottom: 28, left: 40 };

export function movingAverage(values: number[], window = 7): (number | null)[] {
  return values.map((_, i) => {
    if (i < window - 1) return null;
    let s = 0;
    for (let k = i - window + 1; k <= i; k++) s += values[k];
    return s / window;
  });
}

function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function ProductionTrendChart({ points }: { points: TrendPoint[] }) {
  const values = points.map((p) => p.total);
  const ma = movingAverage(values, 7);
  const maxV = Math.max(1, ...values, ...(ma.filter((v): v is number => v !== null)));
  const yMax = Math.ceil(maxV * 1.15);

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length <= 1 ? innerW / 2 : (i * innerW) / (points.length - 1));
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;

  const pts = values.map((v, i) => ({ x: x(i), y: y(v) }));
  const maPts = ma
    .map((v, i) => (v === null ? null : { x: x(i), y: y(v) }))
    .filter((p): p is { x: number; y: number } => p !== null);

  const areaD = `${smoothPath(pts)} L ${x(points.length - 1)} ${PAD.top + innerH} L ${x(0)} ${PAD.top + innerH} Z`;

  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => (yMax / ticks) * i);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      style={{ maxHeight: 320 }}
      role="img"
      aria-label="Monthly milk production trend"
    >
      <defs>
        <linearGradient id="mpt-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* grid + y axis labels */}
      {yTicks.map((t, i) => (
        <g key={i}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#d1d5db" strokeWidth="0.8" strokeDasharray={i === 0 ? "0" : "3 3"} />
          <text x={PAD.left - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#6b7280">{t.toFixed(0)}</text>
        </g>
      ))}

      {/* x axis labels: every 2nd day to stay readable */}
      {points.map((p, i) =>
        i % 2 === 0 || i === points.length - 1 ? (
          <text key={p.day} x={x(i)} y={H - 10} textAnchor="middle" fontSize="9" fill="#6b7280">{p.day}</text>
        ) : null,
      )}

      <path d={areaD} fill="url(#mpt-area)" />

      {/* dynamic-colour segments: green rising, red falling */}
      {pts.slice(0, -1).map((p, i) => (
        <line
          key={i}
          x1={p.x}
          y1={p.y}
          x2={pts[i + 1].x}
          y2={pts[i + 1].y}
          stroke={values[i + 1] >= values[i] ? "#15803d" : "#dc2626"}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ))}

      {/* 7-day moving average */}
      {maPts.length > 1 && (
        <path d={smoothPath(maPts)} fill="none" stroke="#86efac" strokeWidth="2" strokeDasharray="6 4" />
      )}

      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="2.8" fill="#ffffff" stroke="#14532d" strokeWidth="1.4" />
      ))}

      {/* legend */}
      <g>
        <line x1={PAD.left} y1={PAD.top - 6} x2={PAD.left + 18} y2={PAD.top - 6} stroke="#15803d" strokeWidth="2.2" />
        <text x={PAD.left + 22} y={PAD.top - 3} fontSize="9" fill="#374151">Daily total</text>
        <line x1={PAD.left + 90} y1={PAD.top - 6} x2={PAD.left + 108} y2={PAD.top - 6} stroke="#86efac" strokeWidth="2" strokeDasharray="6 4" />
        <text x={PAD.left + 112} y={PAD.top - 3} fontSize="9" fill="#374151">7-day average</text>
      </g>
    </svg>
  );
}
