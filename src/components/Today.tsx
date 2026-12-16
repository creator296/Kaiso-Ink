"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase, type Content, type Learner, type WeekConfig } from "@/lib/supabase";
import Rings from "./Rings";
import { AwardIcon, BookletIcon, ClockIcon, NameBadge, PrinterIcon } from "./Icons";
import { AwardPopup, BadgeShelf, Fx } from "./Celebrate";
import { celebrationFor } from "@/lib/celebrate";
import { Certificate, CompletionCard, useProgram } from "./Completion";

// Focus Boosters are switched off for this first test. Set to true to bring them back.
const BOOSTERS_ON = false;

function mmss(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function dur(sec: number) {
  if (sec < 60) return `${sec} seconds`;
  const m = Math.floor(sec / 60), r = sec % 60;
  return r ? `${m} minute${m > 1 ? "s" : ""} ${r} seconds` : `${m} minute${m > 1 ? "s" : ""}`;
}

// "1 letter", "2 letters"
function unitLabel(n: number, unit: string) {
  const u = unit === "none" || !unit ? "letters" : unit;
  return n === 1 && u.endsWith("s") ? u.slice(0, -1) : u;
}

function plainWords(text: string): string[] {
  return text.replace(/\*/g, "").split(/\s+/).filter(Boolean);
}

type Seg = { w: string; kind: "base" | "gold" | "plain"; cut: number };

// Works out, word by word, what is green (baseline), gold (extra letters) or plain.
function markWords(text: string, baseWords: number, addLetters: number): Seg[][] {
  const out: Seg[][] = [];
  let wi = 0;
  let left = addLetters;
  for (const para of text.split("\n\n")) {
    const row: Seg[] = [];
    for (const w of plainWords(para)) {
      if (wi < baseWords) row.push({ w, kind: "base", cut: w.length });
      else if (left > 0) {
        let seen = 0, cut = w.length;
        for (let c = 0; c < w.length; c++) {
          if (/[A-Za-z]/.test(w[c])) { seen++; if (seen === left) { cut = c + 1; break; } }
        }
        left -= Math.min(left, (w.match(/[A-Za-z]/g) ?? []).length);
        row.push({ w, kind: "gold", cut });
      } else row.push({ w, kind: "plain", cut: w.length });
      wi++;
    }
    out.push(row);
  }
  return out;
}

// Shows the chapter text with the baseline words (green) and today's extra letters (gold) lit up.
function Highlighted({ text, baseWords, addLetters }: { text: string; baseWords: number; addLetters: number }) {
  return (
    <>
      {markWords(text, baseWords, addLetters).map((row, pi) => (
        <p key={pi}>
          {row.map((g, k) => (
            <span key={k}>
              {k > 0 ? " " : ""}
              {g.kind === "base" ? <span className="hb">{g.w}</span> : g.kind === "gold" ? <><span className="ha">{g.w.slice(0, g.cut)}</span>{g.w.slice(g.cut)}</> : g.w}
            </span>
          ))}
        </p>
      ))}
    </>
  );
}

// About how many words were written: the baseline each round, plus the extra letters (about 5 letters to a word).
function estWords(base: number, n: number, step: number, unit: string): number {
  if (n <= 0 || base <= 0) return 0;
  const extra = (step * n * (n - 1)) / 2;
  return Math.round(base * n + (unit === "words" ? extra : extra / 5));
}

type DayRec = { b: number; n: number; w: number };
function readDay(id: string, w: number, s: number): DayRec | null {
  try {
    const t = localStorage.getItem(`ki-day-${id}-${w}-${s}`);
    return t ? (JSON.parse(t) as DayRec) : null;
  } catch { return null; }
}

// Week-to-week picture: one column for each of the 13 weeks. Weeks 3-12 show estimated words;
// weeks 1, 2 and 13 show the sit time. Totals are read from this device for now.
function WeeklyGraphic({ id, track, viewW, currentW, liveWords, refresh }: { id: string; track: string; viewW: number; currentW: number; liveWords: number; refresh: number }) {
  const totals = useMemo(() => Array.from({ length: 13 }, (_, i) => {
    let sum = 0;
    for (let d = 1; d <= 7; d++) { const r = readDay(id, i + 1, d); if (r) sum += r.w; }
    return sum;
  }), [id, viewW, refresh]);
  const sitMin = track === "younger" ? 20 : 30;
  const val = (w: number) => (w >= 3 && w <= 13 ? totals[w - 1] + (w === viewW ? liveWords : 0) : 0);
  const top = Math.max(1, ...Array.from({ length: 13 }, (_, i) => val(i + 1)));
  const thisW = val(viewW);
  const lastW = viewW >= 4 && viewW <= 13 ? val(viewW - 1) : 0;
  // Running total of every writing week up to the week being viewed (Week 3 onward).
  let allSoFar = 0, weeksCounted = 0;
  for (let w = 3; w <= Math.min(viewW, 13); w++) { const v = val(w); if (v > 0) { allSoFar += v; weeksCounted++; } }
  return (
    <div className="card progress weekly">
      <h2>Your child&apos;s weeks</h2>
      <div className="stairs" role="img" aria-label="Estimated words written in each of the 13 weeks">
        {Array.from({ length: 13 }, (_, i) => {
          const w = i + 1;
          const isWords = w >= 3 && w <= 13;
          const v = val(w);
          if (!isWords) {
            return (
              <div key={w}>
                <em className={`sit ${w < currentW ? "done" : ""}`}>{w < currentW ? "✓ " : ""}{sitMin}m</em>
                <span>W{w}</span>
              </div>
            );
          }
          return (
            <div key={w}>
              <b>{v > 0 ? v : ""}</b>
              <i className={w === viewW ? (v > 0 ? "now" : "todo") : v > 0 ? "" : "todo"} style={{ height: v > 0 ? `${Math.max(8, Math.round((v / top) * 78))}%` : undefined }} />
              <span>W{w}</span>
            </div>
          );
        })}
      </div>
      <div className="stat">
        {viewW >= 3 && viewW <= 13 && thisW > 0 && <div><b>{thisW}</b>words this week so far</div>}
        {lastW > 0 && <div><b>{lastW}</b>words last week</div>}
        {lastW > 0 && thisW > lastW && <div><b>+{thisW - lastW}</b>more than last week</div>}
        {weeksCounted >= 2 && <div><b>{allSoFar}</b>words in all {weeksCounted} writing weeks so far</div>}
      </div>
      <p className="note" style={{ margin: "8px 0 0" }}>
        Weeks 1 and 2 are sit time ({sitMin} minutes). Weeks 3 to 12 show estimated words, counted from the baseline and the extra letters. Week 13 shows the words you counted. Your child is only compared with your child.
      </p>
    </div>
  );
}

// Words added to the baseline each day: older group +2 from Week 8 on, everyone else +1.
function dailyAdd(track: string, week: number): number {
  return track === "older" && week >= 8 ? 2 : 1;
}

function howItWorks(cfg: WeekConfig, step: number, win: number, add = 1): string[] {
  const n = cfg.rounds_per_session, t = dur(cfg.ceiling_seconds), w = dur(win);
  if (cfg.week_mode === "reading_preview")
    return [
      "Sit beside your child. Nobody writes today.",
      `Today's sit is ${w}. Tap Start and the sit clock begins. The aim is a calm, comfortable sit.`,
      "Read the story aloud together, or let your child read while you follow along.",
      "When the reading is finished, even if it is early, tap We finished reading.",
      "Keep sitting calmly until the clock ends. Choose coloring or the spoken question, then do the small job together.",
      "When the sit clock ends, Complete today opens. If today was too hard, tap Hard day instead. Both are fine.",
    ];
  if (cfg.week_mode === "harvest")
    return [
      "This is the harvest week. Your child copies the chapter in one long, calm round.",
      `Set aside up to ${t}. The timer is a helper, not a deadline.`,
      "Tap Start round. Sit beside your child and stay quiet. Do not correct as they write.",
      "When your child is done, or time is up, tap Target reached.",
      `Count the words and enter the number. The first day is the baseline. After that, the aim is ${add === 2 ? "two more words" : "one more word"} each day, shown in gold.`,
      "Do the small job together. Keep sitting until the sit clock ends, then tap Complete today.",
    ];
  return [
    "Sit beside your child with the printed worksheet, a pencil and the story on screen.",
    `Today is ${n} rounds. Each round has a ${t} timer. The timer is only a helper.`,
    `Round 1 is the baseline: your child copies as much as feels comfortable. When the round ends, count the words and enter that number on the screen.`,
    `After that, the chapter text lights up the baseline in green and the extra letters in gold. Each round adds ${step} more ${unitLabel(step, cfg.round_step_unit)} than the round before. You do not need to count.`,
    "Tap Start round. Stay quiet and sit still. Do not correct while they write.",
    "When your child reaches the gold mark, tap Target reached. Never ask for extra once the mark is reached.",
    `After the last round, keep sitting calmly until the sit clock ends (${w}). Then do the small job together.`,
    "When the sit clock ends, tap Complete today. If today was too hard, tap Hard day instead. Both are fine.",
  ];
}

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split("\n\n").map((p, i) => {
        const parts = p.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
        return (
          <p key={i}>
            {parts.map((t, j) =>
              t.startsWith("**") ? <b key={j}>{t.slice(2, -2)}</b> : t.startsWith("*") ? <i key={j}>{t.slice(1, -1)}</i> : t,
            )}
          </p>
        );
      })}
    </>
  );
}

