import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="wrap standalone">
      <span className="eyebrow">404</span>
      <h1>
        पृष्ठ भेटिएन।
        <br />
        Page not found.
      </h1>
      <p>This page may have moved or is not currently published.</p>
      <Link className="btn btn-primary" href="/ne">
        गृहपृष्ठमा फर्कनुहोस् ↗
      </Link>
    </main>
  );
}
