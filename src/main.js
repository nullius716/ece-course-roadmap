import {broadAdmissionCourse, courseDefinitions} from "./data/courses.js";
import {courseSchedules, fourYearTerms, programCourseSchedules, terms} from "./data/offerings.js";
import {programCourses} from "./data/program-courses.js";
import {programDefinitions} from "./data/programs.js";
import {graduation, programRules, programTypes, registration} from "./data/requirements.js";
import {connectCoursePicker} from "./course-picker.js";
import {connectPlanSync} from "./plan-sync.js";

const catalog = courseDefinitions.map(course => ({
  ...course,
  terms: courseSchedules[course.id]?.terms ?? []
}));
const courseById = new Map(catalog.map(course => [course.id, course]));
const groups = {
  foundation: "학문의 기초", science: "기초과학·실험", culture: "문화 해석과 상상",
  history: "역사적 탐구와 철학적 사유", society: "인간의 이해와 사회 분석",
  veritas: "베리타스", required: "전공필수",
  designated: "선택전선", elective: "전공선택", outside: "타과 인정 전선",
  business: "경영대 지정 전선", free: "자유학점", program: "복부전 과목"
};
const storageKey = "ece-course-plan-v2";
const get = id => document.getElementById(id);
const pickerAttributes = ' aria-haspopup="listbox" aria-expanded="false" aria-controls="course-picker-list"';
const html = value => String(value ?? "").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]
);
const normalize = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, "");
const validTerm = term => Number.isInteger(term) && term >= 1 && term <= terms.length;
const validGpaTerm = term => validTerm(term) && term >= 5 && term % 2 === 1;
const validCredits = credits => Number.isFinite(credits) && credits >= 0 && credits <= 30 && Number.isInteger(credits * 2);
const uniqueTerms = numbers => [...new Set(numbers)].sort((a, b) => a - b);
const fmt = value => String(value);
const primaryProgramId = "electrical";

const programs = programDefinitions.map(program => ({
  ...program,
  courses: [...programCourses[program.id]],
  rules: programRules[program.id],
  courseSchedule: programCourseSchedules[program.id]
}));
const programById = new Map(programs.map(program => [program.id, program]));
const selectablePrograms = programs.filter(program => program.id !== primaryProgramId);
for (const program of programs) {
  if (!program.electivePrograms) continue;
  const courseCodes = new Set(program.courses.map(course => course[2]));
  for (const id of program.electivePrograms) {
    for (const [name, credits, code, , aliases] of programById.get(id).courses) {
      if (!code || courseCodes.has(code)) continue;
      program.courses.push([name, credits, code, "elective", aliases]);
      courseCodes.add(code);
    }
  }
}
const freePresets = catalog.filter(course => course.group === "free");
const firstYearLnlCourses = registration.firstYearLnlCourseIds.map(id => courseById.get(id));

function freePresetForName(name) {
  const value = courseKey(name);
  if (!value) return undefined;
  return freePresets.find(course => courseKey(course.name) === value || courseKey(course.code) === value ||
    course.aliases?.some(alias => courseKey(alias) === value));
}

const programChips = {
  required: "전필", elective: "전선", lab: "실험",
  foundation: "전공소양", core: "전공핵심", capstone: "심화필수", advanced: "전공심화",
  designated: "지정 전선", internal: "내규필수 전선", outside: "타과 전선",
  "ai-1": "전선필수 1영역", "ai-2": "전선필수 2영역",
  "ai-3": "전선필수 3영역", "ai-4": "전선필수 4영역",
  "tech-1": "전필 영역 1", "tech-2": "전필 영역 2", "tech-3": "전필 영역 3",
  "tech-4": "전필 영역 4", "tech-5": "전필 영역 5", "tech-6": "전필 영역 6"
};
const programAliases = {
  건설환경공학부: "civil", 전기정보공학부: primaryProgramId, 컴공: "computer",
  경영: "business", 경영학: "business", 경제: "economics", 경제학: "economics",
  철학: "philosophy", 물리학: "physics", 수학: "math"
};
const programNameKey = name => normalize(name).replace(/[()·]/g, "");
const primaryProgramNames = new Set(["전기정보공학부", "전기정보공학", "전정"]);

function isPrimaryProgram(selection) {
  return selection?.id === primaryProgramId ||
    ((!selection?.id || selection.id === "legacy") &&
      [selection?.name, selection?.legacyName].some(name => primaryProgramNames.has(programNameKey(name))));
}

function programForName(name, type) {
  if (!name) return undefined;
  const key = programNameKey(name);
  const matched = programById.get(programAliases[key]) ?? programs.find(program => {
    const label = programNameKey(program.name);
    return program.rules[type] && (key === label || label.replace(/학부$|학과$/, "") === key);
  });
  return matched?.rules[type] ? matched : undefined;
}

const programSlotCount = 3;
const selectableTypes = ["double", "minor", "joint"];

function resolveProgram(selection = {}) {
  if (isPrimaryProgram(selection)) return null;
  const {id, type, legacyName, legacyType, target} = selection;
  const current = programById.get(id);
  const rule = current?.rules[type];
  if (rule) {
    let courses = rule.departmentCoursesOnly ? programCourses[id] : current.courses;
    if (rule.excludedCourses?.length) {
      const excluded = new Set(rule.excludedCourses.map(courseKey));
      courses = courses.filter(([name, , code]) => !excluded.has(courseKey(name)) && !excluded.has(courseKey(code)));
    }
    return {...current, type, rule, courses};
  }
  if (id === "legacy" && type === legacyType && type && legacyName) {
    return {id, type, name: legacyName, courses: [], rule: {total: target, review: true}};
  }
  return null;
}

function activePrograms() {
  return state.programSelections.flatMap((selection, index) => {
    const program = resolveProgram(selection);
    return program ? [{...program, slot: index + 1}] : [];
  });
}

function programLabel(program) {
  return program.name + " · " + programTypes[program.type].label;
}

function programSectionId(program) {
  return "program-courses-" + (program?.id ?? "unassigned");
}

function restoreProgram(saved) {
  if (isPrimaryProgram(saved)) saved = undefined;
  const type = selectableTypes.includes(saved?.type) ? saved.type : "";
  const known = programById.get(saved?.id)?.rules[type]
    ? programById.get(saved.id) : programForName(saved?.name, type);
  const legacyName = saved?.legacyName || (!known && saved?.name) || "";
  const legacyType = selectableTypes.includes(saved?.legacyType) ? saved.legacyType : type;
  const target = typeof saved?.target === "number" && saved.target > 0 ? saved.target : null;
  return {type, id: known?.id ?? (legacyName && type && type === legacyType && saved?.id !== "" ? "legacy" : ""),
    legacyName, legacyType, target};
}

function restorePrograms(source = []) {
  const seen = new Set();
  return Array.from({length: programSlotCount}, (_, index) => {
    const selection = restoreProgram(source[index]);
    if (selection.id && seen.has(selection.id)) selection.id = "";
    if (selection.id) seen.add(selection.id);
    return selection;
  });
}

function kindsFor(program) {
  return ["required", "elective", ...(program?.rule.extraKinds ?? [])];
}

function kindLabel(program, kind) {
  return program?.rule.kindLabels?.[kind] ?? programChips[kind];
}

function kindForCourse(course, program) {
  const [name, , code, kind] = course;
  if (kind === "required" && program.rule.requiredCodes) {
    return program.rule.requiredCodes.includes(code) ? "required" : "elective";
  }
  const overrides = program.rule.kindOverrides;
  if (overrides && Object.hasOwn(overrides, name)) return overrides[name];
  const keepKind = program.rule.keepKindForCourseNames;
  if (keepKind && !keepKind.includes(name)) return "elective";
  return kindsFor(program).includes(kind) ? kind : "elective";
}

function suggestedCourse(text, program) {
  if (!program?.courses.length || !text) return null;
  const value = courseKey(text);
  if (!value) return null;
  return program.courses.find(([name, , code, , aliases = []]) =>
    courseKey(name) === value || (code && courseKey(code) === value) ||
    aliases.some(alias => courseKey(alias) === value)) ?? null;
}

const courseKey = value => normalize(value).replace(/[·･.,()\-]/g, "");
const broadAdmissionCourseKeys = new Set([broadAdmissionCourse.name, broadAdmissionCourse.code].map(courseKey));
const businessElectiveCodes = new Set(graduation.businessElectiveCodes.map(courseKey));
const graduateOutsideElectiveCodes = new Set(graduation.graduateOutsideElectiveCodes.map(courseKey));
const outsideCandidateCodes = new Set([
  ...graduation.outsideCandidatePrograms.flatMap(id => programCourses[id].map(course => course[2])),
  ...graduation.outsideCandidateCodes
].filter(Boolean).map(courseKey));
const primaryCourseCodes = new Set(programCourses[primaryProgramId].map(course => courseKey(course[2])));
const excludedOutsideElectiveCodes = new Set(graduation.excludedOutsideElectiveCodes.map(courseKey));
const outsideDuplicatePairs = graduation.outsideDuplicatePairs.map(pair => pair.map(courseKey));
const outsideReviewNote = "학부 확인 필요";

function recentOfferingNote(course) {
  const schedule = courseSchedules[course?.id];
  const notes = [schedule?.recent && "최근 개설 " + schedule.recent, schedule?.offeringNotice].filter(Boolean);
  if (notes.length) return notes.join(" · ");
  return ["required", "designated", "elective"].includes(course?.group) ? "최근 개설 미확인" : "";
}

function courseNotes(course, note) {
  return [note, recentOfferingNote(course)].filter(Boolean).join("\n");
}

function programScheduleNote(program, course) {
  const schedule = program?.courseSchedule?.[course?.[2]];
  if (!schedule) return "";
  return [
    schedule.recent && "최근 개설 " + schedule.recent,
    schedule.recommended && "권장 " + schedule.recommended,
    schedule.notice
  ].filter(Boolean).join("\n");
}

function selectedProgramKind(row, program) {
  if (!row) return "";
  const catalogOnly = program?.rule.departmentCoursesOnly;
  const course = row.programKindSource === "catalog" || catalogOnly
    ? suggestedCourse(row.code, program) ?? suggestedCourse(row.name, program)
    : null;
  return course ? kindForCourse(course, program) : catalogOnly ? "" : row.programKind ?? "";
}

function activeCourseKey(row, program) {
  const suggestion = suggestedCourse(row.code || row.name, program) ?? suggestedCourse(row.name, program);
  return courseKey(suggestion?.[0] ?? row.name);
}

