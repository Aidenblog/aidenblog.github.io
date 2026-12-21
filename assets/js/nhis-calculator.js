/* 2026~2027 건강보험료 & 피부양자 탈락 진단 계산기 (한국어 웹앱, 브라우저 전용)
 * 근거(2026-12-21 확인):
 *  - 국민건강보험공단 「2026년도 보험료율 기준 안내」(2025.12.26) · 「2026년도 보험료율 인상 안내」
 *      직장가입자 건강보험료율 7.19%(가입자 3.595% + 사용자 3.595%)
 *      지역가입자 재산보험료부과점수당 금액 211.5원
 *      장기요양보험료율 2026년 0.9448%(건강보험료의 13.14%)
 *  - 보건복지부 「2027년도 건강보험료율」 건정심 의결(2026.9.8): 7.19% 동결, 지역가입자 점수당 211.5원 동결
 *  - 보건복지부 「2027년도 장기요양보험료율」 장기요양위원회 의결(2026.10.30): 0.9994%(건강보험료의 13.90%)
 *  - 보건복지부고시 제2025-222호(2026.1.1. 시행) 「월별 건강보험료액의 상한과 하한에 관한 고시」
 *      직장가입자 보수월액보험료 상한 9,183,480원(본인 4,591,740원)·하한 20,160원(본인 10,080원)
 *      직장가입자 소득월액보험료 및 지역가입자 월별 보험료액 상한 4,591,740원
 *  - 국민건강보험법 제71조·시행령 제41조·시행규칙 제44조: 보수외소득 연 2,000만 원 초과분
 *      보수 외 소득월액 = {(연간 보수외소득 − 2,000만 원) / 12} × 소득평가율(이자·배당·사업·기타 100%, 근로·연금 50%)
 *  - 국민건강보험법 시행규칙 제2조·별표 1·별표 1의2(2026.9.28. 시행): 피부양자 부양·소득·재산요건
 *      소득 합계 연 2,000만 원 이하, 사업소득 없음(사업자등록 없으면 연 500만 원 이하 예외, 주택임대소득 제외)
 *      재산세 과세표준 합계 5.4억 원 이하, 5.4억 초과~9억 이하이면 연 소득 1,000만 원 이하, 9억 초과 탈락
 *      형제·자매는 재산세 과세표준 1.8억 원 이하·미혼·(65세 이상 또는 30세 미만 또는 장애인·국가유공자 상이자)
 *  - 국민건강보험법 시행령 제42조·별표 4: 지역가입자 재산등급별 점수(1~60등급), 재산 기본공제 1억 원,
 *      자동차 부과점수 폐지(2024.2.), 전월세 평가 {보증금 + (월세 × 40)} × 30%
 * 계산 가정:
 *  - 직장가입자 보험료는 10원 미만 절사, 본인·사용자 각 50% 부담, 보수월액 상·하한 적용
 *  - 보수외소득 추가 보험료는 본인 전액 부담(상한 월 4,591,740원), 장기요양보험료 = 건강보험료 × 장기요양보험료율/7.19%
 *  - 지역가입자 전환 예상 보험료는 1인 세대·본인 소득·재산만 반영한 간이 시뮬레이션
 *    (주택금융부채 공제·경감·지원·세대 합산 소득·재산 미반영)
 *  - 2027년 보수월액보험료 상·하한 고시는 2026.12.21. 기준 미공표라 2026년 고시값을 그대로 적용
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // ---------- 공식 기준값 (2026-12-21 확인) ----------
  var HEALTH_RATE_PCT = 7.19;       // 2026·2027 건강보험료율 (2027 동결)
  var HEALTH_EE_RATE = 0.03595;     // 근로자 부담 3.595%
  var LTC_PCT_2026 = 0.9448;        // 2026 장기요양보험료율 (건강보험료의 13.14%)
  var LTC_PCT_2027 = 0.9994;        // 2027 장기요양보험료율 (건강보험료의 13.90%)
  var HI_FLOOR_WORKER = 10080;      // 보수월액보험료 하한 본인 부담 (총 20,160원)
  var HI_CAP_WORKER = 4591740;      // 보수월액보험료 상한 본인 부담 (총 9,183,480원)

  var EXTRA_THRESHOLD = 20000000;   // 보수외소득 공제 기준 연 2,000만 원
  var EXTRA_CAP = 4591740;          // 소득월액보험료(건강보험료) 월 상한

  var POINT_WON = 211.5;            // 지역가입자 재산보험료부과점수당 금액 (2026·2027 동일)
  var REGIONAL_DEDUCTION = 100000000; // 재산 기본공제 1억 원
  var REGIONAL_MIN_MONTHLY = 280000;  // 소득월액 28만 원 이하 -> 소득 하한보험료
  var REGIONAL_MIN_HEALTH = 20160;    // 지역가입자 월별 보험료액 하한
  var REGIONAL_MAX_HEALTH = 4591740;  // 지역가입자 월별 보험료액 상한

  var DEP_INCOME_LIMIT = 20000000;        // 피부양자 소득 합계 한도
  var DEP_BIZ_LIMIT = 5000000;            // 사업자등록 없는 경우 사업소득 예외 한도
  var DEP_PROP_LIMIT = 540000000;         // 재산세 과세표준 5.4억 원
  var DEP_PROP_HARD = 900000000;          // 재산세 과세표준 9억 원
  var DEP_PROP_MID_INCOME = 10000000;     // 5.4억 초과~9억 이하 구간 연 소득 1,000만 원
  var DEP_SIBLING_PROP_LIMIT = 180000000; // 형제·자매 재산세 과세표준 1.8억 원

  // 재산등급별 점수표 (국민건강보험법 시행령 별표 4, 단위 만원, 상한 이하)
  var PROPERTY_GRADES = [
    [450, 22], [900, 44], [1350, 66], [1800, 97], [2250, 122], [2700, 146], [3150, 171], [3600, 195], [4050, 219], [4500, 244],
    [5020, 268], [5590, 294], [6220, 320], [6930, 344], [7710, 365], [8590, 386], [9570, 412], [10700, 439], [11900, 465], [13300, 490],
    [14800, 516], [16400, 535], [18300, 559], [20400, 586], [22700, 611], [25300, 637], [28100, 659], [31300, 681], [34900, 706], [38800, 731],
    [43200, 757], [48100, 785], [53600, 812], [59700, 841], [66500, 881], [74000, 921], [82400, 961], [91800, 1001], [103000, 1041], [114000, 1091],
    [127000, 1141], [142000, 1191], [158000, 1241], [176000, 1291], [196000, 1341], [218000, 1391], [242000, 1451], [270000, 1511], [300000, 1571], [330000, 1641],
    [363000, 1711], [399300, 1781], [439230, 1851], [483153, 1921], [531468, 1991], [584615, 2061], [643077, 2131], [707385, 2201], [778124, 2271], [Infinity, 2341]
  ];

  // ---------- 유틸 ----------
  function floor10(x) {
    return Math.floor(x / 10 + 1e-6) * 10;
  }

  function roundWon(x) {
    if (!isFinite(x)) return 0;
    return Math.floor(x + 0.5 + 1e-7);
  }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtManWon(n) {
    n = Math.round(n || 0);
    if (n <= 0) return '0원';
    if (n >= 100000000) return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억 원';
    return Math.round(n / 10000).toLocaleString('ko-KR') + '만 원';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(id) {
    var el = $(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    if (!isFinite(v) || v < 0) v = 0;
    return v;
  }

  function chk(id) {
    var el = $(id);
    return el ? !!el.checked : false;
  }

  function normalizeYear(y) {
    return Number(y) === 2027 ? 2027 : 2026;
  }

  function ltcPctFor(year) {
    return normalizeYear(year) === 2027 ? LTC_PCT_2027 : LTC_PCT_2026;
  }

  function ltcRatioFor(year) {
    // 장기요양보험료 = 건강보험료 × 장기요양보험료율 / 건강보험료율
    return ltcPctFor(year) / HEALTH_RATE_PCT;
  }

  function ltcRatioPctFor(year) {
    return Math.round(ltcRatioFor(year) * 10000) / 100; // 13.14 / 13.90
  }

  function gradeFor(amountWon) {
    if (amountWon <= 0) return { grade: 0, points: 0 };
    var man = amountWon / 10000;
    for (var i = 0; i < PROPERTY_GRADES.length; i++) {
      if (man <= PROPERTY_GRADES[i][0]) return { grade: i + 1, points: PROPERTY_GRADES[i][1] };
    }
    return { grade: 60, points: 2341 };
  }

  // ---------- 1) 직장가입자 건강보험료 계산 ----------
  // st: { year, monthlyPayWon, extraIncomeWon, extraIncomeMode: 'full'|'half' }
  function computeEmployment(st) {
    st = st || {};
    var year = normalizeYear(st.year);
    var monthlyPay = Math.max(0, roundWon(st.monthlyPayWon || 0));
    var extraIncome = Math.max(0, roundWon(st.extraIncomeWon || 0));
    var extraMode = st.extraIncomeMode === 'half' ? 'half' : 'full';
    var extraRate = extraMode === 'half' ? 0.5 : 1.0;
    var ltcPct = ltcPctFor(year);
    var ratio = ltcRatioFor(year);
    var warnings = [];

    // 보수월액보험료 (본인 3.595%, 10원 미만 절사, 상·하한)
    var baseHiRaw = floor10(monthlyPay * HEALTH_EE_RATE);
    var capApplied = monthlyPay > 0 && baseHiRaw > HI_CAP_WORKER;
    var floorApplied = monthlyPay > 0 && baseHiRaw < HI_FLOOR_WORKER;
    var baseHealthWorker = monthlyPay > 0 ? Math.min(Math.max(baseHiRaw, HI_FLOOR_WORKER), HI_CAP_WORKER) : 0;
    var baseLtcWorker = monthlyPay > 0 ? floor10(baseHealthWorker * ratio) : 0;

    // 보수외소득 월액보험료 (연 2,000만 원 초과분만, 본인 전액 부담)
    var extraExcess = Math.max(0, extraIncome - EXTRA_THRESHOLD);
    var extraIncomeMonthly = extraExcess > 0 ? (extraExcess / 12) * extraRate : 0;
    var extraHiRaw = extraExcess > 0 ? floor10(extraIncomeMonthly * (HEALTH_RATE_PCT / 100)) : 0;
    var extraCapApplied = extraHiRaw > EXTRA_CAP;
    var extraHealth = extraExcess > 0 ? Math.min(extraHiRaw, EXTRA_CAP) : 0;
    var extraLtc = extraExcess > 0 ? floor10(extraHealth * ratio) : 0;
    var extraMonthlyTotal = extraHealth + extraLtc;
    var extraAnnualTotal = extraMonthlyTotal * 12;

    var workerHealth = baseHealthWorker + extraHealth;
    var workerLtc = baseLtcWorker + extraLtc;
    var monthlyWorkerTotal = workerHealth + workerLtc;
    var monthlyEmployerTotal = baseHealthWorker + baseLtcWorker;
    var monthlyAll = monthlyWorkerTotal + monthlyEmployerTotal;
    var annualWorkerTotal = monthlyWorkerTotal * 12;
    var annualEmployerTotal = monthlyEmployerTotal * 12;
    var annualAll = monthlyAll * 12;

    var has = monthlyPay > 0 || extraIncome > 0;

    if (capApplied) {
      warnings.push('보수월액이 높아 건강보험료 상한(월 총 9,183,480원·본인 4,591,740원)이 적용됩니다. 보수월액 약 1억 2,773만 원 초과분은 보험료가 더 늘지 않습니다.');
    }
    if (floorApplied) {
      warnings.push('보수월액이 낮아 건강보험료 하한(월 총 20,160원·본인 10,080원)이 적용됩니다.');
    }
    if (extraCapApplied) {
      warnings.push('보수외소득 월액보험료(건강보험료)는 월 4,591,740원이 상한이라 초과분은 부과되지 않습니다.');
    }
    if (year === 2027) {
      warnings.push('2027년에는 건강보험료율 7.19%와 지역가입자 점수당 211.5원은 동결되고, 장기요양보험료율만 0.9448%에서 0.9994%(건강보험료의 13.14% → 13.90%)로 인상됩니다.');
      warnings.push('2027년 보수월액보험료 상·하한 고시는 2026년 12월 말에 결정됩니다. 이 계산기는 2026년 고시값(상한 9,183,480원·하한 20,160원)을 그대로 적용했습니다.');
    }
    if (extraExcess > 0 && extraMode === 'full') {
      warnings.push('보수외소득 중 근로·연금소득은 50%만 반영됩니다. 이자·배당·사업·기타소득(임대 포함)이 대부분이면 이 설정(100%)이 맞고, 근로·연금소득이 섞여 있으면 실제 추가 보험료는 이보다 적을 수 있습니다.');
    }

    return {
      has: has,
      year: year,
      monthlyPay: monthlyPay,
      extraIncome: extraIncome,
      extraMode: extraMode,
      extraRate: extraRate,
      healthRatePct: HEALTH_RATE_PCT,
      ltcPct: ltcPct,
      ltcRatioPct: ltcRatioPctFor(year),
      baseHiRaw: baseHiRaw,
      capApplied: capApplied,
      floorApplied: floorApplied,
      baseHealthWorker: baseHealthWorker,
      baseLtcWorker: baseLtcWorker,
      workerHealth: workerHealth,
      workerLtc: workerLtc,
      employerHealth: baseHealthWorker,
      employerLtc: baseLtcWorker,
      monthlyWorkerTotal: monthlyWorkerTotal,
      monthlyEmployerTotal: monthlyEmployerTotal,
      monthlyAll: monthlyAll,
      annualWorkerTotal: annualWorkerTotal,
      annualEmployerTotal: annualEmployerTotal,
      annualAll: annualAll,
      extra: {
        threshold: EXTRA_THRESHOLD,
        excess: extraExcess,
        rate: extraRate,
        incomeMonthly: extraIncomeMonthly,
        rawHealth: extraHiRaw,
        health: extraHealth,
        ltc: extraLtc,
        monthlyTotal: extraMonthlyTotal,
        annualTotal: extraAnnualTotal,
        capApplied: extraCapApplied
      },
      warnings: warnings
    };
  }

  // ---------- 2) 지역가입자 전환 예상 월 보험료 (간이) ----------
  // st: { year, annualIncomeWon, employmentPensionIncomeWon, propertyHouseWon, propertyOtherWon, jeonseDepositWon, monthlyRentWon }
  function computeRegional(st) {
    st = st || {};
    var year = normalizeYear(st.year);
    var annualIncome = Math.max(0, roundWon(st.annualIncomeWon || 0));
    var empPension = Math.min(annualIncome, Math.max(0, roundWon(st.employmentPensionIncomeWon || 0)));
    var houseProp = Math.max(0, roundWon(st.propertyHouseWon || 0));
    var otherProp = Math.max(0, roundWon(st.propertyOtherWon || 0));
    var jeonse = Math.max(0, roundWon(st.jeonseDepositWon || 0));
    var monthlyRent = Math.max(0, roundWon(st.monthlyRentWon || 0));

    // 소득: 이자·배당·사업·기타 100%, 근로·연금 50%
    var otherIncome = annualIncome - empPension;
    var evalIncome = otherIncome + empPension * 0.5;
    var incomeMonthly = evalIncome / 12;
    var incomeFloorApplied = incomeMonthly <= REGIONAL_MIN_MONTHLY;
    var incomePremium = incomeFloorApplied
      ? REGIONAL_MIN_HEALTH
      : floor10(incomeMonthly * (HEALTH_RATE_PCT / 100));

    // 재산: 재산세 과세표준 + 무주택 세대의 임차주택 전월세 평가 - 기본공제 1억 원
    var jeonseEval = houseProp > 0 ? 0 : roundWon((jeonse + monthlyRent * 40) * 0.30);
    var propertyBase = houseProp + otherProp + jeonseEval;
    var propertyAfter = Math.max(0, propertyBase - REGIONAL_DEDUCTION);
    var g = gradeFor(propertyAfter);
    var propertyPremium = roundWon(g.points * POINT_WON);

    var healthRaw = incomePremium + propertyPremium;
    var healthCapApplied = healthRaw > REGIONAL_MAX_HEALTH;
    var health = Math.min(healthRaw, REGIONAL_MAX_HEALTH);
    if (health < REGIONAL_MIN_HEALTH) health = REGIONAL_MIN_HEALTH;
    var ltc = floor10(health * ltcRatioFor(year));
    var monthlyTotal = health + ltc;

    return {
      year: year,
      annualIncome: annualIncome,
      employmentPension: empPension,
      evalIncome: evalIncome,
      incomeMonthly: incomeMonthly,
      incomeFloorApplied: incomeFloorApplied,
      incomePremium: incomePremium,
      jeonseEval: jeonseEval,
      propertyBase: propertyBase,
      propertyAfterDeduction: propertyAfter,
      propertyGrade: g.grade,
      propertyPoints: g.points,
      propertyPremium: propertyPremium,
      healthRaw: healthRaw,
      healthCapApplied: healthCapApplied,
      health: health,
      ltc: ltc,
      monthlyTotal: monthlyTotal,
      annualTotal: monthlyTotal * 12
    };
  }

  // ---------- 3) 피부양자 자격 유지 / 탈락 자가진단 ----------
  // st: { year, relation, annualIncomeWon, employmentPensionIncomeWon, businessRegistered, businessIncomeWon,
  //       hasRentalIncome, disabledOrVeteran, marriedSpouseOk, siblingCareOk,
  //       propertyHouseWon, propertyOtherWon, jeonseDepositWon, monthlyRentWon, touched }
  function computeDependent(st) {
    st = st || {};
    var year = normalizeYear(st.year);
    var relation = st.relation;
    if (['spouse', 'linealElder', 'linealDescendant', 'sibling', 'other'].indexOf(relation) < 0) relation = 'spouse';
    var annualIncome = Math.max(0, roundWon(st.annualIncomeWon || 0));
    var employmentPension = Math.min(annualIncome, Math.max(0, roundWon(st.employmentPensionIncomeWon || 0)));
    var businessIncome = Math.max(0, roundWon(st.businessIncomeWon || 0));
    var businessRegistered = !!st.businessRegistered;
    var hasRentalIncome = !!st.hasRentalIncome;
    var disabledOrVeteran = !!st.disabledOrVeteran;
    var marriedSpouseOk = st.marriedSpouseOk !== false;
    var siblingCareOk = !!st.siblingCareOk;
    var houseProp = Math.max(0, roundWon(st.propertyHouseWon || 0));
    var otherProp = Math.max(0, roundWon(st.propertyOtherWon || 0));
    var propertyTotal = houseProp + otherProp;
    var jeonse = Math.max(0, roundWon(st.jeonseDepositWon || 0));
    var monthlyRent = Math.max(0, roundWon(st.monthlyRentWon || 0));
    var touched = st.touched === true;

    var reasons = [];
    var warnings = [];

    var relationshipOk = relation !== 'other';
    var siblingOk = true;
    if (relation === 'other') {
      reasons.push({
        code: 'RELATION',
        text: '피부양자 대상이 아닙니다. 직장가입자의 배우자, 직계존속(배우자의 직계존속 포함), 직계비속(배우자의 직계비속 포함)과 그 배우자, 형제·자매만 피부양자가 될 수 있습니다.'
      });
    }
    if (relation === 'sibling') {
      if (!siblingCareOk) {
        siblingOk = false;
        reasons.push({
          code: 'SIBLING_CARE',
          text: '형제·자매는 미혼이면서 만 65세 이상·만 30세 미만·장애인·국가유공자(보훈보상대상자) 상이자 중 하나에 해당해야 합니다(부양요건 미충족).'
        });
      }
    }

    // 소득요건
    var incomeOk = true;
    if (annualIncome > DEP_INCOME_LIMIT) {
      incomeOk = false;
      reasons.push({
        code: 'INCOME',
        text: '연간 합산소득이 ' + fmtWon(annualIncome) + '으로 기준(연 2,000만 원)을 ' + fmtWon(annualIncome - DEP_INCOME_LIMIT) + ' 초과했습니다.'
      });
    }

    // 사업소득 요건
    var businessOk = true;
    if (hasRentalIncome) {
      businessOk = false;
      reasons.push({
        code: 'RENTAL',
        text: '주택임대소득이 있으면 사업자등록 여부와 관계없이 피부양자 자격이 상실됩니다.'
      });
    } else if (disabledOrVeteran) {
      if (businessIncome > DEP_BIZ_LIMIT) {
        businessOk = false;
        reasons.push({
          code: 'BUSINESS',
          text: '장애인·국가유공자(보훈보상대상자) 상이자는 사업소득이 연 500만 원 이하여야 합니다(현재 ' + fmtWon(businessIncome) + ').'
        });
      }
    } else if (businessRegistered) {
      if (businessIncome > 0) {
        businessOk = false;
        reasons.push({
          code: 'BUSINESS_REGISTERED',
          text: '사업자등록이 있으면 사업소득이 0원이어야 합니다(현재 ' + fmtWon(businessIncome) + ').'
        });
      }
    } else {
      if (businessIncome > DEP_BIZ_LIMIT) {
        businessOk = false;
        reasons.push({
          code: 'BUSINESS',
          text: '사업자등록이 없는 경우 사업소득이 연 500만 원 이하여야 합니다(현재 ' + fmtWon(businessIncome) + ').'
        });
      }
    }

    // 기혼 배우자 요건
    var spouseOk = marriedSpouseOk;
    if (!marriedSpouseOk) {
      reasons.push({
        code: 'SPOUSE',
        text: '기혼 피부양자는 부부 모두 소득·재산요건을 충족해야 합니다. 배우자 중 한 명이라도 기준을 넘으면 부부 모두 자격을 잃습니다.'
      });
    }

    // 재산요건
    var propertyOk = true;
    if (relation === 'sibling') {
      if (propertyTotal > DEP_SIBLING_PROP_LIMIT) {
        propertyOk = false;
        reasons.push({
          code: 'PROPERTY_SIBLING',
          text: '형제·자매는 재산세 과세표준 합계가 1억 8,000만 원 이하여야 합니다(현재 ' + fmtWon(propertyTotal) + ').'
        });
      }
    } else if (relation !== 'other') {
      if (propertyTotal > DEP_PROP_HARD) {
        propertyOk = false;
        reasons.push({
          code: 'PROPERTY_OVER_9E',
          text: '재산세 과세표준 합계가 ' + fmtWon(propertyTotal) + '으로 9억 원을 초과해 소득과 관계없이 피부양자 자격이 상실됩니다.'
        });
      } else if (propertyTotal > DEP_PROP_LIMIT) {
        if (annualIncome > DEP_PROP_MID_INCOME) {
          propertyOk = false;
          reasons.push({
            code: 'PROPERTY_MID',
            text: '재산세 과세표준이 5.4억 원을 초과(' + fmtWon(propertyTotal) + ')하는 구간에서는 연 소득 1,000만 원 이하여야 합니다(합산소득 ' + fmtWon(annualIncome) + ').'
          });
        } else {
          warnings.push('재산세 과세표준이 5.4억 원 초과~9억 원 구간입니다. 연 소득 1,000만 원 이하라 재산요건은 충족하지만, 소득·재산이 조금만 늘어도 탈락할 수 있습니다.');
        }
      }
    }

    // 참고 경고
    if (annualIncome > DEP_INCOME_LIMIT - 5000000 && annualIncome <= DEP_INCOME_LIMIT) {
      warnings.push('합산소득이 2,000만 원 기준에 근접했습니다(여유 ' + fmtWon(DEP_INCOME_LIMIT - annualIncome) + ').');
    }
    if (relation !== 'sibling' && relation !== 'other' && propertyTotal > DEP_PROP_LIMIT - 50000000 && propertyTotal <= DEP_PROP_LIMIT) {
      warnings.push('재산세 과세표준이 5.4억 원 기준에 근접했습니다(여유 ' + fmtWon(DEP_PROP_LIMIT - propertyTotal) + ').');
    }
    if (!businessRegistered && !hasRentalIncome && businessIncome > 0 && businessIncome <= DEP_BIZ_LIMIT && !disabledOrVeteran) {
      warnings.push('사업자등록이 없는 사업소득 연 500만 원 이하 예외를 적용했습니다. 주택임대소득이 있으면 이 예외는 적용되지 않습니다.');
    }
    if (disabledOrVeteran && !hasRentalIncome && businessIncome > 0 && businessIncome <= DEP_BIZ_LIMIT) {
      warnings.push('장애인·국가유공자(보훈보상대상자) 상이자 사업소득 연 500만 원 이하 예외를 적용했습니다.');
    }
    if (houseProp > 0 && (jeonse > 0 || monthlyRent > 0)) {
      warnings.push('주택을 보유한 경우 지역가입자 전환 시 임차주택 전월세 평가액은 재산에 더해지지 않습니다.');
    }
    if (year === 2027) {
      warnings.push('2027년에도 피부양자 소득·재산 기준(소득 2,000만 원·재산세 과세표준 5.4억·9억 원)은 그대로 유지됩니다. 지역가입자 전환 시 장기요양보험료율은 0.9994%(13.90%)가 적용됩니다.');
    }

    var has = annualIncome > 0 || businessIncome > 0 || propertyTotal > 0 || jeonse > 0 || monthlyRent > 0 || touched || reasons.length > 0;
    var fail = reasons.length > 0;
    var verdict = !has ? 'none' : (relation === 'other' ? 'notTarget' : (fail ? 'fail' : 'keep'));
    var verdictLabel = verdict === 'none' ? '—' : (verdict === 'notTarget' ? '대상 아님' : (verdict === 'fail' ? '탈락 위험' : '유지 가능'));

    var regional = computeRegional({
      year: year,
      annualIncomeWon: annualIncome,
      employmentPensionIncomeWon: employmentPension,
      propertyHouseWon: houseProp,
      propertyOtherWon: otherProp,
      jeonseDepositWon: jeonse,
      monthlyRentWon: monthlyRent
    });

    return {
      has: has,
      year: year,
      relation: relation,
      annualIncome: annualIncome,
      employmentPension: employmentPension,
      businessIncome: businessIncome,
      businessRegistered: businessRegistered,
      hasRentalIncome: hasRentalIncome,
      disabledOrVeteran: disabledOrVeteran,
      marriedSpouseOk: marriedSpouseOk,
      siblingCareOk: siblingCareOk,
      propertyHouse: houseProp,
      propertyOther: otherProp,
      propertyTotal: propertyTotal,
      jeonseDeposit: jeonse,
      monthlyRent: monthlyRent,
      relationshipOk: relationshipOk,
      siblingOk: siblingOk,
      incomeOk: incomeOk,
      businessOk: businessOk,
      propertyOk: propertyOk,
      spouseOk: spouseOk,
      verdict: verdict,
      verdictLabel: verdictLabel,
      reasons: reasons,
      warnings: warnings,
      regional: regional
    };
  }

  // ---------- 상태 ----------
  var currentYear = 2026;
  var extraMode = 'full';
  var bizMode = 'none'; // none | registered
  var depTouched = false;

  function readPayState() {
    return {
      year: currentYear,
      monthlyPayWon: num('pay') * W,
      extraIncomeWon: num('extraIncome') * W,
      extraIncomeMode: extraMode
    };
  }

  function readDepState() {
    var relEl = $('relation');
    var relation = relEl ? relEl.value : 'spouse';
    return {
      year: currentYear,
      relation: relation,
      annualIncomeWon: num('annualIncome') * W,
      employmentPensionIncomeWon: num('empPension') * W,
      businessRegistered: bizMode === 'registered',
      businessIncomeWon: num('businessIncome') * W,
      hasRentalIncome: chk('rentalIncome'),
      disabledOrVeteran: chk('disabledVeteran'),
      marriedSpouseOk: chk('marriedOk'),
      siblingCareOk: chk('siblingCare'),
      propertyHouseWon: num('propHouse') * W,
      propertyOtherWon: num('propOther') * W,
      jeonseDepositWon: num('jeonseDeposit') * W,
      monthlyRentWon: num('monthlyRent') * W,
      touched: depTouched
    };
  }

  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    // 숫자·금액은 한 줄로(nowrap), 긴 문장형 값은 줄바꿈 허용(첫 열이 짜부라지는 것 방지)
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function statusBadge(ok) {
    return ok ? '<span style="font-weight:800;color:#0b5c56">충족</span>'
      : '<span style="font-weight:800;color:#b45309">미충족</span>';
  }

  // ---------- 렌더링: 직장가입자 보험료 탭 ----------
  function renderPay() {
    if (!$('payForm')) return;
    var st = readPayState();
    var r = computeEmployment(st);

    var mainAmount = $('payAmount');
    var mainBadge = $('payBadge');
    var mainSub = $('paySub');
    var refBox = $('payRefund');

    if (!r.has) {
      if (mainAmount) mainAmount.textContent = '0원';
      if (mainBadge) mainBadge.style.display = 'none';
      if (mainSub) mainSub.textContent = '월 급여(비과세 제외 과세급여)와 보수외소득을 입력하면 본인·회사 부담 보험료가 바로 계산됩니다.';
      if (refBox) refBox.style.display = 'none';
      $('payStat1').textContent = '0원';
      $('payStat2').textContent = '0원';
      $('payStat3').textContent = '0원';
    } else {
      if (mainAmount) mainAmount.textContent = fmtWon(r.workerHealth);
      if (mainBadge) {
        mainBadge.style.display = 'inline-block';
        mainBadge.className = 'res-badge ' + (r.capApplied ? 'floor' : (r.floorApplied ? 'floor' : 'cap'));
        mainBadge.textContent = r.capApplied ? '상한 적용' : (r.floorApplied ? '하한 적용' : '본인 3.595%');
      }
      if (mainSub) {
        mainSub.innerHTML = esc('건강보험료 ' + fmtWon(r.workerHealth) + ' + 장기요양보험료 ' + fmtWon(r.workerLtc) +
          ' = 월 합계 ' + fmtWon(r.monthlyWorkerTotal)) + '<br>' +
          esc(r.year + '년 기준 · 연간 본인 부담 ' + fmtWon(r.annualWorkerTotal));
      }
      if (refBox) {
        if (r.extraIncome > 0) {
          refBox.style.display = 'block';
          if (r.extra.excess > 0) {
            refBox.innerHTML = '보수외소득 추가 보험료 <b>월 ' + esc(fmtWon(r.extra.monthlyTotal)) + '</b> (건강 ' +
              esc(fmtWon(r.extra.health)) + ' + 장기요양 ' + esc(fmtWon(r.extra.ltc)) + ') · 연 ' +
              esc(fmtWon(r.extra.annualTotal)) + '<br><span style="opacity:.85">보수외 소득월액 ' +
              esc(fmtWon(r.extra.incomeMonthly)) + ' × 7.19% · 기준 연 2,000만 원 초과분만 부과</span>';
          } else {
            refBox.innerHTML = '보수외소득이 연 2,000만 원 이하라 <b>추가 보험료가 없습니다</b>.';
          }
        } else {
          refBox.style.display = 'none';
        }
      }
      $('payStat1').textContent = fmtWon(r.workerLtc);
      $('payStat2').textContent = fmtWon(r.monthlyEmployerTotal);
      $('payStat3').textContent = fmtWon(r.annualWorkerTotal);
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      h += '<tr class="section-row"><td colspan="2">1. 적용 기준 (' + r.year + '년)</td></tr>';
      h += row('건강보험료율', '7.19% (근로자 3.595% + 사용자 3.595%)');
      h += row('장기요양보험료율', r.ltcPct.toFixed(4) + '% (건강보험료의 ' + r.ltcRatioPct.toFixed(2) + '%)');
      h += row('보수월액보험료 상한 / 하한', '총 9,183,480원 / 20,160원 (본인 4,591,740원 / 10,080원)');

      h += '<tr class="section-row"><td colspan="2">2. 보수월액보험료 (월 급여 기준)</td></tr>';
      h += row('보수월액 (비과세 제외 과세급여)', fmtWon(r.monthlyPay));
      h += row('계산식', esc('본인 = 보수월액 × 3.595% (10원 미만 절사)'));
      h += row('본인 부담 건강보험료', fmtWon(r.baseHealthWorker) + (r.capApplied ? ' <span style="font-weight:500;color:#b45309">(상한)</span>' : (r.floorApplied ? ' <span style="font-weight:500;color:#b45309">(하한)</span>' : '')), 'total');
      h += row('사용자(회사) 부담 건강보험료', fmtWon(r.employerHealth));
      h += row('건강보험료 합계 (본인 + 회사)', fmtWon(r.baseHealthWorker * 2));
      h += row('본인 부담 장기요양보험료', fmtWon(r.baseLtcWorker) + ' <span style="font-weight:500;color:#5b6b7f">(건강보험료 × ' + r.ltcRatioPct.toFixed(2) + '%)</span>', 'total');
      h += row('사용자(회사) 부담 장기요양보험료', fmtWon(r.employerLtc));
      h += row('보수월액보험료 월 합계 (본인 + 회사)', fmtWon(r.monthlyEmployerTotal * 2));
      h += row('본인 부담률 (건강+장기요양 ÷ 보수월액)', r.monthlyPay > 0 ? ((r.baseHealthWorker + r.baseLtcWorker) / r.monthlyPay * 100).toFixed(4) + '%' : '0%');

      h += '<tr class="section-row"><td colspan="2">3. 보수외소득 월액보험료 (본인 전액 부담)</td></tr>';
      h += row('연간 보수외소득', fmtWon(r.extraIncome));
      h += row('공제 기준액 (연 2,000만 원)', fmtWon(r.extra.threshold));
      h += row('초과액', fmtWon(r.extra.excess));
      h += row('소득평가율', r.extraMode === 'half' ? '50% (근로·연금소득)' : '100% (이자·배당·사업·기타)');
      h += row('보수외 소득월액', fmtWon(r.extra.incomeMonthly) + ' <span style="font-weight:500;color:#5b6b7f">(초과액 ÷ 12 × 평가율)</span>');
      h += row('보수외 건강보험료 (소득월액 × 7.19%)', fmtWon(r.extra.health) + (r.extra.capApplied ? ' <span style="font-weight:500;color:#b45309">(월 4,591,740원 상한)</span>' : ''), '', '');
      h += row('보수외 장기요양보험료 (건강보험료 × ' + r.ltcRatioPct.toFixed(2) + '%)', fmtWon(r.extra.ltc));
      h += row('보수외 추가 보험료 월 합계', fmtWon(r.extra.monthlyTotal), 'total');
      h += row('보수외 추가 보험료 연간', fmtWon(r.extra.annualTotal));

      h += '<tr class="section-row"><td colspan="2">4. 합계</td></tr>';
      h += row('본인 부담 월 합계 (건강 + 장기요양 + 보수외)', fmtWon(r.monthlyWorkerTotal), 'total');
      h += row('회사 부담 월 합계 (건강 + 장기요양)', fmtWon(r.monthlyEmployerTotal));
      h += row('본인 연간 부담 합계 (× 12개월)', fmtWon(r.annualWorkerTotal), 'total');
      h += row('회사 연간 부담 합계 (× 12개월)', fmtWon(r.annualEmployerTotal));
      h += row('연간 총 부담 (본인 + 회사)', fmtWon(r.annualAll), 'total');
      h += row('원 단위 처리', '10원 미만 절사 · 보수월액 상·하한 및 소득월액보험료 상한 적용');
    } else {
      h += '<tr><td colspan="2" class="zero">월 급여(비과세 제외 과세급여)를 입력하면 건강보험료·장기요양보험료·회사 부담분이 표시됩니다.</td></tr>';
    }
    $('payBreakdownBody').innerHTML = h;

    var warnEl = $('payWarnings');
    if (warnEl) warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 렌더링: 피부양자 진단 탭 ----------
  function renderDep() {
    if (!$('depForm')) return;
    var st = readDepState();
    var r = computeDependent(st);
    var reg = r.regional;

    var mainAmount = $('depAmount');
    var mainBadge = $('depBadge');
    var mainSub = $('depSub');
    var refBox = $('depRefund');

    if (!r.has) {
      if (mainAmount) mainAmount.textContent = '—';
      if (mainBadge) mainBadge.style.display = 'none';
      if (mainSub) mainSub.textContent = '관계와 소득·사업자등록·재산세 과세표준을 입력하면 피부양자 자격 유지/탈락 여부와 탈락 시 예상 지역가입자 보험료를 바로 판정해 드립니다.';
      if (refBox) refBox.style.display = 'none';
      $('depStat1').textContent = '0원';
      $('depStat2').textContent = '0원';
      $('depStat3').textContent = '0원';
    } else {
      if (mainAmount) mainAmount.textContent = r.verdictLabel;
      if (mainBadge) {
        mainBadge.style.display = 'inline-block';
        mainBadge.className = 'res-badge ' + (r.verdict === 'keep' ? 'cap' : 'floor');
        mainBadge.textContent = r.verdict === 'keep' ? '소득·재산 요건 충족' : (r.verdict === 'notTarget' ? '피부양자 대상 아님' : '탈락 사유 ' + r.reasons.length + '건');
      }
      if (mainSub) {
        mainSub.innerHTML = esc('합산소득 ' + fmtWon(r.annualIncome) + ' · 사업소득 ' + fmtWon(r.businessIncome) +
          ' · 재산세 과세표준 ' + fmtWon(r.propertyTotal)) + '<br>' +
          (r.verdict === 'keep'
            ? '현재 입력값으로는 직장가입자 피부양자 자격을 유지할 수 있습니다.'
            : (r.verdict === 'notTarget' ? '부양요건(관계)이 피부양자 대상에 해당하지 않습니다.' : '기준을 초과한 항목이 있어 피부양자 자격을 잃을 위험이 있습니다. 사유는 아래에 표시됩니다.'));
      }
      if (refBox) {
        refBox.style.display = 'block';
        refBox.innerHTML = (r.verdict === 'fail' ? '탈락 시 지역가입자 전환 예상 월 보험료(간이) <b>' : '만약 탈락하면 지역가입자 전환 예상 월 보험료(간이) <b>') +
          esc(fmtWon(reg.monthlyTotal)) + '</b><br><span style="opacity:.85">건강보험료 ' + esc(fmtWon(reg.health)) +
          ' + 장기요양보험료 ' + esc(fmtWon(reg.ltc)) + ' · 연 ' + esc(fmtWon(reg.annualTotal)) +
          ' · 1인 세대·본인 소득·재산만 반영</span>';
      }
      $('depStat1').textContent = fmtWon(r.annualIncome);
      $('depStat2').textContent = fmtWon(r.propertyTotal);
      $('depStat3').textContent = fmtWon(reg.monthlyTotal);
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      var relLabels = {
        spouse: '배우자', linealElder: '직계존속 (부모·배우자 부모 등)',
        linealDescendant: '직계비속 (자녀) 및 그 배우자', sibling: '형제·자매', other: '기타 (피부양자 대상 아님)'
      };
      h += '<tr class="section-row"><td colspan="2">1. 입력 요약</td></tr>';
      h += row('관계', esc(relLabels[r.relation]));
      h += row('연간 합산소득 (이자·배당·사업·근로·연금·기타)', fmtWon(r.annualIncome));
      h += row('그중 근로·연금소득 (지역가입자 모의계산 50% 평가)', fmtWon(r.employmentPension));
      h += row('사업자등록', r.businessRegistered ? '있음' : '없음');
      h += row('사업소득 (연간)', fmtWon(r.businessIncome));
      h += row('주택임대소득', r.hasRentalIncome ? '있음' : '없음');
      h += row('장애인·국가유공자(보훈보상대상자) 상이자', r.disabledOrVeteran ? '해당' : '해당 없음');
      h += row('재산세 과세표준 — 주택', fmtWon(r.propertyHouse));
      h += row('재산세 과세표준 — 토지·건축물·기타', fmtWon(r.propertyOther));
      h += row('재산세 과세표준 합계', fmtWon(r.propertyTotal), 'total');

      h += '<tr class="section-row"><td colspan="2">2. 요건별 판정</td></tr>';
      h += row('부양요건 (관계)' + (r.relation === 'sibling' ? ' · 형제·자매 부양요건' : ''), statusBadge(r.relationshipOk && r.siblingOk));
      h += row('소득요건 — 합산소득 연 2,000만 원 이하', statusBadge(r.incomeOk) + ' <span style="font-weight:500;color:#5b6b7f">(' + esc(fmtWon(r.annualIncome)) + ')</span>');
      h += row('사업소득 요건 — 등록 시 0원 · 미등록 시 연 500만 원 이하', statusBadge(r.businessOk));
      h += row(r.relation === 'sibling' ? '재산요건 — 형제·자매 1.8억 원 이하' : '재산요건 — 5.4억 원 이하 · 5.4억~9억 원은 연 소득 1,000만 원 이하', statusBadge(r.propertyOk) + ' <span style="font-weight:500;color:#5b6b7f">(' + esc(fmtWon(r.propertyTotal)) + ')</span>');
      h += row('기혼 배우자 요건 — 부부 모두 소득·재산요건 충족', statusBadge(r.spouseOk));
      h += row('최종 판정', '<span style="font-weight:800;color:' + (r.verdict === 'keep' ? '#0b5c56' : '#b45309') + '">' + esc(r.verdictLabel) + '</span>', 'total');

      h += '<tr class="section-row"><td colspan="2">3. 탈락 시 지역가입자 전환 예상 월 보험료 (간이 · ' + r.year + '년)</td></tr>';
      h += row('소득 평가 (근로·연금 50% · 그 외 100%)', fmtWon(reg.evalIncome));
      h += row('소득월액 (평가 소득 ÷ 12)', fmtWon(reg.incomeMonthly));
      h += row('소득보험료 (소득월액 × 7.19%' + (reg.incomeFloorApplied ? ' · 28만 원 이하 하한' : '') + ')', fmtWon(reg.incomePremium));
      h += row('재산 평가액 (재산세 과세표준' + (reg.jeonseEval > 0 ? ' + 전월세 평가 ' + fmtWon(reg.jeonseEval) : '') + ')', fmtWon(reg.propertyBase));
      h += row('재산 기본공제 (1억 원)', '−' + fmtWon(Math.min(REGIONAL_DEDUCTION, reg.propertyBase)));
      h += row('공제 후 재산금액', fmtWon(reg.propertyAfterDeduction));
      h += row('재산등급 / 부과점수', reg.propertyGrade > 0 ? (reg.propertyGrade + '등급 · ' + reg.propertyPoints + '점') : '0점 (재산보험료 없음)');
      h += row('재산보험료 (점수 × 211.5원)', fmtWon(reg.propertyPremium));
      h += row('건강보험료 (소득 + 재산' + (reg.healthCapApplied ? ' · 상한 4,591,740원 적용' : '') + ')', fmtWon(reg.health), 'total');
      h += row('장기요양보험료 (건강보험료 × ' + r.year + '년 ' + ltcRatioPctFor(r.year).toFixed(2) + '%)', fmtWon(reg.ltc));
      h += row('월 합계 (건강 + 장기요양)', fmtWon(reg.monthlyTotal), 'total');
      h += row('연간 합계 (× 12개월)', fmtWon(reg.annualTotal));
      h += row('계산 가정', '1인 세대 · 본인 소득·재산만 반영 · 주택금융부채 공제·경감·지원 미반영');
    } else {
      h += '<tr><td colspan="2" class="zero">관계와 소득·재산을 입력하면 요건별 판정과 탈락 시 지역가입자 예상 보험료가 표시됩니다. (소득·재산이 모두 0원이면 모든 요건을 충족합니다.)</td></tr>';
    }
    $('depBreakdownBody').innerHTML = h;

    var warnEl = $('depWarnings');
    if (warnEl) {
      var wh = '';
      (r.reasons || []).forEach(function (reason) {
        wh += '<p><strong>탈락 사유: </strong>' + esc(reason.text) + '</p>';
      });
      (r.warnings || []).forEach(function (w) {
        wh += '<p>' + esc(w) + '</p>';
      });
      warnEl.innerHTML = wh;
    }
  }

  // ---------- 탭 / 연도 / 모드 ----------
  function showTab(tab) {
    var isDep = tab === 'dep';
    document.querySelectorAll('.tool-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === (isDep ? 'dep' : 'pay');
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if ($('panelPay')) $('panelPay').hidden = isDep;
    if ($('panelDep')) $('panelDep').hidden = !isDep;
  }

  function setYear(y) {
    currentYear = normalizeYear(y);
    document.querySelectorAll('.nhis-year-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-year')) === currentYear;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('yearHint')) {
      $('yearHint').textContent = currentYear === 2026
        ? '2026년 기준: 건강보험료율 7.19% · 장기요양보험료율 0.9448%(건강보험료의 13.14%) · 지역가입자 재산 점수당 211.5원.'
        : '2027년 기준: 건강보험료율 7.19% 동결 · 장기요양보험료율 0.9994%(건강보험료의 13.90%, 2026.10.30. 의결) · 지역가입자 점수당 211.5원 동결. 보험료 상·하한은 2026년 고시값을 적용했습니다.';
    }
    renderPay();
    renderDep();
  }

  function setExtraMode(mode) {
    extraMode = mode === 'half' ? 'half' : 'full';
    document.querySelectorAll('.extra-mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-emode') === extraMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderPay();
  }

  function setBizMode(mode) {
    bizMode = mode === 'registered' ? 'registered' : 'none';
    document.querySelectorAll('.biz-mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-bmode') === bizMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderDep();
  }

  // ---------- 예시 / 초기화 ----------
  var PAY_EXAMPLE = { pay: 500, extraIncome: 3000, extraMode: 'full' };
  var DEP_EXAMPLE = {
    relation: 'linealElder', annualIncome: 2400, empPension: 0, bizMode: 'none', businessIncome: 0,
    rentalIncome: false, disabledVeteran: false, marriedOk: true, siblingCare: false,
    propHouse: 50000, propOther: 10000, jeonseDeposit: 0, monthlyRent: 0
  };

  function applyPayExample() {
    $('pay').value = PAY_EXAMPLE.pay;
    $('extraIncome').value = PAY_EXAMPLE.extraIncome;
    setExtraMode(PAY_EXAMPLE.extraMode);
    renderPay();
  }

  function applyDepExample() {
    $('relation').value = DEP_EXAMPLE.relation;
    $('annualIncome').value = DEP_EXAMPLE.annualIncome;
    $('empPension').value = DEP_EXAMPLE.empPension;
    $('businessIncome').value = DEP_EXAMPLE.businessIncome;
    $('rentalIncome').checked = DEP_EXAMPLE.rentalIncome;
    $('disabledVeteran').checked = DEP_EXAMPLE.disabledVeteran;
    $('marriedOk').checked = DEP_EXAMPLE.marriedOk;
    if ($('siblingCare')) $('siblingCare').checked = DEP_EXAMPLE.siblingCare;
    $('propHouse').value = DEP_EXAMPLE.propHouse;
    $('propOther').value = DEP_EXAMPLE.propOther;
    $('jeonseDeposit').value = DEP_EXAMPLE.jeonseDeposit;
    $('monthlyRent').value = DEP_EXAMPLE.monthlyRent;
    depTouched = true;
    setBizMode(DEP_EXAMPLE.bizMode);
    syncRelationFields();
    renderDep();
  }

  function syncRelationFields() {
    var relEl = $('relation');
    var isSibling = relEl && relEl.value === 'sibling';
    if ($('siblingField')) $('siblingField').hidden = !isSibling;
  }

  function init() {
    var hasPay = !!$('payForm');
    var hasDep = !!$('depForm');
    if (!hasPay && !hasDep) return;

    document.querySelectorAll('.tool-tab').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    if (typeof location !== 'undefined' && (location.hash === '#dep' || location.hash === '#dependent')) showTab('dep');
    else showTab('pay');

    document.querySelectorAll('.nhis-year-btn').forEach(function (b) {
      b.addEventListener('click', function () { setYear(b.getAttribute('data-year')); });
    });

    if (hasPay) {
      var pf = $('payForm');
      pf.addEventListener('input', function () { renderPay(); });
      pf.addEventListener('change', function () { renderPay(); });
      pf.addEventListener('submit', function (e) { e.preventDefault(); renderPay(); });
      document.querySelectorAll('.extra-mode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setExtraMode(b.getAttribute('data-emode')); });
      });
      document.querySelectorAll('.pay-preset').forEach(function (b) {
        b.addEventListener('click', function () {
          var t = b.getAttribute('data-target');
          var el = $(t);
          if (el) { el.value = b.getAttribute('data-val'); renderPay(); }
        });
      });
      if ($('payExampleBtn')) $('payExampleBtn').addEventListener('click', applyPayExample);
      if ($('payResetBtn')) $('payResetBtn').addEventListener('click', function () {
        $('pay').value = '';
        $('extraIncome').value = '';
        setExtraMode('full');
        renderPay();
      });
    }

    if (hasDep) {
      var df = $('depForm');
      df.addEventListener('input', function () { depTouched = true; renderDep(); });
      df.addEventListener('change', function () { depTouched = true; syncRelationFields(); renderDep(); });
      df.addEventListener('submit', function (e) { e.preventDefault(); renderDep(); });
      document.querySelectorAll('.biz-mode-btn').forEach(function (b) {
        b.addEventListener('click', function () { depTouched = true; setBizMode(b.getAttribute('data-bmode')); });
      });
      document.querySelectorAll('.dep-preset').forEach(function (b) {
        b.addEventListener('click', function () {
          var t = b.getAttribute('data-target');
          var el = $(t);
          if (el) { el.value = b.getAttribute('data-val'); depTouched = true; renderDep(); }
        });
      });
      if ($('depExampleBtn')) $('depExampleBtn').addEventListener('click', applyDepExample);
      if ($('depResetBtn')) $('depResetBtn').addEventListener('click', function () {
        ['annualIncome', 'empPension', 'businessIncome', 'propHouse', 'propOther', 'jeonseDeposit', 'monthlyRent'].forEach(function (id) {
          if ($(id)) $(id).value = '';
        });
        if ($('relation')) $('relation').value = 'spouse';
        if ($('rentalIncome')) $('rentalIncome').checked = false;
        if ($('disabledVeteran')) $('disabledVeteran').checked = false;
        if ($('marriedOk')) $('marriedOk').checked = true;
        if ($('siblingCare')) $('siblingCare').checked = false;
        depTouched = false;
        setBizMode('none');
        syncRelationFields();
        renderDep();
      });
      setBizMode('none');
      syncRelationFields();
    }

    setYear(2026);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeEmployment: computeEmployment,
      computeRegional: computeRegional,
      computeDependent: computeDependent,
      gradeFor: gradeFor,
      HEALTH_RATE_PCT: HEALTH_RATE_PCT,
      LTC_PCT_2026: LTC_PCT_2026,
      LTC_PCT_2027: LTC_PCT_2027,
      HI_FLOOR_WORKER: HI_FLOOR_WORKER,
      HI_CAP_WORKER: HI_CAP_WORKER,
      POINT_WON: POINT_WON,
      DEP_INCOME_LIMIT: DEP_INCOME_LIMIT,
      DEP_PROP_LIMIT: DEP_PROP_LIMIT,
      DEP_PROP_HARD: DEP_PROP_HARD,
      DEP_SIBLING_PROP_LIMIT: DEP_SIBLING_PROP_LIMIT
    };
  }
})();
