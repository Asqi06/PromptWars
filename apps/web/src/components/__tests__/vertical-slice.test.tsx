import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BreathRing } from '../BreathRing.js';
import { ImpactReceiptCard } from '../ImpactReceiptCard.js';
import { AccessibleChart } from '../AccessibleChart.js';

describe('Task 7 Vertical Slice Components', () => {
  it('BreathRing is colour-blind safe (icon + text) and labels cigarette analogy explicitly', () => {
    render(
      <BreathRing
        name="Aryan"
        ageGroup="child"
        budgetTier="high_risk"
        whoPercentP50={285}
        doseRange={{ p10: 210, p50: 260, p90: 315 }}
        whoBudgetUg={91}
        status="high"
        equivalent24hPm25={66}
        showCigaretteAnalogy={true}
      />,
    );
    expect(screen.getByText('Aryan')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText(/285%/)).toBeInTheDocument();
    expect(screen.getByText(/not a medical claim/i)).toBeInTheDocument();
  });

  it('ImpactReceiptCard expands to reveal p10-p90 range, assumptions, confidence, sources, and disclaimer', () => {
    render(
      <ImpactReceiptCard
        receipt={{
          id: 'rec-1',
          whatChanged: 'Shift school walk to 12:00 with fitted N95',
          impactHeadline: "Aryan's dose drops ~31% (range 22–38%)",
          deltaPercent: { p10: 22, p50: 31, p90: 38 },
          deltaDoseUg: { p10: 42, p50: 58, p90: 74 },
          assumptions: ['EPA child moderate VR = 1.15 m³/h', 'Fitted N95 η = 88–97%'],
          confidence: 'High',
          sources: [{ label: 'WHO AQG 2021', url: 'https://www.who.int/' }],
          disclaimer: 'Modelled estimate, not medical advice.',
        }}
      />,
    );

    const toggleBtn = screen.getByRole('button', {
      name: /Impact Receipt|Receipt|How calculated/i,
    });
    fireEvent.click(toggleBtn);

    expect(screen.getByText(/22% – 38%/)).toBeInTheDocument();
    expect(screen.getByText(/EPA child moderate VR/)).toBeInTheDocument();
    expect(screen.getByText(/Confidence: High/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /WHO AQG 2021/i })).toHaveAttribute(
      'href',
      'https://www.who.int/',
    );
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
  });

  it('AccessibleChart toggles cleanly to an accessible HTML data table', () => {
    render(
      <AccessibleChart
        title="Hourly PM2.5 Forecast"
        summary="Morning peak 340 ug/m3, afternoon dip 150 ug/m3."
        data={[
          { label: '08:00', outdoor: 340, indoor: 210 },
          { label: '14:00', outdoor: 150, indoor: 95 },
        ]}
        series={[
          { key: 'outdoor', label: 'Outdoor PM2.5 (µg/m³)', color: '#C2410C' },
          { key: 'indoor', label: 'Indoor PM2.5 (µg/m³)', color: '#0F6B5E' },
        ]}
      />,
    );

    const btn = screen.getByRole('button', { name: /Show Data Table/i });
    fireEvent.click(btn);

    const table = screen.getByRole('table');
    expect(table).toBeInTheDocument();
    expect(screen.getByText('340')).toBeInTheDocument();
    expect(screen.getByText('95')).toBeInTheDocument();
  });
});
