"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
      "When the round ends, or your child finishes early, tap Target reached. Let your child take a breath before the next one.",
      "After the last round, choose coloring or the spoken question, then do the small job together.",
      "Tap Complete today. If today was too hard, tap Hard day instead. Both are fine.",
    ];
  if (cfg.week_mode === "harvest")
    return [
      "This is the harvest week. Your child copies the chapter in one long, calm round.",
      `Set aside up to ${t}. The timer is a helper, not a deadline.`,
      "Tap Start round. Sit beside your child and stay quiet. Do not correct as they write.",
      "When your child is done, or time is up, tap Target reached, then choose coloring or the spoken question.",
      "Do the small job together, then tap Complete today.",
    ];
  const unit = cfg.round_step_unit === "none" ? "" : ` ${cfg.round_step_unit}`;
  return [
    "Sit beside your child with the printed worksheet, a pencil and the story on screen.",
    `Today is ${n} rounds. Each round has a ${t} timer. The timer is only a helper.`,
    `Round 1 is the baseline: your child copies as much as feels comfortable. Each round after that, ask for ${step}${unit} more than the round before. The screen shows today's target.`,
    "Tap Start round. Stay quiet and sit still. Do not correct while they write.",
    "When your child reaches the target, tap Target reached. Never ask for extra once the mark is reached.",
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

type Tab = "today" | "print" | "prep" | "awards";

export default function Today({
  learner, onChange, onSwitch, onSignOut,
}: { learner: Learner; onChange: () => Promise<void>; onSwitch: () => void; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>("today");
  const [tester, setTester] = useState(false);
  const [viewW, setViewW] = useState(learner.current_week);
  const [viewS, setViewS] = useState(learner.current_session);
  const [cfg, setCfg] = useState<WeekConfig | null>(null);
  const [content, setContent] = useState<Content | null | undefined>(undefined);
  const [choice, setChoice] = useState<"art" | "q">("art");
  const [rounds, setRounds] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [roundDone, setRoundDone] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [hard, setHard] = useState(false);
  const [finished, setFinished] = useState<{ w: number; s: number } | null>(null);
  const [tipOpen, setTipOpen] = useState(false);
  const [toneOn, setToneOn] = useState(true);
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
    setElapsed(0);
    setRounds(0);
    setRoundDone(false);
    setMsg("");
    setChoice("art");
    setHard(false);
  }, [viewW, viewS, learner.id, stop]);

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

  const total = cfg?.rounds_per_session ?? 1;
  const ceiling = cfg?.ceiling_seconds ?? 60;
  const reading = cfg?.week_mode === "reading_preview";
  const isCurrent = viewW === learner.current_week && viewS === learner.current_session;
  const boost = BOOSTERS_ON && !!cfg?.booster_session_numbers?.includes(viewS);
  const step = boost ? cfg?.booster_round_step_value ?? 0 : cfg?.round_step_value ?? 0;
  const daysDone = viewW === learner.current_week ? learner.current_session - 1 : viewW < learner.current_week ? 7 : 0;
  const locked = !!finished || hard || !isCurrent;
  const allDone = rounds >= total;
  const remaining = ceiling - elapsed;
  const last10 = running && remaining > 0 && remaining <= 10;

  function completeRound(auto: boolean) {
    stop();
    setRounds((r) => Math.min(total, r + 1));
    setRoundDone(true);
    chime();
    setMsg(auto ? "Time is up. The timer is only a helper." : "You completed that round.");
  }

  function startPause() {
    if (running) return stop();
    if (roundDone) { setElapsed(0); setRoundDone(false); }
    setMsg("");
    setRunning(true);
    tick.current = setInterval(() => {
      setElapsed((e) => {
        if (e + 1 >= ceiling) {
          if (tick.current) clearInterval(tick.current);
          tick.current = null;
          setRunning(false);
          setRounds((r) => Math.min(total, r + 1));
          setRoundDone(true);
          chime();
          setMsg("Time is up. The timer is only a helper.");
          return ceiling;
        }
        return e + 1;
      });
    }, 1000);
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
      setFinished({ w: learner.current_week, s: learner.current_session });
      setMsg("");
      await onChange();
    }
    setBusy(false);
  }

  async function hardDay() {
    setBusy(true);
    stop();
    const { error } = await supabase.rpc("log_hard_day", { p_learner_id: learner.id });
    if (error) setMsg("Could not save: " + error.message);
    else { setHard(true); setMsg(""); }
    setBusy(false);
  }

  const c = content;
  const closed = hard || !!finished;
  const timerColor = roundDone ? "var(--teal)" : last10 ? "var(--amber)" : "var(--c)";
  const ringCls = closed ? "ringcard teal" : last10 ? "ringcard amber" : roundDone ? "ringcard teal" : "ringcard";

  let target: string;
  if (allDone) target = "All rounds done for today.";
  else if (reading) target = `Reading round ${rounds + 1} of ${total}: read together, nobody writes.`;
  else if (viewW === 13) target = "One long, calm round. Or two shorter rounds. You choose.";
  else target = rounds === 0 ? "Round 1: your child's own baseline." : `Round ${rounds + 1}: ${step} ${cfg?.round_step_unit ?? "letters"} more than the last round.`;

  const tipText = c?.say_aloud ?? "Stay calm and quiet beside your child.";

  return (
    <div className="wrap">
      <div className="top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="Kaiso-Ink" />
        <div className="r">
          <span className="pill">{learner.bravery_name}</span>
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
          <span className="note">{isCurrent ? "This is your child's real day." : "Preview only: saving is off."}</span>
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
                  <Rings week={daysDone / 7} rounds={rounds / total} timer={roundDone || closed ? 1 : elapsed / ceiling} timerColor={timerColor} closed={closed} />
                  <div className="center">
                    {closed ? (
                      <>
                        <div className="k" style={{ color: "var(--mist)" }}>{finished ? "DAY COMPLETE" : "CALM CLOSURE"}</div>
                        <div className="big" style={{ fontSize: 26, fontFamily: "inherit" }}>{finished ? "Well done" : "Ring Closed"}</div>
                        <span className="chip teal">{finished ? "Small win" : `Session ${viewS} of 7 held steady`}</span>
                      </>
                    ) : (
                      <>
                        <div className="k">Round {Math.min(rounds + (roundDone || allDone ? 0 : 1), total)} of {total}</div>
                        <div className="big">{mmss(elapsed)}</div>
                        <div className="of">of {mmss(ceiling)}</div>
                        <span className={`chip${last10 ? " amber" : roundDone ? " teal" : ""}`}>{roundDone ? "Round done" : reading ? "reading" : rounds === 0 ? "baseline" : `+${step} ${cfg?.round_step_unit ?? ""}`}</span>
                      </>
                    )}
                  </div>
                </div>
                {last10 && <div className="final">Final stretch. {reading ? "Finish the line you are on." : "Finish this word!"}</div>}
                {!closed && <div className="target">{target}</div>}
                <div className="legend">
                  <span><i className="dot" style={{ background: "var(--a)" }} />Week ({daysDone}/7)</span>
                  <span><i className="dot" style={{ background: "var(--b)" }} />Rounds ({rounds}/{total})</span>
                  <span><i className="dot" style={{ background: "var(--c)" }} />Round Timer</span>
                </div>
              </div>

              {finished && (
                <div className="cele">
                  <b>Small win time.</b>
                  <p style={{ marginTop: 4 }}>Give a fist bump or a high five, and say one kind sentence about how your child stayed. Tomorrow&apos;s session is ready when you are.</p>
                </div>
              )}
              {hard && (
                <div className="receipt">
                  <div className="h"><span>Support receipt</span><span>Non-advancing</span></div>
                  <p style={{ margin: "8px 0" }}>Today&apos;s ring is closed calmly so {learner.bravery_name} leaves the table feeling safe. Your counter stays at Session {viewS} of 7, so all 7 real sessions remain protected.</p>
                  <p className="note">Try Session {viewS} fresh tomorrow. The three Freeze Questions will appear here once written.</p>
                </div>
              )}

              {!closed && (
                <div className="btns">
                  <button className="pri full" onClick={startPause} disabled={locked || allDone}>{running ? "Pause" : elapsed > 0 && !roundDone ? "Resume" : "Start round"}</button>
                  <button className="pri full" style={{ background: "#6ee7b7", borderColor: "#6ee7b7" }} onClick={() => completeRound(false)} disabled={locked || allDone || (!running && elapsed === 0)}>✓ Target reached (finish round early)</button>
                  <div className="row2">
                    <button className="warn" onClick={hardDay} disabled={busy || locked}>Hard day / Freeze?</button>
                    <button onClick={finishDay} disabled={busy || locked || rounds < total}>Complete today</button>
                  </div>
                  <div className="msg" aria-live="polite">{msg}{!msg && rounds < total && isCurrent ? "Complete today unlocks after the last round." : ""}</div>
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
                    <div className="card">
                      <h2>What to do today</h2>
                      <ol className="how">{howItWorks(cfg, step).map((t, i) => <li key={i}>{t}</li>)}</ol>
                    </div>
                  )}
                  <div className="card story">
                    <h2>{reading ? "Story · reading" : "Chapter · read, then copy"}</h2>
                    <h3 className="stitle">{c.story_title}</h3>
                    {c.theme && <p className="theme">{c.theme}</p>}
                    <Paragraphs text={c.story_text} />
                    {c.epigraph_text && <p className="note"><i>{c.epigraph_text}</i>{c.epigraph_source ? ` — ${c.epigraph_source}` : ""}</p>}
                  </div>
                  <div className="card">
                    <h2>Your choice today</h2>
                    <div className="tabs">
                      <button aria-pressed={choice === "art"} onClick={() => setChoice("art")}>{learner.track === "younger" ? "Coloring" : "Pattern"}</button>
                      <button aria-pressed={choice === "q"} onClick={() => setChoice("q")}>One spoken question</button>
                    </div>
                    {choice === "art" ? (
                      <>
                        <div className="ph">{learner.track === "younger" ? "Coloring page" : "Pattern page"}: picture coming</div>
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
        <div className="card">
          <h2>Awards</h2>
          <p>Week {viewW}: {daysDone} of 7 days done.</p>
          {cfg?.medal_title && <p className="note" style={{ marginTop: 6 }}>Medal at 7 days: {cfg.medal_title}</p>}
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: 8 }}>
        <button className="sec" onClick={onSwitch}>Switch child</button>
        <button className="sec" onClick={onSignOut}>Sign out</button>
      </div>

      <nav className="nav" aria-label="Main">
        {([["today", "Today"], ["print", "Print Pack"], ["prep", "Prep Guides"], ["awards", "Awards"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{l}</button>
        ))}
      </nav>
    </div>
  );
}
