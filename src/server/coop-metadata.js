// Request-local teammate identities and freshness markers are never serialized.
export const coopMemberIds = new WeakMap();
export const freshCoopStatuses = new WeakSet();
