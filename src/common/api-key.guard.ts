import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

/**
 * Melindungi endpoint mutasi (upload & delete) dengan API key.
 * Client harus mengirim header `x-api-key` yang cocok dengan env STORAGE_API_KEY.
 *
 * Jika STORAGE_API_KEY tidak di-set, guard dilewati (mode terbuka, untuk dev).
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.STORAGE_API_KEY;
    if (!expected) return true; // tidak dikonfigurasi -> tidak dilindungi

    const req = context.switchToHttp().getRequest<Request>();
    const provided = req.headers['x-api-key'];
    const key = Array.isArray(provided) ? provided[0] : provided;

    if (key !== expected) {
      throw new UnauthorizedException('API key tidak valid.');
    }
    return true;
  }
}
