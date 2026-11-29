'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Flower2,
  Hammer,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { AirForecast, RoomProfile } from '@saanssaathi/schemas';
import { PURIFIERS, diagnoseRoom } from '@saanssaathi/engine';
import { useAppContext } from './AccessibilityProvider';
import { AccessibleChart } from './AccessibleChart';
import { ImpactReceiptCard } from './ImpactReceiptCard';

export function RoomDoctorWorkbench({ forecast }: { forecast: AirForecast }) {
  const { room, setRoom } = useAppContext();
  const [scanNotes, setScanNotes] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);

  const diagnosis = useMemo(() => diagnoseRoom(room, forecast), [room, forecast]);

  const chartData = useMemo(
    () =>
      diagnosis.simulation.hourlyIndoorPm25.map((inPm, idx) => ({
        label: `${String(idx % 24).padStart(2, '0')}:00`,
        outdoor: diagnosis.simulation.hourlyOutdoorPm25[idx] ?? 0,
        currentIndoor: inPm,
        upgradedIndoor: diagnosis.withRecommendedPurifierCurve[idx] ?? 0,
      })),
    [diagnosis],
  );

  function updateRoom(patch: Partial<RoomProfile>) {
    setRoom({ ...room, ...patch });
  }

  function handlePurifierChange(purifierId: string) {
    const found = PURIFIERS.models.find((m) => m.id === purifierId);
    updateRoom({ purifierId, cadrM3h: found?.cadrM3h ?? 0 });
  }

  async function compressImageToBase64(
    file: File,
  ): Promise<{ base64: string; mimeType: 'image/jpeg' }> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
    // Resize large phone photos client-side (< 1024px) via canvas so uploads stay fast and < 800 KB
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Decode failed'));
        el.src = dataUrl;
      });
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        return { base64: compressed.split(',')[1] ?? '', mimeType: 'image/jpeg' };
      }
    } catch {
      // Fall back to original bytes if canvas is unavailable
    }
    return {
      base64: dataUrl.includes(',') ? (dataUrl.split(',')[1] ?? '') : dataUrl,
      mimeType: 'image/jpeg',
    };
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      const res = await fetch('/api/room/scan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        detected?: Partial<RoomProfile>;
        notes?: string[];
        source?: 'gemini_vision' | 'fallback';
        error?: string;
      };
      if (!res.ok) {
        setScanNotes([
          payload.error || 'Could not scan image right now — adjust Room Doctor controls below.',
        ]);
        return;
      }
      if (payload.detected && Object.keys(payload.detected).length > 0) {
        updateRoom(payload.detected);
      }
      setScanNotes(payload.notes ?? ['Photo scan complete — please review inputs below.']);
    } catch {
      setScanNotes(['Could not process image — adjust Room Doctor controls directly below.']);
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-label="Room Doctor Inputs"
          className="space-y-4 rounded-2xl border border-border bg-surface p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink">Your Room Setup</h2>
            <label className="tap-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-accent bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100">
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{scanning ? 'Scanning…' : 'Photo Room Scan'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
          </div>

          {scanNotes.length > 0 && (
            <div
              role="status"
              className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3 text-xs text-emerald-950"
            >
              <p className="font-semibold">Photo Room Scan Observations (verify below):</p>
              <ul className="mt-1 list-disc pl-4">
                {scanNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-ink">How big is your room?</span>
              <span className="text-xs font-semibold text-muted">
                {room.areaM2} m² (~{Math.round(room.areaM2 * 10.764)} sq ft)
              </span>
            </div>
            <div className="mb-3 grid grid-cols-3 gap-2">
              {[
                { label: 'Small Bedroom', area: 12 },
                { label: 'Medium Room', area: 20 },
                { label: 'Large Hall', area: 38 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateRoom({ areaM2: preset.area })}
                  className={`tap-target rounded-xl border px-2 py-2 text-xs font-bold transition ${
                    Math.abs(room.areaM2 - preset.area) <= 2
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-canvas text-ink hover:border-accent'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <label htmlFor="room-area" className="block text-xs font-semibold text-muted">
              Room Floor Area (m²) — fine-tune if needed
            </label>
            <input
              id="room-area"
              type="range"
              min={8}
              max={80}
              step={1}
              value={room.areaM2}
              onChange={(e) => updateRoom({ areaM2: Number(e.target.value) })}
              className="mt-1.5 h-3 w-full accent-accent"
            />
          </div>

          <div>
            <label htmlFor="purifier-model" className="block text-xs font-semibold text-ink">
              Air Purifier Model (CADR)
            </label>
            <select
              id="purifier-model"
              value={room.purifierId}
              onChange={(e) => handlePurifierChange(e.target.value)}
              className="tap-target mt-1 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink"
            >
              {PURIFIERS.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.cadrM3h} m³/h)
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="room-leakiness" className="block text-xs font-semibold text-ink">
                Window & Door Seal
              </label>
              <select
                id="room-leakiness"
                value={room.leakiness}
                onChange={(e) =>
                  updateRoom({ leakiness: e.target.value as RoomProfile['leakiness'] })
                }
                className="tap-target mt-1 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink"
              >
                <option value="tight">Tight (uPVC / weatherstrip)</option>
                <option value="average">Average Indian flat</option>
                <option value="leaky">Leaky (gaps / old frames)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cooking-fuel" className="block text-xs font-semibold text-ink">
                Cooking Fuel
              </label>
              <select
                id="cooking-fuel"
                value={room.cookingFuel}
                onChange={(e) =>
                  updateRoom({ cookingFuel: e.target.value as RoomProfile['cookingFuel'] })
                }
                className="tap-target mt-1 w-full rounded-xl border border-border bg-canvas px-3 text-sm text-ink"
              >
                <option value="induction">Electric / Induction</option>
                <option value="lpg">LPG Gas Stove</option>
                <option value="biomass">Biomass / Wood Chulha</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-1 text-sm">
            <label className="tap-target flex cursor-pointer items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2">
              <span>Kitchen Exhaust Fan / Chimney ON</span>
              <input
                type="checkbox"
                checked={room.hasExhaustFan}
                onChange={(e) => updateRoom({ hasExhaustFan: e.target.checked })}
                className="h-5 w-5 accent-accent"
              />
            </label>
            <label className="tap-target flex cursor-pointer items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2">
              <span>Agarbatti / Dhoop / Mosquito Coil Used</span>
              <input
                type="checkbox"
                checked={room.usesIncenseOrCoil}
                onChange={(e) => updateRoom({ usesIncenseOrCoil: e.target.checked })}
                className="h-5 w-5 accent-accent"
              />
            </label>
          </div>
        </section>

        <section className="space-y-4 lg:col-span-7" aria-label="Live Indoor Mass-Balance Output">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
              diagnosis.simulation.isPurifierAdequate
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-orange-300 bg-orange-50 text-orange-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {diagnosis.simulation.isPurifierAdequate ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-orange-700"
                  aria-hidden="true"
                />
              )}
              <div>
                <h3 className="font-bold">
                  {diagnosis.simulation.isPurifierAdequate
                    ? 'Purifier Adequately Sized for This Room'
                    : 'Purifier Undersized (or Missing) for This Room'}
                </h3>
                <p className="text-xs">
                  Current CADR: <strong>{room.cadrM3h} m³/h</strong> (
                  {diagnosis.simulation.cleanAirChangesPerHour} ACH) · Recommended for{' '}
                  {diagnosis.simulation.roomVolumeM3} m³:{' '}
                  <strong>{diagnosis.simulation.recommendedCadrM3h} m³/h</strong> (4.8 ACH).
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <div className="font-bold text-base">{diagnosis.simulation.meanPm25} µg/m³</div>
              <div>24h indoor mean (peak {diagnosis.simulation.peakPm25})</div>
            </div>
          </div>

          <AccessibleChart
            title="Live Indoor Single-Zone Mass-Balance Curve (dC_in/dt)"
            summary={`Current indoor mean ${diagnosis.simulation.meanPm25} µg/m³ vs ${diagnosis.simulation.recommendedCadrM3h} m³/h target filtration curve.`}
            data={chartData}
            series={[
              {
                key: 'outdoor',
                label: 'Outdoor PM2.5 (µg/m³)',
                color: '#C2410C',
                strokeDasharray: '4 4',
              },
              { key: 'currentIndoor', label: 'Your Room Today (µg/m³)', color: '#991B1B' },
              { key: 'upgradedIndoor', label: 'With Right CADR + Exhaust', color: '#0F6B5E' },
            ]}
          />

          <ImpactReceiptCard receipt={diagnosis.receipt} defaultOpen={true} />
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-border bg-surface p-5">
          <h3 className="flex items-center gap-2 font-bold text-ink">
            <Hammer className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>DIY Corsi-Rosenthal Box</span>
          </h3>
          <p className="mt-1 text-xs text-muted">
            No expensive purifier? Build a proven high-CADR cleaner for{' '}
            <strong>
              ₹{diagnosis.diyCorsiRosenthal.costInrRange[0]}–₹
              {diagnosis.diyCorsiRosenthal.costInrRange[1]}
            </strong>
            .
          </p>
          <div className="mt-3 rounded-xl bg-canvas p-3 text-xs">
            <p className="font-semibold text-accent">
              Est. CADR: ~{diagnosis.diyCorsiRosenthal.cadrM3hDefault} m³/h (
              {diagnosis.diyCorsiRosenthal.cadrM3hRange[0]}–
              {diagnosis.diyCorsiRosenthal.cadrM3hRange[1]})
            </p>
            <p className="mt-1 text-ink">
              Lowers your room mean to{' '}
              <strong>~{diagnosis.diyCorsiRosenthal.estimatedIndoorMeanPm25} µg/m³</strong>
            </p>
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-ink">
            {diagnosis.diyCorsiRosenthal.materials.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => handlePurifierChange('diy_cr_box')}
            className="tap-target mt-3 w-full rounded-xl border border-accent bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100"
          >
            Simulate DIY CR Box in Chart Above
          </button>
        </article>

        <article className="rounded-2xl border border-border bg-surface p-5">
          <h3 className="flex items-center gap-2 font-bold text-ink">
            <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>Cooking & Smoke Spike Hacks</span>
          </h3>
          <ul className="mt-3 list-disc space-y-2 pl-4 text-xs text-ink">
            {diagnosis.cookingHacks.map((hack, i) => (
              <li key={i}>{hack}</li>
            ))}
          </ul>

          <h4 className="mt-4 flex items-center gap-1.5 text-sm font-bold text-ink">
            <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>N95 & Child Mask Fit Guide</span>
          </h4>
          <ul className="mt-2 space-y-2 text-xs">
            {diagnosis.maskGuide.map((item, i) => (
              <li key={i} className="rounded-lg bg-canvas p-2.5">
                <span className="font-semibold text-ink">{item.audience}:</span>{' '}
                <span className="text-muted">{item.recommendation}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-2xl border border-amber-300 bg-amber-50/50 p-5">
          <h3 className="flex items-center gap-2 font-bold text-ink">
            <Flower2 className="h-5 w-5 text-amber-800" aria-hidden="true" />
            <span>Myth-Buster: Indoor Plants vs Smog</span>
          </h3>
          <p className="mt-2 text-2xl font-bold text-amber-950">
            ~{diagnosis.plantMythBuster.plantsNeededForEquivalentCadr.toLocaleString('en-IN')}{' '}
            potted plants
          </p>
          <p className="mt-2 text-xs text-ink">{diagnosis.plantMythBuster.explanation}</p>
          <p className="mt-3 text-[11px] text-muted">
            Plants are great for mood, not for filtering winter PM2.5 smog. Source:{' '}
            <a
              href={diagnosis.plantMythBuster.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-accent underline"
            >
              {diagnosis.plantMythBuster.source}
            </a>
          </p>
        </article>
      </div>
    </div>
  );
}
