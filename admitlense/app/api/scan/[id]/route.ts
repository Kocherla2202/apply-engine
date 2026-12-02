import { runScan } from "@/lib/engine";
import { getStudent, saveStudent } from "@/lib/store";
import type { Match } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 800;

// Server-sent events: the UI watches the hunt live.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await getStudent(id);
  if (!rec) return new Response("not found", { status: 404 });

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      const matches: Match[] = [];
      try {
        for await (const ev of runScan(rec.profile)) {
          // Browser left: stop scanning so we don't burn search/AI credits.
          if (req.signal.aborted) return;
          if (ev.type === "match") matches.push(ev.match);
          if (ev.type === "done") {
            const fresh = (await getStudent(id)) ?? rec;
            fresh.matches = matches.sort((a, b) => b.score - a.score);
            fresh.lastScanAt = new Date().toISOString();
            await saveStudent(fresh);
          }
          send(ev);
        }
      } catch (err) {
        send({ type: "error", message: (err as Error).message });
      } finally {
        try { controller.close(); } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
