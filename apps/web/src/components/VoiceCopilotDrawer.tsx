'use client';

import React, { useRef, useState } from 'react';
import { Mic, MicOff, Send, ShieldAlert, Volume2, X } from 'lucide-react';
import type { CopilotResponse } from '@saanssaathi/schemas';
import {
  isSpeechRecognitionSupported,
  speakText,
  startSpeechRecognition,
} from '@/lib/voice';
import { useAppContext } from './AccessibilityProvider';
import { ImpactReceiptCard } from './ImpactReceiptCard';

const SAMPLE_PROMPTS = [
  { label: 'School walk time (EN)', text: 'When should Aryan walk to school tomorrow?' },
  { label: 'खिड़की कब खोलें? (HI)', text: 'आज खिड़की खोलने का सबसे सही समय क्या है?' },
  { label: 'Car vs Metro honesty', text: 'Should I switch from car to metro — how does it affect my dose vs the city?' },
  { label: 'Red-flag test (HI)', text: 'दादाजी को सीने में दर्द और सांस फूल रही है' },
];

export function VoiceCopilotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, room, language } = useAppContext();
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [response, setResponse] = useState<CopilotResponse | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  if (!open) return null;

  async function askCopilot(questionText: string) {
    const trimmed = questionText.trim();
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
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Partial<CopilotResponse> & {
        error?: string;
      };
      if (!res.ok || !Array.isArray(payload.actions)) {
        setResponse(null);
        setErrorMsg(
          payload.error ||
            (res.status === 429
              ? 'Too many requests. Please wait a few seconds and try again.'
              : 'Could not get an answer right now. Please try again.'),
        );
        return;
      }
      const validResponse = payload as CopilotResponse;
      setResponse(validResponse);
      if (validResponse.summary) {
        speakText(validResponse.summary, language);
      }
    } catch {
      setResponse(null);
      setErrorMsg('Network unavailable. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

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
            <h2 id="voice-copilot-title" className="text-lg font-bold text-ink">
              SaansSaathi Voice & Text Copilot
            </h2>
            <p className="text-xs text-muted">
              Free Web Speech API + Gemini tool-calling with strict numeric validator
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close copilot drawer"
            className="tap-target inline-flex items-center justify-center rounded-lg border border-border text-ink"
          >
            <X className="h-5 w-5" />
          </button>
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

          <div aria-live="polite" className="space-y-3">
            {loading && (
              <div className="rounded-xl border border-border bg-canvas p-4 text-sm text-muted">
                Running Exposure Engine tools & verifying numbers…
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

            {response && !loading && (
              <div className="space-y-3">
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
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-accent">
                      {response.usedFallback
                        ? 'Deterministic Engine Mode (Zero-Hallucination Fallback)'
                        : 'Gemini Verified Tool Output'}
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
                  <ImpactReceiptCard receipt={response.impact_receipt} defaultOpen={true} />
                )}
              </div>
            )}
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
