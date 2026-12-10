"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase, type Content, type Learner, type WeekConfig } from "@/lib/supabase";
import Rings from "./Rings";

// Focus Boosters are switched off for this first test. Set to true to bring them back.
const BOOSTERS_ON = false;

function mmss(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function dur(sec: number) {
  if (sec < 60) return `${sec} seconds`;
  const m = Math.floor(sec / 60), r = sec % 60;
  return r ? `${m} minutes ${r} seconds` : `${m} minute${m > 1 ? "s" : ""}`;
}

function howItWorks(cfg: WeekConfig, step: number): string[] {
  const n = cfg.rounds_per_session, t = dur(cfg.ceiling_seconds);
  if (cfg.week_mode === "reading_preview")
    return [
      "Sit beside your child. Nobody writes today.",
      `Today is ${n} short reading rounds. Each round has a ${t} timer. The timer is only a helper.`,
      "Tap Start round. Read the story aloud together, or let your child read while you follow along.",
      "When the round ends, tap Round complete. Let your child take a breath before the next one.",
      "After the last round, choose coloring or the spoken question, then do the small job together.",
      "Tap Complete today. If today was too hard, tap Hard day instead. Both are fine.",
    ];
  if (cfg.week_mode === "harvest")
    return [
      "This is the harvest week. Your child copies the chapter in one long, calm round.",
      `Set aside up to ${t}. The timer is a helper, not a deadline.`,
      "Tap Start round. Sit beside your child and stay quiet. Do not correct as they write.",
      "When your child is done, or time is up, tap Round complete, then choose coloring or the spoken question.",
      "Do the small job together, then tap Complete today.",
    ];
  const unit = cfg.round_step_unit === "none" ? "" : ` ${cfg.round_step_unit}`;
  return [
    "Sit beside your child with the printed worksheet, a pencil and the story on screen.",
    `Today is ${n} rounds. Each round has a ${t} timer. The timer is only a helper.`,
    `Round 1 is the baseline: your child copies as much as feels comfortable. Each round after that, ask for ${step}${unit} more than the round before. The screen shows today's target.`,
    "Tap Start round. Stay quiet and sit still. Do not correct while they write.",
    "When the round ends, tap Round complete. Offer a sip of water or a stretch, then start the next round.",
    "After the last round, choose coloring or the spoken question, then do the small job together.",
    "Tap Complete today. If today was too hard, tap Hard day instead. Both are fine.",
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

export default function Today({
  learner, onChange, onSwitch, onSignOut,
}: { learner: Learner; onChange: () => Promise<void>; onSwitch: () => void; onSignOut: () => void }) {
  const [tester, setTester] = useState(false);
  const [viewW, setViewW] = useState(learner.current_week);
  const [viewS, setViewS] = useState(learner.current_session);
  const [cfg, setCfg] = useState<WeekConfig | null>(null);
  const [content, setContent] = useState<Content | null | undefined>(undefined);
  const [choice, setChoice] = useState<"art" | "q">("art");
  const [rounds, setRounds] = useState(0);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const started = useRef(Date.now());

  useEffect(() => {
    setTester(new URLSearchParams(window.location.search).get("tester") === "1");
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
      .select("week_number,session_number,story_title,story_text,theme,sensory_words,noticing_prompt,contribution_task,contribution_minutes,parent_intention,say_aloud,spoken_question,for_you_card,hunt_line,epigraph_text,epigraph_source")
      .eq("track", learner.track)
      .eq("week_number", viewW)
      .eq("session_number", viewS)
      .maybeSingle()
      .then(({ data }) => setContent((data as Content | null) ?? null));
  }, [learner.track, viewW, viewS]);

  const stop = useCallback(() => {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    setRunning(false);
  }, []);
  useEffect(() => stop, [stop]);

  useEffect(() => {
    stop();
    setLeft(0);
    setRounds(0);
    setMsg("");
    setChoice("art");
  }, [viewW, viewS, learner.id, stop]);

  function chime() {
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

  const total = cfg?.rounds_per_session ?? 1;
  const ceiling = cfg?.ceiling_seconds ?? 60;
  const reading = cfg?.week_mode === "reading_preview";
  const isCurrent = viewW === learner.current_week && viewS === learner.current_session;
  const boost = BOOSTERS_ON && !!cfg?.booster_session_numbers?.includes(viewS);
  const step = boost ? cfg?.booster_round_step_value ?? 0 : cfg?.round_step_value ?? 0;
  const daysDone = viewW === learner.current_week ? learner.current_session - 1 : viewW < learner.current_week ? 7 : 0;

  function startPause() {
    if (running) return stop();
    if (left <= 0) setLeft(ceiling);
    setRunning(true);
    tick.current = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          if (tick.current) clearInterval(tick.current);
          tick.current = null;
          setRunning(false);
          setRounds((r) => Math.min(total, r + 1));
          chime();
          setMsg("Time is up. The timer is only a helper.");
          return 0;
        }
        return l - 1;
      });
    }, 1000);
  }

  function roundDone() {
    stop();
    setLeft(0);
    setRounds((r) => Math.min(total, r + 1));
    setMsg("You completed that round.");
  }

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
      await onChange();
      setMsg("Saved. Well done.");
    }
    setBusy(false);
  }

  async function hardDay() {
    setBusy(true);
    const { error } = await supabase.rpc("log_hard_day", { p_learner_id: learner.id });
    setMsg(error ? (error.message.includes("already_logged") ? "Today is already saved." : "Could not save: " + error.message) : "Hard day saved. A missed day is simply missed.");
    await onChange();
    setBusy(false);
  }

  const target = useMemo(() => {
    if (rounds >= total) return "All rounds done for today.";
    if (reading) return `Reading round ${rounds + 1} of ${total} · read together, nobody writes.`;
    if (viewW === 13) return "One long round, or two shorter rounds. You choose.";
    const k = rounds + 1;
    return `Round ${k} of ${total} · ${k === 1 ? "baseline" : `+${(k - 1) * step} letters`}${boost ? " · Focus Booster day" : ""}`;
  }, [rounds, total, reading, viewW, step, boost]);

  const c = content;

  return (
    <div className="wrap">
      <div className="top">
        <h1>Kaiso-Ink · {learner.bravery_name}</h1>
        <span>
          <button className="sec" onClick={onSwitch}>Switch child</button>{" "}
          <button className="sec" onClick={onSignOut}>Sign out</button>
        </span>
      </div>

      {tester && (
        <div className="pick">
          <b style={{ fontSize: 13 }}>Tester preview</b>
          <label htmlFor="pw">Week</label>
          <select id="pw" value={viewW} onChange={(e) => { setViewW(+e.target.value); }}>
            {Array.from({ length: 13 }, (_, i) => <option key={i} value={i + 1}>Week {i + 1}</option>)}
          </select>
          <label htmlFor="ps">Day</label>
          <select id="ps" value={viewS} onChange={(e) => setViewS(+e.target.value)}>
            {Array.from({ length: 7 }, (_, i) => <option key={i} value={i + 1}>Day {i + 1}</option>)}
          </select>
          <span className="note">{isCurrent ? "This is your child's real day." : "Preview only: saving is off. Pick the real day to save."}</span>
        </div>
      )}

      <div className="grid">
        <div className="left">
          <div className="card">
            <h2>Today · Week {viewW}, Day {viewS}</h2>
            <div className="rings">
              <Rings week={daysDone / 7} rounds={rounds / total} timer={running || left > 0 ? left / ceiling : 0} />
            </div>
            <div className="legend">
              <span><i className="dot" style={{ background: "var(--a)" }} />Week: {daysDone} of 7 days done</span>
              <span><i className="dot" style={{ background: "var(--b)" }} />Rounds today: {rounds} of {total}</span>
              <span><i className="dot" style={{ background: "var(--c)" }} />Round timer: {ceiling >= 60 ? `${Math.round((ceiling / 60) * 10) / 10} min` : `${ceiling} s`} ceiling</span>
            </div>
            <div className="big" aria-live="off">{mmss(running || left > 0 ? left : ceiling)}</div>
            <div className="note" style={{ textAlign: "center" }}>{target}</div>
            <div className="btns" style={{ marginTop: 10 }}>
              <button className="pri full" onClick={startPause} disabled={rounds >= total}>{running ? "Pause" : left > 0 ? "Resume" : "Start round"}</button>
              <button onClick={roundDone} disabled={rounds >= total}>Round complete</button>
              <button onClick={chime}>Chime</button>
              <button className="warn" onClick={hardDay} disabled={busy || !isCurrent}>Hard day</button>
              <button className="pri full" onClick={finishDay} disabled={busy || !isCurrent}>Complete today</button>
            </div>
            <div className="msg" aria-live="polite">{msg}</div>
          </div>
          <div className="card">
            <h2>This week</h2>
            <div className="days">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className={`d${i < daysDone ? " done" : ""}${i + 1 === viewS ? " cur" : ""}`}>{i + 1}</div>
              ))}
            </div>
            {cfg?.medal_title && <p className="note" style={{ margin: "8px 0 0" }}>Medal at 7 days: {cfg.medal_title}</p>}
          </div>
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
                <div className="card">
                  <h2>What to do today</h2>
                  <ol className="how">
                    {howItWorks(cfg, step).map((t, i) => <li key={i}>{t}</li>)}
                  </ol>
                </div>
              )}
              <div className="card story">
                <h2>{reading ? "Story · reading" : "Chapter · read, then copy"}</h2>
                <h3 className="stitle">{c.story_title}</h3>
                {c.theme && <p className="theme">{c.theme}</p>}
                <Paragraphs text={c.story_text} />
                {c.epigraph_text && (
                  <p className="note"><i>{c.epigraph_text}</i>{c.epigraph_source ? ` — ${c.epigraph_source}` : ""}</p>
                )}
              </div>
              <div className="card">
                <h2>Your choice today</h2>
                <div className="tabs">
                  <button aria-pressed={choice === "art"} onClick={() => setChoice("art")}>{learner.track === "younger" ? "Coloring" : "Pattern"}</button>
                  <button aria-pressed={choice === "q"} onClick={() => setChoice("q")}>One spoken question</button>
                </div>
                {choice === "art" ? (
                  <>
                    <div className="ph">{learner.track === "younger" ? "Coloring page" : "Pattern page"} — picture coming</div>
                    {c.hunt_line && <div className="hunt"><b>Optional hunt:</b> {c.hunt_line} <span className="note">(child may skip)</span></div>}
                  </>
                ) : (
                  <>
                    <p style={{ margin: 0, fontSize: 18 }}>{c.spoken_question}</p>
                    <p className="note" style={{ margin: "6px 0 0" }}>Your child answers out loud. Nothing is typed.</p>
                  </>
                )}
              </div>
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
                {c.sensory_words && c.sensory_words.length > 0 && (
                  <details><summary>Sensory words</summary><p className="note">{c.sensory_words.join(" · ")}</p></details>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
