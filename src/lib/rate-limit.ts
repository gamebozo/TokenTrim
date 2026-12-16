const rateStore = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** Sliding-window in-memory rate limiter keyed by endpoint + client IP. */
export function checkRateLimit(
  ip: string,
  bucket: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  const cutoff = now - windowMs;

  const recent = (rateStore.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateStore.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  rateStore.set(key, recent);
  return { allowed: true, remaining: limit - recent.length, retryAfterSec: 0 };
}

export function extractClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    return fwd.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "127.0.0.1";
}

// ==================== HARD DAILY LLM SPEND CAP ($5/DAY) ====================
const DEFAULT_DAILY_CAP_USD = 5.0;

interface DailySpendState {
  utcDay: string;
  spentUsd: number;
}

let dailySpend: DailySpendState = {
  utcDay: new Date().toISOString().slice(0, 10),
  spentUsd: 0,
};

function getConfiguredCap(): number {
  const raw = Number(process.env.LLM_DAILY_CAP_USD);
  if (Number.isFinite(raw) && raw > 0) {
    return Math.min(raw, DEFAULT_DAILY_CAP_USD);
  }
  return DEFAULT_DAILY_CAP_USD;
}

function rollDayIfNeeded(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpend.utcDay !== today) {
    dailySpend = { utcDay: today, spentUsd: 0 };
  }
}

export function getDailySpendStatus(): {
  utcDay: string;
  spentUsd: number;
  capUsd: number;
  remainingUsd: number;
} {
  rollDayIfNeeded();
  const capUsd = getConfiguredCap();
  return {
    utcDay: dailySpend.utcDay,
    spentUsd: dailySpend.spentUsd,
    capUsd,
    remainingUsd: Math.max(0, capUsd - dailySpend.spentUsd),
  };
}

export function canSpendLlm(reservedEstimateUsd = 0.01): boolean {
  rollDayIfNeeded();
  return dailySpend.spentUsd + reservedEstimateUsd <= getConfiguredCap();
}

export function recordLlmSpend(actualUsd: number): void {
  rollDayIfNeeded();
  if (Number.isFinite(actualUsd) && actualUsd > 0) {
    dailySpend.spentUsd += actualUsd;
  }
}

export function resetDailySpendForTests(): void {
  dailySpend = { utcDay: new Date().toISOString().slice(0, 10), spentUsd: 0 };
}
