import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SUPPORTED_LANGUAGES, getDictionary, getLanguageDir } from '@/lib/i18n/index.js';
import { AccessibilityProvider } from '../AccessibilityProvider.js';
import { SymptomRedFlagChecker } from '../SymptomRedFlagChecker.js';
import { VoiceCopilotDrawer } from '../VoiceCopilotDrawer.js';

describe('Task 9: Emergency Red-Flags, 6 Languages + Urdu RTL, Accessibility Modes', () => {
  it('supports all 6 PRD languages with identical dictionary keys and Urdu RTL direction', () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(['en', 'hi', 'gu', 'bn', 'pa', 'ur']);
    expect(getLanguageDir('ur')).toBe('rtl');
    expect(getLanguageDir('hi')).toBe('ltr');

    const enKeys = Object.keys(getDictionary('en')).sort();
    for (const lang of SUPPORTED_LANGUAGES) {
      const dict = getDictionary(lang.code);
      expect(Object.keys(dict).sort()).toEqual(enKeys);
      // Verify non-English languages actually have localized tagline/nav
      if (lang.code !== 'en') {
        expect(dict.tagline).not.toBe(getDictionary('en').tagline);
      }
    }
  });

  it('triggers immediate rule-based red-flag emergency alert on Hindi chest-pain text with zero network call', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(
      <AccessibilityProvider>
        <SymptomRedFlagChecker />
      </AccessibilityProvider>,
    );

    const input = screen.getByLabelText(/Describe symptoms/i);
    fireEvent.change(input, { target: { value: 'seene mein dard aur saans phool rahi hai' } });
    fireEvent.click(screen.getByRole('button', { name: /Check Safety/i }));

    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert.textContent).toContain('108');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('VoiceCopilotDrawer handles HTTP 429 rate-limit response gracefully without crashing (Review C2)', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ error: 'Too many requests. Please wait.' }), {
          status: 429,
          headers: { 'content-type': 'application/json' },
        }),
      );

    render(
      <AccessibilityProvider>
        <VoiceCopilotDrawer open={true} onClose={() => {}} />
      </AccessibilityProvider>,
    );

    const input = screen.getByPlaceholderText(/Ask in Hindi/i);
    fireEvent.change(input, { target: { value: 'When should we open windows?' } });
    fireEvent.click(screen.getByRole('button', { name: /Send question/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Too many requests/i);
    fetchSpy.mockRestore();
  });
});
