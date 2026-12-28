import {planSync} from "./main.js";
import {requestApi} from "./roadmap-api.js";

const get = id => document.getElementById(id);
const categories = {bug: "오류 제보", course: "과목 정보 수정", suggestion: "개선 의견", other: "기타"};
const screens = {plan: "수강계획표", courses: "과목선택표", mypage: "MyPage", references: "이수규정·권장 로드맵"};
const actions = {login: "로그인", signup: "인증번호 보내기", verify: "인증하고 로그인",
  recover: "재설정 인증번호 보내기", reset: "비밀번호 변경"};
const instructions = {
  login: "이메일과 비밀번호를 입력하세요.",
  signup: "가입에 사용할 이메일과 8자 이상의 비밀번호를 입력하세요.",
  verify: "가입할 때 입력한 이메일과 인증번호를 입력하세요.",
  recover: "계정의 이메일 주소를 입력하세요.",
  reset: "이메일 인증번호와 새 비밀번호를 입력하세요."
};
const authStatus = get("account-status");
const accountDialog = get("account-dialog");
const accountModes = get("account-modes");
const accountForm = get("account-form");
const accountSubmit = get("account-submit");
const password = accountForm.elements.password;
const code = accountForm.elements.code;
const logoutButton = get("account-logout");
const feedbackStatus = get("feedback-status");
const feedbackDialog = get("feedback-dialog");
const feedbackForm = get("feedback-form");
const feedbackSend = get("feedback-send");
const inbox = get("feedback-inbox");
const inboxItems = get("feedback-items");
const inboxStatus = get("feedback-inbox-status");
const refreshButton = get("feedback-refresh");
const moreButton = get("feedback-more");
const dateFormat = new Intl.DateTimeFormat("ko-KR", {dateStyle: "medium", timeStyle: "short"});

let user = null;
let ready = false;
let operator = false;
let mode = "login";
let page = 0;
let loadingInbox = false;
let sending = false;
let accountPending = false;
let resumeFeedback = false;
let submissionScreen = "plan";

function chooseMode(next) {
  mode = next;
  const usesPassword = ["login", "signup", "reset"].includes(mode);
  const usesCode = ["verify", "reset"].includes(mode);
  password.value = "";
  code.value = "";
  password.disabled = !usesPassword;
  password.required = usesPassword;
  password.minLength = mode === "login" ? 0 : 8;
  password.autocomplete = mode === "login" ? "current-password" : "new-password";
  code.disabled = !usesCode;
  code.required = usesCode;
  get("account-password-field").hidden = !usesPassword;
  get("account-code-field").hidden = !usesCode;
  accountSubmit.textContent = actions[mode];
  authStatus.textContent = instructions[mode];
  for (const button of accountModes.querySelectorAll("[data-account-mode]")) {
    const active = button.dataset.accountMode === (mode === "reset" ? "recover" : mode);
    button.setAttribute("aria-pressed", String(active));
  }
}

function showSession(sessionUser, isOperator = false) {
  if (user?.id !== sessionUser?.id) feedbackForm.reset();
  user = sessionUser;
  planSync.setAccount(user?.id, () => {
    chooseMode("login");
    showSession(null);
    authStatus.textContent = "계정 수강계획을 불러오려면 다시 로그인하세요.";
  });
  operator = Boolean(user && isOperator);
  get("account-open").textContent = user ? "계정" : "로그인";
  accountForm.hidden = !ready || Boolean(user);
  accountModes.hidden = accountForm.hidden;
  logoutButton.hidden = !user;
  feedbackForm.hidden = !user;
  get("feedback-login").hidden = !ready || Boolean(user);
  authStatus.textContent = user?.email ?? (ready ? instructions[mode] : "로그인 기능을 사용할 수 없습니다.");
  feedbackStatus.textContent = user ? "" : ready ? "피드백을 보내려면 로그인하세요." : "피드백 전송 기능을 사용할 수 없습니다.";
  inbox.hidden = !operator;
  if (!operator) {
    page = 0;
    loadingInbox = false;
    inboxItems.replaceChildren();
    moreButton.hidden = true;
    refreshButton.disabled = false;
    moreButton.disabled = false;
  }
}

