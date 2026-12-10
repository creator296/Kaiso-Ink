"use client";

function ring(r: number, frac: number, color: string) {
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  return (
    <g key={r}>
      <circle cx="100" cy="100" r={r} fill="none" stroke="var(--track)" strokeWidth="14" />
      <circle
        cx="100" cy="100" r={r} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 100 100)"
      />
    </g>
  );
}

// Outer: the week (days done of 7). Middle: rounds today. Inner: round timer.
export default function Rings({ week, rounds, timer }: { week: number; rounds: number; timer: number }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Week, rounds and round timer rings">
      {ring(90, week, "var(--a)")}
      {ring(68, rounds, "var(--b)")}
      {ring(46, timer, "var(--c)")}
    </svg>
  );
}
