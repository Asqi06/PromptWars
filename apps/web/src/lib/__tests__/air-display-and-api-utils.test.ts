import { describe, expect, it } from 'vitest';
import type { AirForecast } from '@saanssaathi/schemas';
import {
  buildWhatsAppFamilyBrief,
  computeTomorrowOutlook,
  formatHourAmPm,
  formatProviderBadge,
  getAirStatusMeta,
} from '../air-display';
import { verifyImageBinary } from '../api-utils';

function make48hForecast(tomorrowPm25: number): AirForecast {
  const hourly = Array.from({ length: 48 }, (_, i) => ({
    timestamp: `2026-11-${i < 24 ? '29' : '30'}T${String(i % 24).padStart(2, '0')}:00:00Z`,
    hourOfDay: i % 24,
    pm25: i < 24 ? 160 : i % 24 === 14 ? Math.max(20, tomorrowPm25 - 60) : tomorrowPm25,
    windSpeedKmh: 7,
    boundaryLayerHeightM: 500,
  }));
  return {
    geohash5: 'ttnfu',
    generatedAt: '2026-11-29T00:00:00Z',
    provider: 'open-meteo',
    sourceQuality: 'live',
    hourly,
  };
}

describe('air-display shared utilities', () => {
  it('formats 24h hours accurately across midnight, noon, and wrap-around values', () => {
    expect(formatHourAmPm(0)).toBe('12:00 AM');
    expect(formatHourAmPm(8)).toBe('8:00 AM');
    expect(formatHourAmPm(12)).toBe('12:00 PM');
    expect(formatHourAmPm(15)).toBe('3:00 PM');
    expect(formatHourAmPm(24)).toBe('12:00 AM');
  });

  it('formats provider badges transparently for OpenAQ, Open-Meteo, estimated, and offline', () => {
    expect(formatProviderBadge('open-meteo + openaq', 'live', false)).toBe(
      'Live Open-Meteo + OpenAQ',
    );
    expect(formatProviderBadge('open-meteo', 'live', false)).toBe('Live Open-Meteo');
    expect(formatProviderBadge('estimated', 'estimated', false)).toBe('Estimated Baseline');
    expect(formatProviderBadge('open-meteo', 'live', true)).toBe('Offline Saved Plan');
  });

  it('maps all six PM2.5 severity tiers in English and Hindi', () => {
    expect(getAirStatusMeta(20).severity).toBe('good');
    expect(getAirStatusMeta(50).severity).toBe('satisfactory');
    expect(getAirStatusMeta(80).severity).toBe('moderate');
    expect(getAirStatusMeta(110).severity).toBe('poor');
    expect(getAirStatusMeta(200).severity).toBe('very_poor');
    expect(getAirStatusMeta(320).severity).toBe('severe');
    expect(getAirStatusMeta(320, true).label).toContain('गंभीर');
  });

  it('computes 48h tomorrow outlook and formats WhatsApp family brief', () => {
    const forecast = make48hForecast(210);
    const outlook = computeTomorrowOutlook(forecast, 160);
    expect(outlook).not.toBeNull();
    expect(outlook?.tomorrowPeak).toBe(210);
    expect(outlook?.cleanestHour).toBe(14);
    expect(outlook?.deltaPeak).toBe(50);

    const brief = buildWhatsAppFamilyBrief({
      cityLabel: 'New Delhi',
      outdoorPm25: 185,
      statusLabel: 'Very Poor — Wear N95',
      windowStartHour: 13,
      windowEndHour: 15,
      safestOutdoorHour: 14,
      memberName: 'Aryan',
      baselineDoseUg: 410,
      simulatedDoseUg: 310,
      savedPct: 24,
      tomorrowOutlook: outlook,
    });
    expect(brief).toContain('New Delhi');
    expect(brief).toContain('1:00 PM – 3:00 PM');
    expect(brief).toContain('(-24%)');
    expect(brief).toContain('WHO 2021');
  });

  it('returns null tomorrow outlook when forecast has fewer than 36 hours', () => {
    const shortForecast = {
      ...make48hForecast(100),
      hourly: make48hForecast(100).hourly.slice(0, 24),
    };
    expect(computeTomorrowOutlook(shortForecast, 100)).toBeNull();
  });
});

describe('verifyImageBinary security validator', () => {
  it('accepts valid JPEG, PNG, and WebP magic-byte headers', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0, 0]);
    const webp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'binary');

    expect(verifyImageBinary(jpeg.toString('base64'), 'image/jpeg').valid).toBe(true);
    expect(verifyImageBinary(png.toString('base64'), 'image/png').valid).toBe(true);
    expect(verifyImageBinary(webp.toString('base64'), 'image/webp').valid).toBe(true);
  });

  it('rejects disguised non-image payloads and mismatched MIME headers', () => {
    const fakeScript = Buffer.from('<script>alert(1)</script>').toString('base64');
    expect(verifyImageBinary(fakeScript, 'image/jpeg').valid).toBe(false);
    expect(verifyImageBinary(fakeScript, 'image/png').valid).toBe(false);
    expect(verifyImageBinary(fakeScript, 'image/webp').valid).toBe(false);
    expect(verifyImageBinary('not-valid-base64!!!', 'image/png').valid).toBe(false);
  });
});
