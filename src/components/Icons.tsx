// Small icons for the bottom tabs, and a symbol for each brave name.
// Tab icons are simple line drawings. Name symbols are emoji so they look friendly on any phone.

type P = { size?: number };

function Svg({ size = 22, children }: P & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function ClockIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </Svg>
  );
}

export function PrinterIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M7 8V3.5h10V8" />
      <rect x="3" y="8" width="18" height="9" rx="2" />
      <path d="M7 14h10v6.5H7z" />
      <circle cx="17.5" cy="11.2" r=".6" fill="currentColor" />
    </Svg>
  );
}

export function BookletIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M12 6.2C9.9 4.8 7 4.2 4 4.2v13.1c3 0 5.9.6 8 2 2.1-1.4 5-2 8-2V4.2c-3 0-5.9.6-8 2z" />
      <path d="M12 6.2v13.1" />
    </Svg>
  );
}

export function AwardIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="9" r="5.5" />
      <path d="M9 13.6 7.2 21l4.8-2.4 4.8 2.4-1.8-7.4" />
      <path d="m12 6.6.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2L9.1 8.7l2-.3z" />
    </Svg>
  );
}

const SYMBOLS: Record<string, string> = {
  "Brave Falcon": "🦅",
  "Steady Bear": "🐻",
  "Calm Orca": "🐋",
  "Grounded Lion": "🦁",
  "Resilient Otter": "🦦",
  "Quiet Owl": "🦉",
  "Swift Fox": "🦊",
  "Patient Turtle": "🐢",
  "Marcus Aurelius": "🏛️",
  "Sun Tzu": "🧭",
  "Confucius": "📜",
  "Seneca": "✒️",
  "Hypatia": "🔭",
  "Aristotle": "📚",
  "Laozi": "💧",
  "Socrates": "💬",
  "Ada Lovelace": "💻",
};

export function symbolFor(name: string): string {
  return SYMBOLS[name] ?? "⭐";
}

export function NameBadge({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <span className="namebadge" style={{ fontSize: size }} role="img" aria-label={name}>
      {symbolFor(name)}
    </span>
  );
}
