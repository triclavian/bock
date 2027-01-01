import { SW_CACHE_NAME, SW_PRECACHE, GUIDE_SLUGS } from "../build/sw-config.js";

const GUIDE_CACHE_KEY = "/guides";
const CACHE_PREFIX = "bock-guides-";
const guideSlugSet = new Set(GUIDE_SLUGS);

function isGuidePage(pathname) {
  if (pathname === "/guides" || pathname === "/guides/") return true;
  if (!pathname.startsWith("/guides/")) return false;
  const rest = pathname.slice(8).replace(/\/$/, "");
  if (!rest || rest.includes("/")) return false;
  try {
    return guideSlugSet.has(decodeURIComponent(rest));
  } catch {
    return false;
  }
}

function isImmutableAsset(pathname) {
  return (
    pathname.startsWith("/assets/") ||
    pathname === "/favicon.svg" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/icon-192.png" ||
    pathname === "/icon-512.png" ||
    pathname === "/icon-maskable-512.png"
  );
}

function isGuideStaticData(pathname) {
  return (
    pathname.startsWith("/guide-data/") || pathname === "/manifest.webmanifest"
  );
}

async function safePut(cache, key, response) {
  if (response.status !== 200) return;
  try {
    await cache.put(key, response.clone());
  } catch {
    // Ignore storage/quota errors so successful network responses still pass through.
  }
}

async function networkFirst(request, cacheKey = request) {
  let cache = null;
  try {
    cache = await caches.open(SW_CACHE_NAME);
  } catch {
    // Continue to network even if Cache Storage is unavailable.
  }
  try {
    const response = await fetch(request);
    if (cache) await safePut(cache, cacheKey, response);
    return response;
  } catch {
    const cached = cache ? await cache.match(cacheKey).catch(() => null) : null;
    if (cached) return cached;
    return new Response("Offline", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
}

async function cacheFirst(request) {
  let cache = null;
  try {
    cache = await caches.open(SW_CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch {
    // Fall through to network when Cache Storage is unavailable.
  }
  const response = await fetch(request);
  if (cache) await safePut(cache, request, response);
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SW_CACHE_NAME)
      .then((cache) => cache.addAll(SW_PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith(CACHE_PREFIX) && key !== SW_CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.headers.has("range")) return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;
  if (isGuidePage(url.pathname)) {
    event.respondWith(networkFirst(event.request, GUIDE_CACHE_KEY));
  } else if (isImmutableAsset(url.pathname)) {
    event.respondWith(cacheFirst(event.request));
  } else if (isGuideStaticData(url.pathname)) {
    event.respondWith(networkFirst(event.request));
  }
});