const programElectiveKinds = new Set(["elective", "advanced", "designated", "internal",
  ...Object.keys(programChips).filter(kind => kind.startsWith("ai-"))]);

function courseIdentity(row, program) {
  const suggested = suggestedCourse(row.code, program) ?? suggestedCourse(row.name, program);
  const preset = ["free", "outside", "business"].includes(row.group) ? freePresetForName(row.name) : null;
  const name = courseKey(suggested?.[0] ?? preset?.name ?? row.name);
  const code = courseKey(suggested?.[2] || preset?.equivalentCode || preset?.code || row.code);
  const recognizedNumber = [businessElectiveCodes, graduateOutsideElectiveCodes, outsideCandidateCodes,
    excludedOutsideElectiveCodes, primaryCourseCodes].some(codes => codes.has(name));
  return {code: code || (recognizedNumber ? name : ""), name};
}

function sameCourse(left, right) {
  return left.code && right.code ? left.code === right.code : left.name === right.name;
}

function matchesOutsideCourse(outside, key, program) {
  return sameCourse(courseIdentity(outside, program), key);
}

function outsideApprovalGroup(row, program, blockedOutsideCodes) {
  if (!row?.name?.trim() || !program || program.id === primaryProgramId ||
      !graduation.overlapProgramTypes.includes(program.type) ||
      !kindsFor(program).includes(selectedProgramKind(row, program))) return "";

  const {code, name} = courseIdentity(row, program);
  if (primaryCourseCodes.has(code) || excludedOutsideElectiveCodes.has(code) || blockedOutsideCodes?.has(code) ||
      program.rule.excludedCourses?.some(course => [code, name].includes(courseKey(course))) ||
      freePresetForName(row.name)?.excludedFromMajorElective) return "";

  if (businessElectiveCodes.has(code)) return "business";
  if (graduateOutsideElectiveCodes.has(code) &&
      (!row.term || row.term >= graduation.graduateOutsideFirstTerm)) return "outside";
  return outsideCandidateCodes.has(code) ? "candidate" : "";
}

function degreeCourses(planned) {
  const current = new Map(activePrograms().map(program => [program.id, program]));
  const primary = planned.filter(row => !["program", "free", "outside", "business", "pending"].includes(row.group));
  const secondary = planned.filter(row => row.group === "program" && current.has(row.programId));
  const kept = [];
  const programRows = [];
  const overlapIds = new Set();
  const keyFor = row => courseIdentity(row, current.get(row.programId));
  const primaryKeys = primary.map(keyFor);
  const plannedCodes = new Set(planned.filter(row => row.group !== "pending").map(row => keyFor(row).code));
  const blockedOutsideCodes = new Set(outsideDuplicatePairs
    .filter(([primaryCode]) => plannedCodes.has(primaryCode)).map(([, outsideCode]) => outsideCode));
  const leadershipKeys = new Set(primary.filter(row => row.leadershipSeries)
    .flatMap(row => [courseKey(row.code), courseKey(row.name)]));

  for (const row of secondary) {
    const key = keyFor(row);
    if (programRows.some(item => item.row.programId === row.programId && sameCourse(item.key, key))) continue;
    programRows.push({row, key});
    const existing = kept.find(item => sameCourse(item.key, key));
    if (existing) {
      existing.programIds.push(row.programId);
      overlapIds.add(row.programId);
      existing.programIds.forEach(id => overlapIds.add(id));
    } else if (primaryKeys.some(primaryKey => sameCourse(primaryKey, key))) {
      overlapIds.add(row.programId);
    } else {
      kept.push({row, key, programIds: [row.programId]});
    }
  }

  const selected = new Map(kept.map(item => [item.row.id, item.programIds]));
  const outsideRows = planned.filter(row => row.group === "outside" || row.group === "business");
  const outsideDuplicates = new Set(outsideRows.filter(row => programRows.some(item =>
    matchesOutsideCourse(row, item.key, current.get(item.row.programId)))).map(row => row.id));
  const sharedOutside = [];
  const sharedKeys = [];
  const overlapStatus = new Map();
  const requested = programRows.filter(({row}) => row.outsideApproval).sort((left, right) =>
    current.get(left.row.programId).slot - current.get(right.row.programId).slot ||
    (left.row.slot ?? Infinity) - (right.row.slot ?? Infinity));

  for (const {row, key} of requested) {
    const program = current.get(row.programId);
    const approval = outsideApprovalGroup(row, program, blockedOutsideCodes);
    if (!approval) continue;
    if (!row.credits) {
      overlapStatus.set(row.id, "전선 분류·학점 확인");
    } else if (primaryKeys.some(primaryKey => sameCourse(primaryKey, key))) {
      overlapStatus.set(row.id, "전정 전공에 이미 반영");
    } else if (sharedKeys.some(sharedKey => sameCourse(sharedKey, key))) {
      overlapStatus.set(row.id, "같은 과목에 이미 적용");
    } else if (sharedOutside.length >= graduation.overlapCourseLimit) {
      overlapStatus.set(row.id, "중복인정 " + graduation.overlapCourseLimit + "과목 초과");
    } else {
      sharedKeys.push(key);
      sharedOutside.push({...row, group: approval === "business" ? "business" : "outside",
        needsOutsideReview: approval === "candidate"});
      overlapStatus.set(row.id, "중복인정에 포함 · 총학점 1회");
    }
  }

  const rows = planned.flatMap(row => {
    if (row.group === "pending" && row.programId === primaryProgramId) {
      const key = keyFor(row);
      if (primaryKeys.some(item => sameCourse(item, key)) || kept.some(item => sameCourse(item.key, key))) return [];
    }
    if (row.group === "program" && current.has(row.programId)) {
      return selected.has(row.id) ? [{...row, programIds: selected.get(row.id)}] : [];
    }
    if (["free", "outside", "business"].includes(row.group) &&
        (outsideDuplicates.has(row.id) || leadershipKeys.has(courseKey(row.name)) ||
          kept.some(item => sameCourse(item.key, keyFor(row))))) return [];
    if (["outside", "business"].includes(row.group) && freePresetForName(row.name)?.excludedFromMajorElective) {
      return [{...row, group: "free"}];
    }
    return [row];
  });
  return {rows, programRows: programRows.map(item => item.row), overlapIds, sharedOutside, overlapStatus,
    blockedOutsideCodes};
}

function auditProgram(planned, program) {
  const rule = program.rule;
  const excluded = new Set((rule.excludedCourses ?? []).map(courseKey));
  let rows = planned.filter(row => row.group === "program" && row.programId === program.id &&
    !excluded.has(courseKey(row.code)) && !excluded.has(courseKey(row.name)));
  let requiredCourses = rule.requireListed ? program.courses.filter(([, , , kind]) => kind === "required") : [];
  let minimumRequired = rule.required;
  const substitution = rule.requiredSubstitution;
  if (substitution) {
    const codeFor = row => (suggestedCourse(row.code, program) ?? suggestedCourse(row.name, program))?.[2];
    const completed = new Set(rows.filter(row => row.credits > 0).map(codeFor));
    // 두 경로를 모두 이수하면 원래 전필 조합을 적용하고 대체 과목은 합산하지 않는다.
    const useSubstitute = completed.has(substitution.course) &&
      !substitution.insteadOf.every(code => completed.has(code));
    const unused = useSubstitute ? substitution.insteadOf : [substitution.course];
    rows = rows.filter(row => !unused.includes(codeFor(row)));
    requiredCourses = requiredCourses.filter(([, , code]) => !unused.includes(code));
    if (useSubstitute) minimumRequired = substitution.required;
  }
  const currentKinds = kindsFor(program);
  const kindOf = row => {
    const kind = selectedProgramKind(row, program);
    return currentKinds.includes(kind) ? kind : "";
  };
  const forKind = kind => rows.filter(row => kindOf(row) === kind && row.credits > 0);
  const requiredKinds = new Set(["required", "foundation", "core", "capstone",
    ...Object.keys(programChips).filter(kind => kind.startsWith("tech-")),
    ...(rule.additionalRequiredKinds ?? [])]);
  const countable = rows.filter(row => kindOf(row));
  const excludeFromRequired = (rule.excludeFromRequired ?? []).map(normalize);
  const required = sum(countable.filter(row => requiredKinds.has(kindOf(row)) &&
    !excludeFromRequired.includes(normalize(row.name))));
  const outside = forKind("outside").sort((a, b) => b.credits - a.credits);
  const outsideCredits = rule.outsideLimit ? Math.min(rule.outsideLimit,
    sum(outside.slice(0, rule.outsideCourseLimit))) : 0;
  const electives = sum(countable.filter(row => programElectiveKinds.has(kindOf(row)))) + outsideCredits;
  const total = rule.requiredOnly ? required : sum(rule.classifiedOnly ? countable : rows) - sum(outside) + outsideCredits;
  const [requiredTarget, electiveTarget] = rule.alternate && required >= rule.alternate[0]
    ? rule.alternate : [minimumRequired, rule.elective];
  const limits = (rule.limits ?? []).map(([kind, label, threshold, unit]) => {
    const aiAreas = Object.keys(programChips).filter(key => key.startsWith("ai-"));
    const value = kind === "ai-areas" ? aiAreas.filter(key => forKind(key).length).length :
      kind === "ai-designated" ? sum(countable.filter(row => aiAreas.includes(kindOf(row)))) :
      unit === "과목" ? forKind(kind).length : sum(forKind(kind));
    return {label, threshold, unit, value};
  });
  const requiredNames = rule.requireListed
    ? requiredCourses.map(course => course[0])
    : rule.mustTake ?? [];
  const missingCourses = requiredNames.filter(name => !rows.some(row =>
    requiredKinds.has(kindOf(row)) &&
    row.credits > 0 && activeCourseKey(row, program) === courseKey(suggestedCourse(name, program)?.[0] ?? name)));
  const waiting = rows.filter(row => !kindOf(row)).length;
  return {required, electives, total, requiredTarget, electiveTarget, limits, missingCourses, waiting};
}

let storageFailed = false;

function migrateFreePresets(plan) {
  for (const course of freePresets) {
    const entry = plan.entries[course.id];
    if (!entry) continue;
    plan.manual.push({
      id: course.id, group: "free", term: entry.term || 0,
      name: entry.customName?.trim() || course.name, credits: course.credits
    });
    delete plan.entries[course.id];
  }
  return plan;
}

