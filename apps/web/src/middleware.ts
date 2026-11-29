import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';

const MAX_API_PAYLOAD_BYTES = 3_000_000;

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_API_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: 'Request payload exceeds the 3 MB safety limit.' },
      { status: 413 },
    );
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'local';

  const isExpensive = pathname.startsWith('/api/copilot') || pathname.startsWith('/api/room/scan');
  const limit = isExpensive ? 20 : 80;
  const check = checkRateLimit(`${ip}:${isExpensive ? 'ai' : 'api'}`, limit, 60_000);

  if (!check.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(check.retryAfterSeconds),
          'X-RateLimit-Remaining': '0',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const res = NextResponse.next();
  res.headers.set('X-RateLimit-Remaining', String(check.remaining));
  res.headers.set('X-Content-Type-Options', 'nosniff');
  if (isExpensive) {
    res.headers.set('Cache-Control', 'no-store');
  }
  return res;
}

export const config = {
  matcher: ['/api/:path*'],
};
