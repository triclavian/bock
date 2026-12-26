import { loadTool } from "./tools.js";
import { TOOLS_PAGE, TOOLS_CSP, TOOLS_ETAG } from "../../build/tools.js";
import { handleCommunityStats } from "./community-stats.js";
import { limitProfileRequest } from "./profile-access.js";
import {
  PAGE,
  CSP,
  FAVICON,
  PAGE_ETAG,
  FAVICON_VERSION,
} from "../../build/page.js";
import {
  GUIDE_LOOT,
  GUIDE_LOOT_ETAG,
  LUCK_REPORT,
  LUCK_REPORT_ETAG,
  GUIDES_PAGE,
  GUIDES_CSP,
  GUIDES_ETAG,
  GUIDES_SLUGS,
} from "../../build/guides.js";
import ASSET_VERSIONS from "../../build/asset-versions.js";
import { cachedResponse } from "./http-cache.js";
import CORE_ASSETS from "../data/assets.json" with { type: "json" };
import TOOL_ASSETS from "../data/tool-assets.json" with { type: "json" };
const ASSET_FILES = { ...CORE_ASSETS, ...TOOL_ASSETS };
import {
  loadProgress,
  saveProgress,
  trackedAscensionShifts,
} from "./history.js";
import {
  validPlayerId,
  trackingSettings,
  setTracking,
  touchTracking,
  beginTracking,
  finishTracking,
  cancelTracking,
  removeUnverifiedTracking,
  markTrackingCollected,
} from "./tracking.js";
import { projectChart } from "./chart.js";
import { legendaryLuck } from "../domain/legendary-luck.js";
import { guideProfile } from "../domain/guide-profile.js";
import { normalize } from "../domain/profile.js";
import { fetchProfileBackup } from "./upstream.js";
import { readJsonBody, json, isSameOrigin } from "./http.js";

async function handleTracking(req, env, url) {
  try {
    if (req.method === "GET") {
      const eid = url.searchParams.get("eid");
      if (!validPlayerId(eid)) return json({ error: "Invalid Egg ID." }, 400);
      return json(await trackingSettings(env?.DB, eid));
    }
    if (req.method !== "POST") return json({ error: "Use GET or POST." }, 405);
    const {
      eid,
      enabled,
      readOnly,
      communityContracts = false,
    } = await readJsonBody(req);
    if (readOnly === true && validPlayerId(eid))
      return json(await trackingSettings(env?.DB, eid));
    if (!validPlayerId(eid) || typeof enabled !== "boolean")
      return json({ error: "Invalid tracking preference." }, 400);
    if (!env?.DB) throw Error("Progress database unavailable.");
    if (enabled) {
      const limited = await limitProfileRequest(req, env, eid);
      if (limited) return limited;
    }
    if (enabled) {
      if ((await trackingSettings(env.DB, eid)).enabled) {
        await touchTracking(env.DB, eid, communityContracts === true);
        return json(await trackingSettings(env.DB, eid));
      }
      const token = await beginTracking(
        env.DB,
        eid,
        communityContracts === true,
      );
      try {
        await fetchProfileBackup(eid, communityContracts === true);
        await finishTracking(env.DB, eid, token);
      } finally {
        await cancelTracking(env.DB, eid, token);
      }
      return json(await trackingSettings(env.DB, eid));
    }
    return json(
      await setTracking(env?.DB, eid, enabled, communityContracts === true),
    );
  } catch (error) {
    console.error("Tracking operation failed");
    return json(
      {
        error: error.status
          ? error.message
          : "Tracking is temporarily unavailable.",
        code: "TRACKING_FAILED",
      },
      error.status || 503,
    );
  }
}

const PROGRESS_PAGE_SIZE = 250;
async function handleProgress(req, env) {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const { eid, before, after } = await readJsonBody(req);
    if (
      !validPlayerId(eid) ||
      (before !== undefined && (!Number.isFinite(before) || before <= 0)) ||
      (after !== undefined && (!Number.isFinite(after) || after < 0))
    )
      return json({ error: "Invalid progress request." }, 400);
    if (!env?.DB)
      return json({ error: "Progress is temporarily unavailable." }, 503);
    // Only chart fields leave the server, never raw backup documents or other IDs.
    const rows = await loadProgress(
      env.DB,
      eid,
      before ?? Number.MAX_VALUE,
      after ?? 0,
      PROGRESS_PAGE_SIZE,
    );
    const snapshots = rows.map(projectChart);
    return json({
      snapshots,
      nextCursor:
        snapshots.length === PROGRESS_PAGE_SIZE ? snapshots.at(-1).t : null,
    });
  } catch (error) {
    console.error("Progress read failed");
    return json(
      { error: error.status ? error.message : "Could not load progress." },
      error.status || 503,
    );
  }
}