function migrateOutsideApprovals(plan) {
  const selected = plan.programSelections.map(resolveProgram).filter(Boolean);
  const programRows = plan.manual.filter(row => row.group === "program" && row.name?.trim());
  for (const row of plan.manual) {
    if (!["outside", "business"].includes(row.group) || !Object.hasOwn(row, "overlap")) continue;
    if (row.overlap && row.name?.trim()) {
      const match = programRows.find(candidate => {
        const program = selected.find(program => program.id === candidate.programId);
        return outsideApprovalGroup(candidate, program) &&
          matchesOutsideCourse(row, courseIdentity(candidate, program), program);
      });
      if (match && !Object.hasOwn(match, "outsideApproval")) match.outsideApproval = true;
    }
    delete row.overlap;
  }
  return plan;
}

function emptyPlan() {
  return {
    entries: {}, manual: [], choices: {}, sequence: 0, manualSlotMinimums: {},
    programSelections: restorePrograms(), firstYearLnl: "", firstYearBroad: false,
    fifthYear: false, gpaEligibleTerms: []
  };
}

function restorePlan(saved) {
  const defaults = emptyPlan();
  if (!saved || typeof saved.entries !== "object" || !Array.isArray(saved.manual)) return defaults;
  const {program: legacyProgram, freeSlotMinimum, guestDraftId, ...loaded} = saved;
  // 기존 공통 O/X에는 해당 학기 정보가 없으므로 개별 학기에 적용하지 않는다.
  delete loaded.meetsGpaThreshold;
  const migrated = !Array.isArray(loaded.programSelections);
  const savedPrograms = migrated ? [legacyProgram] : loaded.programSelections;
  const programSelections = restorePrograms(savedPrograms);
  const legacyId = isPrimaryProgram(legacyProgram) ? primaryProgramId : programSelections[0].id;
  const legacyWasPrimary = savedPrograms.some(selection => selection?.id === "legacy" && isPrimaryProgram(selection));
  const manual = saved.manual.map(row => {
    if (row.group !== "program") return row;
    const id = row.programId || (migrated ? legacyId : "");
    if (id === primaryProgramId || (id === "legacy" && legacyWasPrimary)) {
      const {programKind, programKindSource, slot, outsideApproval, ...course} = row;
      return {...course, group: "pending", programId: primaryProgramId};
    }
    return !row.programId && id ? {...row, programId: id} : row;
  });
  const plan = {
    ...defaults, ...loaded, entries: saved.entries ?? {}, choices: loaded.choices ?? {},
    manualSlotMinimums: loaded.manualSlotMinimums ?? {}, manual, programSelections,
    firstYearBroad: loaded.firstYearBroad === true,
    gpaEligibleTerms: Array.isArray(loaded.gpaEligibleTerms)
      ? uniqueTerms(loaded.gpaEligibleTerms.filter(validGpaTerm)) : []
  };
  if (migrated) {
    if (Array.isArray(plan.choices?.elective)) {
      const slots = plan.choices.elective;
      const lastSelected = slots.findLastIndex(Boolean);
      plan.choices.elective = slots.slice(0, Math.max(lastSelected + 1, slots.length - 7, 6));
    }
    if (Number.isSafeInteger(freeSlotMinimum) && freeSlotMinimum > 13) {
      plan.manualSlotMinimums.free = 3 + freeSlotMinimum - 13;
    }
  }
  return migrateOutsideApprovals(migrateFreePresets(plan));
}

function initialState() {
  const defaults = emptyPlan();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved.entries === "object" && Array.isArray(saved.manual)) return restorePlan(saved);
    const previous = JSON.parse(localStorage.getItem("ece-course-plan-basic-v1"));
    if (!Array.isArray(previous)) return defaults;

    for (const row of previous) {
      if (!row || typeof row.name !== "string" || !validCredits(row.credits)) continue;
      const term = terms.indexOf(row.semester) + 1;
      if (!validTerm(term)) continue;
      const match = catalog.find(course => normalize(course.name) === normalize(row.name));
      if (match && !defaults.entries[match.id] &&
          (match.group === "elective" || match.credits === null || match.credits === row.credits)) {
        defaults.entries[match.id] = { term, credits: row.credits };
      } else {
        defaults.manual.push({
          id: "manual-" + ++defaults.sequence, name: row.name, credits: row.credits,
          term, group: match ? "pending" : "free"
        });
      }
    }
  } catch {
    storageFailed = true;
  }
  return migrateFreePresets(defaults);
}

let state = initialState();

function activeTerms() {
  return state.fifthYear ? terms : fourYearTerms;
}

function activeTerm(term) {
  return validTerm(term) && term <= activeTerms().length;
}

function termCreditLimit(termIndex) {
  // 2026학년도 서울대 수강신청 안내의 전기·정보공학부 학부생 기준.
  // 정규학기와 계절학기는 학년마다 번갈아 배치된다.
  if (termIndex % 2 === 1) return registration.season;
  if (termIndex === 0 && state.firstYearBroad) return registration.broadFirstTerm;
  if (termIndex < 4) return registration.firstYear;
  return state.gpaEligibleTerms.includes(termIndex + 1) ? registration.gpaEligible : registration.regular;
}

function renderGpaTerms() {
  get("gpa-term-title").textContent = `직전 두 정규학기 평점평균 ${registration.gpaMinimum} 이상`;
  const visible = activeTerms();
  const rows = [];
  for (let start = 4; start < visible.length; start += 4) {
    const cells = [start, start + 2].map(index => {
      const term = index + 1;
      const eligible = state.gpaEligibleTerms.includes(term);
      const period = `${visible[index - 4]} · ${visible[index - 2]}`;
      return `<td><select data-gpa-term="${term}" aria-label="${visible[index]} 평점평균 요건" aria-describedby="gpa-period-${term}">
        <option value="no"${eligible ? "" : " selected"}>X</option>
        <option value="yes"${eligible ? " selected" : ""}>O</option>
      </select><small class="mypage-gpa-period" id="gpa-period-${term}">${period}</small></td>`;
    }).join("");
    rows.push(`<tr><th scope="row">${start / 4 + 1}학년</th>${cells}</tr>`);
  }
  get("gpa-term-rows").innerHTML = rows.join("");
}

function lnlAllowanceTerm(plannedByTerm) {
  // 두 학기 중 실제로 1학점 예외를 적용하면 상한 이내가 되는 학기를 우선한다.
  if (state.firstYearLnl !== "yes") return 0;
  const eligible = [1, 3].flatMap(term => {
    const courses = plannedByTerm[term - 1];
    const scheduled = courses.some(row => {
      const course = freePresetForName(row.name);
      return firstYearLnlCourses.includes(course) && row.credits === course.credits;
    });
    return scheduled ? [{term, excess: sum(courses) - termCreditLimit(term - 1)}] : [];
  });
  return (eligible.find(({excess}) => excess === registration.lnlExtraCredits) ??
    eligible.find(({excess}) => excess > 0) ?? eligible[0])?.term ?? 0;
}

function setFirstYearLnl(choice) {
  state.firstYearLnl = choice;
  if (choice !== "yes") {
    state.manual = state.manual.filter(row => !row.firstYearLnlCourse);
    return;
  }

  for (const course of firstYearLnlCourses) {
    const matches = state.manual.filter(row => freePresetForName(row.name) === course);
    const existing = matches.find(row => row.group === "free") ?? matches[0];
    if (existing) {
      if (existing.group !== "free") {
        existing.group = "free";
        delete existing.slot;
        delete existing.programId;
        delete existing.programKind;
        delete existing.programKindSource;
      }
      if (!validTerm(existing.term)) existing.term = course.terms[0];
      if (!validCredits(existing.credits)) existing.credits = course.credits;
      continue;
    }

    state.manual.push({
      id: "manual-" + ++state.sequence, group: "free",
      name: course.name, term: course.terms[0], credits: course.credits,
      firstYearLnlCourse: course.id
    });
  }
}

function store() {
  storageFailed = !planSync.recordEdit();
}

function courseCredits(course, entry = {}) {
  if (course.group !== "elective" && course.credits !== null) return course.credits;
  return validCredits(entry.credits) ? entry.credits : course.credits;
}

function allEntries() {
  const activeIds = new Set(activePrograms().map(program => program.id));
  const selected = state.firstYearBroad ? [broadAdmissionCourse] : [];
  for (const course of catalog) {
    const entry = state.entries[course.id];
    if (!entry || !activeTerm(entry.term)) continue;
    selected.push({
      ...course, ...entry, name: entry.customName?.trim() || course.name,
      credits: courseCredits(course, entry)
    });
  }
  const manual = state.manual.filter(row => row.name?.trim() && activeTerm(row.term) && validCredits(row.credits) &&
    (row.group !== "program" || !row.programId || activeIds.has(row.programId)) &&
    !(state.firstYearBroad && [row.name, row.code].some(value => broadAdmissionCourseKeys.has(courseKey(value)))));
  return [...selected, ...manual];
}

function sum(rows) {
  return rows.reduce((total, row) => total + (row.credits ?? 0), 0);
}

function auditCredits(rows, sharedOutside = []) {
  const byGroup = group => rows.filter(row => row.group === group);
  const creditIn = group => sum(byGroup(group));
  const scienceGroups = new Map();
  for (const row of byGroup("science")) {
    const pair = scienceGroups.get(row.pair) ?? [];
    pair.push(row);
    scienceGroups.set(row.pair, pair);
  }

  const acceptedScience = new Map();
  const orderedPairs = [...scienceGroups.values()].sort((a, b) => a[0].term - b[0].term || a[0].pair - b[0].pair);
  for (const pair of orderedPairs) {
    const [first, second] = pair;
    if (!second || first.term !== second.term || acceptedScience.has(first.field)) continue;
    acceptedScience.set(first.field, sum(pair));
  }
  const science = [...acceptedScience.values()].reduce((a, b) => a + b, 0);
  const foundationCore = creditIn("foundation");
  const foundation = foundationCore + science;
  const culture = creditIn("culture");
  const history = creditIn("history");
  const society = creditIn("society");
  const veritas = creditIn("veritas");
  const required = creditIn("required");
  const designated = creditIn("designated");
  const design = rows.find(row => row.id === graduation.designId)?.credits ?? 0;
  // 중복인정은 전정 전선 계산에만 더한다. 수강계획과 졸업 총학점은 rows에서 합산한다.
  const business = creditIn("business") + sum(sharedOutside.filter(row => row.group === "business"));
  const outside = creditIn("outside") + business + sum(sharedOutside.filter(row => row.group === "outside"));
  const recognized = Math.min(graduation.outsideElectiveLimit, outside - Math.max(0, business - graduation.businessElectiveLimit));
  const leadershipCredits = sum(byGroup("elective").filter(row => row.leadershipSeries));
  const leadershipGeneralCredits = Math.max(0, leadershipCredits - graduation.leadershipElectiveLimit);
  const electives = designated + creditIn("elective") + recognized - leadershipGeneralCredits;
  const free = creditIn("free") + leadershipGeneralCredits;
  const raw = sum(rows);
  const sciencePlanned = creditIn("science");
  const scienceExcluded = sciencePlanned - science;
  const pending = creditIn("pending");
  return {
    foundationCore, foundation, science, sciencePlanned, scienceFields: acceptedScience.size,
    culture, history, society, veritas, general: foundation + culture + history + society + veritas,
    required, designated, design, electives, outside, recognized, business, free,
    degree: raw - scienceExcluded - pending
  };
}

