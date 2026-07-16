"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SyncButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  return (
    <span>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("");
          try {
            const res = await fetch("/api/sync", { method: "POST" });
            const data = await res.json();
            setMsg(data.summary ?? "done");
            router.refresh();
          } catch (e: any) {
            setMsg("sync failed: " + e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Syncing..." : "Sync jobs now"}
      </button>
      {msg && <span style={{ marginLeft: 12, fontSize: 13, color: "#8b96a8" }}>{msg}</span>}
    </span>
  );
}

export function PrepareButton({ jobId }: { jobId: number }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await fetch("/api/prepare", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jobId }),
        });
        const data = await res.json();
        if (data.id) router.push(`/applications/${data.id}`);
        else setBusy(false);
      }}
    >
      {busy ? "Preparing..." : "Prepare application"}
    </button>
  );
}

export function ApproveButton({ appId }: { appId: number }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/approve", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ appId }),
        });
        router.refresh();
        setBusy(false);
      }}
    >
      {busy ? "Submitting..." : "Approve and submit (dry run)"}
    </button>
  );
}
