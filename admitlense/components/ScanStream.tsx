"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Lens, Match, ScanEvent } from "@/lib/types";

type Line = { cls: string; text: string };
type Blip = { x: number; y: number; ai: boolean; key: number };

export default function ScanStream({ id, firstName, target }: { id: string; firstName: string; target: number }) {
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [log, setLog] = useState<Line[]>([]);
  const [blips, setBlips] = useState<Blip[]>([]);
  const [done, setDone] = useState<{ note: string; mode: string } | null>(null);
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const es = new EventSource(`/api/scan/${id}`);
    const push = (cls: string, text: string) => setLog((l) => [...l.slice(-160), { cls, text }]);
    let n = 0;
    // The server sends events as fast as it finds them; we replay them at a
    // readable pace (faster when a backlog builds up) for the radar effect.
    const pending: ScanEvent[] = [];
    es.onmessage = (msg) => {
      pending.push(JSON.parse(msg.data) as ScanEvent);
    };
    const tick = setInterval(() => {
      const burst = pending.length > 40 ? 4 : pending.length > 15 ? 2 : 1;
      for (let k = 0; k < burst && pending.length; k++) handle(pending.shift()!);
    }, 110);
    function handle(ev: ScanEvent) {
      switch (ev.type) {
        case "status": push("", `› ${ev.message}`); break;
        case "lens":
          setLenses((l) => [...l, ev.lens]);
          push(ev.lens.source === "ai" ? "l-ai" : "l-lens", `${ev.lens.source === "ai" ? "✦" : "◎"} ${ev.lens.label}: ${ev.lens.rationale}`);
          break;
        case "searching": push("", `⌕ ${ev.query}`); break;
        case "page": push("", `↳ reading ${ev.title.slice(0, 80)}`); break;
        case "rejected": push("l-rej", `✕ ${ev.reason}`); break;
        case "match": {
          setMatches((m) => [...m, ev.match]);
          push("l-match", `✓ ${ev.match.name} (${ev.match.score}% fit)`);
          const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 34;
          setBlips((b) => [...b.slice(-40), { x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r, ai: ev.match.verified === "live_page", key: n++ }]);
          break;
        }
        case "done": setDone({ note: ev.note, mode: ev.mode }); break;
        case "error": setError(ev.message); break;
      }
    }
    let finished = false;
    es.addEventListener("message", (msg) => { if (/"type":"(done|error)"/.test(msg.data)) finished = true; });
    es.onerror = () => { es.close(); if (!finished) setError((e) => e || "Connection lost. Refresh to rescan."); };
    return () => { es.close(); clearInterval(tick); };
  }, [id]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [log]);

  const pct = Math.min(100, Math.round((matches.length / target) * 100));

  return (
    <div className="scan-layout">
      <div>
        <div className={`radar${done ? " idle" : ""}`}>
          {blips.map((b) => (
            <span key={b.key} className={`blip${b.ai ? " ai" : ""}`} style={{ left: `${b.x}%`, top: `${b.y}%` }} />
          ))}
          <div className="radar-count">
            <div><b>{matches.length}</b><span>verified matches</span></div>
          </div>
        </div>
        <div className="card">
          <h3>{done ? `Scan complete, ${firstName}.` : `Hunting for ${firstName}...`}</h3>
          <div className="progress"><i style={{ width: `${pct}%` }} /></div>
          <p style={{ fontSize: 13 }}>{matches.length} of {target} target · {lenses.length} lenses</p>
          {done && (
            <>
              <p className="note" style={{ marginTop: 14 }}>{done.note}</p>
              <div className="actions">
                <Link href={`/matches/${id}`} className="btn">See my matches →</Link>
              </div>
            </>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      </div>

      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <div className="card">
          <h3>Dots connected</h3>
          <div className="ribbon">
            {lenses.map((l) => (
              <span key={l.id} className={`chip${l.source === "ai" ? " ai" : ""}`} title={l.query}>
                {l.source === "ai" ? "✦" : "◎"} {l.label}
              </span>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>Live log</h3>
          <div className="log" ref={logRef} style={{ marginTop: 10 }}>
            {log.map((l, i) => <div key={i} className={l.cls}>{l.text}</div>)}
          </div>
        </div>
        {matches.length > 0 && (
          <div className="card">
            <h3>Latest finds</h3>
            <div className="ribbon">
              {matches.slice(-12).reverse().map((m) => (
                <span key={m.id} className="chip hit">{m.score}% · {m.name}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