function optionsForTerm(value, recommended = [], blank = "학기 선택") {
  const option = code => '<option value="' + code + '"' +
    (value === code ? " selected" : "") + ">" + terms[code - 1] + "</option>";
  const all = activeTerms().map((_, index) => index + 1);
  const suggested = uniqueTerms(recommended).filter(activeTerm);
  const rest = all.filter(code => !suggested.includes(code));
  const initial = '<option value=""' + (!activeTerm(value) ? " selected" : "") + ">" + blank + "</option>";
  if (!suggested.length || !rest.length) return initial + all.map(option).join("");
  return initial + '<optgroup label="권장 배치 학기">' + suggested.map(option).join("") +
    '</optgroup><optgroup label="다른 학기에 배치">' + rest.map(option).join("") + "</optgroup>";
}


const areaCodes = {
  foundation: "기초", science: "기초", culture: "열쇠", history: "열쇠", society: "열쇠",
  veritas: "베리", required: "전필", designated: "전선필", elective: "전선",
  outside: "타전", business: "타전", free: "자유", program: "복부전", pending: "보류", broad: "광역"
};
const familyGroups = {
  outside: ["outside", "business"], free: ["free"], program: ["program"]
};
const choiceCounts = { culture: 1, history: 1, society: 1, veritas: 3, elective: 6 };
const manualCounts = { outside: 3, free: 3, program: 4 };
const byGroup = group => catalog.filter(course => course.group === group);

function setupChoices() {
  for (const [group, count] of Object.entries(choiceCounts)) {
    let slots = state.choices[group];
    if (!Array.isArray(slots)) slots = [];
    slots = slots.map(id => courseById.get(id)?.group === group ? id : null);
    for (const course of byGroup(group)) {
      if (state.entries[course.id]?.term && !slots.includes(course.id)) {
        const empty = slots.indexOf(null);
        if (empty === -1) slots.push(course.id);
        else slots[empty] = course.id;
      }
    }
    while (slots.length < count) slots.push(null);
    state.choices[group] = slots;
  }
}

function syncPrograms() {
  const types = selectableTypes.map(type =>
    '<option value="' + type + '">' + html(programTypes[type].label) + "</option>").join("");
  const saved = state.programSelections;
  const current = activePrograms();

  get("mypage-program-rows").innerHTML = saved.map((selection, index) => {
    const used = new Set(saved.filter((_, slot) => slot !== index).map(item => item.id));
    const choices = selectablePrograms.filter(program => program.rules[selection.type]).map(program =>
      '<option value="' + html(program.id) + '"' + (used.has(program.id) ? " disabled" : "") + ">" +
      html(program.name) + "</option>");
    if (selection.legacyName && selection.type && selection.type === selection.legacyType) {
      choices.push('<option value="legacy"' + (used.has("legacy") ? " disabled" : "") + ">" +
        html(selection.legacyName + " (기존 입력)") + "</option>");
    }
    const label = "다전공 " + (index + 1);
    return '<tr><td><select data-program-slot="' + index + '" data-program-field="type" aria-label="' +
      label + ' 유형"><option value="">유형 선택</option>' + types + '</select></td>' +
      '<td><select data-program-slot="' + index + '" data-program-field="id" aria-label="' +
      label + ' 학과명"' + (selection.type ? "" : " disabled") + '><option value="">학과 선택</option>' +
      choices.join("") + "</select></td></tr>";
  }).join("");
  for (const input of get("mypage-program-rows").querySelectorAll("select")) {
    input.value = saved[Number(input.dataset.programSlot)][input.dataset.programField];
  }

  get("plan-program-rows").innerHTML = current.length ? current.map(program =>
    '<tr><th scope="row">다전공 ' + program.slot + "</th><td>" + html(programLabel(program)) + "</td></tr>"
  ).join("") : '<tr><th scope="row">이수 방식</th><td>단일전공</td></tr>';

  get("program-course-lists").innerHTML = current.map(program =>
    '<datalist id="course-list-' + html(program.id) + '">' +
    program.courses.map(course => {
      const [name, credits, code, , aliases] = course;
      const recent = program.courseSchedule?.[code]?.recent;
      const label = [code, credits == null ? "학점 직접 입력" : credits + "학점",
        kindLabel(program, kindForCourse(course, program)), recent && "최근 " + recent];
      return '<option value="' + html(name) + '" label="' + html(label.filter(Boolean).join(" · ")) +
        '" data-search="' + html(aliases?.join(" ") ?? "") + '"></option>';
    }).join("") + "</datalist>"
  ).join("");
}

function condition(name, value, threshold, ready = true) {
  const missing = Math.max(0, threshold - value);
  return {name, value, threshold: "≥" + threshold, status: missing ? "fail" : ready ? "pass" : "check",
    note: missing ? fmt(missing) + "학점 부족" : ready ? "충족" : "세부 확인"};
}

function auditRows(label, lines, aggregate = null) {
  const labels = {pass: "충족", check: "확인 필요", fail: "미충족"};
  const summary = aggregate
    ? '<td rowspan="' + lines.length + '" class="audit-aggregate ' + aggregate.status + '">' +
      html(aggregate.name) + '<small>' + fmt(aggregate.value) + " / " + aggregate.threshold.slice(1) +
      "</small><small>" + html(aggregate.note) + "</small></td>"
    : "";
  return lines.map((line, index) => {
    const area = index ? "" : '<th class="area" scope="rowgroup" rowspan="' + lines.length + '">' + html(label) + "</th>";
    const cell = '<td class="amount ' + (line.status ?? "") + '"' +
      (line.status ? ' title="' + labels[line.status] + '"' : "") + ">" + html(line.value) +
      (line.status ? '<span class="visually-hidden"> ' + labels[line.status] + "</span>" : "") + "</td>";
    return "<tr" + (index ? "" : ' class="area-start"') + ">" + area + '<th scope="row">' + html(line.name) +
      "</th>" + cell + '<td' + (aggregate ? "" : ' colspan="2"') + ">" + html(line.threshold) +
      (line.note ? '<small class="audit-status">' + html(line.note) + "</small>" : "") + "</td>" +
      (index === 0 ? summary : "") + "</tr>";
  }).join("");
}

function programAuditRows(planned, program, needsOverlapReview) {
  const {rule} = program;
  const result = auditProgram(planned, program);
  const {required, electives, total, requiredTarget, electiveTarget, limits, missingCourses, waiting} = result;
  const thresholdsPass = (requiredTarget == null || required >= requiredTarget) &&
    (electiveTarget == null || electives >= electiveTarget) &&
    limits.every(limit => limit.value >= limit.threshold) && missingCourses.length === 0;
  const ready = !rule.review && !waiting && !needsOverlapReview;
  const requiredRow = requiredTarget != null
    ? condition("전필", required, requiredTarget, !missingCourses.length)
    : {name: "전필", value: required, threshold: rule.requireListed ? "지정 과목" : "—",
      status: rule.requireListed ? missingCourses.length ? "fail" : "pass" : rule.review ? "check" : "",
      note: rule.requireListed ? missingCourses.length ? missingCourses.length + "과목 부족" : "충족" : rule.review ? "기준 확인" : ""};
  const electiveRow = electiveTarget != null ? condition("전선", electives, electiveTarget)
    : {name: "전선", value: electives, threshold: "—",
      note: rule.requiredOnly ? "복부전 미산입" : rule.review ? "기준 확인" : "별도 하한 없음"};
  const extraRows = limits.map(({label, threshold, unit, value}) => ({
    name: label, value, threshold: "≥" + threshold,
    status: value >= threshold ? "pass" : "fail",
    note: value >= threshold ? "충족" : fmt(threshold - value) + unit + " 부족"
  }));
  const totalRow = rule.total
    ? condition("총학점", total, rule.total)
    : {name: "총학점", value: total, threshold: "—", status: "check", note: "기준 확인"};
  const resultText = !thresholdsPass || (rule.total && total < rule.total) ? "학점 기준 미충족" :
    ready && rule.total ? "학점 기준 충족" : "세부 요건 확인 필요";
  const head = '<tr class="program-audit-head area-start"><th colspan="5">' +
    html(programLabel(program)) +
    "<small>" + html(resultText) + "</small></th></tr>";
  return head + auditRows("복부전", [requiredRow, electiveRow, ...extraRows, totalRow]);
}

