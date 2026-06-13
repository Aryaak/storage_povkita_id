import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

type Entry = { count: number; resetAt: number };

/**
 * In-memory sliding-window rate limiter (port dari lib/rate-limit.ts povkita_id).
 * Membatasi 40 request / 60 detik per IP untuk endpoint upload.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly limit = 40;
  private readonly windowMs = 60_000;
  private readonly store = new Map<string, Entry>();

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const ip = getClientIp(req);
    const key = `upload:${ip}`;

    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || now > entry.resetAt) {
      this.store.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }

    if (entry.count >= this.limit) {
      throw new HttpException(
        'Terlalu banyak upload. Coba lagi sebentar.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count++;
    return true;
  }
}

/** Ambil IP client asli dari header proxy standar. */
export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const forwarded = Array.isArray(fwd) ? fwd[0] : fwd;
  return (
    forwarded?.split(',')[0].trim() ??
    (req.headers['x-real-ip'] as string | undefined) ??
    req.ip ??
    'unknown'
  );
}
