const COMPACT_QUERY = "(max-width: 700px)";
const CARD_SELECTOR = "[data-card-tip]";
const TIP_SELECTOR = ".artifact-detail-tip";

let activeHider = null;

function stripIds(root) {
  if (root.removeAttribute) root.removeAttribute("id");
  for (const el of root.querySelectorAll?.("[id]") || [])
    el.removeAttribute("id");
}

function directText(el) {
  let text = "";
  for (const node of el.childNodes || []) {
    if (node.nodeType === 3) text += node.nodeValue || "";
  }
  return text.trim();
}

export function buildArtifactDetail(card, doc = card.ownerDocument) {
  const wrap = doc.createElement("div");
  wrap.className = "member-gear-tip artifact-detail-body";

  const sourceHeader = card.querySelector(".artifact-header");
  if (sourceHeader) {
    const header = sourceHeader.cloneNode(true);
    for (const glow of header.querySelectorAll("artifact-glow"))
      glow.replaceChildren();
    for (const craft of header.querySelectorAll(".tier-craft")) craft.remove();
    stripIds(header);
    wrap.append(header);
  }

  const changeNote = card
    .querySelector(".loadout-change")
    ?.getAttribute("title")
    ?.trim();
  if (changeNote) {
    const note = doc.createElement("div");
    note.className = "artifact-detail-note";
    note.textContent = changeNote;
    wrap.append(note);
  }

  const sourceEffect = card.querySelector(".art-effect");
  if (sourceEffect) {
    const effect = sourceEffect.cloneNode(true);
    stripIds(effect);
    wrap.append(effect);
  }

  const sourceStones = card.querySelectorAll(".stone-slots > .stone-box");
  if (sourceStones.length) {
    const slots = doc.createElement("div");
    slots.className = "stone-slots";
    for (const box of sourceStones) {
      if (box.classList.contains("empty")) {
        const empty = doc.createElement("div");
        empty.className = "stone-box empty";
        const name = doc.createElement("div");
        name.className = "stone-name";
        name.textContent = "Empty slot";
        empty.append(name);
        slots.append(empty);
      } else {
        const clone = box.cloneNode(true);
        stripIds(clone);
        slots.append(clone);
      }
    }
    wrap.append(slots);
  }

  const feeTip = card.querySelector(".socket-fee-tip");
  if (feeTip) {
    const section = doc.createElement("div");
    section.className = "craft-tip-section";
    for (const child of feeTip.children) {
      const clone = child.cloneNode(true);
      stripIds(clone);
      section.append(clone);
    }
    if (section.children.length) wrap.append(section);
  }

  const craftEl = card.querySelector(".artifact-craft");
  if (craftEl) {
    const craftTip = craftEl.querySelector(".artifact-craft-tip");
    const label = directText(craftEl);
    const section = doc.createElement("div");
    section.className = "craft-tip-section";
    if (label && /^Can craft\b/i.test(label)) {
      const title = doc.createElement("span");
      title.className = "craft-tip-title";
      title.textContent = label;
      section.append(title);
    }
    if (craftTip) {
      for (const child of craftTip.children) {
        if (child.classList.contains("craft-tip-title")) continue;
        const clone = child.cloneNode(true);
        stripIds(clone);
        section.append(clone);
      }
    } else if (label && !section.children.length) {
      const heading = doc.createElement("span");
      heading.className = "craft-tip-heading";
      heading.textContent = label;
      section.append(heading);
    }
    if (section.children.length) wrap.append(section);
  }

  return wrap;
}

export function hideArtifactDetailTip() {
  activeHider?.();
}

export function mountArtifactDetailTip(doc) {
  const tip = doc.getElementById("artifact-detail-tip");
  if (!tip) return { hide() {} };
  const view = doc.defaultView;
  let activeCard = null;
  let pinnedCard = null;
  let hideTimer;

  const isCompact = () => !!view.matchMedia?.(COMPACT_QUERY)?.matches;
  const triggerFor = (target) => {
    const card = target?.closest?.(CARD_SELECTOR);
    return card && isCompact() ? card : null;
  };

  const hide = () => {
    view.clearTimeout(hideTimer);
    tip.hidden = true;
    activeCard = null;
    pinnedCard = null;
  };

  const show = (card, { pin = false } = {}) => {
    view.clearTimeout(hideTimer);
    if (!card?.isConnected) return;
    const sameCard = activeCard === card && !tip.hidden;
    activeCard = card;
    if (pin) pinnedCard = card;
    else if (pinnedCard && pinnedCard !== card) pinnedCard = null;
    if (!sameCard) {
      tip.replaceChildren(buildArtifactDetail(card, doc));
      tip.hidden = false;
    }
    const rect = card.getBoundingClientRect();
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const vw =
      view.visualViewport?.width ||
      doc.documentElement.clientWidth ||
      view.innerWidth;
    const vh =
      view.visualViewport?.height ||
      doc.documentElement.clientHeight ||
      view.innerHeight;
    tip.style.left =
      Math.max(
        12,
        Math.min(rect.left + rect.width / 2 - width / 2, vw - width - 12),
      ) + "px";
    tip.style.top =
      Math.max(
        12,
        rect.top >= height + 20
          ? rect.top - height - 8
          : Math.min(rect.bottom + 8, vh - height - 12),
      ) + "px";
  };

  doc.addEventListener("mouseover", (event) => {
    if (event.target.closest?.(TIP_SELECTOR)) view.clearTimeout(hideTimer);
    const trigger = triggerFor(event.target);
    if (trigger && trigger !== activeCard) show(trigger);
  });

  doc.addEventListener("mouseout", (event) => {
    if (!activeCard || pinnedCard === activeCard) return;
    const next = event.relatedTarget;
    if (!next || (!activeCard.contains(next) && !tip.contains(next)))
      hideTimer = view.setTimeout(hide, 120);
  });

  doc.addEventListener("focusin", (event) => {
    const trigger = triggerFor(event.target);
    if (trigger) show(trigger);
  });

  doc.addEventListener("focusout", (event) => {
    const trigger = triggerFor(event.target);
    if (trigger && pinnedCard !== trigger) hide();
  });

  doc.addEventListener("click", (event) => {
    const trigger = triggerFor(event.target);
    if (trigger) {
      if (pinnedCard === trigger && !tip.hidden) hide();
      else show(trigger, { pin: true });
      return;
    }
    if (activeCard && !event.target.closest?.(TIP_SELECTOR)) hide();
  });

  doc.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hide();
      return;
    }
    if (
      event.target.matches?.(CARD_SELECTOR) &&
      isCompact() &&
      ["Enter", " "].includes(event.key)
    ) {
      event.preventDefault();
      if (pinnedCard === event.target && !tip.hidden) hide();
      else show(event.target, { pin: true });
    }
  });

  doc.addEventListener(
    "scroll",
    (event) => {
      if (!event.target.closest?.(TIP_SELECTOR)) hide();
    },
    true,
  );

  view.addEventListener("resize", hide);

  activeHider = hide;
  return { hide };
}
