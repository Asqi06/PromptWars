import type { Metadata, Viewport } from 'next';
import React from 'react';
import { AccessibilityProvider } from '@/components/AccessibilityProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'SaansSaathi — Family & Community Air Copilot',
  description:
    'Aapki hawa, aapka hisaab. Deterministic Exposure Engine + Explainable GenAI Breath Budgets and Impact Receipts for families and communities.',
};

export const viewport: Viewport = {
  themeColor: '#0F6B5E',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <AccessibilityProvider>{children}</AccessibilityProvider>
      </body>
    </html>
  );
}
