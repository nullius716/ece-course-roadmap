// 전기·정보공학부 졸업학점과 영역별 기준.
export const graduation = {
  degreeCredits: 130,
  foundationRequired: 33,
  scienceCredits: 8,
  scienceFields: 2,
  keysPerArea: 3,
  veritasCredits: 3,
  majorRequired: 32,
  designatedCredits: 13,
  designId: "roadmap-51",
  designCredits: 3,
  outsideElectiveLimit: 9,
  overlapCourseLimit: 3,
  overlapProgramTypes: ["double", "joint"],
  businessElectiveLimit: 3,
  // 전정 2025·2026학번 이수규정 제4항의 지정 과목과 경영대 공지의 변경 번호.
  businessElectiveCodes: [
    "251.101", "251.204A", "251.205", "251.209", "251.215", "251.301", "251.303", "251.321", "251.332",
    "M1338.004000", "M1338.004100"
  ],
  // 전기·정보공학부 학사 공지(2024-07-09)가 명시한 협동과정 인공지능 전공 인정 과목.
  graduateOutsideElectiveCodes: [
    "M3309.001000", "M3309.001400", "M3309.001500", "M3309.001600",
    "M3309.001900", "M3309.002000", "M3309.002100", "M3309.002400"
  ],
  graduateOutsideFirstTerm: 9, // 3학년 1학기
  // 개설 학과의 전공 교과목 목록으로 확인할 수 있는 공대 타학과·자연대 과목.
  outsideCandidatePrograms: [
    "civil", "arch-engineering", "architecture", "mechanical", "energy", "nuclear",
    "industrial", "naval", "materials", "computer", "aerospace", "chemical",
    "physics", "math", "statistics"
  ],
  // 연합전공·기술경영 목록에서 개설 학과를 확인한 추가 과목.
  outsideCandidateCodes: [
    "M1409.002800", "3343.410", "3343.412", "406.322", "458.502",
    "445.687B", "445.695", "4190.416A", "M1522.002800"
  ],
  excludedOutsideElectiveCodes: ["M2177.005800"],
  // 2025·2026학번 이수규정의 전기·정보공학부/컴퓨터공학부 중복교과목.
  outsideDuplicatePairs: [
    ["430.201A", "M1522.000700"], ["430.211", "M1522.000600"],
    ["430.217", "M1522.000900"], ["430.329", "M1522.000900"],
    ["430.318", "4190.307"], ["430.322", "4190.308"],
    ["M2608.001200", "M1522.002100"], ["M2608.001200", "4190.411"],
    ["430.414", "4190.409"], ["430.554", "M2794.006700"]
  ],
  leadershipElectiveLimit: 3,
};

// 전정 본전공 최소 학점. 다전공을 둘 이상 선택하면 적용 기준 중 최솟값을 사용합니다.
export const programTypes = {
  single: { label: "단일전공", target: 63 },
  double: { label: "복수전공", target: 45 },
  minor: { label: "부전공", target: 48 },
  joint: { label: "연합전공", target: 45 }
};

// 학기별 수강신청 상한. LnL 초과학점은 첫해 두 정규학기 중 한 번 적용합니다.
export const registration = {
  firstYear: 19,
  broadFirstTerm: 22,
  regular: 18,
  season: 9,
  gpaMinimum: 3.3,
  gpaEligible: 21,
  lnlExtraCredits: 1,
  firstYearLnlCourseIds: ["roadmap-82", "roadmap-83"],
};

// 학과별 졸업요건. total = 총학점, required = 전필, elective = 전선.
// double = 복수전공, minor = 부전공, joint = 연합전공.
// requiredCodes는 전필로 계산하는 과목번호, mustTake는 지정 필수 과목입니다.
// limits의 각 행은 [이수구분, 화면에 표시할 이름, 최소 기준, 단위]입니다.

