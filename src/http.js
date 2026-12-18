const textDecoder = new TextDecoder();
// Bound bytes while streaming, including decompressed upstream bodies.
async function readLimited(stream, maxBytes, declaredLength = null) {
  const oversized = () =>
    Object.assign(Error("Response too large."), { code: "BODY_TOO_LARGE" });
  if (Number(declaredLength) > maxBytes) {
    await stream?.cancel();
    throw oversized();
  }
  const reader = stream?.getReader();
  if (!reader) return new Uint8Array();
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw oversized();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
async function readJsonBody(req, { maxBytes = 1024 } = {}) {
  let bytes;
  try {
    bytes = await readLimited(
      req.body,
      maxBytes,
      req.headers.get("content-length"),
    );
  } catch (error) {
    if (error.code === "BODY_TOO_LARGE")
      throw Object.assign(Error("Request too large."), {
        status: 413,
        code: error.code,
      });
    throw error;
  }
  try {
    const data = JSON.parse(textDecoder.decode(bytes));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw Error();
    return data;
  } catch {
    throw Object.assign(Error("Invalid JSON body."), { status: 400 });
  }
}
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
// Browser requests may mutate tracking; reject cross-site form and fetch calls.
// Origin-less clients remain supported. This is a browser boundary, not ID ownership.
function isSameOrigin(req) {
  const origin = req.headers.get("origin");
  return (
    (!origin || origin === new URL(req.url).origin) &&
    req.headers.get("sec-fetch-site") !== "cross-site"
  );
}
export { readLimited, readJsonBody, json, isSameOrigin };
