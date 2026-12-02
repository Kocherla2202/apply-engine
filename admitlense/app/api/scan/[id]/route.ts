import { runScan } from "@/lib/engine";
import { getStudent, saveStudent } from "@/lib/store";
import type { Match } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Server-sent events: the UI watches the hunt live.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await getStudent(id);
  if (!rec) return new Response("not found", { status: 404 });

  const enc = new TextEncoder();
  // Set only when the reader really goes away. (req.signal is not reliable for
  // this on Netlify: it can fire while the browser is still listening.)
  let cancelled = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        if (cancelled) return;
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
        } catch {
          cancelled = true;
        }
      };
      const matches: Match[] = [];
      const t0 = Date.now();
      let count = 0;
      const log = (msg: string) => console.log(`[scan] +${Date.now() - t0}ms ${msg} (events=${count})`);
      log("start");
      try {
        for await (const ev of runScan(rec.profile)) {
          // Browser left: stop scanning so we don't burn search/AI credits.
          if (cancelled) { log("stopping: reader gone"); return; }
          if (ev.type === "match") matches.push(ev.match);
          count++;
          if (ev.type === "done") {
            log("done event, saving");
            const fresh = (await getStudent(id)) ?? rec;
            fresh.matches = matches.sort((a, b) => b.score - a.score);
            fresh.lastScanAt = new Date().toISOString();
            await saveStudent(fresh);
            log("saved");
          }
          send(ev);
        }
        log("generator finished");
      } catch (err) {
        log(`error: ${(err as Error).message}`);
        send({ type: "error", message: (err as Error).message });
      } finally {
        try {
          controller.close();
          log("closed");
        } catch (e) {
          log(`close failed: ${(e as Error).message}`);
        }
      }
    },
    cancel() {
      console.log("[scan] reader cancelled");
      cancelled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
