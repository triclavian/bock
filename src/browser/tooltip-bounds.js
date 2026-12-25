const viewportInset = 12;
const tipGap = 8;

// Keep bubbles inside the viewport without changing their anchor or table scrolling.
export function clampTooltip(tip, viewportWidth, viewportLeft = 0) {
  tip.style.setProperty("--tip-shift", "0px");
  const rect = tip.getBoundingClientRect();
  const left = Math.max(
    viewportLeft + viewportInset,
    Math.min(
      rect.left,
      viewportLeft + viewportWidth - rect.width - viewportInset,
    ),
  );
  const shift = left - rect.left;
  tip.style.setProperty("--tip-shift", shift + "px");
  return shift;
}

function positionAnchoredTooltip(tip, trigger, doc) {
  const view = doc.defaultView;
  const viewport = view.visualViewport;
  const width =
    viewport?.width || doc.documentElement.clientWidth || view.innerWidth;
  const height =
    viewport?.height || doc.documentElement.clientHeight || view.innerHeight;
  const left = viewport?.offsetLeft || 0;
  const top = viewport?.offsetTop || 0;
  const anchor = trigger.getBoundingClientRect();
  if (typeof tip.showPopover === "function") {
    tip.popover = "manual";
    if (!tip.matches(":popover-open")) tip.showPopover();
    tip.style.left = anchor.left + "px";
  }
  tip.toggleAttribute(
    "data-offscreen",
    anchor.bottom <= top || anchor.top >= top + height,
  );
  tip.style.setProperty(
    "--anchored-tip-width",
    Math.max(0, width - 2 * viewportInset) + "px",
  );

  const above = anchor.top - top - viewportInset - tipGap;
  const below = top + height - anchor.bottom - viewportInset - tipGap;
  const naturalHeight = tip.scrollHeight + tip.offsetHeight - tip.clientHeight;
  const openBelow = naturalHeight > above && below > above;
  const maxHeight = Math.max(0, openBelow ? below : above);
  tip.dataset.placement = openBelow ? "below" : "above";
  tip.style.setProperty("--anchored-tip-height", maxHeight + "px");
  if (tip.hasAttribute("popover")) {
    tip.style.top =
      (openBelow
        ? anchor.bottom + tipGap
        : anchor.top - tipGap - tip.offsetHeight) + "px";
  }
  if (naturalHeight > maxHeight) tip.tabIndex = 0;
  else tip.removeAttribute("tabindex");
  clampTooltip(tip, width, left);
}

