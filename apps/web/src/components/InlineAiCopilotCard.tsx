'use client';

import React, { useState } from 'react';
import { CheckCircle2, Cpu, Send, ShieldAlert, Sparkles, Volume2 } from 'lucide-react';
import type { CopilotResponse } from '@saanssaathi/schemas';
import { useAppContext } from './AccessibilityProvider';
import { ImpactReceiptCard } from './ImpactReceiptCard';
import { speakText } from '@/lib/voice';

export function InlineAiCopilotCard() {
  const { profile, room, language } = useAppContext();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [response, setResponse] = useState<CopilotResponse | null>(null);
  const [history, setHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);

  const primaryName = profile.members[0]?.name ?? 'my child';
  const isHi = language === 'hi';

  const quickPrompts = [
    {
      label: isHi ? `${primaryName} का स्कूल समय?` : `Safest school walk for ${primaryName}?`,
      text: isHi
        ? `${primaryName} के लिए स्कूल जाने और बाहर निकलने का सबसे सुरक्षित समय क्या है?`
        : `When is the safest time for ${primaryName} to walk to school in ${profile.cityLabel} today?`,
    },
    {
      label: isHi ? 'कमरे का प्यूरीफायर सही है?' : 'Is our purifier sized right?',
      text: isHi
        ? 'क्या हमारे कमरे का प्यूरीफायर सही साइज का है या DIY बॉक्स बनाना चाहिए?'
        : 'Is our room purifier adequate for our room size, or should we build a DIY Corsi-Rosenthal box?',
    },
    {
      label: isHi ? 'कार बनाम मेट्रो असर' : 'Car vs Metro honest impact',
      text: 'Should our family switch from car to metro — how much does it reduce my dose vs city pollution?',
    },
    {
      label: isHi ? 'हिन्दी में समझाएँ' : 'Explain today in Hindi',
      text: 'आज की हवा और खिड़की खोलने का समय आसान हिन्दी में बताइए।',
    },
  ];

  async function submitQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          profile,
          room,
          history: history.slice(-6),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Partial<CopilotResponse> & {
        error?: string;
      };
      if (!res.ok || !Array.isArray(payload.actions)) {
        setErrorMsg(payload.error ?? 'Could not reach SaansSaathi AI right now.');
        return;
      }
      const valid = payload as CopilotResponse;
      setResponse(valid);
      setHistory((prev) => [
        ...prev.slice(-4),
        { role: 'user', text: trimmed.slice(0, 750) },
        { role: 'assistant', text: valid.summary.slice(0, 750) },
      ]);
      setQuestion('');
    } catch {
      setErrorMsg('Network unavailable. Check your connection and retry.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="inline-ai-copilot-heading"
      className="space-y-4 rounded-2xl border-2 border-emerald-200 bg-surface p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-950">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Gemini Tool-Calling Air Copilot · Zero-Hallucination Verifier</span>
          </span>
          <h2 id="inline-ai-copilot-heading" className="mt-2 text-xl font-extrabold text-ink">
            {isHi
              ? 'अपने परिवार की हवा के बारे में सीधा पूछें'
              : `Ask SaansSaathi AI about ${profile.cityLabel} & ${profile.label}`}
          </h2>
          <p className="text-sm text-muted">
            Every answer calls our deterministic physics tools first and audits every number before
            replying.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((qp) => (
          <button
            key={qp.label}
            type="button"
            disabled={loading}
            onClick={() => void submitQuestion(qp.text)}
            className="tap-target rounded-full border border-border bg-canvas px-3.5 py-1.5 text-xs font-bold text-ink transition hover:border-accent hover:bg-emerald-50/60"
          >
            {qp.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex flex-wrap gap-2"
      >
        <label htmlFor="inline-copilot-input" className="sr-only">
          Ask SaansSaathi AI
        </label>
        <input
          id="inline-copilot-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            isHi
              ? 'जैसे: क्या दादाजी शाम 6 बजे टहल सकते हैं?'
              : 'Ask anything — e.g. Can Dadaji walk at 6 PM? Should we run exhaust while cooking?'
          }
          className="tap-target min-w-[220px] flex-1 rounded-xl border border-border bg-canvas px-4 text-sm text-ink"
        />
        <button
          type="submit"
          disabled={loading}
          className="tap-target inline-flex items-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-white hover:bg-[#0A4E45]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? 'Verifying…' : 'Ask AI'}</span>
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm font-medium text-amber-950"
        >
          {errorMsg}
        </div>
      )}

      {response && (
        <div
          className="space-y-3 rounded-2xl border border-border bg-canvas p-4"
          aria-live="polite"
        >
          {response.emergency_alert && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-500 bg-red-50 p-3 text-sm text-red-950"
            >
              <p className="flex items-center gap-2 font-bold">
                <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                {response.emergency_alert.headline}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-950">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {response.usedFallback
                  ? 'Physics Engine Verified'
                  : `Gemini Verified (${response.modelUsed ?? 'gemini-4-hydrogen'})`}
              </span>
              {response.toolsInvoked && response.toolsInvoked.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-[11px] font-semibold text-ink">
                  <Cpu className="h-3 w-3 text-accent" aria-hidden="true" />
                  {response.toolsInvoked.join(' → ')}
                </span>
              )}
              <span className="rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-muted">
                Numeric Grounding ✓
              </span>
            </div>

            <button
              type="button"
              onClick={() => speakText(response.summary, language)}
              className="tap-target inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-bold text-ink hover:border-accent"
            >
              <Volume2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Listen</span>
            </button>
          </div>

          <p className="text-sm font-medium leading-relaxed text-ink">{response.summary}</p>

          {response.actions.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {response.actions.slice(0, 4).map((a, i) => (
                <div key={i} className="rounded-xl border border-border bg-surface p-3 text-xs">
                  <strong className="block font-bold text-ink">{a.title}</strong>
                  <span className="mt-0.5 block text-muted">{a.detail}</span>
                </div>
              ))}
            </div>
          )}

          {response.impact_receipt && (
            <ImpactReceiptCard receipt={response.impact_receipt} defaultOpen={false} />
          )}
        </div>
      )}
    </section>
  );
}
