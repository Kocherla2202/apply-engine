"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EMPTY_PROFILE, type StudentProfile } from "@/lib/types";

type K = keyof StudentProfile;

const STEPS = ["You", "Place", "Roots", "Family", "Story"];

export default function ProfileWizard() {
  const router = useRouter();
  const [p, setP] = useState<StudentProfile>(EMPTY_PROFILE);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const set = (k: K, v: string | boolean) => setP((prev) => ({ ...prev, [k]: v }));
  const text = (k: K, label: string, opts: { ph?: string; hint?: string; full?: boolean; area?: boolean } = {}) => (
    <div className={`field${opts.full ? " full" : ""}`}>
      <label htmlFor={k}>{label}</label>
      {opts.area ? (
        <textarea id={k} value={p[k] as string} placeholder={opts.ph} onChange={(e) => set(k, e.target.value)} />
      ) : (
        <input id={k} value={p[k] as string} placeholder={opts.ph} onChange={(e) => set(k, e.target.value)} />
      )}
      {opts.hint && <small>{opts.hint}</small>}
    </div>
  );
  const sensitiveLocked = !p.consentSensitive;

  async function submit() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/students", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Something went wrong");
      router.push(`/scan/${j.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const canNext = step !== 0 || (p.firstName.trim() && p.email.trim());
  const canSubmit = p.firstName.trim() && p.state.trim();

  return (
    <div className="wizard">
      <span className="eyebrow">Step {step + 1} of {STEPS.length}: {STEPS[step]}</span>
      <div className="steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`step-bar${i <= step ? " on" : ""}`}><i /></div>
        ))}
      </div>

      <div className="card">
        {step === 0 && (
          <>
            <h2 className="section">Let's start with you.</h2>
            <p className="lede" style={{ fontSize: 15, marginBottom: 20 }}>The more you share, the more doors open. Everything is optional except your name, email and state.</p>
            <div className="fields">
              {text("firstName", "First name")}
              {text("email", "Email", { hint: "Only used to send you your matches." })}
              <div className="field">
                <label htmlFor="educationLevel">Where are you now?</label>
                <select id="educationLevel" value={p.educationLevel} onChange={(e) => set("educationLevel", e.target.value)}>
                  <option value="high_school_senior">High school senior</option>
                  <option value="high_school_junior">High school junior</option>
                  <option value="community_college">Community college</option>
                  <option value="undergrad">In college (4-year)</option>
                  <option value="grad">Grad school / heading to grad school</option>
                  <option value="other">Other</option>
                </select>
              </div>
              {text("gradYear", "Graduation year", { ph: "2027" })}
              {text("gpa", "GPA", { ph: "3.7 unweighted" })}
              {text("intendedMajor", "Intended major", { ph: "Nursing, Computer Science, undecided..." })}
              {text("targetColleges", "Colleges you're looking at", { ph: "UIUC, Loyola, DePaul", full: true })}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="section">Where you live.</h2>
            <p className="lede" style={{ fontSize: 15, marginBottom: 20 }}>Every level is its own pool of money. Local awards get the fewest applicants.</p>
            <div className="fields">
              {text("city", "City or town", { ph: "Chicago" })}
              {text("county", "County", { ph: "Cook" })}
              {text("state", "State", { ph: "Illinois" })}
              {text("country", "Country")}
              {text("citizenship", "Citizenship / residency", { ph: "US citizen, permanent resident, DACA, international...", full: true, hint: "Some funds require citizenship; others are specifically for DACA and undocumented students." })}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="section">Your roots.</h2>
            <div className="consent">
              <label className="check">
                <input type="checkbox" checked={p.consentSensitive} onChange={(e) => set("consentSensitive", e.target.checked)} />
                <span>I choose to share heritage, community and family details so AdmitLense can find scholarships meant for students like me. They're encrypted and I can delete them anytime.</span>
              </label>
              <label className="check" style={{ opacity: p.consentSensitive ? 1 : 0.4 }}>
                <input type="checkbox" disabled={!p.consentSensitive} checked={p.consentSearchUse} onChange={(e) => set("consentSearchUse", e.target.checked)} />
                <span>Use these details as search terms (for example "Telugu association scholarship"). They're never combined with my name or email.</span>
              </label>
              <p>Leave this unchecked and skip ahead if you'd rather not. You'll still get matches.</p>
            </div>
            <div className={`fields${sensitiveLocked ? " locked" : ""}`}>
              {text("ethnicity", "Ethnicity / heritage, in your words", { ph: "Indian American, Mexican American, Nigerian..." })}
              {text("languages", "Languages spoken at home", { ph: "Telugu, Hindi" })}
              {text("ancestryCountry", "Family's home country", { ph: "India" })}
              {text("ancestryRegion", "Home state / district / region", { ph: "Andhra Pradesh, Guntur" })}
              {text("casteOrCommunity", "Community or caste (optional)", { ph: "As you'd describe it", hint: "Many community associations and government schemes fund their own students." })}
              {text("tribeOrNation", "Tribe or nation (optional)", { hint: "Enrollment or descendancy" })}
              {text("religion", "Faith community (optional)")}
              {text("gender", "Gender (optional)")}
              <div className="field">
                <label>&nbsp;</label>
                <label className="check"><input type="checkbox" checked={p.lgbtq} onChange={(e) => set("lgbtq", e.target.checked)} /> I'm LGBTQ+</label>
              </div>
              {text("disability", "Disability or health condition (optional)")}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="section">Your family.</h2>
            <p className="lede" style={{ fontSize: 15, marginBottom: 20 }}>Parents' employers and unions are some of the most overlooked sources of money.</p>
            <div className="fields">
              <div className="field full">
                <label className="check"><input type="checkbox" checked={p.firstGen} onChange={(e) => set("firstGen", e.target.checked)} /> I'm the first in my family to go to college</label>
              </div>
              {text("parentEmployers", "Where do your parents/guardians work?", { ph: "UPS, Advocate Health, Walgreens", full: true })}
              {text("parentUnions", "Any union memberships?", { ph: "Teamsters Local 705, SEIU" })}
              <div className={`field${sensitiveLocked ? " locked" : ""}`}>
                <label htmlFor="householdIncomeBand">Household income (optional)</label>
                <select id="householdIncomeBand" value={p.householdIncomeBand} onChange={(e) => set("householdIncomeBand", e.target.value)}>
                  <option value="">Prefer not to say</option>
                  <option value="under_30k">Under $30k</option>
                  <option value="30k_60k">$30k to $60k</option>
                  <option value="60k_100k">$60k to $100k</option>
                  <option value="100k_150k">$100k to $150k</option>
                  <option value="over_150k">Over $150k</option>
                </select>
              </div>
              <div className={`field${sensitiveLocked ? " locked" : ""}`}>{text("militaryFamily", "Military connection (optional)", { ph: "veteran parent, active duty parent" })}</div>
              <div className={`field full${sensitiveLocked ? " locked" : ""}`}>{text("familyNotes", "Anything else about your family situation?", { ph: "Single parent, siblings in college, refugee, foster care...", area: true, full: true })}</div>
            </div>
            {sensitiveLocked && <p className="error" style={{ color: "var(--muted)" }}>Some fields are locked because you didn't opt in on the Roots step.</p>}
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="section">Your story.</h2>
            <p className="lede" style={{ fontSize: 15, marginBottom: 20 }}>This is how AdmitLense finds the quirky, specific awards, and later helps outline essays in your own voice.</p>
            <div className="fields">
              {text("activities", "Activities, sports, jobs, volunteering", { ph: "Robotics club, varsity soccer, part-time at Jewel-Osco, temple volunteer", area: true, full: true })}
              {text("interests", "What you care about", { ph: "Public health, climate, my little brother", full: true })}
              {text("stories", "Challenges you've faced or things you're proud of", { area: true, full: true, hint: "Never shared publicly. Used only to match you and to suggest essay angles." })}
            </div>
          </>
        )}

        <div className="wizard-nav">
          <button className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Back</button>
          {step < STEPS.length - 1 ? (
            <button className="btn" disabled={!canNext} onClick={() => setStep((s) => s + 1)}>Next →</button>
          ) : (
            <button className="btn" disabled={busy || !canSubmit} onClick={submit}>{busy ? "Locking it in..." : "Scan for my scholarships ◎"}</button>
          )}
        </div>
        {step === STEPS.length - 1 && !canSubmit && <p className="error">Add your state on the Place step so we can search locally.</p>}
        {err && <p className="error">{err}</p>}
      </div>
    </div>
  );
}
