import {createHash, randomBytes} from "node:crypto";
import {openSupabase} from "../server/supabase.js";
import {loadPlan, planBodyLimit, savePlan, validPlanWrite} from "../server/plans.js";

const sessionTable = "roadmap_sessions";
const feedbackTable = "roadmap_feedback";
const adminTable = "roadmap_feedback_admins";
const sessionAge = 7 * 24 * 60 * 60;
const pageSize = 30;
const maxBody = 8192;
const categories = new Set(["bug", "course", "suggestion", "other"]);
const screens = new Set(["plan", "courses", "mypage", "references"]);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(body, status = 200, headers = {}) {
  return Response.json(body, {status, headers: {
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers
  }});
}

function sessionCookie(request) {
  const secure = process.env.VERCEL === "1" || new URL(request.url).protocol === "https:";
  const name = secure ? "__Host-roadmap_session" : "roadmap_session";
  const prefix = name + "=";
  const token = request.headers.get("cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(prefix))?.slice(prefix.length);
  return {
    hash: /^[A-Za-z0-9_-]{43}$/.test(token ?? "") ? sessionHash(token) : null,
    header: (value, age) => prefix + value + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + age +
      (secure ? "; Secure" : "")
  };
}

function sessionHash(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function readBody(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new HttpError(403, "이 사이트에서 다시 시도해 주세요.");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new HttpError(415, "JSON 요청이 필요합니다.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "입력값을 확인해 주세요.");
  const decoder = new TextDecoder();
  let length = 0;
  let raw = "";
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > planBodyLimit) {
      await reader.cancel();
      throw new HttpError(413, "입력 내용이 너무 깁니다.");
    }
    raw += decoder.decode(value, {stream: true});
  }
  let body;
  try {
    body = JSON.parse(raw + decoder.decode());
  } catch {
    throw new HttpError(400, "입력값을 확인해 주세요.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "입력값을 확인해 주세요.");
  if (body.action !== "save-plan" && length > maxBody) throw new HttpError(413, "입력 내용이 너무 깁니다.");
  return body;
}

function credentials(body, {password = false, newPassword = false, code = false} = {}) {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "이메일 주소를 확인해 주세요.");
  }
  const fields = {email};
  if (password || newPassword) {
    const value = body.password;
    if (typeof value !== "string" || value.length < (newPassword ? 8 : 1) ||
        Buffer.byteLength(value, "utf8") > (newPassword ? 72 : 512)) {
      throw new HttpError(400, newPassword
        ? "비밀번호는 8자 이상, UTF-8로 72바이트 이내로 입력해 주세요."
        : "비밀번호를 확인해 주세요.");
    }
    fields.password = value;
  }
  if (code) {
    if (typeof body.code !== "string" || !/^\d{6,10}$/.test(body.code.trim())) {
      throw new HttpError(400, "이메일로 받은 인증번호를 입력해 주세요.");
    }
    fields.token = body.code.trim();
  }
  return fields;
}

function accountName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  return name.length <= 40 && !/[\p{Cc}\p{Bidi_Control}]/u.test(name) ? name : "";
}

function requiredAccountName(value) {
  const name = accountName(value);
  if (!name) throw new HttpError(400, "이름을 1~40자로 입력해 주세요.");
  return name;
}

function nameFromAuthUser(user) {
  const metadata = user?.user_metadata;
  return accountName(metadata?.full_name) || accountName(metadata?.name);
}

function authResult(result, fallback, {hideDuplicate = false} = {}) {
  if (result.ok) return result.data;
  const code = result.data?.error_code ?? result.data?.code;
  if (hideDuplicate && ["user_already_exists", "email_exists"].includes(code)) return null;
  if (result.status === 429) throw new HttpError(429, "요청이 많아요. 잠시 후 다시 시도해 주세요.");
  if (code === "email_not_confirmed") throw new HttpError(401, "이메일 인증을 먼저 완료해 주세요.");
  if (code === "weak_password") throw new HttpError(400, "비밀번호 정책에 맞는 다른 비밀번호를 사용해 주세요.");
  if (result.status >= 500) throw new Error("Auth service unavailable");
  throw new HttpError(400, fallback);
}

