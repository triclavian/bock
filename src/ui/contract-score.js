import { contractScore } from "../domain/contract-score.js";
import { $, durationMinutes, eventTime, fmt } from "./display.js";

function breakdown({
  noRuns,
  runCap,
  runBonus,
  flatBonus,
  ratio,
  speed,
  artifacts,
}) {
  const bonus = flatBonus ? `+${flatBonus}% AA/AAA` : "Token bonus excluded";
  return `<div>${fmt(ratio)}× fair share · ${fmt(speed)}× speed · +${fmt(artifacts)}% artifacts · ${bonus}</div>
    ${runCap ? `<div>Without runs <b>${fmt(noRuns)} CXP</b> · Max runs +${runBonus}%</div>` : ""}`;
}

function timing(time, ready, deadline) {
  if (time === deadline) return "Check-in at deadline";
  const minutes = Math.round((time - ready) / 60);
  if (!minutes) return "No check-in delay";
  if (minutes < 0) return `${durationMinutes(-minutes)} before production ETA`;
  return `Includes ${durationMinutes(minutes)} for check-in`;
}

function offsetLabel(minutes) {
  return minutes
    ? (minutes > 0 ? "+" : "−") + durationMinutes(Math.abs(minutes))
    : "Default";
}

export function renderScore(container, forecast, previous) {
  const { c, ready } = forecast;
  const checkInDelay = Number($("contract-delay").value) * 60;
  const estimate = contractScore({ c, ready, checkInDelay });
  if (!estimate) return;
  const baseline = Math.min(ready + checkInDelay, c.secondsRemaining);
  const { score, runCap } = estimate;
  const assumption = runCap
    ? ` with ${runCap} chicken ${runCap === 1 ? "run" : "runs"}`
    : "";
  const details = document.createElement("details");
  details.className = "contract-score";
  details.dataset.delay = String(checkInDelay);
  details.innerHTML = `<summary>Est. score <b>${fmt(score)} CXP</b>${assumption}</summary>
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
    // Include prompt check-in even with a 12-hour preference.
    const earlier = Math.max(480, checkInDelay / 60);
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
    const scores = samples.map((s) => s.result.score);
    const high = Math.max(...scores),
      low = Math.min(...scores);
    const x = (minutes) => (100 * (minutes - min)) / (max - min);
    const y = (value) =>
      high === low ? 50 : (100 * (high - value)) / (high - low);
    const points = samples
      .map((s) => `${x(s.minutes)},${y(s.result.score)}`)
      .join(" ");
    preview.hidden = false;
    preview.innerHTML = `<div class="score-row"><b></b><span></span></div>
      <div class="score-chart">
        <div class="score-scale" aria-hidden="true"><span>${fmt(high)}</span><span>${high === low ? "" : fmt(low)}</span></div>
        <div class="score-plot" aria-hidden="true">
          <span class="score-eta" style="left:${x(0)}%">Default</span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline points="${points}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/>
          </svg><i></i>
        </div>
      <input type="range" aria-label="Finish time relative to default" min="${min}" max="${max}" step="15" value="0">
      <div class="score-row"><span>${offsetLabel(min)}</span><button type="button" class="text-button">Reset to default</button><span>${offsetLabel(max)}</span></div></div>`;
    const slider = preview.querySelector("input");
    const marker = preview.querySelector("i");
    function update() {
      const { minutes, time, result } =
        samples[(Number(slider.value) - min) / 15];
      const delta = result.score - score;
      const label = `Finish ${eventTime(c.observedAt + time)} · ${offsetLabel(minutes)}`;
      details.querySelector("summary b").textContent =
        `${fmt(result.score)} CXP`;
      details.querySelector(".score-breakdown").innerHTML = breakdown(result);
      details.querySelector(".score-timing").textContent = timing(
        time,
        ready,
        c.secondsRemaining,
      );
      preview.querySelector("b").textContent = label;
      preview.querySelector(".score-row span").textContent = minutes
        ? `${delta > 0 ? "+" : ""}${fmt(delta)} CXP vs. default`
        : "";
      slider.setAttribute(
        "aria-valuetext",
        `${label}, ${fmt(result.score)} CXP`,
      );
      marker.style.left = x(minutes) + "%";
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
