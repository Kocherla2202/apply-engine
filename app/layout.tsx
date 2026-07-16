import "./globals.css";
import Link from "next/link";

export const metadata = {
  title: "ApplyEngine",
  description: "Job discovery, tailored applications, and value memos",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="topnav">
          <Link href="/" className="brand">⚡ ApplyEngine</Link>
          <div className="navlinks">
            <Link href="/">Dashboard</Link>
            <Link href="/jobs">Jobs</Link>
            <Link href="/applications">Applications</Link>
            <Link href="/profile">Profile</Link>
          </div>
        </nav>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
