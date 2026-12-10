"use client";

function ring(r: number, frac: number, color: string) {
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  return (
    <g key={r}>
      <circle cx="100" cy="100" r={r} fill="none" stroke="var(--track)" strokeWidth="13" />
      <circle
        cx="100" cy="100" r={r} fill="none" stroke={color} strokeWidth="13" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform="rotate(-90 100 100)"
        style={{ transition: "stroke-dashoffset .6s linear, stroke .3s" }}
      />
    </g>
  );
}

// Outer: the week (days done of 7). Middle: rounds today. Inner: round timer (fills toward a closed circle).
export default function Rings({
  week, rounds, timer, timerColor, closed,
}: { week: number; rounds: number; timer: number; timerColor: string; closed?: boolean }) {
  const calm = "var(--mist)";
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Week, rounds and round timer rings">
      {ring(90, closed ? 1 : week, closed ? calm : "var(--a)")}
      {ring(68, closed ? 1 : rounds, closed ? calm : "var(--b)")}
      {ring(46, closed ? 1 : timer, closed ? calm : timerColor)}
    </svg>
  );
}
