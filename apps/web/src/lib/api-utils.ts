import { NextResponse, type NextRequest } from 'next/server';

const MAX_DECODED_IMAGE_BYTES = 1_850_000;

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Safely parses a JSON request body and returns a standardized HTTP 400 response on invalid JSON.
 */
export async function parseJsonBody(
  request: NextRequest,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }),
    };
  }
}

/**
 * Verifies decoded base64 image size and binary magic-byte signatures against the claimed MIME type
 * to block disguised non-image payloads on /api/room/scan.
 */
export function verifyImageBinary(
  imageBase64: string,
  mimeType: SupportedImageMime,
): { valid: true; byteLength: number } | { valid: false; reason: string } {
  const cleaned = imageBase64.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(cleaned)) {
    return { valid: false, reason: 'Image payload is not valid base64.' };
  }

  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.byteLength < 12) {
    return { valid: false, reason: 'Image payload is too small to be a valid image.' };
  }
  if (buffer.byteLength > MAX_DECODED_IMAGE_BYTES) {
    return { valid: false, reason: 'Decoded image exceeds the 1.8 MB safety limit.' };
  }

  if (mimeType === 'image/jpeg') {
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    return isJpeg
      ? { valid: true, byteLength: buffer.byteLength }
      : { valid: false, reason: 'Binary signature does not match JPEG header.' };
  }

  if (mimeType === 'image/png') {
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    return isPng
      ? { valid: true, byteLength: buffer.byteLength }
      : { valid: false, reason: 'Binary signature does not match PNG header.' };
  }

  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return isWebp
    ? { valid: true, byteLength: buffer.byteLength }
    : { valid: false, reason: 'Binary signature does not match WebP header.' };
}