async function activeSession(db, cookie) {
  if (!cookie.hash) return null;
  const rows = await db.table(sessionTable, {params: {
    select: "user_id,email", token_hash: "eq." + cookie.hash, expires_at: "gt." + new Date().toISOString(), limit: 1
  }});
  return rows[0] ?? null;
}

async function canReadFeedback(db, userId) {
  const rows = await db.table(adminTable, {params: {select: "user_id", user_id: "eq." + userId, limit: 1}});
  return rows.length === 1;
}

async function endProviderSession(db, token) {
  if (!token) return;
  await db.auth("logout", {method: "POST", params: {scope: "local"}, accessToken: token}).catch(() => {});
}

async function startSession(db, cookie, providerSession) {
  const user = providerSession?.user;
  const token = providerSession?.access_token;
  try {
    if (!user?.id || !user.email || !user.email_confirmed_at || !token) {
      throw new HttpError(401, "이메일 인증을 먼저 완료해 주세요.");
    }
    const id = randomBytes(32).toString("base64url");
    const now = Date.now();
    const isOperator = await canReadFeedback(db, user.id);
    const previous = cookie.hash ? ",token_hash.eq." + cookie.hash : "";
    await db.table(sessionTable, {method: "DELETE", params: {
      or: "(expires_at.lte." + new Date(now).toISOString() + previous + ")"
    }});
    await db.table(sessionTable, {method: "POST", body: {
      token_hash: sessionHash(id), user_id: user.id, email: user.email,
      expires_at: new Date(now + sessionAge * 1000).toISOString()
    }});
    return json({user: {id: user.id, email: user.email, name: nameFromAuthUser(user)}, isOperator},
      200, {"Set-Cookie": cookie.header(id, sessionAge)});
  } finally {
    await endProviderSession(db, token);
  }
}

function planOwner(session, expectedId) {
  if (!session) throw new HttpError(401, "수강계획을 저장하려면 다시 로그인하세요.");
  if (expectedId !== session.user_id) throw new HttpError(403, "로그인 계정이 바뀌었습니다.");
  return session.user_id;
}

async function handleGet(db, request, cookie) {
  const params = new URL(request.url).searchParams;
  const session = await activeSession(db, cookie);
  if (params.get("view") === "plan") {
    const userId = planOwner(session, params.get("accountId"));
    return json({record: await loadPlan(db, userId)});
  }
  if (params.get("view") !== "feedback") {
    const [isOperator, profile] = session ? await Promise.all([
      canReadFeedback(db, session.user_id),
      db.authAdminUser(session.user_id).catch(() => null)
    ]) : [false, null];
    const name = profile?.ok ? nameFromAuthUser(profile.data) : "";
    const user = session ? {id: session.user_id, email: session.email, name} : null;
    const headers = !session && cookie.hash ? {"Set-Cookie": cookie.header("", 0)} : {};
    return json({user, isOperator}, 200, headers);
  }
  if (!session) throw new HttpError(401, "로그인이 필요합니다.");
  if (!await canReadFeedback(db, session.user_id)) throw new HttpError(403, "운영자에게만 받은함이 열립니다.");
  const page = Number(params.get("page") ?? 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 10000) throw new HttpError(400, "페이지를 확인해 주세요.");
  const rows = await db.table(feedbackTable, {params: {
    select: "id,category,message,screen,created_at", order: "created_at.desc,id.desc",
    offset: page * pageSize, limit: pageSize + 1
  }});
  return json({items: rows.slice(0, pageSize), more: rows.length > pageSize});
}

async function resetPassword(db, body) {
  const {email, token, password} = credentials(body, {newPassword: true, code: true});
  const verified = authResult(await db.auth("verify", {
    method: "POST", body: {email, token, type: "recovery"}
  }), "인증번호가 맞지 않거나 만료됐습니다.");
  const accessToken = verified?.access_token;
  if (!accessToken || !verified?.user?.id) throw new Error("Recovery session unavailable");
  try {
    authResult(await db.auth("user", {method: "PUT", accessToken, body: {password}}),
      "비밀번호를 변경하지 못했습니다. 새 비밀번호를 확인해 주세요.");
    await db.table(sessionTable, {method: "DELETE", params: {user_id: "eq." + verified.user.id}});
    return json({ok: true});
  } finally {
    await endProviderSession(db, accessToken);
  }
}