function renderAudit(planned) {
  const {rows, programRows, overlapIds, sharedOutside} = planned;
  const a = auditCredits(rows, sharedOutside);
  const outsideNeedsReview = sharedOutside.some(row => row.needsOutsideReview);
  const current = activePrograms();
  const programResults = current.map(program => programAuditRows(programRows, program, overlapIds.has(program.id))).join("");
  const singleElectiveTarget = programTypes.single.target - graduation.majorRequired;
  const electiveTarget = current.length
    ? Math.min(...current.map(program => programTypes[program.type].target)) - graduation.majorRequired
    : singleElectiveTarget;
  const generalReady = a.foundationCore >= graduation.foundationRequired && a.scienceFields >= graduation.scienceFields;
  const keys = [a.culture, a.history, a.society];
  const keysReady = keys.every(credits => credits >= graduation.keysPerArea);
  const designatedReady = a.designated >= graduation.designatedCredits && a.design >= graduation.designCredits;
  const generalRows = auditRows("교양", [
    condition("학문의 기초", a.foundation, graduation.foundationRequired + graduation.scienceCredits, generalReady),
    condition("지성의 열쇠", a.culture + a.history + a.society, keys.length * graduation.keysPerArea, keysReady),
    condition("베리타스", a.veritas, graduation.veritasCredits)
  ]);
  const electives = auditRows("전선", [
    condition("전선필", a.designated, graduation.designatedCredits, a.design >= graduation.designCredits),
    {name: "전선", value: a.electives - a.designated - a.recognized, threshold: "—"},
    {name: "타과전선인정", value: a.recognized, threshold: "≤" + graduation.outsideElectiveLimit,
      status: a.outside > a.recognized || outsideNeedsReview ? "check" : "",
      note: outsideNeedsReview ? outsideReviewNote : ""}
  ], condition("전선 합계", a.electives, electiveTarget, designatedReady));
  const total = condition("총합", a.degree, graduation.degreeCredits);
  get("audit-rows").innerHTML = generalRows + auditRows("전필", [condition("전필", a.required, graduation.majorRequired)]) + electives +
    auditRows("자유", [{name: "자유", value: a.free, threshold: "—"}]) +
    programResults +
    '<tr class="total"><th colspan="2" scope="row">총합</th><td class="amount ' + total.status +
    '">' + fmt(total.value) + '</td><td colspan="2">' + total.threshold +
    '<small class="audit-status">' + total.note + "</small></td></tr>";

}

function renderPlan(planned) {
  const programsById = new Map(activePrograms().map(program => [program.id, program]));
  const visibleTerms = activeTerms();
  const entries = visibleTerms.map((_, index) => planned.filter(course => course.term === index + 1));
  const lnlTerm = lnlAllowanceTerm(entries);
  const plainCell = '<td class="semester-start">';
  const planYears = [];
  for (let start = 0; start < visibleTerms.length; start += 4) {
    const year = entries.slice(start, start + 4);
    const height = Math.max(10, ...year.map(courses => courses.length));
    const heading = '<tr class="term-top">' + year.map((_, index) =>
      '<th colspan="3" class="' + (index % 2 ? "season" : "regular") + '">' + visibleTerms[start + index] + "</th>"
    ).join("") + (year.length < 4 ? '<td class="void" colspan="3"></td>' : "") + "</tr>";
    const columns = '<tr class="term-columns">' +
      '<th class="semester-start">과목명</th><th>학점</th><th>영역</th>'.repeat(year.length) +
      (year.length < 4 ? '<td class="void" colspan="3"></td>' : "") + "</tr>";
    const courseRows = [];
    for (let row = 0; row < height; row++) {
      const cells = year.map(courses => {
        const course = courses[row];
        if (!course) return plainCell + "</td><td></td><td></td>";
        const assigned = (course.programIds ?? [course.programId]).map(id => programsById.get(id)).filter(Boolean);
        const assignedLabel = assigned.map(programLabel).join(" / ");
        const area = assigned.length ? "다" + assigned[0].slot + (assigned.length > 1 ? "+" : "") : areaCodes[course.group];
        const name = html(course.name);
        const courseLabel = course.group === "broad" ? name :
          '<button class="course-link" type="button" data-edit="' + html(course.id) +
          '" title="' + html(course.name + " 학기 변경") + '">' + name + "</button>";
        return '<td class="semester-start plan-course">' + courseLabel + "</td><td>" + (course.credits ?? "—") +
          '</td><td class="area-short"' + (assignedLabel ? ' title="' + html(assignedLabel) + '"' : "") + ">" +
          area + "</td>";
      }).join("");
      courseRows.push("<tr>" + cells + (year.length < 4 ? '<td class="void" colspan="3"></td>' : "") + "</tr>");
    }

    const totals = '<tr class="term-sum">' + year.map((courses, index) => {
      const total = sum(courses);
      const termIndex = start + index;
      const baseLimit = termCreditLimit(termIndex);
      const lnlAllowance = termIndex + 1 === lnlTerm ? registration.lnlExtraCredits : 0;
      const limit = baseLimit + lnlAllowance;
      const overLimit = total > limit;
      const totalLabel = `${fmt(total)}학점${overLimit ? `, 상한 ${limit}학점 초과` : ""}`;
      const limitDetail = lnlAllowance ? ` (기본 ${baseLimit}학점 + LnL 1회 예외 ${lnlAllowance}학점)`
        : baseLimit === 21 ? " (지도교수와 학과(부)장의 사전 승인 시)" : "";
      const limitLabel = `최대 ${limit}학점${limitDetail}`;
      return `<th class="semester-start">합계</th>
        <td class="term-credit-total${overLimit ? " over-credit-limit" : ""}" aria-label="${totalLabel}">${fmt(total)}</td>
        <td class="term-credit-limit" title="${limitLabel}">&lt;=${limit}</td>`;
    }).join("") + (year.length < 4 ? '<td class="void" colspan="3"></td>' : "") + "</tr>";
    planYears.push(heading + columns + courseRows.join("") + totals);
  }
  get("plan-rows").innerHTML = planYears.join("");
}

function headCell(label, spans = {}, className = "area", note = "") {
  const attrs = Object.entries(spans).filter(([, value]) => value > 1)
    .map(([name, value]) => " " + name + '="' + value + '"').join("");
  const detail = note ? '<small class="course-area-note">' + html(note) + '</small>' : "";
  return '<th class="' + className + '"' + attrs + ">" + html(label) + detail + "</th>";
}

function summaryCells(id, threshold, span = 1) {
  const rowspan = span > 1 ? ' rowspan="' + span + '"' : "";
  const overlapCount = id === "outside" ? '<small class="course-area-note" data-overlap-count></small>' : "";
  return '<td class="sum" data-sum="' + id + '"' + rowspan + '>0</td><td class="limit"' +
    rowspan + ">" + html(threshold) + overlapCount + "</td>";
}

function inputCell(content, className = "") {
  return '<td class="' + (className ? className + " " : "") + 'input-cell">' + content + "</td>";
}

function termCell(label, value, recommended, field = "", disabled = false) {
  const name = html(label);
  return inputCell('<div class="term-control"><select class="cell-control" ' + field +
    ' aria-label="' + name + ' 수강 학기"' + (disabled ? " disabled" : "") + ">" +
    optionsForTerm(value, recommended, "[학기 선택]") + '</select>' +
    '<button class="term-clear" type="button" data-clear-term aria-label="' + name +
    ' 학기 선택 해제" title="학기 선택 해제"' + (!activeTerm(value) ? " disabled" : "") + '>×</button></div>');
}

function noteCell(text, span = 1) {
  const rowspan = span > 1 ? ' rowspan="' + span + '"' : "";
  return '<td class="note"' + rowspan + ">" + html(text) + "</td>";
}

function addButtonRow(group, program = null) {
  const programId = program?.id ?? "";
  const label = program ? programLabel(program) : groups[group];
  return '<tr class="course-add-row"><td class="course-name"><button type="button" class="plain-button course-row-add" data-add-course-row="' +
    group + '" data-add-program="' + html(programId) + '" aria-label="' + html(label + " 칸 추가") +
    '">+ 칸 추가</button></td><td></td><td></td><td></td><td></td></tr>';
}

function entryFields(course, label, courseCell) {
  const id = html(course.id);
  const entry = state.entries[course.id] ?? {};
  const credit = course.credits === null || course.group === "elective"
    ? inputCell('<input class="cell-control" data-course-credit="' + id +
      '" type="number" min="0" max="30" step="1" aria-label="' + html(label) + ' 학점" value="' +
      html(courseCredits(course, entry)) + '">', "credit")
    : '<td class="credit">' + course.credits + "</td>";
  return courseCell + credit + '<td class="type">' + areaCodes[course.group] + "</td>" +
    termCell(label, entry.term, course.terms, 'data-course-term="' + id + '"');
}

function fixedRow(course, heads, totals, note = undefined) {
  const name = html(course.name);
  const actualName = course.customName
    ? '<input class="cell-control" maxlength="100" data-course-name="' + html(course.id) +
      '" aria-label="' + name + ' 실제 과목명" placeholder="' + name + ' (직접 입력)" value="' +
      html(state.entries[course.id]?.customName ?? "") + '">'
    : name;
  const courseCell = '<td class="course-name' + (course.customName ? " entry-cell" : "") + '">' + actualName + "</td>";
  const details = [course.code, course.note].filter(Boolean).join("\n");
  return "<tr>" + heads + entryFields(course, course.name, courseCell) +
    totals + (note === undefined ? noteCell(courseNotes(course, details)) : note) + "</tr>";
}

function choiceRow(group, index, heads, totals) {
  const slots = state.choices[group];
  const selected = slots[index];
  const course = courseById.get(selected);
  const label = groups[group] + " 과목 " + (index + 1);
  const options = ['<option value="">　</option>'];
  let track;
  for (const candidate of byGroup(group)) {
    if (group === "elective" && candidate.track !== track) {
      if (track) options.push("</optgroup>");
      track = candidate.track;
      options.push('<optgroup label="' + html(track) + '">');
    }
    const value = html(candidate.id);
    const disabled = selected !== candidate.id && slots.includes(candidate.id);
    const search = [candidate.code, ...(candidate.aliases ?? [])].filter(Boolean).join(" ");
    options.push('<option value="' + value + '" data-search="' + html(search) + '"' + (selected === candidate.id ? " selected" : "") +
      (disabled ? " disabled" : "") + ">" + html(candidate.name) + "</option>");
  }
  if (track) options.push("</optgroup>");

  const button = '<button class="cell-control course-picker-trigger" type="button" role="combobox" data-course-picker' +
    pickerAttributes + ' aria-label="' + html(course ? label + " · " + course.name : label) + '">' +
    html(course?.name) + "</button>";
  const select = '<select hidden data-choice-group="' + group + '" data-slot="' + index + '">' +
    options.join("") + "</select>";
  const courseCell = inputCell(button + select, "course-name");
  const defaultCredit = group === "elective" ? "" : "3";
  const cells = course ? entryFields(course, course.name, courseCell) :
    courseCell + '<td class="credit">' + defaultCredit + '</td><td class="type">' + areaCodes[group] +
    '</td>' + termCell(label, null, [], "", true);
  const note = course?.group === "elective" && course.credits === null
    ? "학점 직접 입력" : [course?.code || course?.track, course?.note].filter(Boolean).join("\n");
  return '<tr data-choice-row="' + group + "-" + index + '">' +
    heads + cells + totals + noteCell(courseNotes(course, note)) + "</tr>";
}

