import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold text-ink">Page not found</h1>
      <p className="text-base text-muted">
        Let’s take you back to Today’s air summary and family breath budget.
      </p>
      <Link
        href="/"
        className="tap-target inline-flex items-center justify-center rounded-2xl bg-accent px-6 py-3 text-base font-bold text-white hover:bg-[#0A4E45]"
      >
        Go to Today’s Air
      </Link>
    </div>
  );
}
