import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { scanRoomPhoto } from '@saanssaathi/orchestrator';
import { getServerRuntime } from '@/lib/server-runtime';

const ScanBodySchema = z.object({
  imageBase64: z.string().min(32).max(2_500_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = ScanBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please upload a valid JPEG/PNG/WebP image under 1.8 MB.' },
      { status: 400 },
    );
  }

  const { llmProvider } = getServerRuntime();
  const result = await scanRoomPhoto(parsed.data.imageBase64, parsed.data.mimeType, llmProvider);
  return NextResponse.json(result);
}
