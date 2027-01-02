import { json as jsonResponse } from "./http.js";

// Per-worker safeguards. Edge-wide limits can be added through PROFILE_RATE_LIMITER.
// Both maps are bounded; no timers or unbounded list of player IDs is retained.
export function createRateLimiter({ now = Date.now, maxKeys = 4096 } = {}) {
  const buckets = new Map();
  return (key, limit, windowMs = 60_000) => {
    const time = now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= time) {
      if (buckets.size >= maxKeys) {
        for (const [id, value] of buckets)
          if (value.until <= time) buckets.delete(id);
        if (buckets.size >= maxKeys) return Math.ceil(windowMs / 1000);
      }
      bucket = { count: 0, until: time + windowMs };
      buckets.set(key, bucket);
    }
    if (bucket.count >= limit)
      return Math.max(1, Math.ceil((bucket.until - time) / 1000));
    bucket.count++;
    return 0;
  };
}

export function createBackupCache({
  now = Date.now,
  maxBytes = 8 * 1024 * 1024,
  maxEntries = 32,
} = {}) {
  const entries = new Map();
  const pending = new Map();
  let bytes = 0;
  function remove(key) {
    const entry = entries.get(key);
    if (entry) bytes -= entry.size;
    entries.delete(key);
  }
  return async (key, load, ttlMs = 30_000) => {
    if (ttlMs <= 0) return load();
    const time = now();
    const cached = entries.get(key);
    if (cached?.expires > time) return JSON.parse(cached.json);
    remove(key);
    const inFlight = pending.get(key);
    if (inFlight) {
      if (inFlight.expires > time) {
        try {
          return structuredClone(await inFlight.task);
        } finally {
          if (pending.get(key) === inFlight) pending.delete(key);
        }
      }
      pending.delete(key);
    }
    const expires = time + ttlMs;
    let entry;
    const task = (async () => {
      try {
        const value = await load();
        const doneAt = now();
        if (doneAt < expires) {
          const json = JSON.stringify(value),
            size = json.length * 2;
          if (size <= maxBytes) {
            // When coalescing is full, concurrent loads can finish for the same key.
            // Replace its size as well as its value, or the byte budget drifts upward.
            remove(key);
            while (entries.size >= maxEntries || bytes + size > maxBytes)
              remove(entries.keys().next().value);
            entries.set(key, { json, size, expires: doneAt + ttlMs });
            bytes += size;
          }
        }
        return value;
      } finally {
        if (pending.get(key) === entry) pending.delete(key);
      }
    })();
    entry = { task, expires };
    // Prune expired entries before capping concurrent coalescing keys.
    if (pending.size >= maxEntries) {
      for (const [id, item] of pending)
        if (item.expires <= time) pending.delete(id);
    }
    if (pending.size < maxEntries) pending.set(key, entry);
    try {
      return structuredClone(await task);
    } finally {
      if (pending.get(key) === entry) pending.delete(key);
    }
  };
}

const limitProfile = createRateLimiter();
export const cachedBackup = createBackupCache();

export async function limitProfileRequest(req, env, eid) {
  const ip = req.headers.get("cf-connecting-ip");
  const retryAfter =
    (ip && limitProfile("ip:" + ip, 120)) || limitProfile("eid:" + eid, 30);
  const edgeAllowed =
    !env?.PROFILE_RATE_LIMITER ||
    (await env.PROFILE_RATE_LIMITER.limit({ key: ip || eid })).success;
  if (!retryAfter && edgeAllowed) return null;
  const response = jsonResponse(
    {
      error: "Too many farm requests. Please retry shortly.",
      code: "RATE_LIMITED",
    },
    429,
  );
  response.headers.set("retry-after", String(retryAfter || 60));
  return response;
}
