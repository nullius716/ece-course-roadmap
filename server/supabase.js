export function openSupabase() {
  const url = process.env.SUPABASE_URL?.trim();
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url ?? "") ||
      !/^sb_publishable_[\w-]+$/.test(publishableKey ?? "") ||
      !/^sb_secret_[\w-]+$/.test(secretKey ?? "")) return null;

  async function call(path, {key, method = "GET", params, body, accessToken, prefer}) {
    const requestUrl = new URL(path, url);
    requestUrl.search = new URLSearchParams(params).toString();
    const headers = {apikey: key};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (accessToken) headers.Authorization = "Bearer " + accessToken;
    if (prefer) headers.Prefer = prefer;
    const response = await fetch(requestUrl, {
      method, headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });
    const data = await response.json().catch(() => null);
    return {ok: response.ok, status: response.status, data};
  }

  return {
    auth(path, options = {}) {
      return call("/auth/v1/" + path, {...options, key: publishableKey});
    },
    authAdminUser(id, options = {}) {
      return call("/auth/v1/admin/users/" + encodeURIComponent(id), {...options, key: secretKey});
    },
    async table(name, options = {}) {
      const {ok, data} = await call("/rest/v1/" + name, {
        prefer: "return=minimal", ...options, key: secretKey
      });
      if (!ok) throw new Error("Database request failed");
      return data;
    }
  };
}
