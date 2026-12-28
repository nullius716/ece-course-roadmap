export async function requestApi({body, query = ""} = {}) {
  const options = {credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(40000)};
  if (body) Object.assign(options, {method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body)});
  const response = await fetch("./api/roadmap" + query, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error ?? "서버에 연결하지 못했습니다. 다시 시도해 주세요.");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}