export function mountTooltipBounds(doc) {
  const triggers =
    ".tracking-help, .stat, .artifact-craft, .tank-amount, .socket-fee, .ship-flight-details";
  const anchoredTips =
    ".artifact-craft-tip, .ship-flight-tip, .tracking-tooltip";
  let active;
  let hoveredAnchor;
  let focusedAnchor;
  let pinnedAnchor;
  const fit = (trigger) => {
    const tip = trigger?.querySelector(anchoredTips);
    if (tip) positionAnchoredTooltip(tip, trigger, doc);
  };
  const hidePopoverSafe = (tip) => {
    if (!tip || typeof tip.hidePopover !== "function") return;
    try {
      if (tip.matches(":popover-open")) tip.hidePopover();
    } catch {}
  };
  const closeUnused = (trigger) => {
    if (
      trigger &&
      trigger !== hoveredAnchor &&
      trigger !== focusedAnchor &&
      trigger !== pinnedAnchor
    ) {
      trigger.removeAttribute("data-open");
      if (trigger.hasAttribute("aria-expanded"))
        trigger.setAttribute("aria-expanded", "false");
      hidePopoverSafe(trigger.querySelector(anchoredTips));
    }
  };
  const dismissAll = () => {
    const prevHover = hoveredAnchor;
    const prevFocus = focusedAnchor;
    const prevPinned = pinnedAnchor;
    hoveredAnchor = undefined;
    focusedAnchor = undefined;
    pinnedAnchor = undefined;
    closeUnused(prevHover);
    if (prevFocus !== prevHover) closeUnused(prevFocus);
    if (prevPinned !== prevHover && prevPinned !== prevFocus)
      closeUnused(prevPinned);
  };
  const position = (event) => {
    const trigger = event.target.closest?.(triggers);
    const tip = trigger?.querySelector('[role="tooltip"]');
    if (!tip) return;
    if (tip.matches(anchoredTips)) {
      if (event.type === "mouseover") {
        if (hoveredAnchor && hoveredAnchor !== trigger) {
          const prev = hoveredAnchor;
          hoveredAnchor = trigger;
          closeUnused(prev);
        } else hoveredAnchor = trigger;
      } else {
        if (focusedAnchor && focusedAnchor !== trigger) {
          const prev = focusedAnchor;
          focusedAnchor = trigger;
          closeUnused(prev);
        } else focusedAnchor = trigger;
      }
      fit(trigger);
      return;
    }
    active = tip;
    clampTooltip(
      tip,
      doc.documentElement.clientWidth || doc.defaultView.innerWidth,
    );
  };
  doc.addEventListener("mouseover", position);
  doc.addEventListener("focusin", position);
  doc.addEventListener("click", (event) => {
    const trigger = event.target.closest?.(".tracking-help");
    if (!trigger || event.target.closest?.('[role="tooltip"]')) return;
    event.preventDefault();
    if (pinnedAnchor === trigger) {
      pinnedAnchor = undefined;
      if (hoveredAnchor === trigger) hoveredAnchor = undefined;
      if (focusedAnchor === trigger) focusedAnchor = undefined;
      closeUnused(trigger);
      return;
    }
    const prev = pinnedAnchor;
    pinnedAnchor = trigger;
    if (prev && prev !== trigger) closeUnused(prev);
    trigger.setAttribute("data-open", "");
    if (trigger.hasAttribute("aria-expanded"))
      trigger.setAttribute("aria-expanded", "true");
    fit(trigger);
  });
  doc.addEventListener("pointerdown", (event) => {
    if (pinnedAnchor && !pinnedAnchor.contains(event.target)) {
      const prev = pinnedAnchor;
      pinnedAnchor = undefined;
      if (hoveredAnchor === prev) hoveredAnchor = undefined;
      if (focusedAnchor === prev) focusedAnchor = undefined;
      closeUnused(prev);
    }
  });
  doc.addEventListener("mouseout", (event) => {
    if (
      hoveredAnchor?.contains(event.target) &&
      !hoveredAnchor.contains(event.relatedTarget)
    ) {
      const previous = hoveredAnchor;
      hoveredAnchor = undefined;
      closeUnused(previous);
    }
  });
  doc.addEventListener("focusout", (event) => {
    if (
      focusedAnchor?.contains(event.target) &&
      !focusedAnchor.contains(event.relatedTarget)
    ) {
      const previous = focusedAnchor;
      focusedAnchor = undefined;
      closeUnused(previous);
    }
  });
  doc.addEventListener("keydown", (event) => {
    if (event.key === "Escape") dismissAll();
  });
  doc.addEventListener(
    "close",
    (event) => {
      if (event.target?.tagName === "DIALOG") dismissAll();
    },
    true,
  );
  const refitAnchoredTips = (event) => {
    if (event?.target?.matches?.(anchoredTips)) return;
    if (hoveredAnchor?.isConnected) fit(hoveredAnchor);
    if (focusedAnchor?.isConnected && focusedAnchor !== hoveredAnchor)
      fit(focusedAnchor);
    if (
      pinnedAnchor?.isConnected &&
      pinnedAnchor !== hoveredAnchor &&
      pinnedAnchor !== focusedAnchor
    )
      fit(pinnedAnchor);
  };
  doc.addEventListener("scroll", refitAnchoredTips, {
    capture: true,
    passive: true,
  });
  doc.defaultView.visualViewport?.addEventListener("resize", refitAnchoredTips);
  doc.defaultView.visualViewport?.addEventListener("scroll", refitAnchoredTips);
  doc.defaultView.addEventListener("resize", () => {
    refitAnchoredTips();
    if (active?.isConnected)
      clampTooltip(
        active,
        doc.documentElement.clientWidth || doc.defaultView.innerWidth,
      );
  });
}
