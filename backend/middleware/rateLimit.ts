import type { NextFunction, Request, Response } from 'express';
import { redisService } from '../services/redis';

export function createRateLimiter(options: {
  bucket: string;
  maxRequests: number;
  windowSeconds: number;
}) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.ip ||
      'unknown';

    const result = await redisService.checkRateLimit({
      identifier: `${options.bucket}:${ip}`,
      maxRequests: options.maxRequests,
      windowSeconds: options.windowSeconds,
    });

    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.resetInSeconds));
      res.status(429).json({
        error:
          'Trop de requêtes effectuées en un court instant. Réessayez dans quelques secondes.',
      });
      return;
    }
    next();
  };
}
