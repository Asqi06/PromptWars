import { NextResponse, type NextRequest } from 'next/server';
import { CopilotRequestSchema } from '@saanssaathi/schemas';
import { runCopilot } from '@saanssaathi/orchestrator';
import { getServerRuntime } from '@/lib/server-runtime';

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = CopilotRequestSchema.safeParse(raw);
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

  return NextResponse.json(response);
}
