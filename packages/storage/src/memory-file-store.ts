import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  CircleStatsSchema,
  type CircleContribution,
  type CircleStats,
  type MohallaCircle,
} from '@saanssaathi/schemas';
import type { CircleStore } from './types.js';

const MIN_K_ANONYMITY = 5;

interface StoredCircleRecord {
  circle: MohallaCircle;
  contributions: Record<string, CircleContribution>;
}

function makeCode(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `SS${Math.abs(hash).toString(36).toUpperCase().slice(0, 6).padEnd(6, '7')}`;
}

function aggregateCircle(record: StoredCircleRecord): CircleStats {
  const entries = Object.values(record.contributions);
  const memberCount = entries.length;
  if (memberCount < MIN_K_ANONYMITY) {
    return CircleStatsSchema.parse({
      circleId: record.circle.circleId,
      name: record.circle.name,
      type: record.circle.type,
      geohash5: record.circle.geohash5,
      inviteCode: record.circle.inviteCode,
      memberCount,
      minRequired: 5,
      suppressed: true,
      aggregates: null,
    });
  }

  let totalPm25 = 0;
  let totalNox = 0;
  let totalCo2e = 0;
  let totalChildPct = 0;
  for (const c of entries) {
    totalPm25 += c.pm25GramsAvoided;
    totalNox += c.noxGramsAvoided;
    totalCo2e += c.co2eGramsAvoided;
    totalChildPct += c.childrenDoseSavedPercent;
  }

  return CircleStatsSchema.parse({
    circleId: record.circle.circleId,
    name: record.circle.name,
    type: record.circle.type,
    geohash5: record.circle.geohash5,
    inviteCode: record.circle.inviteCode,
    memberCount,
    minRequired: 5,
    suppressed: false,
    aggregates: {
      totalPm25GramsAvoided: Number(totalPm25.toFixed(1)),
      totalNoxGramsAvoided: Number(totalNox.toFixed(1)),
      totalCo2eGramsAvoided: Number(totalCo2e.toFixed(0)),
      childrenDoseSavedPercentAvg: Number((totalChildPct / memberCount).toFixed(1)),
    },
  });
}

function buildDemoSeed(): Record<string, StoredCircleRecord> {
  const mkMembers = (
    prefix: string,
    count: number,
    pm: number,
    nox: number,
    co2: number,
    pct: number,
  ): Record<string, CircleContribution> => {
    const out: Record<string, CircleContribution> = {};
    for (let i = 1; i <= count; i++) {
      out[`${prefix}-${i}`] = {
        anonymousMemberId: `${prefix}-${i}`,
        pm25GramsAvoided: pm,
        noxGramsAvoided: nox,
        co2eGramsAvoided: co2,
        childrenDoseSavedPercent: pct,
        updatedAt: '2026-11-26T08:00:00Z',
      };
    }
    return out;
  };

  return {
    'mayur-vihar-rwa': {
      circle: {
        circleId: 'mayur-vihar-rwa',
        name: 'Mayur Vihar Phase 1 RWA',
        type: 'society',
        geohash5: 'ttnfu',
        inviteCode: 'SSMVPH1',
        createdAt: '2026-11-20T08:00:00Z',
      },
      contributions: mkMembers('mv-fam', 18, 44.5, 14.2, 8200, 29),
    },
    'indirapuram-school': {
      circle: {
        circleId: 'indirapuram-school',
        name: 'Indirapuram Public School Circle',
        type: 'school',
        geohash5: 'ttng5',
        inviteCode: 'SSIPS26',
        createdAt: '2026-11-21T08:00:00Z',
      },
      contributions: mkMembers('ips-fam', 12, 22.0, 9.5, 4900, 34),
    },
    'gomti-nagar-new': {
      circle: {
        circleId: 'gomti-nagar-new',
        name: 'Gomti Nagar Block C (New)',
        type: 'mohalla',
        geohash5: 'tu9v5',
        inviteCode: 'SSGNC03',
        createdAt: '2026-11-25T08:00:00Z',
      },
      // Intentionally < 5 members to demonstrate live k-anonymity protection!
      contributions: mkMembers('gn-fam', 3, 18.0, 6.0, 3200, 22),
    },
  };
}

export function createMemoryFileCircleStore(opts?: {
  filePath?: string;
  seedDemoCircles?: boolean;
}): CircleStore {
  let state: Record<string, StoredCircleRecord> =
    opts?.seedDemoCircles === false ? {} : buildDemoSeed();

  if (opts?.filePath) {
    try {
      const raw = readFileSync(opts.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, StoredCircleRecord>;
      if (parsed && typeof parsed === 'object') {
        state = { ...state, ...parsed };
      }
    } catch {
      // First run — file doesn't exist yet
    }
  }

  function persist(): void {
    if (!opts?.filePath) return;
    try {
      mkdirSync(dirname(opts.filePath), { recursive: true });
      writeFileSync(opts.filePath, JSON.stringify(state, null, 2), 'utf-8');
    } catch {
      // Read-only filesystem fallback — keep in-memory state cleanly
    }
  }

  return {
    async createCircle(input) {
      const slug = input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const circleId = `${slug || 'circle'}-${Date.now().toString(36).slice(-4)}`;
      const circle: MohallaCircle = {
        circleId,
        name: input.name.trim(),
        type: input.type,
        geohash5: input.geohash5.toLowerCase(),
        inviteCode: makeCode(circleId),
        createdAt: new Date().toISOString(),
      };
      state[circleId] = { circle, contributions: {} };
      persist();
      return circle;
    },

    async joinAndContribute(circleId, contribution) {
      const record = state[circleId];
      if (!record) {
        throw new Error(`Circle not found: ${circleId}`);
      }
      record.contributions[contribution.anonymousMemberId] = contribution;
      persist();
      return aggregateCircle(record);
    },

    async getCircleStats(circleId) {
      const record = state[circleId];
      return record ? aggregateCircle(record) : null;
    },

    async findByInviteCode(inviteCode) {
      const normalized = inviteCode.trim().toUpperCase();
      const match = Object.values(state).find(
        (r) => r.circle.inviteCode.toUpperCase() === normalized,
      );
      return match ? aggregateCircle(match) : null;
    },

    async listPublicCircles(geohash5) {
      const list = Object.values(state).map(aggregateCircle);
      if (!geohash5) return list;
      const prefix = geohash5.toLowerCase().slice(0, 3);
      const local = list.filter((c) => c.geohash5.startsWith(prefix));
      return local.length > 0 ? local : list;
    },

    async deleteParticipantData(anonymousMemberId) {
      let deletedCount = 0;
      for (const record of Object.values(state)) {
        if (record.contributions[anonymousMemberId]) {
          delete record.contributions[anonymousMemberId];
          deletedCount++;
        }
      }
      if (deletedCount > 0) persist();
      return { deletedCount };
    },
  };
}
