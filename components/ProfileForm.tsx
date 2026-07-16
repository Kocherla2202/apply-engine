"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type P = {
  name: string;
  email: string;
  headline: string;
  skills: string;
  resume: string;
  preferences: string;
};

export function ProfileForm({ initial }: { initial: P }) {
  const [p, setP] = useState(initial);
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  const set = (k: keyof P) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setSaved(false);
    setP({ ...p, [k]: e.target.value });
  };
  return (
    <div>
      <label>Name</label>
      <input value={p.name} onChange={set("name")} />
      <label>Email</label>
      <input value={p.email} onChange={set("email")} />
      <label>Headline</label>
      <input value={p.headline} onChange={set("headline")} placeholder="e.g. Full-stack engineer, 3 yrs, React + Python" />
      <label>Skills (comma separated, used for match scoring)</label>
      <textarea value={p.skills} onChange={set("skills")} />
      <label>Master resume (paste full text; tailored versions are generated from this)</label>
      <textarea value={p.resume} onChange={set("resume")} style={{ minHeight: 260 }} />
      <label>Preferences (roles, locations, constraints)</label>
      <textarea value={p.preferences} onChange={set("preferences")} />
      <button
        onClick={async () => {
          await fetch("/api/profile", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(p),
          });
          setSaved(true);
          router.refresh();
        }}
      >
        Save profile
      </button>
      {saved && <span style={{ marginLeft: 12, color: "#34c98e", fontSize: 13 }}>Saved</span>}
    </div>
  );
}
