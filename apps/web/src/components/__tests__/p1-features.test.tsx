import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CircleCard } from '../CircleCard.js';
import { SchoolDecisionPanel } from '../SchoolDecisionPanel.js';

describe('Task 10: P1 Mohalla Circles (k >= 5) & School Air Mode', () => {
  it('CircleCard locks aggregate metrics when memberCount < 5 for k-anonymity (Review Focus #4)', () => {
    render(
      <CircleCard
        circle={{
          circleId: 'c-small',
          name: 'Gomti Nagar Block C',
          type: 'mohalla',
          geohash5: 'tu9v5',
          inviteCode: 'SSGNC03',
          memberCount: 3,
          minRequired: 5,
          suppressed: true,
          aggregates: null,
        }}
      />,
    );
    expect(screen.getByText(/3 \/ 5 families/i)).toBeInTheDocument();
    expect(screen.getByText(/privacy/i)).toBeInTheDocument();
  });

  it('CircleCard displays combined anonymous impact when memberCount >= 5 with zero individual leaderboard', () => {
    render(
      <CircleCard
        circle={{
          circleId: 'c-big',
          name: 'Mayur Vihar Phase 1 RWA',
          type: 'society',
          geohash5: 'ttnfu',
          inviteCode: 'SSMVPH1',
          memberCount: 18,
          minRequired: 5,
          suppressed: false,
          aggregates: {
            totalPm25GramsAvoided: 801,
            totalNoxGramsAvoided: 255.6,
            totalCo2eGramsAvoided: 147600,
            childrenDoseSavedPercentAvg: 29,
          },
        }}
      />,
    );
    expect(screen.getByText(/801 g PM2\.5/i)).toBeInTheDocument();
    expect(screen.getByText(/29%/)).toBeInTheDocument();
    expect(screen.queryByText(/leaderboard/i)).toBeNull();
  });

  it('SchoolDecisionPanel renders NO_GO status and bilingual EN + HI parent notices', () => {
    render(
      <SchoolDecisionPanel
        decision={{
          status: 'NO_GO',
          headline: 'NO-GO for outdoor sports & assembly — move indoor',
          peakSchoolHoursPm25: 290,
          meanSchoolHoursPm25: 240,
          guidance: ['Move morning assembly strictly indoor.'],
          parentNoticeEn: 'All outdoor sports are shifted indoor today.',
          parentNoticeHi: 'आज सभी खेल इनडोर रखे गए हैं।',
          receipt: {
            id: 'r-school',
            whatChanged: 'Move sports indoor',
            impactHeadline: 'Cuts school-hour PM2.5 dose ~42%',
            deltaPercent: { p10: 32, p50: 42, p90: 52 },
            deltaDoseUg: { p10: 96, p50: 144, p90: 204 },
            assumptions: ['EPA child vigorous VR 1.95 m3/h'],
            confidence: 'High',
            sources: [{ label: 'WHO AQG 2021', url: 'https://www.who.int/' }],
            disclaimer: 'Not medical advice.',
          },
        }}
      />,
    );
    expect(screen.getByText('NO-GO')).toBeInTheDocument();
    expect(screen.getByText(/All outdoor sports are shifted indoor/i)).toBeInTheDocument();
    expect(screen.getByText(/आज सभी खेल इनडोर/i)).toBeInTheDocument();
  });
});