function manualFamilyRows(family, programId = "") {
  return state.manual.filter(row => familyGroups[family].includes(row.group) &&
    (family !== "program" || (row.programId || "") === programId));
}

function getManualSlot(family, index, programId) {
  return manualFamilyRows(family, programId).find(row => row.slot === index);
}

function manualSlotKey(family, programId) {
  return family === "program" ? "program-" + (programId || "unassigned") : family;
}

function manualSlotCount(family, programId) {
  const existing = manualFamilyRows(family, programId);
  const occupied = new Set();
  let next = 0;
  for (const row of existing) {
    if (!Number.isInteger(row.slot) || row.slot < 0 || occupied.has(row.slot)) {
      while (occupied.has(next) || existing.some(entry => entry !== row && entry.slot === next)) next++;
      row.slot = next;
    }
    occupied.add(row.slot);
  }
  const requested = state.manualSlotMinimums?.[manualSlotKey(family, programId)];
  return Math.max(manualCounts[family], Number.isSafeInteger(requested) ? requested : 0,
    ...[...occupied].map(slot => slot + 1));
}

function kindOptions(program, selected = "", prefix = "") {
  return kindsFor(program).map(kind =>
    '<option value="' + html(prefix + kind) + '"' + (kind === selected ? " selected" : "") + ">" +
      html(kindLabel(program, kind)) + "</option>").join("");
}

function manualRow(family, index, heads, totals, program = null) {
  const programId = program?.id ?? "";
  const record = getManualSlot(family, index, programId);
  const isProgramRow = family === "program";
  const preset = family === "free" ? freePresetForName(record?.name) : null;
  const scheduleNote = program?.courseSchedule
    ? programScheduleNote(program, suggestedCourse(record?.code, program) ?? suggestedCourse(record?.name, program))
    : "";
  const description = (program ? programLabel(program) : groups[family]) + " " + (index + 1);
  const input = (field, attrs) => '<input class="cell-control" data-manual-field="' + field + '" ' + attrs + '>';
  const listId = isProgramRow && program?.courses.length ? "course-list-" + programId :
    family === "free" ? "free-course-list" : "";
  const suggestions = listId ? ' data-course-picker="' + html(listId) +
    '" role="combobox" aria-autocomplete="list"' + pickerAttributes : "";
  const approval = isProgramRow && program
    ? '<div class="outside-approval"' + (outsideApprovalGroup(record, program) ? "" : " hidden") + '>' +
      '<label><input type="checkbox" data-manual-field="outsideApproval" aria-label="' +
      html(description + " 타과전선 인정") + '"' + (record?.outsideApproval ? " checked" : "") +
      '> 타과전선 인정</label><small class="course-area-note" data-overlap-status hidden></small></div>'
    : "";
  const name = '<td class="entry-cell">' + input("name", 'maxlength="100" aria-label="' +
    html(description + " 과목명") + '" value="' + html(record?.name) + '"' + suggestions +
    (isProgramRow ? ' placeholder="과목명·과목번호"' : "")) + approval + "</td>";
  const credits = '<td class="credit entry-cell">' + input("credits",
    'type="number" min="0" max="30" step="1" aria-label="' + html(description + " 학점") +
    '" value="' + html(record?.credits) + '"') + "</td>";
  const term = termCell(description, record?.term, preset?.terms ?? [], 'data-manual-field="term"');
  const type = isProgramRow
    ? '<td class="entry-cell"><select class="cell-control" data-manual-field="programKind" aria-label="' +
      html(description + ' 학점 구분') + '"' + (program?.rule.departmentCoursesOnly ? ' disabled' : '') +
      '><option value="">분류 선택</option>' +
      kindOptions(program, selectedProgramKind(record, program)) + "</select></td>"
    : '<td class="type">' + areaCodes[family] + "</td>";
  const note = family === "outside"
    ? '<td class="note"><div><label title="경영대 지정과목의 전정 전선 인정은 최대 ' + graduation.businessElectiveLimit + '학점"><input type="checkbox" data-manual-field="business"' +
      (record?.group === "business" ? " checked" : "") + '> 경영 지정</label></div></td>'
    : noteCell(scheduleNote || courseNotes(preset, record?.firstYearLnlCourse ? "LnL 자동 추가" : preset?.note));
  return '<tr data-manual-family="' + family + '" data-manual-slot="' + index +
    '" data-manual-program="' + html(programId) + '">' +
    heads + name + credits + type + term + totals + note + "</tr>";
}

function renderCourseSheet() {
  closeCoursePicker();
  const generalBodies = [];
  const majorBodies = [];
  const current = activePrograms();
  let bodies = generalBodies;
  const section = (rows, id = "") => bodies.push("<tbody" +
    (id ? ' id="' + id + '" class="program-courses"' : "") + ">" + rows.join("") + "</tbody>");
  const foundation = byGroup("foundation");
  const science = byGroup("science");
  const scienceNotes = [
    `화학·생물·통계 중 ${graduation.scienceFields}분야에서 각 4학점 인정.`,
    "화학 1과 화학실험 1처럼 짝이 맞는 이론과 실험을 같은 학기에 배치해야 졸업 학점으로 인정됨."
  ];
  for (const course of science) {
    const offering = recentOfferingNote(course);
    if (offering) scienceNotes.push(course.name + " · " + offering);
  }
  section([...foundation, ...science].map((course, index) => {
    const isFirst = index === 0;
    const startsScience = index === foundation.length;
    const heads =
      (isFirst ? headCell("학문의 기초", {rowspan: foundation.length + science.length}) : "") +
      (isFirst ? headCell("필수", {rowspan: foundation.length}, "sub") : "") +
      (startsScience ? headCell("기초과학/실험", {rowspan: science.length}, "sub") : "");
    const totals = (isFirst ? summaryCells("foundation", "≥" + graduation.foundationRequired, foundation.length) : "") +
      (startsScience ? summaryCells("science", "≥" + graduation.scienceCredits, science.length) : "");
    const note = startsScience ? noteCell(scienceNotes.join("\n"), science.length)
      : index > foundation.length ? "" : undefined;
    return fixedRow(course, heads, totals, note);
  }));

  const keys = ["culture", "history", "society"];
  const keyRows = keys.flatMap(group => state.choices[group].map((_, index) => [group, index]));
  section(keyRows.map(([group, index], position) => choiceRow(group, index,
    (position === 0 ? headCell("지성의 열쇠", {rowspan: keyRows.length}) : "") +
      (index === 0 ? headCell(groups[group], {rowspan: state.choices[group].length}, "sub") : ""),
    index === 0 ? summaryCells(group, "≥" + graduation.keysPerArea, state.choices[group].length) : ""
  )));
  const veritas = state.choices.veritas;
  section(veritas.map((_, index) => choiceRow("veritas", index,
    index === 0 ? headCell("베리타스", {colspan: 2, rowspan: veritas.length}) : "",
    index === 0 ? summaryCells("veritas", "≥" + graduation.veritasCredits, veritas.length) : ""
  )));
  bodies = majorBodies;
  if (state.firstYearBroad) {
    const course = broadAdmissionCourse;
    section(['<tr>' + headCell("광역 필수", {colspan: 2}) +
      '<td class="course-name">' + html(course.name) + '</td><td class="credit">' + course.credits +
      '</td><td class="type">' + areaCodes.broad + '</td><td>' + html(terms[course.term - 1]) +
      '</td><td class="sum">' + course.credits + '</td><td class="limit">필수</td>' +
      noteCell(course.code + " · 1-1 교양 19학점 기준 · 첫 학기 이수 후 전공 배정") + '</tr>']);
  }
  const required = byGroup("required");
  section(required.map((course, index) => fixedRow(course,
    index === 0 ? headCell("전공 필수", {colspan: 2, rowspan: required.length}) : "",
    index === 0 ? summaryCells("required", "≥" + graduation.majorRequired, required.length) : ""
  )));
  const designated = byGroup("designated");
  section(designated.map((course, index) => fixedRow(course,
    index === 0 ? headCell("전공 선택 필수", {colspan: 2, rowspan: designated.length}) : "",
    index === 0 ? summaryCells("design", "필수 " + graduation.designCredits) :
      index === 1 ? summaryCells("designatedRemainder", "≥" + (graduation.designatedCredits - graduation.designCredits), designated.length - 1) : ""
  )));
  const electives = state.choices.elective;
  const electiveSpan = electives.length + 1;
  section([
    ...electives.map((_, index) => choiceRow("elective", index,
      index === 0 ? headCell("전공 선택", {colspan: 2, rowspan: electiveSpan}) : "",
      index === 0 ? summaryCells("elective", "—", electiveSpan) : "")),
    addButtonRow("elective")
  ]);

  const renderManualSection = (family, program = null) => {
    const count = manualSlotCount(family, program?.id);
    const span = count + 1;
    const label = family === "outside" ? "타과 전선" : family === "program"
      ? program ? programLabel(program) : "전공 미지정 다전공 과목" : groups[family];
    const note = family === "free" ? "(지성의 확장과 lnl 필수강좌는 여기에 포함)" : "";
    const limit = family === "outside" ? "≤" + graduation.outsideElectiveLimit : program?.rule.total ? "≥" + program.rule.total : "—";
    const totalKey = manualSlotKey(family, program?.id);
    const rows = Array.from({length: count}, (_, index) => manualRow(family, index,
      index === 0 ? headCell(label, {colspan: 2, rowspan: span}, "area", note) : "",
      index === 0 ? summaryCells(totalKey, limit, span) : "", program));
    rows.push(addButtonRow(family, program));
    section(rows, family === "program" ? programSectionId(program) : "");
  };

  renderManualSection("outside");
  renderManualSection("free");
  for (const program of current) renderManualSection("program", program);
  if (manualFamilyRows("program").some(row => row.name?.trim())) renderManualSection("program");

  for (const [id, newBodies] of [["general-table", generalBodies], ["major-table", majorBodies]]) {
    const table = get(id);
    while (table.tBodies.length) table.removeChild(table.tBodies[0]);
    table.insertAdjacentHTML("beforeend", newBodies.join(""));
  }
  renderCourseTotals(degreeCourses(allEntries()));
}

