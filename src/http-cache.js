// If-None-Match uses weak comparison for GET/HEAD, including lists and '*'.
export function cachedResponse(req, body, headers) {
  const read = req.method === "GET" || req.method === "HEAD";
  const etag = headers.etag;
  const unchanged =
    read &&
    req.headers
      .get("if-none-match")
      ?.split(",")
      .some((value) => {
        const tag = value.trim();
        return tag === "*" || tag.replace(/^W\//, "") === etag;
      });
  return new Response(unchanged || req.method === "HEAD" ? null : body, {
    status: unchanged ? 304 : 200,
    headers,
  });
}
