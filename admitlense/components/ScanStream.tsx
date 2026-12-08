"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Lens, Match, ScanEvent } from "@/lib/types";

type Line = { cls: string; text: string };
type Blip = { x: number; y: number; ai: boolean; key: number };

export default function ScanStream({ id, firstName, target, rescan }: { id: string; firstName: string; target: number; rescan: boolean }) {
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [log, setLog] = useState<Line[]>([]);
  const [blips, setBlips] = useState<Blip[]>([]);
  const [done, setDone] = useState<{ note: string; mode: string } | null>(null);
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const push = (cls: string, text: string) => setLog((l) => [...l.slice(-160), { cls, text }]);
    let n = 0;
    let stopped = false;
    let since = 0;
    let failures = 0;
    // The scan runs on the server in the background. We start it (or join the
    // one already running), then poll for new events and replay them at a
    // readable pace (faster when a backlog builds up) for the radar effect.
    const pending: ScanEvent[] = [];
    const tick = setInterval(() => {
      const burst = pending.length > 40 ? 4 : pending.length > 15 ? 2 : 1;
      for (let k = 0; k < burst && pending.length; k++) handle(pending.shift()!);
    }, 110);
    let poller: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      if (stopped) return;
      try {
        const res = await fetch(`/api/scan/${id}?since=${since}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { status: string; events: ScanEvent[]; next: number };
        pending.push(...data.events);
        since = data.next;
        failures = 0;
        if (data.status === "done" || data.status === "error") return;
      } catch {
        if (++failures >= 8) {
          setError("Lost touch with the scan. It may still be running: refresh in a minute.");
          return;
        }
      }
      if (!stopped) poller = setTimeout(poll, 2000);
    }

    (async () => {
      try {
        const res = await fetch(`/api/scan/${id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ rescan }),
        });
        if (!res.ok) throw new Error();
        // Drop ?rescan=1 so a refresh rejoins this scan instead of starting another.
        if (rescan) window.history.replaceState(null, "", `/scan/${id}`);
      } catch {
        if (!stopped) setError("Could not start the scan. Refresh to try again.");
        return;
      }
      poll();
    })();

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
    return () => {
      stopped = true;
      clearInterval(tick);
      clearTimeout(poller);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
          {!done && !error && (
            <p className="note" style={{ marginTop: 10 }}>
              A deep scan can take several minutes. It keeps running if you close this page; come back to this link anytime.
            </p>
          )}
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
