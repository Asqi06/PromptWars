import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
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
        },
      },
    );
  }

  const res = NextResponse.next();
  res.headers.set('X-RateLimit-Remaining', String(check.remaining));
  res.headers.set('X-Content-Type-Options', 'nosniff');
  return res;
}

export const config = {
  matcher: ['/api/:path*'],
};
