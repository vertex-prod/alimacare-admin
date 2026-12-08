import { ApiError } from "./errors";

/** In-memory fixed-window limiter (per server instance; resets on restart). */
export function createLimiter(maxAttempts: number, windowMs: number, message: string) {
  const attempts = new Map<string, { count: number; resetAt: number }>();

  return function record(key: string): void {
    const now = Date.now();
    const entry = attempts.get(key);

    if (entry && entry.resetAt > now) {
      if (entry.count >= maxAttempts) throw new ApiError(429, message);
      entry.count += 1;
      return;
    }

    attempts.set(key, { count: 1, resetAt: now + windowMs });

    if (attempts.size > 5_000) {
      const oldest = attempts.keys().next().value;
      if (oldest) attempts.delete(oldest);
    }
  };
}

export function clientKey(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