type Tab = "today" | "print" | "prep" | "awards";

export default function Today({
  learner, onChange, onSwitch, onSignOut,
}: { learner: Learner; onChange: () => Promise<void>; onSwitch: () => void; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>("today");
  const [tester, setTester] = useState(false);
  const [testSitMin, setTestSitMin] = useState(0); // tester-only short clock, in minutes (0 = normal)
  const [testRounds, setTestRounds] = useState(0); // tester-only: fewer rounds per day (0 = normal)
  const [testRoundSecs, setTestRoundSecs] = useState(0); // tester-only: shorter round timer in seconds (0 = normal)
  const [viewW, setViewW] = useState(learner.current_week);
  const [viewS, setViewS] = useState(learner.current_session);
  const [cfg, setCfg] = useState<WeekConfig | null>(null);
  const [content, setContent] = useState<Content | null | undefined>(undefined);
  const [choice, setChoice] = useState<"art" | "q">("art");
  const [rounds, setRounds] = useState(0);
  const [roundDone, setRoundDone] = useState(false);
  const [readingDone, setReadingDone] = useState(false);
  const [roundBase, setRoundBase] = useState(0);
  const [roundStart, setRoundStart] = useState<number | null>(null);
  const [sitBase, setSitBase] = useState(0);
  const [sitStart, setSitStart] = useState<number | null>(null);
  const [sitDone, setSitDone] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [hard, setHard] = useState(false);
  const [finished, setFinished] = useState<{ w: number; s: number; medal: string | null } | null>(null);
  const [awardOpen, setAwardOpen] = useState(false);
  const [baseWords, setBaseWords] = useState<number | null>(null); // words the child wrote in Round 1 (entered by the parent)
  const [baseDraft, setBaseDraft] = useState(5);
  const [tipOpen, setTipOpen] = useState(false);
  const [parentOpen, setParentOpen] = useState(true);
  const [fxKey, setFxKey] = useState(0);
  const [recs, setRecs] = useState<(DayRec | null)[]>([null, null, null, null, null, null, null]);
  const [chapterWords, setChapterWords] = useState(0);
  const [syncTick, setSyncTick] = useState(0); // bumps when saved days arrive from the database
  const idleRef = useRef(true); // true while no clock is running on this device
  const emptyRef = useRef(true); // true while nothing has been done yet today on this device
  const [toneOn, setToneOn] = useState(true);
  const started = useRef(Date.now());

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const isTester = q.get("tester") === "1";
    setTester(isTester);
    // Tester only: ?reset=1 clears this device's saved days, baselines and rounds (not the sign-in), then drops the word from the address.
    if (isTester && q.get("reset") === "1") {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && (k.startsWith("ki-day-") || k.startsWith("ki-live-") || k.startsWith("ki-base-"))) localStorage.removeItem(k);
        }
      } catch { /* optional */ }
      q.delete("reset");
      window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
    }
    const m = Number(q.get("sit"));
    setTestSitMin(isTester && m >= 1 && m <= 30 ? Math.floor(m) : 0);
    const r = Number(q.get("rounds"));
    setTestRounds(isTester && r >= 1 && r <= 13 ? Math.floor(r) : 0);
    const rs = Number(q.get("secs"));
    setTestRoundSecs(isTester && rs >= 5 && rs <= 120 ? Math.floor(rs) : 0);
  }, []);

  useEffect(() => {
    setViewW(learner.current_week);
    setViewS(learner.current_session);
  }, [learner.current_week, learner.current_session]);

  useEffect(() => {
    supabase
      .from("curriculum_config")
      .select("week_number,week_mode,rounds_per_session,ceiling_seconds,round_step_value,round_step_unit,booster_session_numbers,booster_round_step_value,weekly_coach_idea,medal_title")
      .eq("track", learner.track)
      .eq("week_number", viewW)
      .maybeSingle()
      .then(({ data }) => setCfg(data as WeekConfig | null));
  }, [learner.track, viewW]);

  useEffect(() => {
    setContent(undefined);
    supabase
      .from("daily_content")
      .select("week_number,session_number,story_title,story_text,theme,sensory_words,noticing_prompt,contribution_task,contribution_minutes,parent_intention,say_aloud,spoken_question,for_you_card,hunt_line,epigraph_text,epigraph_source,pattern_path,pattern_alt")
      .eq("track", learner.track)
      .eq("week_number", viewW)
      .eq("session_number", viewS)
      .maybeSingle()
      .then(({ data }) => setContent((data as Content | null) ?? null));
  }, [learner.track, viewW, viewS]);

  useEffect(() => {
    setRounds(0);
    setRoundDone(false);
    setReadingDone(false);
    setRoundBase(0);
    setRoundStart(null);
    setSitBase(0);
    setSitStart(null);
    setSitDone(false);
    setMsg("");
    setChoice("art");
    setHard(false);
    setBaseWords(null);
    try {
      const last = Number(localStorage.getItem(`ki-base-${learner.id}-${viewW}`));
      setBaseDraft(last >= 1 ? last + dailyAdd(learner.track, viewW) : 5); // each day starts higher than yesterday (+1, or +2 for older from Week 8)
    } catch { setBaseDraft(5); }
    // Pick up where the day was left (baseline and rounds), so a reload does not lose the green and gold marks.
    try {
      const raw = localStorage.getItem(`ki-live-${learner.id}-${viewW}-${viewS}`);
      if (raw) {
        const v = JSON.parse(raw) as { b: number | null; n: number; rd: boolean };
        if (typeof v.n === "number" && v.n > 0) { setRounds(v.n); setRoundDone(!!v.rd); }
        if (typeof v.b === "number" && v.b >= 1) setBaseWords(v.b);
      }
    } catch { /* optional */ }
  }, [viewW, viewS, learner.id]);

  // The parent board starts open on Day 1 of each week; after that it remembers what the parent chose.
  useEffect(() => {
    if (viewS === 1) { setParentOpen(true); return; }
    try { setParentOpen(localStorage.getItem("ki-parent-open") !== "0"); } catch { setParentOpen(true); }
  }, [viewW, viewS]);

  function toggleParent() {
    setParentOpen((v) => {
      try { localStorage.setItem("ki-parent-open", v ? "0" : "1"); } catch { /* optional */ }
      return !v;
    });
  }

  // Saved days for the progress panel (kept on this device for now).
  useEffect(() => {
    setRecs(Array.from({ length: 7 }, (_, i) => readDay(learner.id, viewW, i + 1)));
    let sum = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(`ki-day-${learner.id}-`)) {
          const r = JSON.parse(localStorage.getItem(k) ?? "null") as DayRec | null;
          if (r) sum += r.w;
        }
      }
    } catch { /* optional */ }
    setChapterWords(sum);
  }, [learner.id, viewW, finished, learner.current_session, syncTick]);

  // Saved days and today's progress come from the database, so a second device continues where the first stopped.
  useEffect(() => {
    idleRef.current = sitStart === null && roundStart === null;
    emptyRef.current = viewW === learner.current_week && viewS === learner.current_session && rounds === 0 && baseWords === null && sitStart === null && roundStart === null;
  });
  useEffect(() => {
    let alive = true;
    async function syncFromDb() {
      // If another device already moved the child to a new day, load that day here too.
      const { data: lr } = await supabase.from("learners").select("current_week,current_session").eq("id", learner.id).maybeSingle();
      if (!alive) return;
      if (lr && (lr.current_week !== learner.current_week || lr.current_session !== learner.current_session)) { await onChange(); return; }
      const { data } = await supabase
        .from("day_progress")
        .select("week_number,session_number,base_words,rounds_done,round_finished,est_words,day_finished")
        .eq("learner_id", learner.id);
      if (!alive || !data) return;
      let changed = false;
      const lastBase: Record<number, { s: number; b: number }> = {};
      let live: { b: number | null; n: number; rd: boolean } | null = null;
      try {
        for (const row of data) {
          if (row.base_words !== null && (!lastBase[row.week_number] || row.session_number > lastBase[row.week_number].s)) lastBase[row.week_number] = { s: row.session_number, b: row.base_words };
          if (row.day_finished && row.est_words !== null) {
            const k = `ki-day-${learner.id}-${row.week_number}-${row.session_number}`;
            const v = JSON.stringify({ b: row.base_words ?? 0, n: row.rounds_done, w: row.est_words });
            if (localStorage.getItem(k) !== v) { localStorage.setItem(k, v); changed = true; }
          } else if (row.week_number === learner.current_week && row.session_number === learner.current_session && row.rounds_done > 0) {
            live = { b: row.base_words, n: row.rounds_done, rd: row.round_finished };
          }
        }
        for (const [w, v] of Object.entries(lastBase)) {
          const k = `ki-base-${learner.id}-${w}`;
          if (localStorage.getItem(k) !== String(v.b)) { localStorage.setItem(k, String(v.b)); }
        }
      } catch { /* optional */ }
      // Days finished on this device before the database existed: send them up, so every device can show them.
      try {
        const have = new Set(data.filter((r) => r.day_finished).map((r) => `${r.week_number}-${r.session_number}`));
        const up: Record<string, unknown>[] = [];
        const prefix = `ki-day-${learner.id}-`;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || !k.startsWith(prefix)) continue;
          const [w, sNo] = k.slice(prefix.length).split("-").map(Number);
          const rec = JSON.parse(localStorage.getItem(k) ?? "null") as { b: number; n: number; w: number } | null;
          if (!rec || !(w >= 1 && w <= 13 && sNo >= 1 && sNo <= 7) || have.has(`${w}-${sNo}`)) continue;
          up.push({ learner_id: learner.id, week_number: w, session_number: sNo, base_words: rec.b >= 1 && rec.b <= 2000 ? rec.b : null, rounds_done: Math.min(20, Math.max(0, rec.n)), round_finished: true, est_words: rec.w, day_finished: true, updated_at: new Date().toISOString() });
        }
        if (up.length) {
          const { error } = await supabase.from("day_progress").upsert(up, { onConflict: "learner_id,week_number,session_number" });
          if (!error) changed = true;
        }
      } catch { /* optional */ }
      if (changed) setSyncTick((t) => t + 1);
      // Suggest yesterday's baseline + 1 from the database, so a new device does not start at 5.
      if (emptyRef.current) {
        let prev: { s: number; b: number } | null = null;
        for (const row of data) {
          if (row.week_number === learner.current_week && row.session_number < learner.current_session && row.base_words !== null && (!prev || row.session_number > prev.s)) prev = { s: row.session_number, b: row.base_words };
        }
        if (prev) setBaseDraft(prev.b + dailyAdd(learner.track, learner.current_week));
      }
      if (live && emptyRef.current) {
        const l = live;
        setRounds(l.n);
        setRoundDone(l.rd);
        if (l.b !== null) setBaseWords(l.b);
      }
    }
    void syncFromDb();
    const onShow = () => { if (document.visibilityState === "visible") void syncFromDb(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    const poll = setInterval(() => { if (idleRef.current && document.visibilityState === "visible") void syncFromDb(); }, 15000);
    return () => { alive = false; clearInterval(poll); document.removeEventListener("visibilitychange", onShow); window.removeEventListener("focus", onShow); };
  }, [learner.id, learner.current_week, learner.current_session]);

  // The clock uses real timestamps, so it stays correct if the phone screen sleeps.
  useEffect(() => {
    if (sitStart === null && roundStart === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [sitStart, roundStart]);

  useEffect(() => {
    if (finished && (learner.current_week !== finished.w || learner.current_session !== finished.s)) return;
    setFinished(null);
  }, [learner.current_week, learner.current_session]); // eslint-disable-line react-hooks/exhaustive-deps

  function chime() {
    if (!toneOn) return;
    try {
      const A = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const o = A.createOscillator();
      const g = A.createGain();
      o.frequency.value = 660;
      g.gain.value = 0.15;
      o.connect(g);
      g.connect(A.destination);
      o.start();
      setTimeout(() => { o.stop(); void A.close(); }, 450);
    } catch { /* sound is optional */ }
  }

  const total = testRounds > 0 ? Math.min(testRounds, cfg?.rounds_per_session ?? 1) : cfg?.rounds_per_session ?? 1;
  const ceiling = testRoundSecs > 0 ? testRoundSecs : cfg?.ceiling_seconds ?? 60;
  const reading = cfg?.week_mode === "reading_preview";
  const sitWindow = testSitMin > 0 ? testSitMin * 60 : learner.track === "younger" ? 1200 : 1800;
  const isCurrent = viewW === learner.current_week && viewS === learner.current_session;
  const boost = BOOSTERS_ON && !!cfg?.booster_session_numbers?.includes(viewS);
  const step = boost ? cfg?.booster_round_step_value ?? 0 : cfg?.round_step_value ?? 0;
  const daysDone = viewW === learner.current_week ? learner.current_session - 1 : viewW < learner.current_week ? 7 : 0;
  const program = useProgram(learner);
  // Younger only: show the 13-week completion card instead of the daily card, also after a reload.
  const showCompletion = learner.track === "younger" && ((finished?.w === 13 && finished.s === 7) || (program.done && isCurrent && viewW === 13 && viewS === 7));
  const locked = !!finished || hard || !isCurrent || showCompletion;
  const allDone = rounds >= total;
  const running = roundStart !== null;
  const sitting = sitStart !== null;
  const sitMs = sitBase + (sitStart !== null ? now - sitStart : 0);
  const sitSec = Math.min(sitWindow, Math.floor(sitMs / 1000));
  const roundMs = roundBase + (roundStart !== null ? now - roundStart : 0);
  const roundSec = Math.min(ceiling, Math.floor(roundMs / 1000));
  const roundLeft = ceiling - roundSec;
  const sitLeft = sitWindow - sitSec;
  const last10 = reading ? sitting && sitLeft > 0 && sitLeft <= 10 : running && roundLeft > 0 && roundLeft <= 10;
  // Week 13: one round a day. The first counted day is the baseline, then one more word each day (two for the older group).
  const harvest = !reading && viewW === 13;
  const first13 = harvest ? recs.findIndex((r, i) => r !== null && i < viewS - 1) : -1;
  const base13 = first13 >= 0 ? recs[first13]!.w : null;
  const extra13 = base13 !== null ? (viewS - 1 - first13) * dailyAdd(learner.track, 13) : 0;
  const goal13 = base13 !== null ? base13 + extra13 : null;
  const needCount = harvest && allDone && baseWords === null;
  const canComplete = sitDone && (reading || (allDone && !needCount));
  const useBase = !reading && viewW !== 13 && !!cfg && cfg.round_step_unit !== "none" && step > 0;
  const needBase = useBase && rounds >= 1 && baseWords === null && !allDone;
  const storyCount = content ? plainWords(content.story_text).length : 0;
  const unitName = cfg?.round_step_unit ?? "letters";
  const roundNo = Math.min(rounds + (roundDone || allDone ? 0 : 1), total);
  const addNow = rounds * step; // extra letters for the round that is next or running
  const showHl = useBase && baseWords !== null && !allDone && rounds >= 1;
  useEffect(() => {
    if (harvest && baseWords === null) setBaseDraft(goal13 ?? 50);
  }, [harvest, goal13, baseWords, rounds, viewS]);
  const gold13 = content && base13 !== null ? plainWords(content.story_text).slice(base13, base13 + extra13).join("").replace(/[^A-Za-z]/g, "").length : 0;

  function pauseAll() {
    const t = Date.now();
    if (sitStart !== null) { setSitBase((b) => b + (t - sitStart)); setSitStart(null); }
    if (roundStart !== null) { setRoundBase((b) => b + (t - roundStart)); setRoundStart(null); }
    setNow(t);
  }

  function startSit() {
    if (sitDone || sitStart !== null) return;
    const t = Date.now();
    setNow(t);
    setSitStart(t);
    setMsg("");
  }

  function startRound() {
    const t = Date.now();
    setNow(t);
    if (sitStart === null && !sitDone) setSitStart(t);
    if (roundDone) { setRoundBase(0); setRoundDone(false); saveLive(baseWords, rounds, false); }
    setRoundStart(t);
    setMsg("");
  }

  // Remember the baseline and round count of today on this device (the timers are not saved).
  function saveLive(b: number | null, n: number, rd: boolean) {
    if (!isCurrent) return;
    try { localStorage.setItem(`ki-live-${learner.id}-${viewW}-${viewS}`, JSON.stringify({ b, n, rd })); } catch { /* optional */ }
    void supabase.from("day_progress").upsert(
      { learner_id: learner.id, week_number: viewW, session_number: viewS, base_words: b, rounds_done: n, round_finished: rd, updated_at: new Date().toISOString() },
      { onConflict: "learner_id,week_number,session_number" },
    );
  }

  function completeRound(auto: boolean) {
    const t = Date.now();
    setRoundBase(auto ? ceiling * 1000 : roundBase + (roundStart !== null ? t - roundStart : 0));
    setRoundStart(null);
    setRounds((r) => Math.min(total, r + 1));
    setRoundDone(true);
    saveLive(baseWords, Math.min(total, rounds + 1), true);
    chime();
    setMsg(auto ? "Round time is up. Keep sitting calmly until the sit clock ends." : "You completed that round.");
  }

  function finishSit() {
    setSitBase(sitWindow * 1000);
    setSitStart(null);
    if (roundStart !== null) { setRoundBase((b) => b + (Date.now() - roundStart)); setRoundStart(null); }
    setSitDone(true);
    chime();
    setMsg(reading || allDone ? "The sit is complete. Well done." : "Sit time is up. Finish the rounds that are left, then tap Complete today.");
  }

  useEffect(() => {
    if (sitStart !== null && !sitDone && sitMs >= sitWindow * 1000) finishSit();
    else if (!reading && roundStart !== null && roundMs >= ceiling * 1000) completeRound(true);
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  async function finishDay() {
    setBusy(true);
    const { error } = await supabase.rpc("complete_session_and_advance", {
      p_learner_id: learner.id,
      p_activity_choice: choice === "art" ? "pattern" : "question",
      p_total_window_seconds: Math.round((Date.now() - started.current) / 1000),
    });
    if (error) {
      setMsg(error.message.includes("already_logged") ? "Today is already saved. Come back tomorrow." : "Could not save: " + error.message);
    } else {
      if (baseWords !== null && rounds >= 1) {
        try { localStorage.setItem(`ki-day-${learner.id}-${learner.current_week}-${learner.current_session}`, JSON.stringify({ b: baseWords, n: rounds, w: estWords(baseWords, rounds, step, unitName) })); } catch { /* optional */ }
      }
      try { localStorage.removeItem(`ki-live-${learner.id}-${learner.current_week}-${learner.current_session}`); } catch { /* optional */ }
      if (baseWords !== null && rounds >= 1) {
        void supabase.from("day_progress").upsert(
          { learner_id: learner.id, week_number: learner.current_week, session_number: learner.current_session, base_words: baseWords, rounds_done: rounds, round_finished: true, est_words: estWords(baseWords, rounds, step, unitName), day_finished: true, updated_at: new Date().toISOString() },
          { onConflict: "learner_id,week_number,session_number" },
        );
      }
      setFinished({ w: learner.current_week, s: learner.current_session, medal: cfg?.medal_title ?? null });
      setAwardOpen(learner.current_session === 7);
      setMsg("");
      await onChange();
    }
    setBusy(false);
  }

  async function hardDay() {
    setBusy(true);
    pauseAll();
    const { error } = await supabase.rpc("log_hard_day", { p_learner_id: learner.id });
    if (error) setMsg("Could not save: " + error.message);
    else { setHard(true); setMsg(""); }
    setBusy(false);
  }

  const c = content;
  const closed = hard || !!finished || showCompletion;
  const timerDone = reading ? sitDone : roundDone;
  const timerColor = timerDone ? "#c4b5fd" : last10 ? "var(--amber)" : "var(--c)";
  const ringCls = closed ? "ringcard teal" : last10 ? "ringcard amber" : timerDone ? "ringcard teal" : "ringcard";

  let target: string;
  if (harvest) {
    target = needCount ? "Count the words and enter the number below."
      : allDone ? "Words saved. Keep sitting calmly until the sit clock ends."
      : goal13 !== null ? `Today's target: ${goal13} words (baseline ${base13} + ${extra13}). The gold marks the new words.`
      : "One long, calm round. Today is your child's baseline for this week.";
  } else if (reading) target = readingDone ? "Reading finished. Keep sitting calmly: coloring or the spoken question, then the small job." : "Read together. Nobody writes today.";
  else if (allDone) target = sitDone ? "All rounds and the sit are done." : "All rounds done. Keep sitting calmly until the sit clock ends.";
  else if (!useBase) target = rounds === 0 ? "Round 1: your child's own baseline." : `Next: Round ${rounds + 1}: a little more than the last round.`;
  else if (rounds === 0) target = "Round 1: your child's own baseline. When it ends, enter how many words they wrote.";
  else if (needBase) target = "Enter the baseline first: how many words did your child write in Round 1?";
  else if (baseWords !== null && baseWords + (addNow > 0 ? 1 : 0) > storyCount) target = `Next: Round ${rounds + 1}: you reached the end of the text. Keep going and beat the clock.`;
  else target = `Next: Round ${rounds + 1}: ${baseWords} ${baseWords === 1 ? "word" : "words"} + ${addNow} ${unitLabel(addNow, unitName)}. The gold marks the target on the chapter.`;

  let mainLabel = "Start";
  let mainAction: () => void = startSit;
  let mainOff = locked || needBase || (sitDone && (reading || allDone));
  if (reading) {
    if (sitting) { mainLabel = "Pause"; mainAction = pauseAll; }
    else if (sitMs > 0) { mainLabel = "Resume"; mainAction = startSit; }
  } else if (!allDone) {
    mainAction = running ? pauseAll : startRound;
    mainLabel = running ? "Pause" : roundSec > 0 && !roundDone ? "Resume" : "Start round";
  } else {
    mainAction = sitting ? pauseAll : startSit;
    mainLabel = sitting ? "Pause sit" : sitMs > 0 ? "Resume sit" : "Start sit";
  }
  const hint = !isCurrent ? "" : canComplete ? "" : reading ? "Complete today opens when the sit clock ends." : allDone ? "Complete today opens when the sit clock ends." : "Complete today opens after the last round and the sit clock.";

  const tipText = c?.say_aloud ?? "Stay calm and quiet beside your child.";

  return (
    <div className="wrap">
      <div className="top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="Kaiso-Ink" />
        <div className="r">
          <span className="pill"><NameBadge name={learner.bravery_name} /> {learner.bravery_name}</span>
          <button className="pill" onClick={() => setToneOn((v) => !v)} aria-pressed={toneOn}>{toneOn ? "Chime on" : "Chime off"}</button>
        </div>
      </div>

      {tester && (
        <div className="pick">
          <b style={{ fontSize: 13 }}>Tester preview</b>
          <label htmlFor="pw" style={{ margin: 0 }}>Week</label>
          <select id="pw" value={viewW} onChange={(e) => setViewW(+e.target.value)}>
            {Array.from({ length: 13 }, (_, i) => <option key={i} value={i + 1}>Week {i + 1}</option>)}
          </select>
          <label htmlFor="ps" style={{ margin: 0 }}>Day</label>
          <select id="ps" value={viewS} onChange={(e) => setViewS(+e.target.value)}>
            {Array.from({ length: 7 }, (_, i) => <option key={i} value={i + 1}>Day {i + 1}</option>)}
          </select>
          <span className="note">{isCurrent ? "This is your child's real day." : "Preview only: saving is off."}{testSitMin > 0 ? ` Short test clock: ${testSitMin} min.` : ""}{testRounds > 0 ? ` Rounds: ${testRounds}.` : ""}{testRoundSecs > 0 ? ` Round timer: ${testRoundSecs} s.` : ""}</span>
        </div>
      )}

      {tab === "today" && (
        <>
          <div className="pills">
            <span className="pill g">Week {viewW} · Session {viewS} of 7</span>
            {boost && <span className="pill a">Booster Focus Day</span>}
          </div>

          <div className="grid">
            <div className="left">
              <button className="tip" onClick={() => setTipOpen((v) => !v)} aria-expanded={tipOpen}>
                <span className="s">✦</span>
                <span style={{ flex: 1 }}>{hard ? "Protect emotional safety first. Walk calmly through the Freeze Questions together." : last10 ? "Whisper warmly: “Final stretch. Finish this word.”" : "Hold calm presence. Never ask for extra once the mark is reached."}</span>
                <span>{tipOpen ? "▴" : "▾"}</span>
              </button>
              {tipOpen && <div className="tipbody">{tipText}</div>}

              <div className={ringCls}>
                <div className="rwrap">
                  <Rings week={daysDone / 7} rounds={reading ? (readingDone ? 1 : 0) : rounds / total} timer={closed || timerDone ? 1 : reading ? sitSec / sitWindow : roundSec / ceiling} timerColor={timerColor} closed={closed} />
                  <div className="center">
                    {closed ? (
                      <>
                        <div className="k" style={{ color: "var(--mist)" }}>{showCompletion ? "PROGRAM" : finished ? "DAY COMPLETE" : "CALM CLOSURE"}</div>
                        <div className="big" style={{ fontSize: 20, lineHeight: 1.15, fontFamily: "inherit", maxWidth: 150, margin: "0 auto" }}>{showCompletion ? "13 weeks complete" : finished ? `${celebrationFor(finished.w, finished.s).icon} ${celebrationFor(finished.w, finished.s).word}` : "Ring Closed"}</div>
                        <span className="chip teal">{showCompletion ? "You finished" : finished ? "Small win" : `Session ${viewS} of 7 held steady`}</span>
                      </>
                    ) : (
                      reading ? (
                        <>
                          <div className="k">Sit time</div>
                          <div className="big">{mmss(sitSec)}</div>
                          <div className="of">of {mmss(sitWindow)}</div>
                          <span className={`chip${last10 ? " amber" : sitDone ? " teal" : ""}`}>{sitDone ? "Sit complete" : readingDone ? "reading done" : "reading"}</span>
                        </>
                      ) : (
                        <>
                          <div className="k">Round {Math.min(rounds + (roundDone || allDone ? 0 : 1), total)} of {total}{roundDone || allDone ? " done" : ""}</div>
                          <div className="big">{mmss(roundSec)}</div>
                          <div className="of">of {mmss(ceiling)}</div>
                          <span className={`chip${last10 ? " amber" : roundDone ? " teal" : ""}`}>{roundDone ? "Round done" : harvest && extra13 > 0 ? `+${extra13} ${extra13 === 1 ? "word" : "words"}` : roundNo <= 1 ? "baseline" : `+${(roundNo - 1) * step} ${unitLabel((roundNo - 1) * step, unitName)}`}</span>
                        </>
                      )
                    )}
                  </div>
                </div>
                {last10 && <div className="final">Final stretch. {reading ? "Finish the line you are on." : "Finish this word!"}</div>}
                {!closed && <div className="target">{target}</div>}
                {!reading && !closed && <div className="note" style={{ textAlign: "center", marginTop: 8 }}>Sitting {mmss(sitSec)} of {mmss(sitWindow)}</div>}
                <div className="legend">
                  <span><i className="dot" style={{ background: "var(--a)" }} />Days finished this week ({daysDone}/7)</span>
                  {reading ? (
                    <span><i className="dot" style={{ background: "var(--b)" }} />Reading ({readingDone ? 1 : 0}/1)</span>
                  ) : (
                    <span><i className="dot" style={{ background: "var(--b)" }} />Rounds ({rounds}/{total})</span>
                  )}
                  <span><i className="dot" style={{ background: "var(--c)" }} />{reading ? "Sit Clock" : "Round Timer"}</span>
                </div>
              </div>

              {showCompletion && (
                <>
                  {finished && <Fx fx="confetti" emojis={[]} />}
                  <CompletionCard name={learner.bravery_name} stats={program} onCertificate={() => { setTab("awards"); window.scrollTo(0, 0); }} />
                </>
              )}
              {finished && !showCompletion && (
                <div className="cele">
                  <Fx key={fxKey} fx={celebrationFor(finished.w, finished.s).fx} emojis={celebrationFor(finished.w, finished.s).emojis} />
                  <div className="big-word"><span className={celebrationFor(finished.w, finished.s).move}>{celebrationFor(finished.w, finished.s).icon}</span> {celebrationFor(finished.w, finished.s).word}</div>
                  <b>Small win time.</b>
                  <p style={{ marginTop: 4 }}>Give a fist bump or a high five, and say one kind sentence about how your child stayed. Tomorrow&apos;s session is ready when you are.</p>
                  <p className="note" style={{ marginTop: 8 }}>Do not see the confetti or the falling emoji? Turn off Reduce Motion (iPhone: Settings, Accessibility, Motion) and Low Power Mode (Settings, Battery). Android: Settings, Accessibility, Remove animations. Then reload this page.</p>
                  {tester && <button style={{ marginTop: 8, width: "100%" }} onClick={() => setFxKey((k) => k + 1)}>Tester: play the celebration again</button>}
                  {tester && <button className="pri full" style={{ marginTop: 8 }} onClick={() => setFinished(null)}>Tester: open the next day</button>}
                </div>
              )}
              {hard && (
                <div className="receipt">
                  <div className="h"><span>Support receipt</span><span>Non-advancing</span></div>
                  <p style={{ margin: "8px 0" }}>Today&apos;s ring is closed calmly so {learner.bravery_name} leaves the table feeling safe. Your counter stays at Session {viewS} of 7, so all 7 real sessions remain protected.</p>
                  <p className="note">Try Session {viewS} fresh tomorrow. The three Freeze Questions will appear here once written.</p>
                </div>
              )}

              {!closed && harvest && !locked && rounds >= 1 && (
                <div className="basebox">
                  {baseWords === null ? (
                    <>
                      <b>How many words did your child write today?</b>
                      <div className="stepper">
                        <button onClick={() => setBaseDraft((n) => Math.max(1, n - 10))} aria-label="Ten words less">−10</button>
                        <button onClick={() => setBaseDraft((n) => Math.max(1, n - 1))} aria-label="One less word">−</button>
                        <b>{baseDraft}</b>
                        <button onClick={() => setBaseDraft((n) => Math.min(2000, n + 1))} aria-label="One more word">+</button>
                        <button onClick={() => setBaseDraft((n) => Math.min(2000, n + 10))} aria-label="Ten words more">+10</button>
                      </div>
                      <button className="pri full" onClick={() => { setBaseWords(baseDraft); saveLive(baseDraft, rounds, roundDone); }}>Save: {baseDraft} {baseDraft === 1 ? "word" : "words"}</button>
                    </>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span><b>Today: {baseWords} {baseWords === 1 ? "word" : "words"}</b></span>
                      <button onClick={() => { setBaseDraft(baseWords); setBaseWords(null); saveLive(null, rounds, roundDone); }}>Change</button>
                    </div>
                  )}
                </div>
              )}

              {!closed && useBase && !locked && rounds >= 1 && !allDone && (
                <div className="basebox">
                  {baseWords === null ? (
                    <>
                      <b>Baseline: how many words did your child write in Round 1?</b>
                      <div className="stepper">
                        <button onClick={() => setBaseDraft((n) => Math.max(1, n - 1))} aria-label="One less word">−</button>
                        <b>{baseDraft}</b>
                        <button onClick={() => setBaseDraft((n) => Math.min(Math.max(1, storyCount), n + 1))} aria-label="One more word">+</button>
                      </div>
                      <button className="pri full" onClick={() => { setBaseWords(baseDraft); saveLive(baseDraft, rounds, roundDone); try { localStorage.setItem(`ki-base-${learner.id}-${viewW}`, String(baseDraft)); } catch { /* optional */ } }}>Set baseline: {baseDraft} {baseDraft === 1 ? "word" : "words"}</button>
                    </>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span><b>Baseline: {baseWords} {baseWords === 1 ? "word" : "words"}</b></span>
                      <button onClick={() => { setBaseDraft(baseWords); setBaseWords(null); saveLive(null, rounds, roundDone); }}>Change</button>
                    </div>
                  )}
                  {baseWords !== null && showHl && (
                    <div className="hlkey">
                      <span className="hb">Green</span> = the baseline words &nbsp;·&nbsp; <span className="ha">Gold</span> = today&apos;s extra letters
                    </div>
                  )}
                </div>
              )}

              {!closed && (
                <div className="btns">
                  <button className="pri full" onClick={mainAction} disabled={mainOff || (!reading && allDone && sitDone)}>{mainLabel}</button>
                  {reading ? (
                    <button className="pri full" style={{ background: "#6ee7b7", borderColor: "#6ee7b7" }} onClick={() => { setReadingDone(true); setMsg("Reading finished. Keep sitting calmly until the clock ends."); }} disabled={locked || readingDone || sitMs === 0}>✓ We finished reading</button>
                  ) : (
                    <button className="pri full" style={{ background: "#6ee7b7", borderColor: "#6ee7b7" }} onClick={() => completeRound(false)} disabled={locked || allDone || (!running && roundSec === 0)}>✓ Target reached (finish round early)</button>
                  )}
                  <div className="row2">
                    <button className="warn" onClick={hardDay} disabled={busy || locked}>Hard day / Freeze?</button>
                    <button onClick={finishDay} disabled={busy || locked || !canComplete}>Complete today</button>
                  </div>
                  <div className="msg" aria-live="polite">{msg}{!msg ? hint : ""}</div>
                </div>
              )}
            </div>

            <div className="right">
              {c === undefined && <div className="card note">Loading today…</div>}
              {c === null && (
                <div className="card">
                  <h2>Not ready yet</h2>
                  <p>Today&apos;s session has not been published yet.</p>
                </div>
              )}
              {c && (
                <>
                  {cfg && (
                    <div className="card parentbox">
                      <button className="pbhead" onClick={toggleParent} aria-expanded={parentOpen}>
                        <span className="plabel" style={{ marginBottom: 0 }}>For you, the parent</span>
                        <span className="arr">{parentOpen ? "▴ Close" : "▾ Open the steps"}</span>
                      </button>
                      {parentOpen && (
                        <>
                          <h2 style={{ marginTop: 8 }}>What to do today</h2>
                          <ol className="how">{howItWorks(cfg, step, sitWindow, dailyAdd(learner.track, viewW)).map((t, i) => <li key={i}>{t}</li>)}</ol>
                        </>
                      )}
                    </div>
                  )}
                  <div className="card story">
                    <h2>{reading ? "Story · reading" : "Chapter · read, then copy"}</h2>
                    <h3 className="stitle">{c.story_title}</h3>
                    {c.theme && <p className="theme">{c.theme}</p>}
                    {harvest && base13 !== null && !allDone ? (
                      <Highlighted text={c.story_text} baseWords={Math.min(base13, storyCount)} addLetters={gold13} />
                    ) : showHl && baseWords !== null ? (
                      <>
                        <Highlighted text={c.story_text} baseWords={Math.min(baseWords, storyCount)} addLetters={addNow} />
                      </>
                    ) : (
                      <Paragraphs text={c.story_text} />
                    )}
                    {c.epigraph_text && <p className="note"><i>{c.epigraph_text}</i>{c.epigraph_source ? ` — ${c.epigraph_source}` : ""}</p>}
                  </div>
                  {!reading ? (
                    <div className="card progress">
                      <h2>Your child&apos;s words this week</h2>
                      {(() => {
                        const live = isCurrent && !finished && baseWords !== null ? estWords(baseWords, rounds, step, unitName) : 0;
                        const vals = recs.map((r, i) => (r ? r.w : i + 1 === viewS && live > 0 ? live : 0));
                        const top = Math.max(1, ...vals);
                        const pos = vals.filter((v) => v > 0);
                        const lo = pos.length ? Math.min(...pos) : 0;
                        // Stairs: the lowest day sits low and the highest sits at the top, so growth is easy to see.
                        // The number on top of each bar is always the true estimate.
                        const stair = (v: number) => (pos.length < 2 || top === lo ? 45 : Math.round(18 + (50 * (v - lo)) / (top - lo)));
                        const done = recs.filter(Boolean) as DayRec[];
                        const weekTotal = done.reduce((a, r) => a + r.w, 0);
                        return (
                          <>
                            <div className="stairs" role="img" aria-label="Words written each day this week">
                              {vals.map((v, i) => (
                                <div key={i}>
                                  <b>{v > 0 ? v : ""}</b>
                                  <i className={recs[i] ? "" : v > 0 ? "now" : "todo"} style={{ height: v > 0 ? `${stair(v)}%` : undefined }} />
                                  <span>Day {i + 1}</span>
                                </div>
                              ))}
                            </div>
                            <div className="stat">
                              <div><b>{weekTotal + (live > 0 ? live : 0)}</b>words this week</div>
                              {(() => {
                                const today = vals[viewS - 1];
                                const yest = viewS > 1 ? vals[viewS - 2] : 0;
                                return today > 0 && yest > 0 && today > yest ? <div><b>+{today - yest}</b>more than yesterday</div> : null;
                              })()}
                              {viewS > 1 && vals[0] > 0 && vals[viewS - 1] > vals[0] && <div><b>+{vals[viewS - 1] - vals[0]}</b>more than Day 1</div>}
                            </div>
                            <p className="note" style={{ margin: "8px 0 0" }}>
                              {harvest ? "These are the words you counted. Every bar is a day your child stayed and finished." : "These are close estimates, counted from the baseline and the extra letters. Every bar is a day your child stayed and finished."}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                  <div className="card">
                    <h2>Your choice today</h2>
                    <div className="tabs">
                      <button aria-pressed={choice === "art"} onClick={() => setChoice("art")}>{learner.track === "younger" ? "Coloring" : "Pattern"}</button>
                      <button aria-pressed={choice === "q"} onClick={() => setChoice("q")}>One spoken question</button>
                    </div>
                    {choice === "art" ? (
                      <>
                        {c.pattern_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="art" src={c.pattern_path} alt={c.pattern_alt ?? "Today's coloring page"} />
                        ) : (
                          <div className="ph">{learner.track === "younger" ? "Coloring page" : "Pattern page"}: picture coming</div>
                        )}
                        {c.hunt_line && <div className="hunt"><b>Optional hunt:</b> {c.hunt_line} <span className="note">(child may skip)</span></div>}
                      </>
                    ) : (
                      <>
                        <p style={{ margin: 0, fontSize: 18 }}>{c.spoken_question}</p>
                        <p className="note" style={{ margin: "6px 0 0" }}>Your child answers out loud. Nothing is typed.</p>
                      </>
                    )}
                  </div>
                  )}
                  <WeeklyGraphic id={learner.id} track={learner.track} viewW={viewW} currentW={learner.current_week} liveWords={isCurrent && !finished && baseWords !== null ? estWords(baseWords, rounds, step, unitName) : 0} refresh={chapterWords} />
                  <div className="card">
                    <h2>Small job together</h2>
                    <p style={{ margin: "0 0 4px" }}>{c.contribution_task}</p>
                    {c.contribution_minutes && <p className="note" style={{ margin: 0 }}>About {c.contribution_minutes} minutes</p>}
                  </div>
                  <div className="card">
                    <h2>For the parent</h2>
                    {c.say_aloud && <div className="row"><b>Say aloud</b>{c.say_aloud}</div>}
                    {c.noticing_prompt && <div className="row"><b>Notice</b>{c.noticing_prompt}</div>}
                    {c.parent_intention && <div className="row"><b>Why this matters</b>{c.parent_intention}</div>}
                    {c.for_you_card && <div className="row"><b>Parent card</b>{c.for_you_card}</div>}
                    {cfg?.weekly_coach_idea && <div className="row"><b>This week&apos;s coach idea</b>{cfg.weekly_coach_idea}</div>}
                    {c.sensory_words && c.sensory_words.length > 0 && <div className="row"><b>Sensory words</b>{c.sensory_words.join(" · ")}</div>}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "print" && (
        <div className="card">
          <h2>Print Pack</h2>
          <p>You may print your child&apos;s worksheet and the artwork page for your own family. Printing is your choice. We suggest it, because paper keeps your child away from a screen and helps them focus.</p>
          <p className="note" style={{ marginTop: 8 }}>Worksheet and artwork files are coming. The stories and parent guidance stay on screen only.</p>
        </div>
      )}
      {tab === "prep" && (
        <div className="card">
          <h2>Prep Guides</h2>
          <p>The cleaning and food weeks that set up your home before Week 1 will appear here.</p>
        </div>
      )}
      {tab === "awards" && (
        <>
          {learner.track === "younger" && program.done && <Certificate name={learner.bravery_name} doneAt={program.doneAt} />}
          <BadgeShelf learner={learner} />
        </>
      )}

      <div style={{ textAlign: "center", marginTop: 8 }}>
        <button className="sec" onClick={onSwitch}>Switch child</button>
        <button className="sec" onClick={onSignOut}>Sign out</button>
      </div>

      <nav className="nav" aria-label="Main">
        {([["today", "Today", <ClockIcon key="i" />], ["print", "Print Pack", <PrinterIcon key="i" />], ["prep", "Prep Guides", <BookletIcon key="i" />], ["awards", "Awards", <AwardIcon key="i" />]] as [Tab, string, React.ReactNode][]).map(([k, l, icon]) => (
          <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{icon}<span>{l}</span></button>
        ))}
      </nav>
      {finished && awardOpen && finished.s === 7 && !showCompletion && (
        <AwardPopup week={finished.w} medal={finished.medal} last={finished.w === 13} onClose={() => setAwardOpen(false)} />
      )}
    </div>
  );
}
