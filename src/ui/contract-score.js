import { contractScore } from "../domain/contract-score.js";
import { contractComplete } from "../domain/contract-shipping.js";
import { $, durationMinutes, eventTime, fmt } from "./display.js";

function breakdown({ runCap, runBonus, flatBonus, ratio, speed, artifacts }) {
  const parts = [
    `${fmt(ratio)}× fair share`,
    `${fmt(speed)}× speed`,
    `+${fmt(artifacts)}% artifacts`,
  ];
  if (runCap) parts.push(`+${runBonus}% runs`);
  parts.push(flatBonus ? `+${flatBonus}% AA/AAA` : "Token bonus excluded");
  return `<div>${parts.join(" · ")}</div>`;
}

function relativeToEta(time, ready, deadline) {
  if (time === deadline && time > ready) return "At deadline";
  const minutes = Math.round((time - ready) / 60);
  if (!minutes) return "At ETA";
  if (minutes < 0) return `${durationMinutes(-minutes)} faster`;
  return `+${durationMinutes(minutes)} check-in`;
}

function timing(time, ready, deadline) {
  if (time === deadline) return "Check-in at deadline";
  const minutes = Math.round((time - ready) / 60);
  if (!minutes) return "At production ETA";
  if (minutes < 0) return `${durationMinutes(-minutes)} before production ETA`;
  return `Includes ${durationMinutes(minutes)} for check-in`;
}

function edgeLabel(time, ready, deadline) {
  if (time === deadline && time > ready) return "Deadline";
  const minutes = Math.round((time - ready) / 60);
  if (!minutes) return "ETA";
  return minutes < 0
    ? `${durationMinutes(-minutes)} faster`
    : `+${durationMinutes(minutes)}`;
}

