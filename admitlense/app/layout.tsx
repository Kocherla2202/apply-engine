import "./globals.css";
import Link from "next/link";
import GlowCards from "@/components/GlowCards";

export const metadata = {
  title: "AdmitLense",
  description: "Free AI scholarship finder that connects every part of a student's story to the money meant for them.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
        <div className="grain" aria-hidden="true" />
        <GlowCards />
        <nav className="nav">
          <Link href="/" className="logo">
            <span className="logo-mark" aria-hidden="true" /> AdmitLense
          </Link>
          <div className="nav-links">
            <Link href="/#how">How it works</Link>
            <Link href="/#privacy">Privacy</Link>
            <Link href="/start">Start free</Link>
          </div>
        </nav>
        {children}
        <footer>
          <div className="wrap">
            AdmitLense is free for students. Always confirm deadlines and rules on the official page before applying.
          </div>
        </footer>
      </body>
    </html>
  );
}
