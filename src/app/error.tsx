'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap standalone">
      <span className="eyebrow">Connection interrupted</span>
      <h1>कृपया फेरि प्रयास गर्नुहोस्।</h1>
      <p>The page could not be loaded. Please try again in a moment.</p>
      <button className="btn btn-primary" onClick={reset}>
        Try again ↗
      </button>
    </main>
  );
}
