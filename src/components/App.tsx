"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, type Learner } from "@/lib/supabase";
import Today from "./Today";
import { NameBadge, symbolFor } from "./Icons";

const LAST = "kaiso:lastChild";

function Brand() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="logo" src="/logo.png" alt="Kaiso-Ink" style={{ height: 44, marginBottom: 6 }} />;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadLearners = useCallback(async () => {
    const { data } = await supabase
      .from("learners")
      .select("id,learner_code,bravery_name,age,track,current_week,current_session,completed_sessions_count")
      .order("created_at");
    const list = (data as Learner[]) ?? [];
    setLearners(list);
    try {
      const last = localStorage.getItem(LAST);
      setActiveId((cur) => cur ?? (last && list.some((l) => l.id === last) ? last : list.length === 1 ? list[0].id : null));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (session) void loadLearners();
  }, [session, loadLearners]);

  if (!ready) return <div className="narrow note">Loading…</div>;
  if (!session) return <Login />;

  const active = learners.find((l) => l.id === activeId) ?? null;
  if (active) { try { localStorage.setItem(LAST, active.id); } catch { /* ignore */ } }

  if (!active || adding) {
    return (
      <div className="narrow stack">
        <Brand />
        {learners.length > 0 && !adding && (
          <div className="card">
            <h2>Choose a child</h2>
            <div className="kids">
              {learners.map((l) => (
                <button key={l.id} onClick={() => setActiveId(l.id)}>
                  <NameBadge name={l.bravery_name} /> {l.bravery_name} · {l.track} · Week {l.current_week}, Day {l.current_session}
                </button>
              ))}
            </div>
          </div>
        )}
        {(adding || learners.length === 0) && (
          <AddChild
            onDone={async (id) => {
              await loadLearners();
              setActiveId(id);
              setAdding(false);
            }}
            onCancel={learners.length ? () => setAdding(false) : undefined}
          />
        )}
        {!adding && learners.length > 0 && <button onClick={() => setAdding(true)}>Add a child</button>}
        <button className="sec" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }

  return (
    <Today
      learner={active}
      onChange={loadLearners}
      onSwitch={() => { try { localStorage.removeItem(LAST); } catch { /* ignore */ } setActiveId(null); }}
      onSignOut={() => { try { localStorage.removeItem(LAST); } catch { /* ignore */ } void supabase.auth.signOut(); setActiveId(null); }}
    />
  );
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr("That email and password did not work.");
    setBusy(false);
  }

  return (
    <form className="narrow stack" onSubmit={submit}>
      <Brand />
      <p className="note">A calm daily sitting habit, with you beside your child. Private tester access.</p>
      <div><label htmlFor="em">Email</label><input id="em" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
      <div><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
      {err && <div className="err" role="alert">{err}</div>}
      <button className="pri" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

function AddChild({ onDone, onCancel }: { onDone: (id: string) => void; onCancel?: () => void }) {
  const [names, setNames] = useState<{ name: string; name_group: string }[]>([]);
  const [name, setName] = useState("");
  const [age, setAge] = useState(8);
  const [err, setErr] = useState("");

  useEffect(() => {
    supabase.from("bravery_names").select("name,name_group").order("sort_order").then(({ data }) => {
      const list = (data as { name: string; name_group: string }[]) ?? [];
      setNames(list);
      if (list[0]) setName(list[0].name);
    });
  }, []);

  const track = age >= 10 ? "older" : "younger";

  async function save() {
    setErr("");
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("learners")
      .insert({ parent_id: u.user!.id, bravery_name: name, age, track, current_week: 1 })
      .select("id")
      .single();
    if (error || !data) setErr("Could not add the child. " + (error?.message ?? ""));
    else onDone(data.id as string);
  }

  return (
    <div className="card stack">
      <h2>Add a child</h2>
      <p className="note">No real name is stored. Your child picks a brave name.</p>
      <div>
        <label htmlFor="bn">Brave name</label>
        <select id="bn" value={name} onChange={(e) => setName(e.target.value)}>
          {names.map((n) => <option key={n.name} value={n.name}>{symbolFor(n.name)} {n.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="ag">Age</label>
        <select id="ag" value={age} onChange={(e) => setAge(+e.target.value)}>
          {[7, 8, 9, 10, 11, 12, 13].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <p className="note">Track: {track === "younger" ? "Younger (20-minute window)" : "Older (30-minute window)"}</p>
      {err && <div className="err">{err}</div>}
      <button className="pri" onClick={save} disabled={!name}>Start Week 1</button>
      {onCancel && <button className="sec" onClick={onCancel}>Cancel</button>}
    </div>
  );
}
