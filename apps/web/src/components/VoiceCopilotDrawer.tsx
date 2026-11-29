'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { CopilotResponse } from '@saanssaathi/schemas';
import { isSpeechRecognitionSupported, speakText, startSpeechRecognition } from '@/lib/voice';
import { useAppContext } from './AccessibilityProvider';
import { ImpactReceiptCard } from './ImpactReceiptCard';

const SAMPLE_PROMPTS = [
  { label: 'School walk time (EN)', text: 'When should Aryan walk to school tomorrow?' },
  { label: 'खिड़की कब खोलें? (HI)', text: 'आज खिड़की खोलने का सबसे सही समय क्या है?' },
  {
    label: 'Car vs Metro honesty',
    text: 'Should I switch from car to metro — how does it affect my dose vs the city?',
  },
  { label: 'Red-flag test (HI)', text: 'दादाजी को सीने में दर्द और सांस फूल रही है' },
];

interface ChatTurn {
  id: string;
  question: string;
  response: CopilotResponse;
}

export function VoiceCopilotDrawer({
  open,
  onClose,
  initialPrompt,
}: {
  open: boolean;
  onClose: () => void;
  initialPrompt?: string | null;
}) {
  const { profile, room, language } = useAppContext();
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const stopRef = useRef<(() => void) | null>(null);
  const consumedPromptRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const turnsRef = useRef<ChatTurn[]>([]);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  const askCopilot = useCallback(
    async (questionText: string) => {
      const trimmed = questionText.trim();
      if (!trimmed) return;
      setLoading(true);
      setErrorMsg(null);

      const history = turnsRef.current.slice(-3).flatMap((t) => [
        { role: 'user' as const, text: t.question.slice(0, 750) },
        { role: 'assistant' as const, text: t.response.summary.slice(0, 750) },
      ]);

      try {
        const res = await fetch('/api/copilot', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            language,
            profile,
            room,
            history,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as Partial<CopilotResponse> & {
          error?: string;
        };
        if (!res.ok || !Array.isArray(payload.actions)) {
          setErrorMsg(
            payload.error ||
              (res.status === 429
                ? 'Too many requests. Please wait a few seconds and try again.'
                : 'Could not get an answer right now. Please try again.'),
          );
          return;
        }
        const validResponse = payload as CopilotResponse;
        setTurns((prev) => [
          ...prev,
          { id: `${Date.now()}-${prev.length}`, question: trimmed, response: validResponse },
        ]);
        setInput('');
        if (validResponse.summary) {
          speakText(validResponse.summary, language);
        }
      } catch {
        setErrorMsg('Network unavailable. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    },
    [language, profile, room],
  );

  useEffect(() => {
    if (open && initialPrompt && initialPrompt !== consumedPromptRef.current) {
      consumedPromptRef.current = initialPrompt;
      setInput(initialPrompt);
      void askCopilot(initialPrompt);
    }
  }, [open, initialPrompt, askCopilot]);

  useEffect(() => {
    if (turns.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [turns.length, loading]);

  if (!open) return null;

  function handleMicToggle() {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) return;
    setListening(true);
    stopRef.current = startSpeechRecognition(
      language,
      (transcript) => {
        setInput(transcript);
        void askCopilot(transcript);
      },
      () => setListening(false),
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-copilot-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2
              id="voice-copilot-title"
              className="flex items-center gap-2 text-lg font-bold text-ink"
            >
              <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
              <span>SaansSaathi Voice &amp; Text Copilot</span>
            </h2>
            <p className="text-xs text-muted">
              Multi-turn Gemini tool-calling + deterministic numeric grounding verifier
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTurns([]);
                  setErrorMsg(null);
                }}
                aria-label="Clear conversation"
                className="tap-target inline-flex items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-semibold text-muted hover:border-accent hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close copilot drawer"
              className="tap-target inline-flex items-center justify-center rounded-lg border border-border text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setInput(p.text);
                  void askCopilot(p.text);
                }}
                className="tap-target rounded-full border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-accent"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div aria-live="polite" className="space-y-4">
            {turns.map((turn, idx) => {
              const { response } = turn;
              return (
                <div key={turn.id} className="space-y-2.5">
                  <div className="ml-8 rounded-2xl rounded-tr-sm bg-ink px-4 py-2.5 text-sm font-medium text-white">
                    {turn.question}
                  </div>

                  {response.emergency_alert && (
                    <div
                      role="alert"
                      className="rounded-xl border-2 border-red-500 bg-red-50 p-4 text-sm text-red-950"
                    >
                      <p className="flex items-center gap-2 font-bold">
                        <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                        {response.emergency_alert.headline}
                      </p>
                      <p className="mt-1 text-xs font-semibold">
                        Emergency: {response.emergency_alert.emergencyContacts.join(' · ')}
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl border border-border bg-canvas p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-accent">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {response.usedFallback
                          ? 'Deterministic Physics Engine (Zero-Hallucination Mode)'
                          : `Gemini Verified (${response.modelUsed ?? 'gemini-4-hydrogen'})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(response.summary, language)}
                        aria-label="Read answer aloud"
                        className="tap-target inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-ink"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </button>
                    </div>

                    {/* Live Tool-Call & Grounding Audit Trace */}
                    <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {response.toolsInvoked && response.toolsInvoked.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono font-semibold text-emerald-950">
                          <Cpu className="h-3 w-3" aria-hidden="true" />
                          Tools: {response.toolsInvoked.join(' → ')}
                        </span>
                      )}
                      {response.groundingVerified !== false && (
                        <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-semibold text-ink">
                          Numeric Verifier ✓ Grounded
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-ink">{response.summary}</p>
                    {response.actions.length > 0 && (
                      <ul className="mt-3 space-y-2 text-xs">
                        {response.actions.map((a, i) => (
                          <li key={i} className="rounded-lg border border-border bg-surface p-2.5">
                            <strong className="block text-ink">{a.title}</strong>
                            <span className="text-muted">{a.detail}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {response.impact_receipt && (
                    <ImpactReceiptCard
                      receipt={response.impact_receipt}
                      defaultOpen={idx === turns.length - 1}
                    />
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="rounded-xl border border-border bg-canvas p-4 text-sm text-muted">
                Calling read-only Exposure Engine tools &amp; verifying Gemini output…
              </div>
            )}

            {errorMsg && !loading && (
              <div
                role="alert"
                className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm font-medium text-amber-950"
              >
                {errorMsg}
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askCopilot(input);
          }}
          className="border-t border-border bg-canvas p-4"
        >
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleMicToggle}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              className={`tap-target inline-flex items-center justify-center rounded-xl border px-3.5 ${
                listening
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-accent bg-surface text-accent hover:bg-emerald-50'
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in Hindi, English, Gujarati, Bengali, Punjabi, Urdu..."
              className="tap-target flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm text-ink"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Send question"
              className="tap-target inline-flex items-center justify-center rounded-xl bg-accent px-4 text-white hover:bg-[#0A4E45]"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