async function readFeedback(reset) {
  if (!operator || loadingInbox) return;
  const accountId = user.id;
  loadingInbox = true;
  moreButton.disabled = true;
  refreshButton.disabled = true;
  if (reset) {
    page = 0;
    inboxItems.replaceChildren();
  }
  inboxStatus.textContent = "불러오는 중…";
  try {
    const {items, more} = await requestApi({query: "?view=feedback&page=" + page});
    if (user?.id !== accountId) return;
    for (const record of items) {
      const item = document.createElement("li");
      const detail = document.createElement("div");
      detail.className = "feedback-meta";
      detail.textContent = [categories[record.category], screens[record.screen],
        dateFormat.format(new Date(record.created_at))].filter(Boolean).join(" · ");
      const content = document.createElement("p");
      content.textContent = record.message;
      item.append(detail, content);
      inboxItems.append(item);
    }
    page += 1;
    moreButton.hidden = !more;
    inboxStatus.textContent = inboxItems.children.length ? "" : "받은 피드백이 없습니다.";
  } catch (error) {
    if (user?.id !== accountId) return;
    if (error.status === 401) showSession(null);
    else inboxStatus.textContent = error.message;
  } finally {
    if (user?.id === accountId) {
      loadingInbox = false;
      moreButton.disabled = false;
      refreshButton.disabled = false;
    }
  }
}

get("account-open").addEventListener("click", () => {
  resumeFeedback = false;
  accountDialog.showModal();
});
get("feedback-open").addEventListener("click", () => {
  submissionScreen = document.querySelector('[data-screen-link][aria-current="page"]')?.dataset.screenLink ?? "plan";
  feedbackDialog.showModal();
  if (operator) void readFeedback(true);
});
get("feedback-login").addEventListener("click", () => {
  resumeFeedback = true;
  feedbackDialog.close();
  accountDialog.showModal();
});
refreshButton.addEventListener("click", () => void readFeedback(true));
moreButton.addEventListener("click", () => void readFeedback(false));

accountModes.addEventListener("click", event => {
  const next = event.target.closest("[data-account-mode]")?.dataset.accountMode;
  if (!accountPending && Object.hasOwn(actions, next)) chooseMode(next);
});
accountDialog.addEventListener("close", () => {
  password.value = "";
  code.value = "";
});

accountForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!ready || user || accountPending) return;
  const action = mode;
  const body = {action, ...Object.fromEntries(new FormData(accountForm))};
  accountPending = true;
  accountSubmit.disabled = true;
  authStatus.textContent = "처리 중…";
  try {
    const data = await requestApi({body});
    if (action === "signup" || action === "recover") {
      chooseMode(action === "signup" ? "verify" : "reset");
      authStatus.textContent = "이메일로 받은 인증번호를 입력하세요.";
      code.focus();
    } else if (action === "reset") {
      chooseMode("login");
      authStatus.textContent = "비밀번호를 변경했습니다. 새 비밀번호로 로그인하세요.";
      password.focus();
    } else {
      password.value = "";
      code.value = "";
      showSession(data.user, data.isOperator);
      if (resumeFeedback && accountDialog.open) {
        resumeFeedback = false;
        accountDialog.close();
        feedbackDialog.showModal();
        if (operator) void readFeedback(true);
      }
    }
  } catch (error) {
    authStatus.textContent = error.message;
  } finally {
    accountPending = false;
    accountSubmit.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await planSync.flush();
    await requestApi({body: {action: "logout"}});
    chooseMode("login");
    showSession(null);
  } catch (error) {
    authStatus.textContent = error.message;
  } finally {
    logoutButton.disabled = false;
  }
});

feedbackForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!user || sending) return;
  const accountId = user.id;
  const {message, category} = Object.fromEntries(new FormData(feedbackForm));
  if (!message.trim()) {
    feedbackStatus.textContent = "피드백 내용을 입력하세요.";
    return;
  }
  sending = true;
  feedbackSend.disabled = true;
  feedbackStatus.textContent = "전송 중…";
  try {
    await requestApi({body: {action: "feedback", message: message.trim(), category, screen: submissionScreen}});
    if (user?.id !== accountId) return;
    feedbackForm.reset();
    feedbackStatus.textContent = "피드백을 보냈습니다.";
    if (operator) void readFeedback(true);
  } catch (error) {
    if (user?.id !== accountId) return;
    if (error.status === 401) showSession(null);
    feedbackStatus.textContent = error.message;
  } finally {
    sending = false;
    feedbackSend.disabled = false;
  }
});

async function startAccount() {
  chooseMode("login");
  authStatus.textContent = "로그인 기능을 확인하고 있습니다.";
  try {
    const data = await requestApi();
    ready = true;
    showSession(data.user, data.isOperator);
  } catch (error) {
    showSession(null);
    authStatus.textContent = error.message;
  }
}

void startAccount();