async function handleProfile(req, env) {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const {
      eid,
      communityContracts = false,
      trackProgress,
      confirmDeletion,
      guidesOnly,
      tool,
      team,
      mission,
    } = await readJsonBody(req);
    if (!validPlayerId(eid))
      return json(
        {
          error:
            "Use the EI ID from Settings → Privacy & Data (EI followed by 16 digits).",
        },
        400,
      );
    if (trackProgress !== undefined && typeof trackProgress !== "boolean")
      return json({ error: "Invalid tracking preference." }, 400);
    const limited = await limitProfileRequest(req, env, eid);
    if (limited) return limited;
    if (
      ["profile", "contracts", "rockets", "inventory", "eggs-laid"].includes(
        tool,
      )
    )
      return json(
        await loadTool(
          tool,
          eid,
          communityContracts === true,
          Number(env?.PROFILE_CACHE_TTL_SECONDS) === 0 ? 0 : 30_000,
          team,
          ["profile", "contracts", "eggs-laid"].includes(tool) &&
            !communityContracts &&
            (await trackingSettings(env?.DB, eid).catch(() => null))
              ?.enabled === true,
          mission,
        ),
      );
    const deleteHistory = trackProgress === false && confirmDeletion === true;
    let tracking = { enabled: false, available: false },
      enrollmentToken;
    try {
      tracking = await trackingSettings(env?.DB, eid);
      // Older dashboards replayed a cached false on every page load.
      // Only the Guides confirmation form deletes through this endpoint.
      if (deleteHistory)
        tracking = await setTracking(
          env?.DB,
          eid,
          trackProgress,
          communityContracts === true,
        );
      else if (trackProgress === true && !tracking.enabled)
        enrollmentToken = await beginTracking(
          env.DB,
          eid,
          communityContracts === true,
        );
    } catch (error) {
      console.error("Tracking preference unavailable");
      if (trackProgress === true || deleteHistory) {
        return json(
          {
            error: "Could not update progress tracking. Please retry.",
            code: "TRACKING_FAILED",
          },
          503,
        );
      }
      tracking = { enabled: false, available: false };
    }
    let enriched;
    try {
      enriched = await fetchProfileBackup(eid, communityContracts === true, {
        cacheTtlMs: Number(env?.PROFILE_CACHE_TTL_SECONDS) === 0 ? 0 : 30_000,
      });
    } catch (error) {
      if (enrollmentToken) await cancelTracking(env.DB, eid, enrollmentToken);
      if (error.code === "PLAYER_NOT_FOUND" && error.playerId === eid)
        await removeUnverifiedTracking(env?.DB, eid);
      throw error;
    }
    let progressHistory = { status: "disabled" };
    let normalized;
    let ascensionShifts = null;
    if (tracking.available) {
      try {
        if (enrollmentToken) {
          const activated = await finishTracking(env.DB, eid, enrollmentToken);
          tracking = activated
            ? await trackingSettings(env.DB, eid)
            : { enabled: false, known: false, available: true };
        }
        if (tracking.enabled) {
          normalized = normalize(enriched);
          progressHistory = await saveProgress(
            env.DB,
            enriched,
            eid,
            normalized,
          );
          try {
            ascensionShifts = await trackedAscensionShifts(
              env.DB,
              eid,
              normalized,
            );
          } catch (error) {
            console.error("Ascension shift lookup failed");
          }
          if (progressHistory.status !== "unavailable")
            await markTrackingCollected(
              env.DB,
              eid,
              communityContracts === true,
              { profile: normalized, savedAt: progressHistory.savedAt },
            );
          else await touchTracking(env.DB, eid, communityContracts === true);
        }
        if (tracking.enabled) {
          const currentTracking = await trackingSettings(env.DB, eid);
          tracking = {
            ...currentTracking,
            enabled: currentTracking.known && currentTracking.enabled,
          };
        }
      } catch (error) {
        console.error("Progress collection unavailable");
        tracking.available = false;
      }
    }
    if (progressHistory.status === "unavailable") tracking.available = false;
    if (guidesOnly === true) {
      const profile = normalized ?? normalize(enriched);
      return json({
        guide: {
          ...guideProfile(profile),
          luck: legendaryLuck(profile, enriched),
        },
        tracking,
      });
    }
    return json({
      ...enriched,
      progressHistory,
      ascensionShifts: tracking.enabled ? ascensionShifts : null,
      tracking,
    });
  } catch (e) {
    console.error("Profile lookup failed");
    return json(
      {
        error:
          e.name === "TimeoutError"
            ? "Egg, Inc. took too long to respond. Please retry."
            : e.code === "PLAYER_NOT_FOUND"
              ? "No player found for this Egg ID."
              : e.status === 400 || e.status === 413
                ? e.message
                : "Could not load your farm. Sync the game and retry.",
        code: e.code || "PROFILE_UNAVAILABLE",
      },
      e.status || 502,
    );
  }
}

