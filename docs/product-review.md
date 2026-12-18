# Product review · October 28, 2026

Keep the current page structure: profile → farm → loadout → inventory → stones, with historical charts on Progress. The compact co-op table, individual loadout cards and on-demand PoV shift modal are useful patterns to extend. Avoid another dashboard redesign or additional permanent summary panels.

## Cleanup in this pass

- Inventory counts omit repeated totals and unnecessary arrangement counts. Clear filters resets search, family, rarity and slots together without changing the loadout, sort or layout.
- Empty inventories no longer imply a failed filter. The selection legend says “In loadout,” and hides when there are no cards.
- Stones show owned or craftable tiers, including slotted-only stones and zero-owned tiers that can be crafted. Empty tiers with no available craft and the redundant footer are omitted.
- Artifact advice says “See delivery set.” The Gusset shortcut clears incompatible filters before displaying its results.

## Follow-up decisions

| Area               | Decision                                                                                                                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| History management | Retain the lookup-by-ID model; the owner accepts this tradeoff. Keep explicit deletion confirmation and opt-out protections.                                                                                                       |
| PoV progress       | Show shift totals and changes in History and CSV, alongside a Daily table filter. Keep the existing chart layout. Older raw saves already contain shift counts, so chart projection upgrades expose them without new game lookups. |
| Prestige estimate  | Keep the current approximation, which scales from the original reference run. Optional per-user calibration may be useful later; no calibration UI is requested now.                                                               |
| Account controls   | Keep the visible account row; normal scrolling already moves it out of the way.                                                                                                                                                    |

Later, profile realistic large saves with clarity/resocket searches before adding more optimizer features. The existing grouped inventory already bounds card rendering; do not replace it with an indiscriminate list or a framework rewrite.

## Review coverage

Reviewed Dashboard, Progress, home/contract/PoV states, loadout comparisons, stones/crafting, completion details, settings, empty states, tracking controls and the relevant source boundaries. Inspected live Dashboard, Progress and saved PoV views with sample data. No player IDs were looked up, and no tracking preferences or history were changed by the review.
