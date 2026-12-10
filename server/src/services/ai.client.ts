import { getEnv } from '../config/env.js';

export async function callAiService<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  fallback: T,
): Promise<T & { aiAvailable: boolean }> {
  const base = getEnv().AI_SERVICE_URL.replace(/\/$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`${base}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ...fallback, aiAvailable: false };
    }
    const json = (await res.json()) as T;
    return { ...json, aiAvailable: true };
  } catch {
    return { ...fallback, aiAvailable: false };
  } finally {
    clearTimeout(timeout);
  }
}
