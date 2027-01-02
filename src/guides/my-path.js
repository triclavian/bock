import {
  povPaths,
  unpackGearSet,
  formatApproxDuration,
} from "./content/pov-paths.js";
import {
  renderCurrentAscension,
  renderPovRuns,
  formatApproxSpan,
} from "./render.js";
import { esc, displayNumber } from "../ui/display.js";
import { POV_WORKER_VERSION } from "../../build/pov-worker-version.js";

const WORKER_URL = `/guide-data/pov-sim-worker.js?v=${POV_WORKER_VERSION}`;
const RUN_COUNTS = [20, 50, 100, 250];

const PLAYSTYLES = [
  {
    id: "general",
    label: "General",
    cadence:
      "3 check-ins/day, up to 3 active hours for early drones and gifts.",
  },
  {
    id: "fast",
    label: "Fast",
    cadence:
      "8 check-ins/day, immediate relaunches, heavy active play (up to 20 hours/day).",
  },
  {
    id: "low-shift",
    label: "Low-shift",
    cadence: "3 check-ins/day, 1 active hour for early drones and gifts.",
  },
];

// Deterministic 32-bit FNV-1a hash so EID + playstyle reloads stay identical.
export function hashSeed(input) {
  const str = String(input ?? "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function formatRetainedPct(pct) {
  if (pct == null || !Number.isFinite(pct)) return "0.0";
  if (pct > 0 && pct < 0.05) return "<0.1";
  if (pct < 100 && pct >= 99.95) return ">99.9";
  return pct.toFixed(1);
}

function farmFingerprint(farm) {
  const pov = farm?.pov || {};
  const d = pov.delivered || {};
  return [
    farm?.te ?? 0,
    farm?.se ?? 0,
    farm?.permit ?? "pro",
    farm?.tank ?? "",
    farm?.loot?.ship ?? "",
    JSON.stringify(farm?.loot?.stars),
    JSON.stringify(farm?.buffs),
    JSON.stringify(pov.epic),
    JSON.stringify(pov.earned),
    pov.hyperloop,
    JSON.stringify(pov.craftCounts),
    pov.shifts ?? 0,
    pov.craftLevel ?? 1,
    pov.gold ?? 0,
    JSON.stringify(pov.tankFuels),
    d.C ?? 0,
    d.I ?? 0,
    d.H ?? 0,
    d.R ?? 0,
    d.K ?? 0,
    JSON.stringify(pov.current),
    JSON.stringify(pov.inventory),
  ].join("|");
}

function runFocus(plan, steps, startingTotemTier, next) {
  const flights = steps.flatMap((step) => step.flights ?? []);
  const count = (id) => flights.find(([ship]) => ship === id)?.[1];
  const heavies = count(2);
  const corvettes = count(5);
  if (!heavies && !corvettes) {
    const defihents = count(7);
    return defihents
      ? `${defihents} extended Defihents · Crafting ingredients`
      : plan.name;
  }

  // Only name a Totem upgrade that the displayed run actually reaches.
  const tier = next?.find((a) => a.id === 0)?.tier;
  if (tier >= 3 && tier > startingTotemTier)
    return `Aim for a T${tier} Lunar Totem`;
  if (heavies && corvettes)
    return `${heavies} Chicken Heavies · ${corvettes} Corvettes`;
  return corvettes
    ? `${corvettes} short Corvettes · Target Puzzle Cubes`
    : `${heavies} short Chicken Heavies · Earnings artifacts`;
}

export function hydrateRows(result) {
  const template = povPaths[result.playstyleIndex] || povPaths[0];
  return result.rows.map((simRow) => {
    const plan =
      simRow.templateIndex != null ? template.rows[simRow.templateIndex] : null;
    const baseSteps = simRow.steps ?? plan.steps;
    const equip = unpackGearSet(simRow.equip);
    const gear = unpackGearSet(simRow.gear);
    const next = unpackGearSet(simRow.next);
    return {
      ...(plan || {}),
      ...(simRow.custom && {
        custom: true,
        build: simRow.build,
        batches: simRow.batches,
        ...(simRow.priorities?.length ? { priorities: simRow.priorities } : {}),
      }),
      personalized: true,
      name:
        simRow.custom && !simRow.earlyStage
          ? simRow.name
          : runFocus(plan || simRow, baseSteps, simRow.startingTotemTier, next),
      ...("route" in simRow ? { route: simRow.route } : {}),
      ...("shifts" in simRow ? { shifts: simRow.shifts } : {}),
      ...("carry" in simRow ? { carry: simRow.carry } : {}),
      ...(simRow.carryNote ? { carryNote: simRow.carryNote } : {}),
      perEgg: simRow.perEgg,
      from: simRow.from,
      to: simRow.to,
      day: simRow.day,
      days: simRow.days,
      time: formatApproxDuration(simRow.days),
      equip,
      gear,
      next,
      steps: baseSteps.map((step) => {
        if (!step.equip) return step;
        const launch = step.goal.split(" · Equip ")[0];
        const items = equip?.map((a) => a.code + " " + a.short).join(", ");
        return {
          ...step,
          equip,
          goal: items ? launch + " · Equip " + items : launch,
        };
      }),
    };
  });
}

function renderSeClause(seSummary) {
  const {
    se,
    priorShifts,
    remainingShifts,
    totalShifts,
    affordable,
    canAffordAll,
    retainedPct,
  } = seSummary;
  const shiftRange = priorShifts
    ? `${priorShifts} prior → ${totalShifts} total shifts`
    : `${totalShifts} total shifts`;
  if (se <= 0) {
    return `<strong>0 SE on save</strong> (${shiftRange}).`;
  }
  const seLabel = displayNumber(se);
  if (!canAffordAll) {
    return `<strong>${esc(seLabel)} SE covers ${affordable} of ${remainingShifts} remaining shifts</strong> (${priorShifts} prior).`;
  }
  return `<strong>Keep ${formatRetainedPct(retainedPct)}% of ${esc(seLabel)} SE</strong> (${shiftRange}).`;
}

function renderStyleControls(activeStyle, trials, current = false) {
  const buttons = PLAYSTYLES.map(
    (s) =>
      `<button type="button" data-my-path-style="${s.id}" aria-pressed="${s.id === activeStyle}">${esc(s.label)}</button>`,
  ).join("");
  return `<div class="g-my-path-controls">
    <div class="g-segmented" role="group" aria-label="Playstyle">${buttons}</div>
    <label class="g-my-path-hint">Median of <select data-my-path-runs aria-label="Simulation runs">${RUN_COUNTS.map((count) => `<option${count === trials ? " selected" : ""}>${count}</option>`).join("")}</select> runs${current ? "" : " from your next prestige"}</label>
  </div>`;
}

const cache = new Map();

export function clearMyPathCache() {
  cache.clear();
}

export function mountMyPath(
  detailsEl,
  {
    farm,
    eid,
    style = "general",
    trials = RUN_COUNTS[0],
    onTrialsChange,
    onStyleChange,
    onToggle,
  },
) {
  const bodyEl = detailsEl.querySelector("#my-path-body");
  const metaEl = detailsEl.querySelector("[data-my-path-meta]");
  const pickerShifts = document.querySelector("[data-my-path-shifts]");
  const pickerTime = document.querySelector("[data-my-path-time]");
  const pickerSummary = document.querySelector("[data-my-path-summary]");
  if (!bodyEl) return () => {};

  let activeStyle = PLAYSTYLES.some((s) => s.id === style) ? style : "general";
  let worker = null;
  let requestId = 0;
  let disposed = false;

  const stopWorker = () => {
    if (worker) {
      worker.terminate();
      worker = null;
    }
  };

  function updateSummary(meta, shifts, time, summary) {
    if (metaEl) metaEl.textContent = meta;
    if (pickerShifts) pickerShifts.textContent = shifts;
    if (pickerTime) pickerTime.textContent = time;
    if (pickerSummary) pickerSummary.textContent = summary;
  }

  function renderDisconnected() {
    updateSummary("Connect Egg ID", "—", "—", "Your connected save");
    bodyEl.innerHTML = `<div class="g-my-path-connect">
      <p>Load your farm to generate your remaining ascensions to 490 TE from your Virtue inventory, Truth Eggs, Soul Eggs, Epic Research, Colleggtibles, ships, and crafting history.</p>
      <button type="button" class="g-bock-btn" data-farm-connect>Enter Egg ID</button>
    </div>`;
  }

  function renderLoading(completed, total) {
    const meta = PLAYSTYLES.find((s) => s.id === activeStyle) || PLAYSTYLES[0];
    const progress = completed > 0 ? ` (${completed} / ${total})` : "";
    updateSummary("Simulating…", "…", "…", `Simulating ${meta.label}…`);
    bodyEl.innerHTML = `${renderStyleControls(activeStyle, trials, farm?.pov?.current)}
      <div class="g-path-intro" role="status">Simulating your ${esc(meta.label)} path${progress}…</div>`;
  }

  function renderError(message) {
    const meta = PLAYSTYLES.find((s) => s.id === activeStyle) || PLAYSTYLES[0];
    updateSummary("Simulation error", "—", "—", "Could not simulate");
    bodyEl.innerHTML = `${renderStyleControls(activeStyle, trials)}
      <div class="g-path-intro" role="status">${esc(message || `Could not simulate your ${meta.label} path.`)} <button type="button" class="g-clear-btn" data-my-path-retry>Retry</button></div>`;
  }

  function renderResult(result) {
    const styleMeta =
      PLAYSTYLES[result.playstyleIndex] ||
      PLAYSTYLES.find((s) => s.id === activeStyle) ||
      PLAYSTYLES[0];
    if (result.unsupported) {
      const label = result.unsupportedShort || "Not supported";
      updateSummary(label, "—", "—", label);
      bodyEl.innerHTML = `<div class="g-path-intro" role="status">${esc(result.unsupported)}</div>`;
      return;
    }
    if (result.done) {
      updateSummary("0 shifts · Done", "0", "Done", "490 TE reached");
      bodyEl.innerHTML = `${renderStyleControls(activeStyle, trials)}
        <div class="g-path-intro">${result.pendingTE ? "Prestige to claim your final TE and reach 490 TE" : "You’ve reached 490 TE"} (${result.seSummary.priorShifts} shifts used).</div>`;
      return;
    }
    const span = formatApproxSpan(result.totalDays);
    updateSummary(
      `${result.remainingShifts} shifts · ${span}`,
      String(result.remainingShifts),
      span,
      `From ${result.startTE} TE · ${styleMeta.label}`,
    );
    const { craftLevel, henStars } = result.accountSummary;
    const teLabel =
      result.pendingTE > 0 && !result.current
        ? `${result.startTE} TE (${result.claimedTE} claimed + ${result.pendingTE} pending)`
        : `${result.startTE} TE`;
    const shipText = henStars != null ? ` · ${henStars}-star Henerprise` : "";
    const notesHtml = result.notes.length
      ? `<ul class="g-my-path-notes">${result.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
      : "";
    const hydrated = hydrateRows(result);
    bodyEl.innerHTML = `${renderStyleControls(activeStyle, trials, result.current)}
      <div class="g-path-intro">From ${esc(teLabel)} · Crafting level ${craftLevel}${esc(shipText)}. ${esc(styleMeta.cadence)} ${renderSeClause(result.seSummary)}${notesHtml}</div>
      ${renderCurrentAscension(result)}
      ${renderPovRuns(hydrated)}`;
  }

  function runSimulation(force = false) {
    if (disposed || !farm) return;
    stopWorker();
    const seq = ++requestId;
    const dayOfWeek = new Date().getDay();
    const seedKey = `${eid || farm.name || "farm"}|${activeStyle}`;
    const cacheKey = `${seedKey}|${trials}|${dayOfWeek}|${farmFingerprint(farm)}`;
    if (!force && cache.has(cacheKey)) {
      renderResult(cache.get(cacheKey));
      return;
    }
    if (typeof Worker !== "function") {
      renderError("Web Workers are unavailable in this browser.");
      return;
    }
    renderLoading(0, trials);
    try {
      worker = new Worker(WORKER_URL);
    } catch {
      renderError("Could not start the simulation worker.");
      return;
    }
    worker.onmessage = (event) => {
      if (disposed || seq !== requestId) return;
      const msg = event.data || {};
      if (msg.requestId !== seq) return;
      if (msg.type === "progress") {
        const status = bodyEl.querySelector(".g-path-intro[role='status']");
        const styleMeta =
          PLAYSTYLES.find((s) => s.id === activeStyle) || PLAYSTYLES[0];
        if (status)
          status.textContent = `Simulating your ${styleMeta.label} path (${msg.completed} / ${msg.total})…`;
        return;
      }
      stopWorker();
      if (msg.type === "result" && msg.result) {
        cache.set(cacheKey, msg.result);
        renderResult(msg.result);
      } else {
        renderError(msg.message || "Could not simulate your path.");
      }
    };
    worker.onerror = () => {
      if (disposed || seq !== requestId) return;
      stopWorker();
      renderError("Could not simulate your path.");
    };
    worker.postMessage({
      requestId: seq,
      farm,
      playstyle: activeStyle,
      seedBase: hashSeed(seedKey),
      dayOfWeek,
      trials,
    });
  }

  function handleClick(event) {
    const styleBtn = event.target.closest("button[data-my-path-style]");
    if (styleBtn) {
      const next = styleBtn.dataset.myPathStyle;
      if (next && next !== activeStyle) {
        activeStyle = next;
        onStyleChange?.(activeStyle);
        runSimulation();
        bodyEl
          .querySelector(`button[data-my-path-style="${activeStyle}"]`)
          ?.focus({ preventScroll: true });
      }
      return;
    }
    if (event.target.closest("button[data-my-path-retry]")) {
      runSimulation(true);
    }
  }

  function handleChange(event) {
    if (!event.target.matches("[data-my-path-runs]")) return;
    const next = Number(event.target.value);
    if (!RUN_COUNTS.includes(next) || next === trials) return;
    trials = next;
    onTrialsChange?.(trials);
    runSimulation();
    bodyEl.querySelector("[data-my-path-runs]")?.focus({ preventScroll: true });
  }

  function handleToggle() {
    onToggle?.(detailsEl.open);
  }

  bodyEl.addEventListener("change", handleChange);
  bodyEl.addEventListener("click", handleClick);
  detailsEl.addEventListener("toggle", handleToggle);

  if (!farm) {
    renderDisconnected();
  } else {
    runSimulation();
  }

  return () => {
    disposed = true;
    stopWorker();
    bodyEl.removeEventListener("change", handleChange);
    bodyEl.removeEventListener("click", handleClick);
    detailsEl.removeEventListener("toggle", handleToggle);
  };
}
