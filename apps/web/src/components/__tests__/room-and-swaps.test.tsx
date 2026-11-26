import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { AirForecast, SwapOption } from '@saanssaathi/schemas';
import { AccessibilityProvider } from '../AccessibilityProvider.js';
import { RoomDoctorWorkbench } from '../RoomDoctorWorkbench.js';
import { TwoLedgerSwapCard } from '../TwoLedgerSwapCard.js';

const sampleForecast: AirForecast = {
  geohash5: 'ttnfu',
  generatedAt: '2026-11-26T00:00:00Z',
  provider: 'test',
  sourceQuality: 'live',
  hourly: Array.from({ length: 24 }, (_, h) => ({
    timestamp: `2026-11-26T${String(h).padStart(2, '0')}:00:00Z`,
    hourOfDay: h,
    pm25: h >= 12 && h <= 16 ? 140 : 320,
    windSpeedKmh: 6,
    boundaryLayerHeightM: 400,
  })),
};

describe('Task 8: Room Doctor & Two-Ledger Swaps', () => {
  it('RoomDoctorWorkbench updates CADR adequacy live when room area increases and shows plant myth-buster', () => {
    render(
      <AccessibilityProvider>
        <RoomDoctorWorkbench forecast={sampleForecast} />
      </AccessibilityProvider>,
    );

    const areaInput = screen.getByLabelText(/Room Floor Area/i);
    fireEvent.change(areaInput, { target: { value: '50' } });

    expect(screen.getByText(/Undersized/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /DIY Corsi-Rosenthal Box/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/potted plants/i).length).toBeGreaterThanOrEqual(1);
  });

  it('TwoLedgerSwapCard renders Mera Dose, Shehar ka Kharcha, and honesty callout', () => {
    const swap: SwapOption = {
      id: 'car_to_metro',
      category: 'transport',
      title: 'Switch 12 km car commute to Metro',
      titleHi: 'कार की जगह मेट्रो लें',
      personalLedger: {
        doseDeltaUg: { p10: 1, p50: 2, p90: 4 },
        doseDeltaPercent: { p10: 1, p50: 2, p90: 3 },
        meaningfulPersonalBenefit: false,
      },
      cityLedger: {
        pm25GramsAvoidedPerDay: 0.48,
        noxGramsAvoidedPerDay: 4.2,
        co2eGramsAvoidedPerDay: 2160,
      },
      honestyNote: 'Minimal personal dose reduction vs AC car, but big city benefit.',
      honestyNoteHi: 'शहर के लिए बड़ा फायदा।',
      receipt: {
        id: 'r-metro',
        whatChanged: 'Car to Metro',
        impactHeadline: 'City saves 2160g CO2e/day',
        deltaPercent: { p10: 1, p50: 2, p90: 3 },
        deltaDoseUg: { p10: 1, p50: 2, p90: 4 },
        assumptions: ['ARAI factor'],
        confidence: 'Medium',
        sources: [{ label: 'CPCB', url: 'https://cpcb.nic.in/' }],
        disclaimer: 'Not medical advice.',
      },
    };

    render(<TwoLedgerSwapCard swap={swap} language="en" />);
    expect(screen.getByText(/Mera Dose/i)).toBeInTheDocument();
    expect(screen.getByText(/Shehar ka Kharcha/i)).toBeInTheDocument();
    expect(screen.getByText(/Minimal personal dose reduction/i)).toBeInTheDocument();
  });
});
