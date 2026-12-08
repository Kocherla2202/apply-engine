"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ApplyPacket, Match } from "@/lib/types";

export default function MatchList({ id, matches, packets: initial }: { id: string; matches: Match[]; packets: ApplyPacket[] }) {
  const [q, setQ] = useState("");
  const [packets, setPackets] = useState<Record<string, ApplyPacket>>(Object.fromEntries(initial.map((p) => [p.scholarshipId, p])));
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [err, setErr] = useState("");

  const shown = useMemo(() => {
    const n = q.toLowerCase();
    return matches.filter((m) => !n || `${m.name} ${m.provider} ${m.reasons.join(" ")}`.toLowerCase().includes(n));
  }, [q, matches]);

  async function build(sid: string) {
    setBusy(sid);
    setErr("");
    try {
      const res = await fetch("/api/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ studentId: id, scholarshipId: sid }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setPackets((p) => ({ ...p, [sid]: j.packet }));
      setConfirming(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function wipe() {
    if (!confirm("Permanently delete your profile and matches? This can't be undone.")) return;
    await fetch(`/api/students/${id}`, { method: "DELETE" });
    window.location.href = "/";
  }

  if (matches.length === 0) {
    return (
      <div className="card" style={{ marginTop: 24 }}>
        <h3>No matches yet.</h3>
        <p>Run a scan first, or add more details to your profile.</p>
        <div className="actions"><Link href={`/scan/${id}`} className="btn">Run scan</Link></div>
      </div>
    );
  }

  return (
    <>
      <div className="toolbar">
        <input placeholder="Filter matches..." value={q} onChange={(e) => setQ(e.target.value)} />
        <div style={{ display: "flex", gap: 10 }}>
          <Link href={`/scan/${id}?rescan=1`} className="btn-ghost">Rescan</Link>
          <button className="btn-ghost btn-danger" onClick={wipe}>Delete my data</button>
        </div>
      </div>
      {err && <p className="error">{err}</p>}
      <div className="match-list">
        {shown.map((m, i) => {
          const pk = packets[m.id];
          return (
            <div key={m.id} className="card match" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
              <div className="ring" style={{ ["--p" as string]: m.score }}><b>{m.score}</b></div>
              <div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <h3><a href={m.url} target="_blank" rel="noopener noreferrer">{m.name} ↗</a></h3>
                  <span className={`badge${m.verified === "live_page" ? " live" : ""}`}>{m.verified === "live_page" ? "Found live, quote verified" : "Curated catalog"}</span>
                </div>
                <div className="meta">
                  <span>{m.provider}</span>
                  <span className="money">{m.amount}</span>
                  <span>Deadline: {m.deadline}</span>
                </div>
                <div className="ribbon" style={{ marginTop: 0 }}>
                  {m.reasons.map((r) => (
                    <span key={r} className={`chip${r.startsWith("Confirm") ? " warn" : " hit"}`}>{r}</span>
                  ))}
                  <span className="chip">via {m.foundVia}</span>
                </div>
                <p className="evidence">
                  {m.verified === "live_page" ? <>From the page: “{m.evidenceQuote}”</> : <>Summary from our curated list: {m.evidenceQuote}</>}
                </p>
                <div className="actions">
                  <a className="btn-ghost" href={m.url} target="_blank" rel="noopener noreferrer">Official page</a>
                  {!pk && confirming !== m.id && (
                    <button className="btn" onClick={() => setConfirming(m.id)}>Assisted apply · $2</button>
                  )}
                  {!pk && confirming === m.id && (
                    <>
                      <button className="btn" disabled={busy === m.id} onClick={() => build(m.id)}>
                        {busy === m.id ? "Building packet..." : "Build my packet"}
                      </button>
                      <button className="btn-ghost" onClick={() => setConfirming(null)}>Cancel</button>
                      <span style={{ fontSize: 12.5, color: "var(--muted)", alignSelf: "center" }}>
                        Pilot: free during the school pilot. You review and submit it yourself.
                      </span>
                    </>
                  )}
                </div>
                {pk && (
                  <div className="packet">
                    <b>Your application packet</b>
                    <table><tbody>{pk.prefill.map((f) => <tr key={f.field}><td>{f.field}</td><td>{f.value}</td></tr>)}</tbody></table>
                    <div><b>Checklist</b><ul>{pk.checklist.map((c) => <li key={c}>{c}</li>)}</ul></div>
                    <div><b>Essay outline</b><pre dangerouslySetInnerHTML={{ __html: mini(pk.essayOutline) }} /></div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// Tiny, safe markdown: escape everything first, then allow **bold** and _italic_.
function mini(md: string): string {
  return md
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<i>$2</i>")
    .replace(/^#{1,6}\s*(.+)$/gm, "<b>$1</b>");
}
