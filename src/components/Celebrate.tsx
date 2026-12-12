"use client";

import { useEffect, useState } from "react";
import { finaleFor, type FxKind } from "@/lib/celebrate";
import { supabase, type Learner } from "@/lib/supabase";

const COLORS = ["#fbbf24", "#34d399", "#38bdf8", "#f472b6", "#a78bfa", "#fb923c"];

// Fixed (not random) positions so the pieces look the same on every render.
function bit(i: number) {
  const left = (i * 37 + 11) % 100;
  const delay = ((i * 53) % 100) / 100 * 1.2;
  const dur = 2.4 + ((i * 29) % 100) / 100 * 1.8;
  const size = 7 + (i % 4) * 2;
  return { left, delay, dur, size, color: COLORS[i % COLORS.length] };
}

export function Confetti({ count = 46 }: { count?: number }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const b = bit(i);
        return (
          <i
            key={i}
            style={{
              left: `${b.left}%`,
              width: b.size,
              height: b.size * 1.6,
              background: b.color,
              animationDelay: `${b.delay}s`,
              animationDuration: `${b.dur}s`,
            }}
          />
        );
      })}
    </div>
  );
}

export function EmojiRain({ emojis, count = 34 }: { emojis: string[]; count?: number }) {
  return (
    <div className="rain" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 31 + 7) % 96}%`,
            fontSize: 22 + (i % 4) * 6,
            animationDelay: `${((i * 47) % 100) / 100 * 1.6}s`,
            animationDuration: `${2.8 + ((i * 23) % 100) / 100 * 2}s`,
          }}
        >
          {emojis[i % emojis.length]}
        </span>
      ))}
    </div>
  );
}

// Every celebration has bright confetti. If the day has emoji, they fall together with the confetti.
export function Fx({ fx, emojis }: { fx: FxKind; emojis: string[] }) {
  const has = emojis.length > 0 && fx !== "confetti";
  return (
    <>
      <Confetti count={has ? 40 : 52} />
      {has && <EmojiRain emojis={emojis} count={18} />}
      {fx === "balloons" && <Balloons />}
    </>
  );
}

export function Balloons() {
  const icons = ["🎈", "🎈", "🎈", "🎈", "🎈", "🎈"];
  return (
    <div className="balloons" aria-hidden="true">
      {icons.map((x, i) => (
        <span key={i} style={{ left: `${8 + i * 16}%`, animationDelay: `${i * 0.35}s` }}>{x}</span>
      ))}
    </div>
  );
}

export function AwardPopup({
  week, medal, last, onClose,
}: { week: number; medal: string | null; last: boolean; onClose: () => void }) {
  const f = finaleFor(week);
  return (
    <div className="awardback" role="dialog" aria-modal="true" aria-label="Week complete">
      <Fx fx={f.fx} emojis={f.emojis} />
      {last && <Balloons />}
      <div className="awardcard">
        <div className="glow" aria-hidden="true" />
        <span className="spark s1" aria-hidden="true">✨</span>
        <span className="spark s2" aria-hidden="true">✨</span>
        <span className="spark s3" aria-hidden="true">⭐</span>
        <div className="medal" aria-hidden="true">{f.badge}</div>
        <div className="k">{last ? "CHAPTER 1 COMPLETE" : `WEEK ${week} COMPLETE`}</div>
        <h2>{last ? "Congratulations, you did it!" : (medal ?? `Week ${week} badge`)}</h2>
        <p>{last ? "You finished Chapter 1. All 13 weeks. Be very proud." : `You finished Week ${week} of 13. Seven days, one at a time.`}</p>
        {last && medal && <p className="note">{medal}</p>}
        <button className="pri full" onClick={onClose}>Continue</button>
      </div>
    </div>
  );
}

// The child's collection: 13 weekly badges. A badge is a shadow until its week is finished.
export function BadgeShelf({ learner }: { learner: Learner }) {
  const [names, setNames] = useState<Record<number, string>>({});
  const [allDone, setAllDone] = useState(false); // Week 13, Day 7 finished
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    void supabase.from("curriculum_config").select("week_number,medal_title").eq("level", 1).eq("track", learner.track)
      .then(({ data }) => setNames(Object.fromEntries((data ?? []).map((r) => [r.week_number, r.medal_title ?? ""]))));
    void supabase.from("day_progress").select("day_finished").eq("learner_id", learner.id).eq("week_number", 13).eq("session_number", 7).maybeSingle()
      .then(({ data }) => setAllDone(!!data?.day_finished));
  }, [learner.id, learner.track, learner.completed_sessions_count]);

  const earned = (w: number) => w < learner.current_week || (w === 13 && allDone);
  const weeks = Array.from({ length: 13 }, (_, i) => i + 1);
  const count = weeks.filter(earned).length;

  return (
    <div className="card">
      <h2>Your child&apos;s badge collection</h2>
      <p style={{ marginTop: 0 }}><b>{count} of 13</b> collected{count === 13 ? ". The whole set is complete!" : ". Finish a week to light up the next one."}</p>
      <div className="shelf">
        {weeks.map((w) => (
          <button key={w} className={earned(w) ? "got" : "shadow"} disabled={!earned(w)} onClick={() => setOpen(w)}
            aria-label={earned(w) ? `Week ${w} badge, collected` : `Week ${w} badge, not yet collected`}>
            <span className="b" aria-hidden="true">{finaleFor(w).badge}</span>
            <span className="t">{earned(w) && names[w] ? names[w].split(" · ")[0] : `Week ${w}`}</span>
          </button>
        ))}
      </div>
      {open !== null && <AwardPopup week={open} medal={names[open] || null} last={open === 13} onClose={() => setOpen(null)} />}
    </div>
  );
}
