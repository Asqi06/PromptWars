import { NextResponse, type NextRequest } from 'next/server';
import { CopilotRequestSchema } from '@saanssaathi/schemas';
import { runCopilot } from '@saanssaathi/orchestrator';
import { parseJsonBody } from '@/lib/api-utils';
import { getServerRuntime } from '@/lib/server-runtime';

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = CopilotRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { airProvider, circleStore, llmProvider } = getServerRuntime();
  const response = await runCopilot(parsed.data, {
    airProvider,
    llmProvider,
    circleReader: circleStore,
  });

  return NextResponse.json(response, { headers: { 'Cache-Control': 'no-store' } });
}