async function handlePost(db, request, cookie) {
  const body = await readBody(request);
  switch (body.action) {
    case "signup": {
      const name = requiredAccountName(body.name);
      const result = await db.auth("signup", {method: "POST", body: {
        ...credentials(body, {newPassword: true}), data: {full_name: name}
      }});
      const data = authResult(result, "가입 인증번호를 보내지 못했습니다.", {hideDuplicate: true});
      if (data?.access_token) {
        await endProviderSession(db, data.access_token);
        throw new HttpError(503, "가입을 처리할 수 없습니다. 운영자에게 문의해 주세요.");
      }
      return json({ok: true});
    }
    case "verify": {
      const result = await db.auth("verify", {method: "POST", body: {
        ...credentials(body, {code: true}), type: "email"
      }});
      return startSession(db, cookie, authResult(result, "인증번호가 맞지 않거나 만료됐습니다."));
    }
    case "login": {
      const result = await db.auth("token", {method: "POST", params: {grant_type: "password"},
        body: credentials(body, {password: true})});
      return startSession(db, cookie, authResult(result, "이메일 또는 비밀번호가 맞지 않습니다."));
    }
    case "recover": {
      authResult(await db.auth("recover", {method: "POST", body: credentials(body)}),
        "재설정 인증번호를 보내지 못했습니다.", {hideDuplicate: true});
      return json({ok: true});
    }
    case "reset":
      return resetPassword(db, body);
    case "update-name": {
      const session = await activeSession(db, cookie);
      if (!session) throw new HttpError(401, "이름을 저장하려면 다시 로그인하세요.");
      const name = requiredAccountName(body.name);
      authResult(await db.authAdminUser(session.user_id, {
        method: "PUT", body: {user_metadata: {full_name: name}}
      }), "이름을 저장하지 못했습니다. 다시 시도해 주세요.");
      return json({name});
    }
    case "logout":
      if (cookie.hash) await db.table(sessionTable, {method: "DELETE", params: {token_hash: "eq." + cookie.hash}});
      return json({ok: true}, 200, {"Set-Cookie": cookie.header("", 0)});
    case "save-plan": {
      const userId = planOwner(await activeSession(db, cookie), body.accountId);
      if (!validPlanWrite(body.revision, body.plan)) {
        throw new HttpError(400, "수강계획의 입력 형식 또는 크기를 확인해 주세요.");
      }
      const record = await savePlan(db, userId, body.revision, body.plan);
      return record ? json({record}) : json({
        error: "다른 기기에서 수강계획이 바뀌었습니다.", record: await loadPlan(db, userId)
      }, 409);
    }
    case "feedback": {
      const session = await activeSession(db, cookie);
      if (!session) throw new HttpError(401, "로그인이 필요합니다.");
      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (!message || message.length > 2000 || !categories.has(body.category) || !screens.has(body.screen)) {
        throw new HttpError(400, "피드백 종류, 화면, 내용을 확인해 주세요.");
      }
      await db.table(feedbackTable, {method: "POST", body: {
        user_id: session.user_id, category: body.category, message, screen: body.screen
      }});
      return json({ok: true}, 201);
    }
    default:
      throw new HttpError(400, "지원하지 않는 요청입니다.");
  }
}

export default {
  async fetch(request) {
    const db = openSupabase();
    if (!db) return json({error: "로그인과 피드백이 아직 연결되지 않았습니다."}, 503);
    try {
      const cookie = sessionCookie(request);
      if (request.method === "GET") return await handleGet(db, request, cookie);
      if (request.method === "POST") return await handlePost(db, request, cookie);
      return json({error: "지원하지 않는 요청입니다."}, 405, {Allow: "GET, POST"});
    } catch (error) {
      if (error instanceof HttpError) return json({error: error.message}, error.status);
      return json({error: "서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."}, 503);
    }
  }
};
