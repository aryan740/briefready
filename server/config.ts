import 'dotenv/config';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  port: parsePositiveInt(process.env.PORT, 3001),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  geminiApiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
  geminiModel:
    (process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite',
  geminiTimeoutMs: parsePositiveInt(process.env.GEMINI_TIMEOUT_MS, 25000),
  allowedOrigins: (
    process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  analyzeRateLimitMax: parsePositiveInt(process.env.ANALYZE_RATE_LIMIT_MAX, 20),
  serveStatic: process.env.SERVE_STATIC === 'true',
} as const;

export function isGeminiConfigured(): boolean {
  return config.geminiApiKey.length > 0;
}
