import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { CircleContributionSchema, Geohash5Schema } from '@saanssaathi/schemas';
import { getServerRuntime } from '@/lib/server-runtime';

const CirclesPostSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    name: z.string().min(2).max(80),
    geohash5: Geohash5Schema,
    type: z.enum(['society', 'school', 'mohalla']),
  }),
  z.object({
    action: z.literal('contribute'),
    circleId: z.string().min(1).max(64),
    contribution: CircleContributionSchema,
  }),
  z.object({
    action: z.literal('delete_my_data'),
    anonymousMemberId: z.string().min(4).max(64),
  }),
]);

export async function GET(request: NextRequest) {
  const { circleStore } = getServerRuntime();
  const inviteCode = request.nextUrl.searchParams.get('inviteCode');
  const geohash = request.nextUrl.searchParams.get('geohash') ?? undefined;

  if (inviteCode) {
    const found = await circleStore.findByInviteCode(inviteCode);
    if (!found) {
      return NextResponse.json({ error: 'Invite code not found.' }, { status: 404 });
    }
    return NextResponse.json({ circle: found });
  }

  const circles = await circleStore.listPublicCircles(geohash);
  return NextResponse.json({ circles });
}

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = CirclesPostSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { circleStore } = getServerRuntime();
  const payload = parsed.data;

  if (payload.action === 'create') {
    const circle = await circleStore.createCircle({
      name: payload.name,
      geohash5: payload.geohash5,
      type: payload.type,
    });
    const stats = await circleStore.getCircleStats(circle.circleId);
    return NextResponse.json({ circle, stats }, { status: 201 });
  }

  if (payload.action === 'contribute') {
    try {
      const stats = await circleStore.joinAndContribute(payload.circleId, payload.contribution);
      return NextResponse.json(stats);
    } catch {
      return NextResponse.json({ error: 'Circle not found.' }, { status: 404 });
    }
  }

  const deleted = await circleStore.deleteParticipantData(payload.anonymousMemberId);
  return NextResponse.json(deleted);
}