export const programRules = {
  // 건설환경도시공학부
  "civil": {
    double: {
      total: 40,
      required: 22,
      elective: 18,
      limits: [["foundation", "전공소양", 7, "학점"], ["core", "전공핵심", 12, "학점"], ["capstone", "심화필수", 3, "학점"]],
      extraKinds: ["foundation", "core", "capstone", "advanced"],
    },
    minor: {
      total: 21,
      required: null,
      elective: null,
      limits: [["core", "전공핵심", 4, "과목"], ["advanced", "전공심화", 3, "과목"]],
      extraKinds: ["core", "advanced"],
    },
  },
  // 건축학과 (건축공학전공)
  "arch-engineering": {
    double: {
      total: 39,
      required: 24,
      elective: null,
    },
    minor: {
      total: 21,
      required: null,
      elective: null,
    },
  },
  // 건축학과 (건축학전공)
  "architecture": {
    double: {
      total: 110,
      required: 102,
      elective: null,
    },
    minor: {
      total: 66,
      required: 60,
      elective: null,
    },
  },
  // 기계공학부
  "mechanical": {
    double: {
      total: 39,
      required: null,
      elective: null,
      review: true,
    },
    minor: {
      total: 21,
      required: null,
      elective: null,
      review: true,
    },
  },
  // 에너지자원공학과
  "energy": {
    double: {
      total: 39,
      required: 19,
      elective: null,
    },
    minor: {
      total: 21,
      required: 15,
      elective: null,
      kindOverrides: {"에너지자원재료역학": "elective", "에너지자원공학설계": "elective"},
    },
  },
  // 원자핵공학과
  "nuclear": {
    double: {
      total: 39,
      required: 27,
      elective: 3,
      limits: [["lab", "실험", 9, "학점"]],
      extraKinds: ["lab"],
      kindOverrides: {"핵공학기초실험": "lab"},
    },
    minor: {
      total: 21,
      required: 21,
      elective: null,
      requiredOnly: true,
      mustTake: ["핵공학기초실험"],
    },
  },
  // 산업공학과
  "industrial": {
    double: {
      total: 39,
      required: null,
      elective: null,
      requiredCodes: ["406.211", "406.426B", "406.304", "406.315", "406.317", "406.432", "406.310", "406.314"],
      mustTake: ["과학적관리", "데이터 관리와 분석", "인간공학", "경영과학 1", "경영과학 2", "산업공학통계", "생산관리", "경제성공학"],
      excludeFromRequired: ["산업공학의 이해"],
    },
    minor: {
      total: 21,
      required: 12,
      elective: null,
      excludeFromRequired: ["산업공학의 이해"],
    },
  },
  // 조선해양공학과
  "naval": {
    double: {
      total: 39,
      required: 30,
      elective: 9,
    },
    minor: {
      total: 21,
      required: 21,
      elective: null,
      requiredOnly: true,
    },
  },
  // 재료공학부
  "materials": {
    double: {
      total: 48,
      required: 39,
      elective: null,
    },
    minor: {
      total: 21,
      required: null,
      elective: null,
      limits: [["required", "전필 과목 수", 4, "과목"]],
    },
  },
  // 전기·정보공학부
  "electrical": {
    double: {
      total: 42,
      required: 28,
      elective: 14,
      limits: [["designated", "지정 전선", 10, "학점"], ["internal", "내규필수 전선", 4, "학점"]],
      extraKinds: ["designated", "internal"],
    },
    minor: {
      total: 24,
      required: 23,
      elective: 1,
      kindOverrides: {"전력 및 에너지시스템의 기초": "required", "전기·정보세미나 2": "elective", "신호 및 시스템": "elective", "프로그래밍방법론": "elective"},
    },
  },
  // 컴퓨터공학부
  "computer": {
    double: {
      total: 39,
      required: 21,
      elective: 18,
      requireListed: true,
    },
    minor: {
      total: 21,
      required: 9,
      elective: null,
      limits: [["required", "지정 전필 과목 수", 3, "과목"]],
      keepKindForCourseNames: ["자료구조", "컴퓨터구조", "시스템프로그래밍", "알고리즘"],
    },
  },
  // 항공우주공학과
  "aerospace": {
    double: {
      total: 39,
      required: 37,
      elective: 2,
      mustTake: ["항공우주공학입문", "항공우주 고체역학 1", "항공역학", "항공우주열역학", "운동체역학", "항공우주공학실험 1", "항공우주공학실험 2", "압축성유체역학", "제트추진", "비행체제어원리", "항공기구조역학", "항공우주혁신설계입문", "항공우주 통합 시스템 설계　 및 제작 1", "항공우주 통합 시스템 설계 및 제작 2"],
      requiredCodes: ["M3229.002900", "M3229.001900", "M2795.001800", "M3229.002600", "M2795.002100", "M3229.002700", "M3229.002800", "M2795.002300", "M2795.002500", "M2795.002600", "M2795.002400", "M3229.003000", "M3229.002100", "M3229.002200"],
    },
    minor: {
      total: 21,
      required: 19,
      elective: 2,
      mustTake: ["항공우주공학입문", "항공우주 고체역학 1", "항공역학", "항공우주열역학", "운동체역학", "항공우주공학실험 1", "항공우주공학실험 2"],
      requiredCodes: ["M3229.002900", "M3229.001900", "M2795.001800", "M3229.002600", "M2795.002100", "M3229.002700", "M3229.002800"],
    },
  },
  // 화학생물공학부
  "chemical": {
    double: {
      total: 42,
      required: 42,
      elective: null,
      requiredOnly: true,
      mustTake: ["화학생물공학의 이해", "물리화학 1", "물리화학 2", "공학생물", "유기화학 1", "유기화학 2", "응용생화학 1", "응용생화학 2", "반응공학 1", "열 및 물질전달", "공정유체역학", "공정제어 및 설계", "분석화학", "전기화학"],
      requiredCodes: ["M1587.001500", "458.201", "458.202", "458.203", "458.204", "458.301", "M1587.000200", "M1587.000100", "458.303", "458.304", "458.305", "458.308", "458.309A", "458.409"],
    },
    minor: {
      total: 24,
      required: 24,
      elective: null,
      requiredOnly: true,
      mustTake: ["물리화학 1", "공학생물", "유기화학 1", "유기화학 2", "응용생화학 1", "반응공학 1", "열 및 물질전달", "공정유체역학"],
      requiredCodes: ["458.201", "458.203", "458.204", "458.301", "M1587.000200", "458.303", "458.304", "458.305"],
    },
  },
  // 물리·천문학부 물리학전공
  "physics": {
    double: {
      total: 39,
      required: 15,
      elective: null,
      mustTake: ["역학", "전기와 자기", "양자물리", "열과 통계물리"],
      limits: [["lab", "중급물리실험", 1, "과목"]],
      extraKinds: ["lab"],
      additionalRequiredKinds: ["lab"],
    },
    minor: {
      total: 21,
      required: 12,
      elective: null,
      mustTake: ["역학", "전기와 자기", "양자물리", "열과 통계물리"],
    },
  },
  // 수리과학부
  "math": {
    double: {
      total: 39,
      required: 7,
      elective: null,
      mustTake: ["해석개론 및 연습 1", "현대대수학 1"],
    },
    minor: {
      total: 21,
      required: 7,
      elective: null,
      mustTake: ["해석개론 및 연습 1", "현대대수학 1"],
    },
  },
  // 통계학과
  "statistics": {
    double: {
      total: 39,
      required: 15,
      elective: 24,
      requireListed: true,
      classifiedOnly: true,
      outsideLimit: 9,
      excludedCourses: ["수리통계", "M1399.000900"],
      kindLabels: {"elective": "수리·컴공 전선", "internal": "통계학과 전선", "outside": "사전 승인 타과 전선"},
      limits: [["internal", "통계학과 전선 과목 수", 5, "과목"]],
      extraKinds: ["internal", "outside"],
    },
    minor: {
      total: 21,
      required: 15,
      requireListed: true,
      classifiedOnly: true,
      departmentCoursesOnly: true,
      requiredSubstitution: {course: "M1399.000900", insteadOf: ["326.311", "326.312"], required: 12},
      kindLabels: {"internal": "통계학과 전선"},
      extraKinds: ["internal"],
    },
  },
  // 인공지능
  "ai": {
    joint: {
      total: 39,
      required: 10,
      elective: 29,
      alternate: [11, 28],
      limits: [["ai-designated", "전선필수", 6, "학점"], ["ai-areas", "전선필수 영역", 2, "영역"]],
      extraKinds: ["ai-1", "ai-2", "ai-3", "ai-4"],
    },
  },
  // 인공지능반도체공학
  "ai-chip": {
    joint: {
      total: 39,
      required: 4,
      elective: 35,
      limits: [["required", "지정 프로젝트", 2, "과목"]],
      outsideLimit: 3,
      extraKinds: ["outside"],
      outsideCourseLimit: 1,
    },
  },
  // 지능형통신
  "communications": {
    joint: {
      total: 39,
      required: 21,
      elective: 18,
      outsideLimit: 3,
      extraKinds: ["outside"],
    },
  },
  // 기술경영
  "technology": {
    joint: {
      total: 39,
      required: 21,
      elective: 18,
      limits: [["tech-1", "영역 1", 1, "과목"], ["tech-2", "영역 2", 1, "과목"], ["tech-3", "영역 3", 1, "과목"], ["tech-4", "영역 4", 1, "과목"], ["tech-5", "영역 5", 1, "과목"], ["tech-6", "영역 6", 2, "과목"], ["elective", "전선 과목 수", 6, "과목"]],
      extraKinds: ["tech-1", "tech-2", "tech-3", "tech-4", "tech-5", "tech-6"],
    },
  },
  // 경영학과
  "business": {
    double: {
      total: 39,
      required: 23,
      elective: 16,
    },
    minor: {
      total: 21,
      required: 21,
      elective: null,
      requiredOnly: true,
      limits: [["required", "지정 전필 과목 수", 7, "과목"]],
    },
  },
  // 경제학부
  "economics": {
    double: {
      total: 39,
      required: 15,
      elective: null,
      mustTake: ["미시경제이론", "거시경제이론", "경제사", "경제통계학", "경제수학"],
    },
    minor: {
      total: 21,
      required: 15,
      elective: null,
      mustTake: ["미시경제이론", "거시경제이론", "경제사", "경제통계학", "경제수학"],
    },
  },
  // 철학과
  "philosophy": {
    double: {
      total: 39,
      required: 9,
      elective: null,
      mustTake: ["윤리학", "한국철학사", "기호논리학"],
    },
    minor: {
      total: 21,
      required: null,
      elective: null,
      review: true,
    },
  },
};
