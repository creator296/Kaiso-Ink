"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { supabase, type Learner } from "@/lib/supabase";

// End of the 13-week program. Younger track only for now.
export type ProgramStats = { done: boolean; doneAt: string | null; first: number | null; last: number | null; total: number | null };
const NONE: ProgramStats = { done: false, doneAt: null, first: null, last: null, total: null };

export function useProgram(learner: Learner): ProgramStats {
  const [stats, setStats] = useState<ProgramStats & { id?: string }>(NONE);
  useEffect(() => {
    if (learner.track !== "younger" || learner.current_week !== 13) return;
    let alive = true;
    void Promise.all([
      supabase.from("session_logs").select("created_at").eq("learner_id", learner.id).eq("week_number", 13).eq("session_number", 7).eq("session_type", "real").limit(1),
      supabase.from("day_progress").select("week_number,session_number,base_words,est_words,day_finished").eq("learner_id", learner.id),
    ]).then(([log, prog]) => {
      if (!alive) return;
      const rows = (prog.data ?? []).filter((r) => r.week_number >= 3 && r.day_finished && r.est_words !== null);
      const first = rows.find((r) => r.week_number === 3 && r.session_number === 1)?.base_words ?? null;
      const last = rows.find((r) => r.week_number === 13 && r.session_number === 7)?.est_words ?? null;
      // A total is shown only when every writing day (Weeks 3 to 13) has a saved count.
      const total = rows.length === 77 ? rows.reduce((a, r) => a + (r.est_words ?? 0), 0) : null;
      setStats({ id: learner.id, done: !!log.data?.length, doneAt: log.data?.[0]?.created_at ?? null, first, last, total });
    });
    return () => { alive = false; };
  }, [learner.id, learner.track, learner.current_week, learner.completed_sessions_count]);
  return stats.id === learner.id ? stats : NONE;
}

export function CompletionCard({ name, stats, onCertificate }: { name: string; stats: ProgramStats; onCertificate: () => void }) {
  return (
    <div className="cele completion">
      <div className="k">13 WEEKS COMPLETE · THE HABIT IS YOURS</div>
      <div className="big-word">{name}, you began, you stayed, and you finished.</div>
      {stats.first !== null && <p>You started with <b>{stats.first} words</b> in your first round.</p>}
      {stats.last !== null && <p>In Week 13 you wrote <b>{stats.last} words</b> in one calm sitting.</p>}
      {stats.total !== null && <p>Across your journey you wrote about <b>{stats.total.toLocaleString("en-US")} words</b>.</p>}
      <p><i>Lay your very first sheet beside today&apos;s page. Look together at what steady practice built.</i></p>
      <p><b>Keeping the rhythm:</b> You no longer need round timers. A few days a week, set a simple 20-minute clock and write in ink, just for fun.</p>
      <button className="pri full" onClick={onCertificate}>See your certificate</button>
    </div>
  );
}

export function Certificate({ name, doneAt }: { name: string; doneAt: string | null }) {
  const date = doneAt ? new Date(doneAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
  const sheet = (
    <>
      <div className="certbrand">Kaiso-Ink</div>
      <div className="certtitle">Certificate of Completion</div>
      <div className="certname">{name}</div>
      <div>began, stayed, and finished<br />13 weeks of daily practice.</div>
      <div className="certdate">{date}</div>
      <div className="certsign">Parent signature</div>
      <div className="certfoot">© 2026 Kaiso-Ink · The Capable Parent Method · kaiso-ink.com</div>
    </>
  );
  function print() {
    document.body.classList.add("printcert");
    window.addEventListener("afterprint", () => document.body.classList.remove("printcert"), { once: true });
    window.print();
  }
  return (
    <div className="card">
      <h2>Completion certificate</h2>
      <div className="certview">{sheet}</div>
      <button className="pri full" onClick={print}>Print certificate</button>
      {typeof document !== "undefined" && createPortal(<div className="certsheet">{sheet}</div>, document.body)}
    </div>
  );
}
