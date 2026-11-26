import type {
  CircleContribution,
  CircleStats,
  MohallaCircle,
} from '@saanssaathi/schemas';

export interface CircleStore {
  createCircle(input: {
    name: string;
    geohash5: string;
    type: 'society' | 'school' | 'mohalla';
  }): Promise<MohallaCircle>;
  joinAndContribute(circleId: string, contribution: CircleContribution): Promise<CircleStats>;
  getCircleStats(circleId: string): Promise<CircleStats | null>;
  findByInviteCode(inviteCode: string): Promise<CircleStats | null>;
  listPublicCircles(geohash5?: string): Promise<CircleStats[]>;
  deleteParticipantData(anonymousMemberId: string): Promise<{ deletedCount: number }>;
}
