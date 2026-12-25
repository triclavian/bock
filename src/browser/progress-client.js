// Session cache scoped to each Egg ID. Refreshes request only the new tail.
export function createProgressClient(fetcher = fetch, maxAccounts = 4) {
  const cache = new Map();
  let revision = 0;
  return {
    clear(eid) {
      ++revision;
      cache.delete(eid);
    },
    async load(eid, signal) {
      const generation = revision;
      const previous = cache.get(eid) || [];
      const after = previous.reduce((latest, s) => Math.max(latest, s.t), 0);
      const rows = new Map(previous.map((s) => [s.t, s]));
      let before;
      do {
        const response = await fetcher("/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          body: JSON.stringify({ eid, before, after: after || undefined }),
        });
        let data = null;
        try {
          data = await response.json();
        } catch {}
        if (!response.ok || !data)
          throw Error(data?.error || "Could not load progress.");
        if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
        for (const row of data.snapshots) rows.set(row.t, row);
        if (data.nextCursor && before && data.nextCursor >= before)
          throw Error("Invalid progress cursor.");
        before = data.nextCursor;
      } while (before);
      const result = [...rows.values()].sort((a, b) => a.t - b.t);
      // An invalidation during the request must not restore the invalidated cache.
      if (
        generation === revision &&
        (cache.get(eid) === previous || !cache.has(eid))
      ) {
        cache.delete(eid);
        if (cache.size >= maxAccounts) cache.delete(cache.keys().next().value);
        cache.set(eid, result);
      }
      return result;
    },
  };
}
