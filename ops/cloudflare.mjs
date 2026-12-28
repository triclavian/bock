const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } =
  process.env;
if (!token || !/^[a-f0-9]{32}$/.test(account))
  throw Error("Check deployment credentials");
export async function api(path, method = "GET", payload, bearer = token) {
  const form = payload instanceof FormData;
  const response = await fetch(
    "https://api.cloudflare.com/client/v4/accounts/" + account + "/" + path,
    {
      method,
      headers: {
        Authorization: "Bearer " + bearer,
        ...(form ? {} : { "Content-Type": "application/json" }),
      },
      body: form ? payload : JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.success) {
    const code = data?.errors?.[0]?.code;
    // Never print a database error body, bind values or credentials.
    throw Error(
      path.split("/").slice(0, 2).join("/") +
        " " +
        method +
        " HTTP " +
        response.status +
        " code " +
        code +
        (bearer === token && path.startsWith("workers/")
          ? " " + String(data?.errors?.[0]?.message).slice(0, 350)
          : ""),
    );
  }
  return data.result;
}
export async function database(create = false) {
  if ((await api("workers/subdomain")).subdomain !== "triclavian")
    throw Error("Wrong workers.dev account");
  const name = "bock-progress";
  let db = (await api("d1/database?name=" + name)).find(
    (row) => row.name === name,
  );
  if (!db && create) db = await api("d1/database", "POST", { name });
  if (!db?.uuid) throw Error("Missing D1 database");
  async function query(sql, params = []) {
    const result = await api("d1/database/" + db.uuid + "/query", "POST", {
      sql,
      params,
    });
    if (!result.length || result.some((row) => !row.success))
      throw Error("D1 operation failed");
    return result.at(-1).results;
  }
  return { id: db.uuid, query };
}
