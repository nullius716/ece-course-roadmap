const planTable = "roadmap_plans";
const columns = "revision,plan,updated_at";
const choiceGroups = new Set(["culture", "history", "society", "veritas", "elective"]);
const manualGroups = new Set(["free", "outside", "business", "program", "pending"]);
const reservedKeys = new Set(["__proto__", "constructor", "prototype"]);

const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = value => typeof value === "string" && value.length <= 500;
const count = (value, limit = 1000) => Number.isSafeInteger(value) && value >= 0 && value <= limit;
const optional = (value, check) => value == null || check(value);
const records = (value, check) => object(value) && Object.entries(value).every(([key, item]) =>
  key.length <= 500 && !reservedKeys.has(key) && check(item, key));
const credits = value => Number.isFinite(value) && value >= 0 && value <= 30 && Number.isInteger(value * 2);

export const planBodyLimit = 128 * 1024;

export function validPlanWrite(revision, plan) {
  return count(revision, 2147483646) && object(plan) &&
    records(plan.entries, entry => object(entry) &&
      optional(entry.term, value => count(value, 100)) && optional(entry.credits, credits) &&
      optional(entry.customName, text)) &&
    Array.isArray(plan.manual) && plan.manual.length <= 1000 && plan.manual.every(row =>
      object(row) && text(row.id) && text(row.name) && manualGroups.has(row.group) &&
      optional(row.term, value => count(value, 100)) && optional(row.slot, count) &&
      optional(row.credits, credits) && optional(row.programId, text)) &&
    records(plan.choices, (slots, group) => choiceGroups.has(group) && Array.isArray(slots) &&
      slots.length <= 1000 && slots.every(slot => optional(slot, text))) &&
    records(plan.manualSlotMinimums, value => count(value)) &&
    Array.isArray(plan.programSelections) && plan.programSelections.length <= 3 &&
      plan.programSelections.every(row => object(row) && optional(row.id, text) && optional(row.type, text)) &&
    count(plan.sequence, Number.MAX_SAFE_INTEGER) &&
    ["", "yes", "no"].includes(plan.firstYearLnl) && typeof plan.fifthYear === "boolean" &&
    optional(plan.firstYearBroad, value => typeof value === "boolean") &&
    Array.isArray(plan.gpaEligibleTerms) && plan.gpaEligibleTerms.every(value => count(value, 100));
}

export async function loadPlan(db, userId) {
  const rows = await db.table(planTable, {params: {user_id: "eq." + userId, select: columns, limit: 1}});
  return rows[0] ?? null;
}

export async function savePlan(db, userId, revision, plan) {
  const body = {revision: revision + 1, plan, updated_at: new Date().toISOString()};
  const rows = revision === 0
    ? await db.table(planTable, {
      method: "POST", params: {on_conflict: "user_id", select: columns},
      prefer: "resolution=ignore-duplicates,return=representation", body: {...body, user_id: userId}
    })
    : await db.table(planTable, {
      method: "PATCH", params: {user_id: "eq." + userId, revision: "eq." + revision, select: columns},
      prefer: "return=representation", body
    });
  return rows?.[0] ?? null;
}