function renderSharedOutside(sharedOutside, programs, blockedOutsideCodes) {
  const addRow = document.querySelector('[data-add-course-row="outside"]').closest("tr");
  const section = addRow.parentElement;
  section.querySelectorAll("[data-shared-outside-row]").forEach(row => row.remove());

  const pending = state.manual.flatMap(row => {
    if (row.group !== "program" || !row.outsideApproval ||
        (activeTerm(row.term) && validCredits(row.credits))) return [];
    const approval = outsideApprovalGroup(row, programs.get(row.programId), blockedOutsideCodes);
    return approval ? [{...row, needsOutsideReview: approval === "candidate"}] : [];
  });
  const rows = [...sharedOutside, ...pending];
  const span = section.rows.length + rows.length;
  for (const cell of section.rows[0].cells) {
    if (cell.hasAttribute("rowspan")) cell.rowSpan = span;
  }

  addRow.insertAdjacentHTML("beforebegin", rows.map(row => {
    const term = activeTerm(row.term) ? terms[row.term - 1] : "";
    const source = programLabel(programs.get(row.programId));
    const status = !term ? "수강 학기 선택 필요" : !validCredits(row.credits) ? "학점 입력 필요" : "";
    const notes = [source, row.needsOutsideReview && outsideReviewNote, status].filter(Boolean);
    return '<tr data-shared-outside-row><td class="course-name">' + html(row.name) + '</td>' +
      '<td class="credit">' + html(row.credits) + '</td><td class="type">' + areaCodes.outside + '</td>' +
      '<td>' + html(term || "—") + '</td>' + noteCell(notes.join(" · ")) + '</tr>';
  }).join(""));
}

function renderCourseTotals({rows, programRows, sharedOutside, overlapStatus, blockedOutsideCodes}) {
  const a = auditCredits(rows, sharedOutside);
  const values = {
    foundation: a.foundationCore, science: a.sciencePlanned, culture: a.culture,
    history: a.history, society: a.society, veritas: a.veritas, required: a.required,
    design: a.design, designatedRemainder: a.designated - a.design,
    elective: a.electives - a.designated - a.recognized, outside: a.recognized,
    free: a.free, "program-unassigned": sum(rows.filter(row => row.group === "program" && !row.programId))
  };
  const current = new Map(activePrograms().map(program => [program.id, program]));
  renderSharedOutside(sharedOutside, current, blockedOutsideCodes);
  for (const program of current.values()) {
    values["program-" + program.id] = auditProgram(programRows, program).total;
  }
  document.querySelectorAll("[data-sum]").forEach(cell => {
    cell.textContent = fmt(values[cell.dataset.sum] ?? 0);
    if (cell.dataset.sum === "science") {
      const recognized = document.createElement("small");
      recognized.className = "course-area-note";
      recognized.textContent = `졸업 인정 ${fmt(a.science)}학점`;
      cell.append(recognized);
    }
  });
  const count = document.querySelector("[data-overlap-count]");
  if (count) count.textContent = "중복 " + sharedOutside.length + "/" + graduation.overlapCourseLimit;
  document.querySelectorAll("[data-overlap-status]").forEach(label => {
    const {manualSlot, manualProgram} = label.closest("tr").dataset;
    const row = getManualSlot("program", Number(manualSlot), manualProgram);
    const program = current.get(manualProgram);
    const control = label.closest(".outside-approval");
    const approval = outsideApprovalGroup(row, program, blockedOutsideCodes);
    control.hidden = !approval;
    control.querySelector("input").checked = !control.hidden && Boolean(row?.outsideApproval);
    const status = overlapStatus.get(row?.id) ?? (row?.outsideApproval ? "과목·학점·학기 확인" : "");
    label.textContent = [approval === "candidate" && outsideReviewNote, status].filter(Boolean).join(" · ");
    label.hidden = !label.textContent;
  });
}

function refresh() {
  const planned = allEntries();
  const degree = degreeCourses(planned);
  renderPlan(degree.rows);
  renderAudit(degree);
  renderCourseTotals(degree);
  get("save-error").textContent = storageFailed ? "브라우저 저장이 제한되어 다시 열면 입력이 복원되지 않을 수 있어요." : "";
}

function assignChoice(group, index, id) {
  const slots = state.choices[group];
  const prior = slots[index];
  if (prior === id) return;
  if (id && (slots.includes(id) || courseById.get(id)?.group !== group)) return;

  const existing = prior ? state.entries[prior] : null;
  if (prior) delete state.entries[prior];
  slots[index] = id || null;
  if (id && existing?.term) state.entries[id] = { term: existing.term };
  store();
  renderCourseSheet();
  refresh();
}

function updateManual(input) {
  const row = input.closest("[data-manual-family]");
  const {manualFamily: family, manualProgram: programId, manualSlot} = row.dataset;
  const index = Number(manualSlot);
  const field = input.dataset.manualField;
  if (field === "credits" && !input.validity.valid) {
    input.reportValidity();
    return;
  }
  let entry = getManualSlot(family, index, programId);
  if (!entry) {
    entry = { id: "manual-" + ++state.sequence, name: "", term: 0, credits: null, slot: index, group: family };
    if (programId) entry.programId = programId;
    state.manual.push(entry);
  }

  const program = family === "program" ? activePrograms().find(item => item.id === programId) : null;
  const oldName = entry.name;
  switch (field) {
    case "credits":
      entry.credits = input.value ? input.valueAsNumber : null;
      break;
    case "term":
      entry.term = Number(input.value);
      break;
    case "business":
      entry.group = input.checked ? "business" : "outside";
      break;
    case "outsideApproval":
      entry.outsideApproval = input.checked && Boolean(outsideApprovalGroup(entry, program));
      break;
    case "programKind":
      entry.programKind = kindsFor(program).includes(input.value) ? input.value : "";
      delete entry.programKindSource;
      break;
    default:
      entry.name = input.value.trim();
      if (family === "program") {
        const known = suggestedCourse(entry.name, program);
        if (courseKey(oldName) !== courseKey(known?.[0] ?? entry.name)) delete entry.outsideApproval;
        entry.code = known?.[2] ?? "";
        if (program?.courseSchedule) row.querySelector(".note").textContent = programScheduleNote(program, known);
        if (!known && entry.programKindSource === "catalog" && normalize(oldName) !== normalize(entry.name)) {
          entry.credits = null;
          entry.programKind = "";
          delete entry.programKindSource;
          row.querySelector('[data-manual-field="credits"]').value = "";
          row.querySelector('[data-manual-field="programKind"]').value = "";
        }
        if (known) {
          entry.name = known[0];
          entry.credits = known[1];
          entry.programKind = kindForCourse(known, program);
          entry.programKindSource = "catalog";
          input.value = entry.name;
          row.querySelector('[data-manual-field="credits"]').value = entry.credits;
          row.querySelector('[data-manual-field="programKind"]').value = entry.programKind;
        }
      } else if (family === "free") {
        const preset = freePresetForName(entry.name);
        if (entry.firstYearLnlCourse !== preset?.id) delete entry.firstYearLnlCourse;
        if (preset) {
          entry.name = preset.name;
          if (freePresetForName(oldName) !== preset || entry.credits === null) entry.credits = preset.credits;
          input.value = preset.name;
          row.querySelector('[data-manual-field="credits"]').value = entry.credits;
          row.querySelector('[data-manual-field="term"]').innerHTML = optionsForTerm(entry.term, preset.terms, "[학기 선택]");
          row.querySelector(".note").textContent = courseNotes(preset, entry.firstYearLnlCourse ? "LnL 자동 추가" : preset.note);
        } else {
          row.querySelector('[data-manual-field="term"]').innerHTML = optionsForTerm(entry.term, [], "[학기 선택]");
          row.querySelector(".note").textContent = "";
        }
      }
      break;
  }
  if (entry.outsideApproval && !outsideApprovalGroup(entry, program)) delete entry.outsideApproval;
  store();
  refresh();
}

function manualRowSelector(family, index, programId = "") {
  return '[data-manual-family="' + family + '"][data-manual-slot="' + index +
    '"][data-manual-program="' + CSS.escape(programId) + '"]';
}

let editingId = null;
const editor = get("course-editor");

function openEditor(id) {
  const course = allEntries().find(row => row.id === id);
  if (!course) return;
  editingId = id;
  get("editor-name").textContent = course.name;
  get("editor-term").innerHTML = optionsForTerm(course.term, course.terms ?? [], "계획에서 빼기");
  const manual = state.manual.find(row => row.id === id);
  const transferable = manual && ["free", "program", "outside", "business", "pending"].includes(manual.group);
  const area = get("editor-area");
  get("editor-area-label").hidden = !transferable;
  area.innerHTML = '<option value="">현재 영역 유지</option>' +
    (transferable && manual.group !== "free" ? '<option value="free">자유학점으로 이동</option>' : "") +
    (transferable ? activePrograms().map(program =>
      '<optgroup label="' + html(programLabel(program)) + '">' +
      kindOptions(program, "", program.id + "/") + "</optgroup>").join("") : "");
  editor.showModal();
}

function finishEdit(term, area = "") {
  const entry = state.entries[editingId] ?? state.manual.find(row => row.id === editingId);
  if (!entry) return;
  entry.term = term;
  if (area && entry.group) {
    const previousGroup = entry.group;
    const previousProgram = entry.programId;
    const [programId, kind] = area.split("/");
    const program = activePrograms().find(item => item.id === programId);
    if (area === "free") {
      entry.group = "free";
      delete entry.programId;
      delete entry.programKind;
      delete entry.programKindSource;
    } else if (program && kindsFor(program).includes(kind)) {
      entry.group = "program";
      entry.programId = program.id;
      entry.programKind = kind;
      delete entry.programKindSource;
      delete entry.firstYearLnlCourse;
    }
    if (previousGroup !== entry.group || previousProgram !== entry.programId) {
      delete entry.slot;
      delete entry.outsideApproval;
    } else if (entry.outsideApproval && !outsideApprovalGroup(entry, program)) {
      delete entry.outsideApproval;
    }
  }
  const id = editingId;
  editingId = null;
  editor.close();
  store();
  renderCourseSheet();
  refresh();
  document.querySelector('[data-edit="' + CSS.escape(id) + '"]')?.focus({preventScroll: true});
}

get("editor-form").addEventListener("submit", event => {
  event.preventDefault();
  finishEdit(Number(get("editor-term").value), get("editor-area").value);
});
get("editor-remove").addEventListener("click", () => finishEdit(0));
get("editor-cancel").addEventListener("click", () => editor.close());

get("plan").addEventListener("click", event => {
  const button = event.target.closest("[data-edit]");
  if (button) openEditor(button.dataset.edit);
});