export function renderScore(container, forecast, previous) {
  const { c, ready } = forecast;
  if (Number.isFinite(c.officialScore) && c.officialScore > 0) {
    const row = document.createElement("div");
    row.className = "contract-score";
    row.innerHTML = `Score <b>${fmt(c.officialScore)} CXP</b>`;
    container.append(row);
    return;
  }
  const complete = contractComplete(c);
  const checkInDelay = complete ? 0 : Number($("contract-delay").value) * 60;
  const estimate = contractScore({
    c,
    ready: complete ? 0 : ready,
    checkInDelay,
  });
  if (!estimate) return;
  const { score, runCap } = estimate;
  const assumption = runCap
    ? ` with ${runCap} chicken ${runCap === 1 ? "run" : "runs"}`
    : "";
  const details = document.createElement("details");
  details.className = "contract-score";
  details.dataset.delay = String(checkInDelay);
  if (complete) {
    details.innerHTML = `<summary>Est. score <b>${fmt(score)} CXP</b>${assumption}</summary>
      <div class="score-breakdown">${breakdown(estimate)}</div>
      <span class="score-timing">Awaiting official score</span> · <a href="/guide-data/contract-score.pdf" target="_blank" rel="noopener noreferrer">Score accuracy (PDF) ↗</a>`;
    details.open = Boolean(previous);
    container.append(details);
    return;
  }
  const baseline = Math.min(ready + checkInDelay, c.secondsRemaining);
  const summaryOffset =
    baseline > ready
      ? ` · ${relativeToEta(baseline, ready, c.secondsRemaining)}`
      : "";
  details.innerHTML = `<summary>Est. score <b>${fmt(score)} CXP</b>${assumption}<span class="score-summary-offset">${summaryOffset}</span></summary>
    <div class="score-breakdown">${breakdown(estimate)}</div>
    <div class="score-preview" hidden></div>
    <span class="score-timing">${timing(baseline, ready, c.secondsRemaining)}</span> · <a href="/guide-data/contract-score.pdf" target="_blank" rel="noopener noreferrer">Score accuracy (PDF) ↗</a>
    · <button type="button" class="text-button score-settings">Check-in settings</button>`;
  container.append(details);

  const saved =
    previous?.dataset.delay === details.dataset.delay
      ? Number(previous.querySelector("input")?.value || 0)
      : 0;
  details.open = Boolean(previous);
  if (!Number.isFinite(c.observedAt)) return;
  const preview = details.querySelector(".score-preview");
  function expand() {
    const samples = [];
    // Always reach up to 8 hours earlier than production ETA even with a long
    // check-in delay, and up to 8 hours later than the default check-in finish.
    const earlier = Math.ceil((480 + (baseline - ready) / 60) / 15) * 15;
    for (let minutes = -earlier; minutes <= 480; minutes += 15) {
      const time = baseline + minutes * 60;
      if (time > c.secondsRemaining) break;
      if (time < 0) continue;
      // The selected finish includes any wait. Only an earlier production
      // finish changes the player's eggs and artifact uptime.
      const result = minutes
        ? contractScore({
            c,
            ready: Math.min(time, ready),
            checkInDelay: Math.max(0, time - ready),
          })
        : estimate;
      if (!result) {
        if (minutes > 0) break;
        samples.length = 0;
        continue;
      }
      samples.push({ minutes, time, result });
    }
    if (samples.length < 2) return;
    const min = samples[0].minutes,
      max = samples.at(-1).minutes;
    const minTime = samples[0].time,
      maxTime = samples.at(-1).time;
    const etaResult =
      ready === baseline
        ? estimate
        : contractScore({ c, ready, checkInDelay: 0 });
    const scores = samples.map((s) => s.result.score);
    if (etaResult) scores.push(etaResult.score);
    const high = Math.max(...scores),
      low = Math.min(...scores);
    const x = (time) => (100 * (time - minTime)) / (maxTime - minTime);
    const y = (value) =>
      high === low ? 50 : (100 * (high - value)) / (high - low);
    const toPoint = (time, value) => `${x(time)},${y(value)}`;
    const hasEta = ready >= minTime && ready <= maxTime;
    const hasDelay = baseline > ready && baseline <= maxTime;
    const beforeSamples = samples.filter((s) => s.time < ready);
    const afterSamples = samples.filter((s) => s.time > ready);
    const etaPt = hasEta && etaResult ? [toPoint(ready, etaResult.score)] : [];
    const beforePoints =
      beforeSamples.length && etaPt.length
        ? [
            ...beforeSamples.map((s) => toPoint(s.time, s.result.score)),
            ...etaPt,
          ].join(" ")
        : "";
    const afterPoints =
      afterSamples.length && etaPt.length
        ? [
            ...etaPt,
            ...afterSamples.map((s) => toPoint(s.time, s.result.score)),
          ].join(" ")
        : !hasEta
          ? samples.map((s) => toPoint(s.time, s.result.score)).join(" ")
          : "";
    const etaX = x(ready);
    const defaultX = x(baseline);
    const defaultY = y(score);
    const defaultLabel =
      baseline === c.secondsRemaining &&
      ready + checkInDelay > c.secondsRemaining
        ? "Deadline"
        : `+${durationMinutes(Math.round((baseline - ready) / 60))}`;
    const close = hasEta && hasDelay && defaultX - etaX < 18;
    const hideEtaText = close && defaultX > 88;
    const etaAlign = close
      ? " is-left"
      : etaX < 12
        ? " is-right"
        : etaX > 88
          ? " is-left"
          : "";
    const defaultAlign =
      defaultX > 88 ? " is-left" : close || defaultX < 12 ? " is-right" : "";
    preview.hidden = false;
    preview.innerHTML = `<div class="score-row"><b></b><span></span></div>
      <div class="score-chart">
        <div class="score-scale" aria-hidden="true"><span>${fmt(high)}</span><span>${high === low ? "" : fmt(low)}</span></div>
        <div class="score-plot" aria-hidden="true">
          ${hasEta ? `<span class="score-guide score-eta${etaAlign}" style="left:${etaX}%">${hideEtaText ? "" : "ETA"}</span>` : ""}
          ${hasDelay ? `<span class="score-guide score-default${defaultAlign}" style="left:${defaultX}%">${defaultLabel}</span>` : ""}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            ${hasDelay ? `<rect x="${etaX}" y="0" width="${defaultX - etaX}" height="100" class="score-delay-band"/>` : ""}
            <line x1="0" y1="${defaultY}" x2="100" y2="${defaultY}" class="score-default-level" vector-effect="non-scaling-stroke"/>
            ${beforePoints ? `<polyline points="${beforePoints}" class="score-curve score-curve-faster" vector-effect="non-scaling-stroke"/>` : ""}
            ${afterPoints ? `<polyline points="${afterPoints}" class="score-curve" vector-effect="non-scaling-stroke"/>` : ""}
          </svg><span class="score-default-dot" style="left:${defaultX}%;top:${defaultY}%"></span><i></i>
        </div>
      <input type="range" aria-label="Projected finish time" min="${min}" max="${max}" step="15" value="0">
      <div class="score-row"><span>${edgeLabel(minTime, ready, c.secondsRemaining)}</span><button type="button" class="text-button">Reset to default</button><span>${edgeLabel(maxTime, ready, c.secondsRemaining)}</span></div></div>`;
    const slider = preview.querySelector("input");
    const marker = preview.querySelector("i");
    const summaryOffsetEl = details.querySelector(".score-summary-offset");
    function update() {
      const { minutes, time, result } =
        samples[(Number(slider.value) - min) / 15];
      const delta = result.score - score;
      const offset = relativeToEta(time, ready, c.secondsRemaining);
      const label = `Finish ${eventTime(c.observedAt + time)} · ${offset}`;
      details.querySelector("summary b").textContent =
        `${fmt(result.score)} CXP`;
      summaryOffsetEl.textContent = time === ready ? "" : ` · ${offset}`;
      details.querySelector(".score-breakdown").innerHTML = breakdown(result);
      details.querySelector(".score-timing").textContent = timing(
        time,
        ready,
        c.secondsRemaining,
      );
      preview.querySelector("b").textContent = label;
      preview.querySelector(".score-row span").textContent = minutes
        ? `${delta > 0 ? "+" : ""}${fmt(delta)} CXP vs. default`
        : "Default";
      slider.setAttribute(
        "aria-valuetext",
        `${label}, ${fmt(result.score)} CXP`,
      );
      marker.style.left = x(time) + "%";
      marker.style.top = y(result.score) + "%";
    }
    slider.oninput = update;
    function reset() {
      slider.value = "0";
      update();
    }
    preview.querySelector("button").onclick = reset;
    details.ontoggle = () => {
      if (!details.open) reset();
    };
    slider.value = String(Math.min(max, Math.max(min, saved)));
    update();
  }
  if (previous) expand();
  else
    details.ontoggle = () => {
      if (details.open) expand();
    };
}
