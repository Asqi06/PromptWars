import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { scanRoomPhoto } from '@saanssaathi/orchestrator';
import { parseJsonBody, verifyImageBinary } from '@/lib/api-utils';
import { getServerRuntime } from '@/lib/server-runtime';

const ScanBodySchema = z.object({
  imageBase64: z.string().min(16).max(2_500_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = ScanBodySchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please upload a valid JPEG/PNG/WebP image under 1.8 MB.' },
      { status: 400 },
    );
  }

  const binaryCheck = verifyImageBinary(parsed.data.imageBase64, parsed.data.mimeType);
  if (!binaryCheck.valid) {
    return NextResponse.json({ error: binaryCheck.reason }, { status: 400 });
  }

  const { llmProvider } = getServerRuntime();
  const result = await scanRoomPhoto(parsed.data.imageBase64, parsed.data.mimeType, llmProvider);
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