const decodedAssets = new Map();
function serveAsset(req, env, url) {
  const name = url.pathname.slice(8);
  if (!Object.hasOwn(ASSET_FILES, name))
    return new Response("Not found", { status: 404 });
  const data = ASSET_FILES[name];
  if (!data) return new Response("Not found", { status: 404 });
  if (!decodedAssets.has(name))
    decodedAssets.set(
      name,
      Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    );
  return cachedResponse(req, decodedAssets.get(name), {
    "content-type": name.endsWith(".webp") ? "image/webp" : "image/png",
    "cache-control":
      url.searchParams.get("v") === ASSET_VERSIONS[name]
        ? "public, max-age=31536000, immutable"
        : "public, max-age=86400",
    etag: `"${ASSET_VERSIONS[name]}"`,
    "x-content-type-options": "nosniff",
  });
}

const guideSlugs = new Set(GUIDES_SLUGS);
function isGuidesRoute(pathname) {
  if (pathname === "/guides" || pathname === "/guides/") return true;
  if (!pathname.startsWith("/guides/")) return false;
  const rest = pathname.slice(8).replace(/\/$/, "");
  if (!rest || rest.includes("/")) return false;
  try {
    return guideSlugs.has(decodeURIComponent(rest));
  } catch {
    return false;
  }
}

const routes = new Map([
  ["/api/community-stats", handleCommunityStats],
  ["/api/tracking", handleTracking],
  ["/api/progress", handleProgress],
  ["/api/profile", handleProfile],
]);
export default {
  fetch(req, env, ctx) {
    const url = new URL(req.url);
    const handler = routes.get(url.pathname);
    if (handler) {
      if (url.pathname.startsWith("/api/") && !isSameOrigin(req))
        return json({ error: "Invalid origin." }, 403);
      return handler(req, env, url, ctx);
    }
    if (url.pathname.startsWith("/assets/")) return serveAsset(req, env, url);
    if (url.pathname === "/favicon.svg")
      return cachedResponse(req, FAVICON, {
        "content-type": "image/svg+xml",
        "cache-control":
          url.searchParams.get("v") === FAVICON_VERSION
            ? "public, max-age=31536000, immutable"
            : "public, max-age=86400",
        etag: `"${FAVICON_VERSION}"`,
      });
    if (url.pathname === "/guide-data/legendary-luck.pdf")
      return cachedResponse(
        req,
        Uint8Array.from(atob(LUCK_REPORT), (c) => c.charCodeAt(0)),
        {
          "content-type": "application/pdf",
          "cache-control": "public, max-age=3600",
          "x-content-type-options": "nosniff",
          etag: LUCK_REPORT_ETAG,
        },
      );
    if (url.pathname === "/guide-data/ship-loot.json")
      return cachedResponse(req, GUIDE_LOOT, {
        "content-type": "application/json",
        "cache-control": "public, max-age=3600",
        etag: GUIDE_LOOT_ETAG,
      });
    if (
      /^\/tools(?:\/(?:profile|contracts|rockets|inventory|eggs-laid|consumption))?\/?$/.test(
        url.pathname,
      )
    )
      return cachedResponse(req, TOOLS_PAGE, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-cache",
        etag: TOOLS_ETAG,
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex, nofollow",
        "referrer-policy": "no-referrer",
        "content-security-policy": TOOLS_CSP,
      });
    if (isGuidesRoute(url.pathname))
      return cachedResponse(req, GUIDES_PAGE, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-cache",
        etag: GUIDES_ETAG,
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "content-security-policy": GUIDES_CSP,
      });
    if (url.pathname !== "/") return new Response("Not found", { status: 404 });
    return cachedResponse(req, PAGE, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-cache",
      etag: PAGE_ETAG,
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "content-security-policy": CSP,
    });
  },
};