function addCourseRow(group, programId) {
  const index = group === "elective" ? state.choices.elective.length : manualSlotCount(group, programId);
  if (group === "elective") state.choices.elective.push(null);
  else (state.manualSlotMinimums ??= {})[manualSlotKey(group, programId)] = index + 1;
  store();
  renderCourseSheet();

  const selector = group === "elective"
    ? '[data-choice-row="elective-' + index + '"] [data-course-picker]'
    : manualRowSelector(group, index, programId) + ' [data-manual-field="name"]';
  get("course-sheet").querySelector(selector)?.focus();
}

const closeCoursePicker = connectCoursePicker(get("course-sheet"));

get("course-sheet").addEventListener("click", event => {
  const add = event.target.closest("[data-add-course-row]");
  if (add) {
    addCourseRow(add.dataset.addCourseRow, add.dataset.addProgram);
    return;
  }
  const button = event.target.closest("[data-clear-term]");
  if (!button || button.disabled) return;
  const select = button.previousElementSibling;
  select.value = "";
  select.dispatchEvent(new Event("change", { bubbles: true }));
  if (select.isConnected) select.focus({ preventScroll: true });
});

get("course-sheet").addEventListener("change", event => {
  const input = event.target;
  const { choiceGroup, slot, courseTerm, courseCredit, courseName, manualField } = input.dataset;
  if (courseTerm || manualField === "term") {
    input.nextElementSibling.disabled = !input.value;
  }
  if (choiceGroup) {
    assignChoice(choiceGroup, Number(slot), input.value);
    get("course-sheet").querySelector('[data-choice-row="' + choiceGroup + '-' + slot + '"] [data-course-picker]')
      ?.focus({preventScroll: true});
    return;
  }

  if (manualField) {
    updateManual(input);
    return;
  }

  const id = courseTerm || courseCredit || courseName;
  if (!id) return;
  if (courseCredit && !input.validity.valid) {
    input.reportValidity();
    return;
  }
  const course = courseById.get(id);
  const entry = state.entries[id] ??= {};
  if (courseTerm) {
    entry.term = Number(input.value);
  } else if (courseCredit) {
    entry.credits = input.value === "" ? null : input.valueAsNumber;
    if (entry.credits === null) input.value = courseCredits(course, entry) ?? "";
  } else {
    entry.customName = input.value.trim();
  }
  store();
  refresh();
});

const firstYearLnlPicker = get("first-year-lnl");
firstYearLnlPicker.value = state.firstYearLnl;
firstYearLnlPicker.addEventListener("change", () => {
  setFirstYearLnl(firstYearLnlPicker.value);
  renderCourseSheet();
  store();
  refresh();
});

const firstYearBroadPicker = get("first-year-broad");
firstYearBroadPicker.addEventListener("change", () => {
  state.firstYearBroad = firstYearBroadPicker.value === "yes";
  renderCourseSheet();
  store();
  refresh();
});

const fifthYearPicker = get("fifth-year");
fifthYearPicker.value = state.fifthYear ? "yes" : "no";
fifthYearPicker.addEventListener("change", () => {
  state.fifthYear = fifthYearPicker.value === "yes";
  renderGpaTerms();
  renderCourseSheet();
  store();
  refresh();
});

get("gpa-term-rows").addEventListener("change", event => {
  const picker = event.target;
  const term = Number(picker.dataset.gpaTerm);
  if (!validGpaTerm(term) || !activeTerm(term)) return;
  state.gpaEligibleTerms = picker.value === "yes"
    ? uniqueTerms([...state.gpaEligibleTerms, term])
    : state.gpaEligibleTerms.filter(eligible => eligible !== term);
  store();
  refresh();
});

get("mypage-program-rows").addEventListener("change", event => {
  const picker = event.target;
  const {programSlot, programField} = picker.dataset;
  if (programSlot === undefined) return;
  const index = Number(programSlot);
  const selection = state.programSelections[index];
  if (programField === "type") {
    selection.type = picker.value;
    if (!resolveProgram(selection)) selection.id = "";
  } else {
    const duplicate = picker.value && state.programSelections.some((row, other) => other !== index && row.id === picker.value);
    if (!duplicate && (!picker.value || resolveProgram({...selection, id: picker.value}))) selection.id = picker.value;
  }

  const current = activePrograms();
  if (current.length === 1 && programField === "id" && selection.id) {
    const [program] = current;
    for (const entry of manualFamilyRows("program")) {
      if (!entry.name?.trim()) continue;
      entry.programId = program.id;
      const known = suggestedCourse(entry.name, program);
      if (known) {
        entry.programKind = kindForCourse(known, program);
        entry.programKindSource = "catalog";
      }
    }
  }

  syncPrograms();
  renderCourseSheet();
  store();
  refresh();
  get("mypage-program-rows").querySelector('[data-program-slot="' + index + '"][data-program-field="' +
    programField + '"]')?.focus({preventScroll: true});
});

const referenceScreen = get("references");
const screenHeader = document.querySelector(".sheet-bar");
const screenLinks = document.querySelectorAll("[data-screen-link]");
const screenScrollPositions = new Map();
let displayedScreen;

function loadReferenceAssets() {
  if (referenceScreen.dataset.loaded) return;
  get("program-directory-rows").innerHTML = programs.map(program =>
    '<tr><th scope="row">' + html(program.name) + '</th><td><a href="' + html(program.courseUrl ?? program.url) +
    '" target="_blank" rel="noopener" aria-label="' + html(program.name + ' ' + (program.courseUrlLabel ?? "교과목 안내")) +
    '">' + html(program.courseUrlLabel ?? "교과목 안내") + '</a></td></tr>'
  ).join("");
  const assets = {
    rulesPreview: new URL("../assets/references/completion-rules.png", import.meta.url).href,
    rulesPdf: new URL("../assets/references/completion-rules.pdf", import.meta.url).href,
    roadmap: new URL("../assets/references/recommended-roadmap.webp", import.meta.url).href
  };
  for (const preview of referenceScreen.querySelectorAll("[data-reference-src]")) {
    preview.src = assets[preview.dataset.referenceSrc];
  }
  for (const link of referenceScreen.querySelectorAll("[data-reference-download]")) {
    link.href = assets[link.dataset.referenceDownload];
  }
  referenceScreen.dataset.loaded = "true";
}

referenceScreen.addEventListener("click", event => {
  const button = event.target.closest("[data-reference-zoom]");
  if (!button) return;
  const preview = get(button.getAttribute("aria-controls"));
  const enlarged = preview.toggleAttribute("data-enlarged");
  button.textContent = enlarged ? "화면 맞춤" : "확대";
  if (!enlarged) preview.scrollLeft = 0;
});

function showScreen() {
  closeCoursePicker();
  const hash = location.hash.slice(1);
  const isCourseSection = ["general-courses", "major-courses", "program-courses"].includes(hash) ||
    hash.startsWith("program-courses-");
  const isReferenceSection = ["completion-rules", "recommended-roadmap", "program-directory"].includes(hash);
  const sectionId = hash === "program-courses" ? programSectionId(activePrograms()[0]) : hash;
  const section = isCourseSection || isReferenceSection || hash === "audit" ? get(sectionId) : null;
  const activeScreen = hash === "references" || isReferenceSection ? "references"
    : hash === "courses" || isCourseSection ? "courses" : hash === "mypage" ? "mypage" : "plan";
  const previousScrollY = window.scrollY;
  const switchedScreen = displayedScreen !== undefined && displayedScreen !== activeScreen;
  if (switchedScreen) screenScrollPositions.set(displayedScreen, previousScrollY);
  displayedScreen = activeScreen;
  get("plan-screen").hidden = activeScreen !== "plan";
  get("courses").hidden = activeScreen !== "courses";
  get("mypage").hidden = activeScreen !== "mypage";
  referenceScreen.hidden = activeScreen !== "references";
  if (activeScreen === "references") loadReferenceAssets();
  for (const link of screenLinks) {
    if (link.dataset.screenLink === activeScreen) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (section) {
    document.documentElement.style.setProperty("--screen-anchor-offset", screenHeader.offsetHeight + 8 + "px");
    section.scrollIntoView({ block: "start", inline: "nearest" });
  } else if (switchedScreen) {
    window.scrollTo(0, screenScrollPositions.get(activeScreen) ?? previousScrollY);
  }
}

history.scrollRestoration = "manual";
for (const link of screenLinks) {
  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash === link.hash) return;
    history.pushState(null, "", link.hash);
    showScreen();
  });
}
window.addEventListener("hashchange", showScreen);

get("plan-columns").innerHTML = '<col class="name-col"><col class="credit-col"><col class="area-col">'.repeat(4);
for (const [id, title] of [["general-table", "교양 과목"], ["major-table", "전공·기타 과목"]]) {
  const table = get(id);
  table.append(get("course-table-header").content.cloneNode(true));
  table.querySelector("h2").textContent = title;
}
get("free-course-list").innerHTML = freePresets.map(course => {
  const label = [course.code, course.credits == null ? "학점 직접 입력" : course.credits + "학점", course.track];
  return '<option value="' + html(course.name) + '" label="' + html(label.filter(Boolean).join(" · ")) +
    '" data-search="' + html(course.aliases?.join(" ") ?? "") + '"></option>';
}).join("");
function renderSavedPlan(plan) {
  if (editor.open) editor.close();
  editingId = null;
  state = plan;
  setupChoices();
  firstYearLnlPicker.value = state.firstYearLnl;
  firstYearBroadPicker.value = state.firstYearBroad ? "yes" : "no";
  fifthYearPicker.value = state.fifthYear ? "yes" : "no";
  syncPrograms();
  renderGpaTerms();
  renderCourseSheet();
  refresh();
}

renderSavedPlan(state);
showScreen();

export const planSync = connectPlanSync({
  guestKey: storageKey,
  capture() {
    const {entries, manual, choices, sequence, manualSlotMinimums, programSelections,
      firstYearLnl, firstYearBroad, fifthYear, gpaEligibleTerms} = state;
    const selected = Object.fromEntries(Object.keys(choiceCounts).map(group => [group, choices[group]]));
    return structuredClone({entries, manual, choices: selected, sequence, manualSlotMinimums,
      programSelections, firstYearLnl, firstYearBroad, fifthYear, gpaEligibleTerms});
  },
  restore: (plan, storageOk = true) => {
    storageFailed = !storageOk;
    renderSavedPlan(restorePlan(structuredClone(plan)));
  },
  readGuest: initialState
});
