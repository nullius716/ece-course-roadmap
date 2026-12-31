import {requestApi} from "./roadmap-api.js";

const saveDelay = 160;
const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random().toString(36).slice(2);

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function plansMatch(left, right) {
  const stable = plan => JSON.stringify({...plan, firstYearBroad: plan?.firstYearBroad === true}, (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value);
  return stable(left) === stable(right);
}

function hasGuestPlan(plan) {
  return Object.keys(plan.entries).length > 0 || plan.manual.length > 0 ||
    Object.values(plan.choices).some(slots => slots.some(Boolean)) ||
    Object.values(plan.manualSlotMinimums).some(Boolean) ||
    plan.programSelections.some(selection => selection.type || selection.id) ||
    Boolean(plan.firstYearLnl || plan.firstYearBroad || plan.fifthYear || plan.gpaEligibleTerms.length);
}

export function connectPlanSync({guestKey, capture, restore, readGuest}) {
  const board = document.getElementById("plan-sync");
  const status = document.getElementById("plan-sync-status");
  const retry = document.getElementById("plan-sync-retry");
  const choices = document.getElementById("plan-sync-choice");
  const keepAccount = document.getElementById("plan-sync-account");
  const keepLocal = document.getElementById("plan-sync-local");
  const planViews = ["plan-screen", "courses", "mypage"].map(id => document.getElementById(id));
  let guest = {plan: capture(), id: readStorage(guestKey)?.guestDraftId ?? ""};
  let lastStoredGuestId = guest.id;
  let active = null;

  function display(message, {locked = false, canRetry = false, conflict = false} = {}) {
    board.hidden = !active;
    status.textContent = message;
    retry.hidden = !canRetry;
    choices.hidden = !conflict;
    for (const view of planViews) view.inert = locked;
  }

  function saveGuest(plan, id) {
    guest = {plan, id};
    const saved = writeStorage(guestKey, {...plan, guestDraftId: id});
    if (saved) lastStoredGuestId = id;
    return saved;
  }

  function refreshGuest() {
    const saved = readStorage(guestKey);
    if (saved && (saved.guestDraftId ?? "") !== lastStoredGuestId) {
      guest = {plan: readGuest(), id: saved.guestDraftId ?? ""};
      lastStoredGuestId = guest.id;
    }
    if (!guest.id && hasGuestPlan(guest.plan)) saveGuest(guest.plan, newId());
  }

  function rememberGuest(context, id) {
    if (id) writeStorage(context.key + ":guest", id);
  }

  function clearDraft(context, draft) {
    if (!draft) return;
    try {
      if (readStorage(context.key)?.stamp === draft.stamp) localStorage.removeItem(context.key);
    } catch {
      // The copy in memory is already reconciled.
    }
  }

  function queueDraft(context, plan, guestId = context.pending?.guestId ?? "") {
    context.pending = {plan, guestId, revision: context.revision, stamp: newId()};
    context.backedUp = writeStorage(context.key, context.pending);
  }

  function showConflict(context, record, local, guestConflict) {
    context.revision = record?.revision ?? 0;
    context.conflict = {record, local, guestConflict};
    keepLocal.textContent = guestConflict ? "비회원 계획으로 저장" : "이 기기에서 수정한 계획으로 저장";
    restore(record?.plan);
    display(guestConflict
      ? "비회원 계획과 계정 계획이 달라요. 비회원 계획을 선택하면 계정에 저장된 계획을 교체합니다."
      : "다른 기기에서 계정 계획이 바뀌었어요. 이 기기의 계획을 선택하면 서버의 계획을 교체합니다.",
    {locked: true, conflict: true});
  }

  async function load(context) {
    if (context.loading) return;
    context.loading = true;
    display("계정 수강계획을 불러오는 중…", {locked: true});
    try {
      const params = new URLSearchParams({view: "plan", accountId: context.id});
      const {record} = await requestApi({query: "?" + params});
      if (active !== context) return;
      context.revision = record?.revision ?? 0;
      const draft = context.pending;
      if (draft) {
        if (record && plansMatch(record.plan, draft.plan)) {
          clearDraft(context, draft);
          rememberGuest(context, draft.guestId);
          context.pending = null;
        } else if (draft.revision !== context.revision) {
          showConflict(context, record, draft, false);
          return;
        } else {
          restore(draft.plan);
          display("이 기기의 수강계획 변경을 저장하는 중…");
          void flush();
          return;
        }
      }

      const candidate = context.guest;
      if (candidate && readStorage(context.key + ":guest") !== candidate.id) {
        if (!record) {
          restore(candidate.plan);
          queueDraft(context, capture(), candidate.id);
          display("비회원 계획을 계정에 저장하는 중…");
          void flush();
          return;
        }
        if (!plansMatch(record.plan, candidate.plan)) {
          showConflict(context, record, {plan: candidate.plan, guestId: candidate.id}, true);
          return;
        }
        rememberGuest(context, candidate.id);
      }
      restore(record?.plan);
      display(record ? "계정 수강계획 · 저장됨" : "계정 수강계획 · 편집하면 자동 저장");
    } catch (error) {
      if (active !== context) return;
      if ([401, 403].includes(error.status)) context.onExpired();
      else {
        context.revision = null;
        display("계정 수강계획을 불러오지 못했어요.", {locked: true, canRetry: true});
      }
    } finally {
      context.loading = false;
    }
  }

  function acknowledge(context, draft, record) {
    context.revision = record.revision;
    rememberGuest(context, draft.guestId);
    clearDraft(context, draft);
    if (context.pending !== draft) {
      const pending = context.pending;
      context.pending = {...pending, revision: record.revision};
      if (readStorage(context.key)?.stamp === pending.stamp || !context.backedUp) {
        context.backedUp = writeStorage(context.key, context.pending);
      }
      return;
    }
    context.pending = null;
    if (active === context) display(draft.guestId ? "비회원 수강계획을 계정에 저장했어요." : "계정 수강계획 · 저장됨");
  }

  async function send(context, draft) {
    display("계정 수강계획을 저장하는 중…");
    try {
      const {record} = await requestApi({body: {action: "save-plan", accountId: context.id,
        revision: draft.revision, plan: draft.plan}});
      acknowledge(context, draft, record);
      return true;
    } catch (error) {
      const record = error.data?.record;
      if (error.status === 409 && record && plansMatch(record.plan, draft.plan)) {
        acknowledge(context, draft, record);
        return true;
      }
      if (active !== context) return false;
      if ([401, 403].includes(error.status)) {
        context.onExpired();
      } else if (error.status === 409) {
        showConflict(context, record, context.pending, false);
      } else {
        display(context.backedUp
          ? "계정에 저장하지 못했어요. 변경은 이 브라우저에 임시 저장됐어요."
          : "계정과 이 브라우저에 저장하지 못했어요. 페이지를 닫기 전에 다시 시도해 주세요.",
        {canRetry: true});
      }
      return false;
    }
  }

  async function flush() {
    const context = active;
    if (!context) return;
    window.clearTimeout(context.timer);
    while (active === context && context.pending && context.revision !== null && !context.conflict) {
      context.saving ??= send(context, context.pending).finally(() => { context.saving = null; });
      if (!await context.saving) break;
    }
  }

  function choose(useLocal) {
    const context = active;
    if (!context?.conflict) return;
    const {record, local} = context.conflict;
    context.conflict = null;
    if (useLocal) {
      restore(local.plan);
      queueDraft(context, capture(), local.guestId);
      void flush();
    } else {
      clearDraft(context, context.pending);
      context.pending = null;
      rememberGuest(context, local.guestId);
      restore(record?.plan);
      display(record ? "계정 수강계획을 불러왔어요." : "계정 수강계획 · 편집하면 자동 저장");
    }
  }

  function retrySync() {
    if (!active || active.conflict) return;
    if (active.revision === null) void load(active);
    else void flush();
  }

  retry.addEventListener("click", retrySync);
  window.addEventListener("online", retrySync);
  keepAccount.addEventListener("click", () => choose(false));
  keepLocal.addEventListener("click", () => choose(true));

  return {
    setAccount(id, onExpired) {
      if (active?.id === id) return;
      if (active) window.clearTimeout(active.timer);
      refreshGuest();
      if (!id) {
        active = null;
        restore(guest.plan);
        display("");
        return;
      }
      const key = guestKey + ":account:" + id;
      const cached = readStorage(key);
      const pending = cached?.plan && Number.isInteger(cached.revision) && cached.stamp ? cached : null;
      active = {id, key, onExpired, pending, backedUp: Boolean(pending), revision: null,
        guest: guest.id ? guest : null, conflict: null, loading: false, saving: null, timer: null};
      restore(null);
      void load(active);
    },
    recordEdit() {
      const plan = capture();
      if (!active) return saveGuest(plan, newId());
      if (active.revision === null || active.conflict) return true;
      queueDraft(active, plan);
      display("수강계획 변경을 저장하는 중…");
      window.clearTimeout(active.timer);
      active.timer = window.setTimeout(() => void flush(), saveDelay);
      return true;
    },
    flush
  };
}
