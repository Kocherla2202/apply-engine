import Link from "next/link";
import LensField from "@/components/LensField";

const DOTS = [
  ["Your block", "City, county and state funds with a handful of applicants"],
  ["Your roots", "Diaspora, language, regional and community associations from back home"],
  ["Your family", "Parent's employer, union local, military service, first-gen status"],
  ["Your faith", "Congregations, temple trusts and faith foundations"],
  ["Your passions", "Sports, music, clubs, jobs, causes"],
  ["Your path", "Your major, your target colleges, your field's associations"],
];

export default function Home() {
  return (
    <main>
      <section className="hero">
        <LensField />
        <div className="wrap hero-content">
          <span className="eyebrow"><span className="pulse-dot" /> Free for every student</span>
          <h1 className="display">
            Every part of your story<br />
            is <span className="grad-text">worth money.</span>
          </h1>
          <p className="lede">
            AdmitLense reads your whole profile: where you live, where your family comes from, the language you speak at
            home, where your parents work. Then an AI hunts the web for the scholarships and grants that fit you, and only
            keeps the ones it can prove from the official page.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/start" className="btn">Find my scholarships →</Link>
            <Link href="/#how" className="btn-ghost">See how it thinks</Link>
          </div>
          <div className="hero-stats">
            <div className="stat"><b>50</b><span>verified matches we aim for, per student</span></div>
            <div className="stat"><b>$0</b><span>to search, always</span></div>
            <div className="stat"><b>0</b><span>made-up scholarships. Every result has a source.</span></div>
          </div>
        </div>
      </section>

      <section className="block" id="how">
        <div className="wrap">
          <span className="eyebrow">The dot-connector</span>
          <h2 className="section" style={{ marginTop: 16 }}>The money isn't on the big lists.<br />It's hiding in your details.</h2>
          <p className="lede">
            Counties, states, home-country associations, unions, employers and community groups fund thousands of awards that
            nobody advertises. Students don't have time to find them. AdmitLense does it for them.
          </p>
          <div className="grid-3" style={{ marginTop: 34 }}>
            {DOTS.map(([t, d]) => (
              <div className="card" key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
          <div className="grid-3" style={{ marginTop: 34 }}>
            <div className="card">
              <div className="feature-icon">◎</div>
              <h3>1. Lens</h3>
              <p>Rules plus Claude turn your profile into 30 to 50 targeted searches, including the sideways ones: a parent at a hospital opens hospital-foundation awards; a family from Guntur opens Telugu and Andhra associations.</p>
            </div>
            <div className="card">
              <div className="feature-icon">⌁</div>
              <h3>2. Hunt</h3>
              <p>Each search pulls real pages from the web. The AI reads them like a counselor would, and extracts every award with its rules, amount and deadline.</p>
            </div>
            <div className="card">
              <div className="feature-icon">✓</div>
              <h3>3. Prove</h3>
              <p>Every result must quote its eligibility rule word for word from the page, or it's thrown out. Then your eligibility is checked by code, not guessed.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="block" id="privacy">
        <div className="wrap">
          <span className="eyebrow">Your data, locked</span>
          <h2 className="section" style={{ marginTop: 16 }}>Sensitive by design.</h2>
          <div className="grid-3" style={{ marginTop: 24 }}>
            <div className="card"><h3>Opt-in only</h3><p>Heritage, caste, religion, income and family details are optional. Leave them blank and they're never stored.</p></div>
            <div className="card"><h3>Encrypted at rest</h3><p>Every profile is encrypted with AES-256-GCM before it touches disk.</p></div>
            <div className="card"><h3>Never paired with you</h3><p>Web searches never include your name, email or address. Delete everything with one click.</p></div>
          </div>
          <div style={{ marginTop: 34 }}>
            <Link href="/start" className="btn">Start my free scan →</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
