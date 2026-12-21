/* 2026~2027 국민연금 예상 수령액 & 조기·연기연금 손익분기 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-21, 국민연금법·국민연금공단·보건복지부 기준):
 *  - 2026.7.1.~2027.6.30. 기준소득월액 하한 410,000원 · 상한 6,590,000원 (입력값은 자동 클램프)
 *  - 2026년 A값 3,193,511원, 보험료율 9.5%(근로자 4.75% + 사용자 4.75%, 2027년 10% 예정), 소득대체율 43%(비례상수 1.29)
 *  - 출생연도별 수급개시연령: ≤1952 60세 / 1953~56 61세 / 1957~60 62세 / 1961~64 63세 / 1965~68 64세 / ≥1969 65세
 *  - 가입기간별 지급률 = 가입월수 ÷ 240 (10년 50% … 20년 100% … 40년 200%; 20년 초과 1년당 5% 가산과 동일)
 *  - 기본연금액(월) = 1.29 × (A + B) × (가입월수 ÷ 240) ÷ 12  (원 단위 반올림, 2026.1.1. 이후 가입기간만 가정)
 *  - 부양가족연금(월): 배우자 25,550원(연 306,630원) · 자녀·부모 1인당 17,030원(연 204,360원)
 *      → 조기 감액·연기 가산 대상에서 제외(국민연금법 제62조·제63조): 조기에는 그대로 더하고,
 *        연기 기간에도 정상 수령 연령부터 계속 지급
 *  - 조기노령연금: 월 0.5%(연 6%) 감액, 최대 5년(60개월) 30% → 지급률 70~94%
 *  - 연기연금: 월 0.6%(연 7.2%) 가산, 최대 5년 36% → 지급률 107.2~136%, 전액 또는 50~90%(10% 단위) 부분 연기
 *      부분 연기: 비연기 부분은 정상 수령 연령부터, 연기 부분은 연기 종료 후 가산되어 지급
 *      최종 지급률(bp, 10000=100%) = 10000 + 6 × 연기개월 × (연기비율/10)
 *  - 손익분기 나이: 정상 수급과의 누적 수령액 차이가 0이 되는 나이(소수 1자리), 명목 금액 단순 합산
 *  - 예상 월 보험료 = 기준소득월액 × 9.5% (10원 미만 절사), 사업장 근로자 본인 부담 = 총액의 1/2
 *  - 피부양자 소득요건: 공적연금 연 2,000만 원(월 약 166.7만 원) 초과 시 탈락 위험
 *  - 실제 연금액은 2026.1.1. 이전 가입기간의 종전 비례상수·재평가율·물가연동에 따라 달라질 수 있는 참고용 예상치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000;                 // 만원 -> 원
  var A_2026 = 3193511;          // 2026년 A값
  var B_MIN = 410000;            // 2026.7.1.~2027.6.30. 기준소득월액 하한
  var B_MAX = 6590000;           // 상한
  var SPOUSE_MONTHLY = 25550;    // 배우자 연 306,630원 ÷ 12 (10원 미만 절사)
  var DEP_MONTHLY = 17030;       // 자녀·부모 1인당 연 204,360원 ÷ 12
  var MAX_MONTHS = 600;          // 가입기간 상한 50년
  var MAX_PERIOD = 60;           // 조기·연기 최대 5년
  var DEPENDENT_LIMIT_ANNUAL = 20000000; // 피부양자 공적연금 소득 기준 (연)
  var PENSION_TAX_FREE_ANNUAL = 7700000; // 연금소득세 결정세액 0원 기준 (총연금 약 770만 원)

  // ---------- 유틸 ----------
  // 음이 아닌 정수 나눗셈 반올림(사사오입): round(num / den)
  function roundDiv(num, den) {
    if (!isFinite(num) || !isFinite(den) || den <= 0) return 0;
    return Math.floor((2 * num + den) / (2 * den));
  }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtSignedWon(n) {
    n = Math.round(n || 0);
    if (n > 0) return '+' + n.toLocaleString('ko-KR') + '원';
    if (n < 0) return '-' + Math.abs(n).toLocaleString('ko-KR') + '원';
    return '0원';
  }

  // 비교표용 축약 금액 (예: 2억 1,000만, 1,234만)
  function fmtCompact(n) {
    n = Math.round(n || 0);
    if (n <= 0) return '—';
    if (n >= 100000000) {
      var eok = Math.floor(n / 100000000);
      var man = Math.round((n % 100000000) / 10000);
      if (man === 10000) { eok += 1; man = 0; }
      return man > 0 ? (eok + '억 ' + man.toLocaleString('ko-KR') + '만') : (eok + '억');
    }
    if (n >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만';
    return n.toLocaleString('ko-KR');
  }

  function fmtAge(tenths) {
    if (tenths === null || tenths === undefined) return '—';
    if (tenths % 10 === 0) return (tenths / 10) + '세';
    return (tenths / 10).toFixed(1) + '세';
  }

  function fmtMonthsTenths(t) {
    if (t === null || t === undefined) return '—';
    return (t / 10).toFixed(1) + '개월';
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

  // ---------- 출생연도별 수급개시연령 ----------
  function startAgeFor(birthYear) {
    if (birthYear <= 1952) return 60;
    if (birthYear <= 1956) return 61;
    if (birthYear <= 1960) return 62;
    if (birthYear <= 1964) return 63;
    if (birthYear <= 1968) return 64;
    return 65;
  }

  // ---------- 통합 계산 ----------
  // st: { birthYear, avgIncomeWon, months, mode:'normal'|'early'|'defer', periodMonths, deferRatio, spouse, dependents }
  function compute(st) {
    st = st || {};
    var warnings = [];
    var codes = [];

    function warn(code, text) {
      codes.push(code);
      warnings.push(text);
    }

    var birthYear = Math.round(Number(st.birthYear) || 0);
    var validYear = birthYear >= 1900 && birthYear <= 2020;
    if (!validYear && birthYear !== 0) warn('year_invalid', '출생연도를 1900~2020년 사이로 입력해 주세요.');

    var rawB = Math.max(0, Math.round(Number(st.avgIncomeWon) || 0));
    var monthsRaw = Math.max(0, Math.round(Number(st.months) || 0));
    var months = Math.min(MAX_MONTHS, monthsRaw);
    if (monthsRaw > MAX_MONTHS) warn('months_clamped', '가입기간이 50년(600개월)을 넘어 600개월로 계산합니다.');

    var mode = (st.mode === 'early' || st.mode === 'defer') ? st.mode : 'normal';
    var periodInput = mode === 'normal' ? 0 : Math.max(0, Math.round(Number(st.periodMonths) || 0));
    var period = Math.min(MAX_PERIOD, periodInput);
    if (mode !== 'normal' && periodInput > MAX_PERIOD) {
      warn('period_clamped', '조기·연기 기간은 최대 5년(60개월)까지 가능해 60개월로 계산합니다.');
    }

    var k = 10;
    var deferRatio = 100;
    if (mode === 'defer') {
      var kRaw = Math.round((st.deferRatio === undefined || st.deferRatio === null ? 100 : Number(st.deferRatio)) / 10);
      if (!isFinite(kRaw)) kRaw = 10;
      k = Math.min(10, Math.max(5, kRaw));
      deferRatio = k * 10;
    }

    var spouse = !!st.spouse;
    var depCount = Math.min(10, Math.max(0, Math.round(Number(st.dependents) || 0)));
    var depMonthly = (spouse ? SPOUSE_MONTHLY : 0) + depCount * DEP_MONTHLY;

    var has = validYear && rawB > 0 && monthsRaw > 0;

    var bWon = rawB;
    var clamp = null;
    if (has) {
      if (rawB < B_MIN) {
        bWon = B_MIN; clamp = 'low';
        warn('b_low', '평균 기준소득월액이 하한 410,000원(41만 원)보다 낮아 하한 410,000원을 적용했습니다.');
      } else if (rawB > B_MAX) {
        bWon = B_MAX; clamp = 'high';
        warn('b_high', '평균 기준소득월액이 상한 6,590,000원(659만 원)을 넘어 상한 6,590,000원을 적용했습니다.');
      }
    }

    var startAge = validYear ? startAgeFor(birthYear) : 65;
    var eligible = has && months >= 120;
    if (has && months < 120) {
      warn('months_under_10', '가입기간이 10년(120개월) 미만이면 노령연금을 받을 수 없습니다. 가입기간 10년 미만은 반환일시금 대상이며, 추납(추후납부)·임의계속가입(65세 생일 전날까지)·출산·군복무 크레딧으로 10년을 채우면 노령연금을 받을 수 있습니다.');
    }
    if (has && months > 480) {
      warn('months_over_40', '가입기간이 40년(480개월)을 넘어 지급률이 200%를 넘습니다. 출산·군복무 크레딧 등을 포함한 가입기간이 맞는지 확인해 주세요.');
    }

    var scenario = mode;
    if (mode !== 'normal' && period === 0) {
      scenario = 'normal';
      warn('period_zero', (mode === 'early' ? '앞당길 기간' : '늦출 기간') + '을 1개월 이상 입력하면 ' + (mode === 'early' ? '조기' : '연기') + ' 수급 금액을 계산합니다. 지금은 정상 수급으로 계산했습니다.');
    }

    // 가입기간 지급률(%)과 기본연금액(월)
    var joinRatePct = months / 240 * 100;
    var baseMonthly = 0;
    if (eligible) {
      // 1.29 × (A + B) × (months / 240) ÷ 12 = 129 × (A + B) × months ÷ 288,000
      baseMonthly = roundDiv(129 * (A_2026 + bWon) * months, 288000);
    }

    var normalMonthly = eligible ? baseMonthly + depMonthly : 0;

    var e = 0, d = 0;
    var rateNow = 10000, rateLater = 10000;
    var nowMonthly = normalMonthly, laterMonthly = normalMonthly;
    var startOffset = 0;

    if (eligible) {
      if (scenario === 'early') {
        e = period;
        rateNow = 10000 - 50 * e;
        rateLater = rateNow;
        nowMonthly = roundDiv(baseMonthly * rateNow, 10000) + depMonthly;
        laterMonthly = nowMonthly;
        startOffset = -e;
        warn('early', '조기노령연금은 소득이 있는 업무(월평균소득금액이 A값 3,193,511원 초과 — 근로소득만 있으면 월 총급여 약 422만 원)에 종사하면 노령연금 지급개시연령 전까지 지급이 정지됩니다. 감액된 지급률은 평생 유지됩니다.');
      } else if (scenario === 'defer') {
        d = period;
        rateNow = 10000 - 1000 * k;
        rateLater = 10000 + 6 * d * k;
        nowMonthly = roundDiv(baseMonthly * rateNow, 10000) + depMonthly;
        laterMonthly = roundDiv(baseMonthly * rateLater, 10000) + depMonthly;
        startOffset = d;
        warn('defer', '연기 기간에는 연기한 연금이 지급되지 않지만 부양가족연금은 정상 수령 연령부터 계속 지급되고, 가산은 부양가족연금을 뺀 노령연금액에만 붙습니다. 연기로 연금액이 늘면 건강보험료·연금소득세·기초연금에 영향을 줄 수 있습니다.');
      }
    }

    var selectedMonthly = eligible ? (scenario === 'defer' ? laterMonthly : nowMonthly) : 0;
    var selectedRate = scenario === 'defer' ? rateLater : rateNow;
    var diffMonthly = eligible ? selectedMonthly - normalMonthly : 0;
    var diffPct = (eligible && normalMonthly > 0) ? (diffMonthly * 100 / normalMonthly) : 0;
    var annual = selectedMonthly * 12;

    // 손익분기 나이 (정상 수급과 누적 수령액이 같아지는 나이, 소수 1자리 = tenths)
    var breakEvenTenths = null;
    var breakEvenMonthsTenths = null;
    var breakEvenFromStartTenths = null;
    if (eligible && scenario === 'early' && e > 0 && normalMonthly > nowMonthly) {
      var denE = normalMonthly - nowMonthly;
      breakEvenTenths = 10 * startAge + roundDiv(5 * e * nowMonthly, 6 * denE);
      breakEvenMonthsTenths = roundDiv(10 * e * nowMonthly, denE);
      breakEvenFromStartTenths = breakEvenMonthsTenths + 10 * e;
    } else if (eligible && scenario === 'defer' && d > 0 && laterMonthly > normalMonthly) {
      var denD = laterMonthly - normalMonthly;
      breakEvenTenths = 10 * startAge + roundDiv(5 * d * (laterMonthly - nowMonthly), 6 * denD);
      breakEvenMonthsTenths = roundDiv(10 * d * (laterMonthly - nowMonthly), denD);
      breakEvenFromStartTenths = breakEvenMonthsTenths - 10 * d;
    }

    // 목표 나이까지 누적 수령액 (선택 시나리오)
    function cumulativeAt(ageYears) {
      if (!eligible) return 0;
      var m = (ageYears - startAge) * 12;
      if (scenario === 'early') {
        return nowMonthly * Math.max(0, m + e);
      }
      if (scenario === 'defer') {
        var mA = Math.max(0, Math.min(d, m));
        var mB = Math.max(0, m - d);
        return nowMonthly * mA + laterMonthly * mB;
      }
      return normalMonthly * Math.max(0, m);
    }
    var normalCumulativeAt = function (ageYears) {
      if (!eligible) return 0;
      return normalMonthly * Math.max(0, (ageYears - startAge) * 12);
    };

    // 보험료 (기준소득월액 × 9.5%, 10원 미만 절사 / 근로자 부담 = 총액의 1/2)
    var premiumTotal = 0, premiumWorker = 0;
    if (has) {
      premiumTotal = Math.floor(bWon * 95 / 10000) * 10;
      premiumWorker = premiumTotal / 2;
    }

    var exceedsDependent = eligible && annual > DEPENDENT_LIMIT_ANNUAL;
    if (exceedsDependent) {
      warn('dependent_drop', '연간 공적연금 ' + fmtWon(annual) + '이 연 2,000만 원(월 약 166만 7,000원)을 넘어 건강보험 피부양자 소득요건을 초과합니다. 피부양자에서 탈락하면 지역가입자로 전환되어 연금소득 50% × 7.19% + 장기요양보험료(13.14%)로 월 약 ' + fmtWon(estHealthMonthly(selectedMonthly)) + '의 건강보험료가 부과될 수 있습니다.');
    }

    function estHealthMonthly(monthly) {
      if (!monthly || monthly <= 0) return 0;
      var health = roundDiv(monthly * 719, 20000);          // 월 연금 × 50% × 7.19%
      var longterm = roundDiv(health * 1314, 10000);        // 건강보험료 × 13.14%
      return health + longterm;
    }

    var estHealth = exceedsDependent ? estHealthMonthly(selectedMonthly) : 0;
    var pensionTax = eligible ? (annual > PENSION_TAX_FREE_ANNUAL ? 'taxable' : 'zero') : 'none';

    // 시나리오 비교표: 조기 5년 ~ 정상 ~ 연기 5년 (1년 단위, 연기는 전액 연기)
    var TABLE_DEFS = [
      { key: 'early5', label: '조기 5년', mode: 'early', period: 60 },
      { key: 'early4', label: '조기 4년', mode: 'early', period: 48 },
      { key: 'early3', label: '조기 3년', mode: 'early', period: 36 },
      { key: 'early2', label: '조기 2년', mode: 'early', period: 24 },
      { key: 'early1', label: '조기 1년', mode: 'early', period: 12 },
      { key: 'normal', label: '정상 수급', mode: 'normal', period: 0 },
      { key: 'defer1', label: '연기 1년', mode: 'defer', period: 12 },
      { key: 'defer2', label: '연기 2년', mode: 'defer', period: 24 },
      { key: 'defer3', label: '연기 3년', mode: 'defer', period: 36 },
      { key: 'defer4', label: '연기 4년', mode: 'defer', period: 48 },
      { key: 'defer5', label: '연기 5년', mode: 'defer', period: 60 }
    ];
    var scenarios = [];
    if (eligible) {
      for (var i = 0; i < TABLE_DEFS.length; i++) {
        var def = TABLE_DEFS[i];
        var rowStartAge = startAge + (def.mode === 'early' ? -(def.period / 12) : def.mode === 'defer' ? (def.period / 12) : 0);
        var rowRate, rowMonthly, rowNow;
        if (def.mode === 'early') {
          rowRate = 10000 - 50 * def.period;
          rowMonthly = roundDiv(baseMonthly * rowRate, 10000) + depMonthly;
          rowNow = rowMonthly;
        } else if (def.mode === 'defer') {
          rowNow = depMonthly; // 전액 연기 중에는 부양가족연금만 지급
          rowRate = 10000 + 60 * def.period;
          rowMonthly = roundDiv(baseMonthly * rowRate, 10000) + depMonthly;
        } else {
          rowRate = 10000;
          rowMonthly = normalMonthly;
          rowNow = normalMonthly;
        }
        var rowBe = null;
        if (def.mode === 'early' && normalMonthly > rowMonthly) {
          rowBe = 10 * startAge + roundDiv(5 * def.period * rowMonthly, 6 * (normalMonthly - rowMonthly));
        } else if (def.mode === 'defer' && rowMonthly > normalMonthly) {
          rowBe = 10 * startAge + roundDiv(5 * def.period * (rowMonthly - rowNow), 6 * (rowMonthly - normalMonthly));
        }
        var active = false;
        if (def.mode === 'normal') active = (scenario === 'normal');
        else if (def.mode === 'early') active = (scenario === 'early' && def.period === e);
        else if (def.mode === 'defer') active = (scenario === 'defer' && def.period === d && k === 10);
        scenarios.push({
          key: def.key,
          label: def.label,
          mode: def.mode,
          period: def.period,
          startAge: rowStartAge,
          rateBp: rowRate,
          ratePct: rowRate / 100,
          monthly: rowMonthly,
          breakEvenTenths: rowBe,
          breakEvenAge: rowBe === null ? null : rowBe / 10,
          cum80: rowMonthly * 12 * Math.max(0, 80 - rowStartAge),
          cum85: rowMonthly * 12 * Math.max(0, 85 - rowStartAge),
          cum90: rowMonthly * 12 * Math.max(0, 90 - rowStartAge),
          active: active
        });
      }
    }

    return {
      has: has,
      eligible: eligible,
      mode: mode,
      scenario: scenario,
      birthYear: birthYear,
      startAge: startAge,
      avgIncomeRaw: rawB,
      bWon: bWon,
      clamp: clamp,
      months: months,
      monthsInput: monthsRaw,
      joinRatePct: joinRatePct,
      baseMonthly: baseMonthly,
      spouse: spouse,
      dependents: depCount,
      depMonthly: depMonthly,
      periodInput: periodInput,
      periodMonths: period,
      deferRatio: deferRatio,
      ratioK: k,
      rateNowBp: rateNow,
      rateLaterBp: rateLater,
      ratePct: selectedRate / 100,
      startOffsetMonths: startOffset,
      normalMonthly: normalMonthly,
      nowMonthly: nowMonthly,
      laterMonthly: laterMonthly,
      selectedMonthly: selectedMonthly,
      annual: annual,
      diffMonthly: diffMonthly,
      diffPct: diffPct,
      breakEvenTenths: breakEvenTenths,
      breakEvenAge: breakEvenTenths === null ? null : breakEvenTenths / 10,
      breakEvenMonthsTenths: breakEvenMonthsTenths,
      breakEvenFromStartTenths: breakEvenFromStartTenths,
      cum80: cumulativeAt(80),
      cum85: cumulativeAt(85),
      cum90: cumulativeAt(90),
      normalCum80: normalCumulativeAt(80),
      normalCum85: normalCumulativeAt(85),
      normalCum90: normalCumulativeAt(90),
      premiumTotal: premiumTotal,
      premiumWorker: premiumWorker,
      exceedsDependent: exceedsDependent,
      estHealthMonthly: estHealth,
      pensionTax: pensionTax,
      scenarios: scenarios,
      warnings: warnings,
      warningCodes: codes
    };
  }

  // ---------- 상태 ----------
  var scenarioMode = 'normal'; // 'normal' | 'early' | 'defer'
  var joinUnit = 'year';       // 'year' | 'month'
  var periodUnit = 'year';     // 'year' | 'month'

  function readState() {
    var joinV = num('joinPeriod');
    var months = joinUnit === 'month' ? Math.round(joinV) : Math.round(joinV * 12);
    var periodMonths = 0;
    if (scenarioMode !== 'normal') {
      var pv = num('period');
      periodMonths = periodUnit === 'month' ? Math.round(pv) : Math.round(pv * 12);
    }
    return {
      birthYear: num('birthYear'),
      avgIncomeWon: num('avgIncome') * W,
      months: months,
      mode: scenarioMode,
      periodMonths: periodMonths,
      deferRatio: num('deferRatio') || 100,
      spouse: !!($('spouse') && $('spouse').checked),
      dependents: num('dependents')
    };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    // 숫자·금액은 한 줄로(nowrap), 긴 문장형 값은 줄바꿈 허용(첫 열이 짜부라지는 것 방지)
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function scenarioName(r) {
    if (r.scenario === 'early') {
      var yrs = r.periodMonths / 12;
      var yrTxt = (r.periodMonths % 12 === 0) ? (yrs + '년') : fmtMonthsTenths(r.periodMonths * 10);
      return '조기 수급 · ' + yrTxt + ' 앞당김 (' + r.periodMonths + '개월)';
    }
    if (r.scenario === 'defer') {
      var dYrs = r.periodMonths / 12;
      var dTxt = (r.periodMonths % 12 === 0) ? (dYrs + '년') : fmtMonthsTenths(r.periodMonths * 10);
      return '연기 수급 · ' + dTxt + ' 늦춤 (' + r.periodMonths + '개월) · ' + (r.deferRatio === 100 ? '전액 연기' : r.deferRatio + '% 부분 연기');
    }
    return '정상 수급';
  }

  function render() {
    var st = readState();
    var r = compute(st);

    // 입력 도우미 문구
    var ageHint = $('ageHint');
    if (ageHint) {
      if (st.birthYear >= 1900 && st.birthYear <= 2020) {
        var sa = startAgeFor(Math.round(st.birthYear));
        ageHint.innerHTML = '<strong>' + Math.round(st.birthYear) + '년생 → 정상 수급개시연령 ' + sa + '세</strong> · 조기 수령은 ' + (sa - 5) + '세(최대 5년 앞당김)부터, 연기는 ' + sa + '세~' + (sa + 5) + '세까지 가능합니다.';
      } else {
        ageHint.textContent = '출생연도를 입력하면 정상 수급개시연령(60~65세)과 조기 수령 시작 나이를 자동으로 판정합니다.';
      }
    }

    var joinHint = $('joinHint');
    if (joinHint) {
      if (st.months > 0) {
        var m = Math.min(MAX_MONTHS, Math.round(st.months));
        var pct = m / 240 * 100;
        joinHint.innerHTML = '<strong>' + Math.floor(m / 12) + '년 ' + (m % 12) + '개월(' + m + '개월) → 가입기간 지급률 ' + pct.toFixed(2) + '%</strong> · 10년 50% · 20년 100% · 40년 200% (20년 초과 1년당 5%p)';
      } else {
        joinHint.textContent = '가입기간 10년(120개월) 이상부터 노령연금을 받을 수 있습니다. 빠른 선택을 누르거나 년/개월로 입력하세요.';
      }
    }

    var depPreview = $('depPreview');
    if (depPreview) {
      var sp = !!($('spouse') && $('spouse').checked);
      var dc = Math.min(10, Math.max(0, Math.round(num('dependents'))));
      var dpm = (sp ? SPOUSE_MONTHLY : 0) + dc * DEP_MONTHLY;
      depPreview.innerHTML = '<strong>부양가족연금 월 ' + esc(fmtWon(dpm)) + '</strong> (연 ' + esc(fmtWon(dpm * 12)) + ') · ' +
        (sp ? '배우자 25,550원' : '배우자 없음') + (dc > 0 ? ' + 자녀·부모 ' + dc + '명 × 17,030원' : '') +
        '. 조기 감액·연기 가산 대상이 아니며, 연기 기간에도 정상 수령 연령부터 지급됩니다.';
    }

    var periodHint = $('periodHint');
    if (periodHint && scenarioMode !== 'normal') {
      var pv = num('period');
      var pm = periodUnit === 'month' ? Math.round(pv) : Math.round(pv * 12);
      pm = Math.min(MAX_PERIOD, Math.max(0, pm));
      if (scenarioMode === 'early') {
        if (pm > 0) {
          var er = 100 - 0.5 * pm;
          periodHint.innerHTML = '<strong>' + pm + '개월 앞당김 → 지급률 ' + er.toFixed(1) + '% (감액 ' + (100 - er).toFixed(1) + '% · 월 0.5% × ' + pm + '개월)</strong> · 최대 5년(60개월) 30% 감액. 소득 있는 업무에 종사하면 지급이 정지됩니다.';
        } else {
          periodHint.textContent = '앞당길 기간을 1~60개월(최대 5년)로 입력하세요. 1개월당 0.5%씩 감액됩니다.';
        }
      } else {
        var rp = 100;
        var sel = $('deferRatio');
        if (sel) rp = parseFloat(sel.value) || 100;
        var kk = Math.round(rp / 10);
        if (pm > 0) {
          var add = 0.6 * pm * (kk / 10);
          var laterRate = 100 + add;
          var nowRate = 100 - rp;
          periodHint.innerHTML = '<strong>' + rp + '% 연기 · ' + pm + '개월 늦춤 → 최종 지급률 ' + laterRate.toFixed(1) + '% (가산 ' + add.toFixed(1) + '%)</strong>' +
            (rp < 100 ? ' · 연기하지 않은 ' + nowRate + '%는 정상 수령 연령부터 먼저 받습니다.' : ' · 최대 5년(60개월) 36% 가산.') +
            ' 부양가족연금은 연기하지 않습니다.';
        } else {
          periodHint.textContent = '늦출 기간을 1~60개월(최대 5년)로 입력하세요. 1개월당 0.6%씩 가산되며 50~100% 부분 연기도 가능합니다.';
        }
      }
    }

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');
    var badge2 = $('resBadge2');
    var refund = $('refundBox');

    if (!r.has) {
      mainAmount.textContent = '—';
      mainSub.textContent = '출생연도·평균 기준소득월액·가입기간을 입력하면 예상 월 수령액과 조기·연기 손익분기를 바로 계산합니다.';
      if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
      if (badge2) { badge2.style.display = 'none'; badge2.textContent = ''; }
      if (refund) refund.style.display = 'none';
      $('statAnnual').textContent = '0원';
      $('statDiff').textContent = '—';
      $('statBreakeven').textContent = '—';
    } else if (!r.eligible) {
      mainAmount.textContent = '수급 불가';
      mainSub.innerHTML = '가입기간이 <strong>' + Math.floor(r.months / 12) + '년 ' + (r.months % 12) + '개월(' + r.months + '개월)</strong>로 10년(120개월) 미만입니다. 노령연금 대신 반환일시금 대상이며, 추납·임의계속가입·출산·군복무 크레딧으로 10년을 채우면 노령연금을 받을 수 있습니다.';
      if (badge) {
        badge.style.display = 'inline-block';
        badge.className = 'res-badge floor';
        badge.textContent = '가입기간 10년 미만 — 노령연금 수급 불가';
      }
      if (badge2) badge2.style.display = 'none';
      if (refund) refund.style.display = 'none';
      $('statAnnual').textContent = '0원';
      $('statDiff').textContent = '—';
      $('statBreakeven').textContent = '—';
    } else {
      mainAmount.textContent = fmtWon(r.selectedMonthly);
      $('statAnnual').textContent = fmtWon(r.annual);
      $('statDiff').textContent = fmtSignedWon(r.diffMonthly) + ' (' + (r.diffPct > 0 ? '+' : '') + r.diffPct.toFixed(1) + '%)';
      $('statBreakeven').textContent = r.breakEvenAge === null ? (r.scenario === 'normal' ? '정상 기준' : '—') : fmtAge(r.breakEvenTenths);

      if (badge) {
        badge.style.display = 'inline-block';
        if (r.scenario === 'normal') {
          badge.className = 'res-badge mid';
          badge.textContent = '정상 수급 · ' + r.startAge + '세 개시 · 지급률 100%';
        } else if (r.scenario === 'early') {
          badge.className = 'res-badge floor';
          badge.textContent = '조기 수급 · ' + fmtAge(10 * r.startAge - r.periodMonths * 10 / 12) + ' 개시 · 지급률 ' + r.ratePct.toFixed(1) + '%';
        } else {
          badge.className = 'res-badge cap';
          badge.textContent = (r.deferRatio === 100 ? '연기 수급' : '부분 연기 ' + r.deferRatio + '%') + ' · ' + fmtAge(10 * r.startAge + r.periodMonths * 10 / 12) + ' 개시 · 지급률 ' + r.ratePct.toFixed(1) + '%';
        }
      }
      if (badge2) {
        if (r.exceedsDependent) {
          badge2.style.display = 'inline-block';
          badge2.className = 'res-badge floor';
          badge2.textContent = '건강보험 피부양자 탈락 위험 · 연 ' + fmtCompact(r.annual) + '원';
        } else {
          badge2.style.display = 'none';
        }
      }

      var sub = '연간 ' + fmtWon(r.annual) + ' (세전) · 정상 수급 ' + fmtWon(r.normalMonthly) + ' 대비 ' +
        fmtSignedWon(r.diffMonthly) + ' (' + (r.diffPct > 0 ? '+' : '') + r.diffPct.toFixed(1) + '%)';
      if (r.scenario === 'defer' && r.deferRatio < 100) {
        sub += ' · ' + r.startAge + '세~' + fmtAge(10 * r.startAge + r.periodMonths * 10 / 12) + '까지는 월 ' + fmtWon(r.nowMonthly) + ' 먼저 수령';
      }
      mainSub.innerHTML = esc(sub);

      if (refund) {
        refund.style.display = 'block';
        var lines = [];
        if (r.breakEvenTenths !== null) {
          lines.push('손익분기 나이 <strong>' + fmtAge(r.breakEvenTenths) + '</strong> — 정상 수급 ' + r.startAge + '세부터 ' +
            fmtMonthsTenths(r.breakEvenMonthsTenths) + ' 후 (수령 시작부터 ' + fmtMonthsTenths(r.breakEvenFromStartTenths) + ')');
        } else if (r.scenario === 'normal') {
          lines.push('정상 수급 기준입니다. 조기·연기를 선택하면 손익분기 나이를 계산합니다.');
        }
        lines.push('80세 누적 <strong>' + fmtWon(r.cum80) + '</strong> vs 정상 ' + fmtWon(r.normalCum80) +
          ' · 90세 누적 ' + fmtWon(r.cum90) + ' vs 정상 ' + fmtWon(r.normalCum90));
        refund.innerHTML = lines.join('<br>');
      }
    }

    // 상세 내역
    var h = '';
    if (!r.has) {
      h += '<tr><td>출생연도·평균 기준소득월액·가입기간을 입력하면 기본연금액과 예상 월 수령액이 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    } else {
      h += '<tr class="section-row"><td colspan="2">1. 기본연금액 (2026년 기준)</td></tr>';
      h += row('출생연도 → 정상 수급개시연령', r.birthYear + '년생 → ' + r.startAge + '세 (조기 ' + (r.startAge - 5) + '세~ · 연기 ' + r.startAge + '세~' + (r.startAge + 5) + '세)');
      h += row('평균 기준소득월액 (B)', fmtWon(r.bWon) + (r.clamp === 'low' ? ' (하한 41만 원 적용)' : r.clamp === 'high' ? ' (상한 659만 원 적용)' : ''));
      h += row('2026년 A값', fmtWon(A_2026));
      h += row('가입기간', Math.floor(r.months / 12) + '년 ' + (r.months % 12) + '개월 (' + r.months + '개월) → 가입기간 지급률 ' + r.joinRatePct.toFixed(2) + '%');
      h += row('기본연금액 (월) = 1.29 × (A + B) × 지급률 ÷ 12', r.eligible ? fmtWon(r.baseMonthly) : '수급 불가 (10년 미만)', '', r.eligible ? '' : 'zero');
      var depDetail = [];
      if (r.spouse) depDetail.push('배우자 25,550원');
      if (r.dependents > 0) depDetail.push('자녀·부모 ' + r.dependents + '명 × 17,030원');
      h += row('부양가족연금 (월)', fmtWon(r.depMonthly) + (depDetail.length ? ' (' + depDetail.join(' + ') + ')' : ' (없음)'));
      h += row('정상 수급 월액 (기본연금 + 부양가족)', r.eligible ? fmtWon(r.normalMonthly) : '—', r.eligible ? 'total' : '');

      if (r.eligible) {
        h += '<tr class="section-row"><td colspan="2">2. 선택 시나리오 — ' + esc(scenarioName(r)) + '</td></tr>';
        var ageNow = 10 * r.startAge + r.startOffsetMonths * 10 / 12;
        h += row('수급 개시 나이', fmtAge(ageNow) + (r.scenario === 'early' ? ' (정상 ' + r.startAge + '세보다 ' + fmtMonthsTenths(r.periodMonths * 10) + ' 앞당김)' :
          r.scenario === 'defer' ? ' (정상 ' + r.startAge + '세보다 ' + fmtMonthsTenths(r.periodMonths * 10) + ' 늦춤)' : ' (정상 수급)'));
        if (r.scenario === 'early') {
          h += row('지급률', r.ratePct.toFixed(1) + '% (월 0.5% × ' + r.periodMonths + '개월 = ' + (100 - r.ratePct).toFixed(1) + '% 감액)', '', '');
        } else if (r.scenario === 'defer') {
          if (r.deferRatio < 100) {
            h += row('부분 연기 — 정상 연령부터 먼저 받는 금액', fmtWon(r.nowMonthly) + ' (' + r.startAge + '세~' + fmtAge(10 * r.startAge + r.periodMonths * 10 / 12) + ')');
            h += row('지급률 (연기분 가산 후)', r.ratePct.toFixed(1) + '% (비연기 ' + (100 - r.deferRatio) + '% + 연기 ' + r.deferRatio + '% × ' + (100 + 0.6 * r.periodMonths).toFixed(1) + '% = ' + r.ratePct.toFixed(1) + '%)');
          } else {
            h += row('지급률', r.ratePct.toFixed(1) + '% (월 0.6% × ' + r.periodMonths + '개월 = +' + (r.ratePct - 100).toFixed(1) + '% 가산)');
          }
        } else {
          h += row('지급률', '100.0% (가입기간 지급률)');
        }
        h += row('예상 월 수령액 (세전)', fmtWon(r.selectedMonthly), 'total');
        h += row('연간 수령액 (세전)', fmtWon(r.annual));
        h += row('정상 수급 대비 월 차이', fmtSignedWon(r.diffMonthly) + ' (' + (r.diffPct > 0 ? '+' : '') + r.diffPct.toFixed(1) + '%)', '', r.diffMonthly < 0 ? 'zero' : '');
        if (r.breakEvenTenths !== null) {
          h += row('손익분기 나이', fmtAge(r.breakEvenTenths), 'total');
          h += row('손익분기까지 기간', '정상 수급 ' + r.startAge + '세부터 ' + fmtMonthsTenths(r.breakEvenMonthsTenths) + ' 후 · 수령 시작부터 ' + fmtMonthsTenths(r.breakEvenFromStartTenths));
        } else {
          h += row('손익분기 나이', r.scenario === 'normal' ? '기준 (정상 수급)' : '계산 불가');
        }
        h += row('80세까지 누적 수령액', fmtWon(r.cum80) + ' (정상 수급 ' + fmtWon(r.normalCum80) + ')');
        h += row('85세까지 누적 수령액', fmtWon(r.cum85) + ' (정상 수급 ' + fmtWon(r.normalCum85) + ')');
        h += row('90세까지 누적 수령액', fmtWon(r.cum90) + ' (정상 수급 ' + fmtWon(r.normalCum90) + ')');
      }

      h += '<tr class="section-row"><td colspan="2">3. 보험료·건강보험·세금 (참고)</td></tr>';
      h += row('예상 월 보험료 (9.5%)', fmtWon(r.premiumTotal) + ' · 2027년 10% 예정, 2033년 13%');
      h += row('사업장 근로자 본인 부담 (4.75%)', fmtWon(r.premiumWorker) + ' (사용자 별도 4.75%)');
      if (r.eligible) {
        h += row('연간 공적연금 (세전)', fmtWon(r.annual) + (r.exceedsDependent ? ' — 2,000만 원 초과' : ' — 피부양자 소득요건 이하'), '', r.exceedsDependent ? 'zero' : '');
        if (r.exceedsDependent) {
          h += row('피부양자 탈락 시 지역가입자 예상 건강보험료', '월 약 ' + fmtWon(r.estHealthMonthly) + ' (연금소득 50% × 7.19% + 장기요양 13.14%)');
        }
        h += row('연금소득세', r.pensionTax === 'taxable' ? '과세 대상 — 총연금 ' + fmtCompact(r.annual) + '원으로 770만 원 초과(연금소득공제 후 6~45%, 이듬해 1월 정산)' : '총연금 770만 원 이하 — 결정세액 0원');
      }
    }
    $('breakdownBody').innerHTML = h;

    // 경고
    var w = '';
    for (var i = 0; i < r.warnings.length; i++) {
      w += '<p>' + esc(r.warnings[i]) + '</p>';
    }
    $('warnings').innerHTML = w;

    // 시나리오 비교표
    var sh = '';
    if (!r.has) {
      sh += '<tr><td colspan="8" style="text-align:center;color:var(--muted)">출생연도·소득·가입기간을 입력하면 조기 5년 ~ 정상 ~ 연기 5년 비교표가 표시됩니다.</td></tr>';
    } else if (!r.eligible) {
      sh += '<tr><td colspan="8" style="text-align:center;color:var(--muted)">가입기간 10년 미만 — 노령연금 수급 불가로 시나리오를 계산할 수 없습니다.</td></tr>';
    } else {
      for (var j = 0; j < r.scenarios.length; j++) {
        var sc = r.scenarios[j];
        var label = sc.label + ' (' + sc.startAge + '세)';
        sh += '<tr' + (sc.active ? ' class="current"' : '') + '>' +
          '<td>' + esc(label) + '</td>' +
          '<td>' + sc.startAge + '세</td>' +
          '<td>' + sc.ratePct.toFixed(1) + '%</td>' +
          '<td>' + fmtWon(sc.monthly) + '</td>' +
          '<td>' + (sc.breakEvenTenths === null ? '기준' : fmtAge(sc.breakEvenTenths)) + '</td>' +
          '<td>' + fmtCompact(sc.cum80) + '</td>' +
          '<td>' + fmtCompact(sc.cum85) + '</td>' +
          '<td>' + fmtCompact(sc.cum90) + '</td>' +
          '</tr>';
      }
    }
    $('scenarioBody').innerHTML = sh;
    var noteEl = $('scenarioNote');
    if (noteEl) {
      if (!r.has || !r.eligible) {
        noteEl.textContent = '조기 5년 ~ 정상 ~ 연기 5년(1년 단위, 연기는 전액 연기)의 수급 개시 나이·지급률·월 수령액·손익분기 나이·누적 수령액을 비교합니다. 입력한 부양가족연금은 모든 행에 반영됩니다.';
      } else {
        var hasActive = false;
        for (var k2 = 0; k2 < r.scenarios.length; k2++) {
          if (r.scenarios[k2].active) { hasActive = true; break; }
        }
        noteEl.textContent = '조기 5년 ~ 정상 ~ 연기 5년(1년 단위, 연기는 전액 연기) 기준입니다. 월 수령액 = 기본연금액 × 지급률 + 부양가족연금(감액·가산 제외). 누적 수령액은 명목 금액 단순 합산(연금액의 매년 물가연동 인상·세금·건강보험료 미반영). ' +
          (hasActive ? '음영 행은 현재 선택한 시나리오와 같은 행입니다.' : '현재 선택(' + scenarioName(r) + ')과 정확히 같은 1년 단위 행은 없어 음영 표시가 없습니다.');
      }
    }
  }

  // ---------- 시나리오/단위 UI ----------
  function applyScenarioUI() {
    document.querySelectorAll('.scenario-btn').forEach(function (b) {
      var on = b.getAttribute('data-scenario') === scenarioMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var pf = $('periodField');
    if (pf) pf.hidden = (scenarioMode === 'normal');
    var rf = $('ratioField');
    if (rf) rf.hidden = (scenarioMode !== 'defer');
    var pl = $('periodLabel');
    if (pl) pl.textContent = scenarioMode === 'early' ? '앞당길 기간 (조기 수급)' : '늦출 기간 (연기 수급)';
  }

  function setScenario(mode) {
    if (mode !== 'early' && mode !== 'defer') mode = 'normal';
    scenarioMode = mode;
    applyScenarioUI();
    render();
  }

  function applyJoinUnitUI() {
    var el = $('joinUnitLabel');
    if (el) el.textContent = joinUnit === 'month' ? '개월' : '년';
    document.querySelectorAll('.join-unit-btn').forEach(function (b) {
      var on = b.getAttribute('data-junit') === joinUnit;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setJoinUnit(newUnit) {
    if (newUnit !== 'year' && newUnit !== 'month') return;
    if (newUnit === joinUnit) return;
    var el = $('joinPeriod');
    if (el && el.value !== '') {
      var v = num('joinPeriod');
      if (newUnit === 'month') el.value = Math.round(v * 12);
      else el.value = Math.round((v / 12) * 100) / 100;
    }
    joinUnit = newUnit;
    applyJoinUnitUI();
    render();
  }

  function applyPeriodUnitUI() {
    var el = $('periodUnitLabel');
    if (el) el.textContent = periodUnit === 'month' ? '개월' : '년';
    document.querySelectorAll('.period-unit-btn').forEach(function (b) {
      var on = b.getAttribute('data-punit') === periodUnit;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setPeriodUnit(newUnit) {
    if (newUnit !== 'year' && newUnit !== 'month') return;
    if (newUnit === periodUnit) return;
    var el = $('period');
    if (el && el.value !== '') {
      var v = num('period');
      if (newUnit === 'month') el.value = Math.round(v * 12);
      else el.value = Math.round((v / 12) * 100) / 100;
    }
    periodUnit = newUnit;
    applyPeriodUnitUI();
    render();
  }

  // ---------- 예시 / 초기화 ----------
  // 예시: 1970년생(정상 65세) · 평균소득 A값(319.3511만) · 20년 가입 · 조기 5년(60세)
  var EXAMPLE = {
    birthYear: 1970, avgIncome: 319.3511, joinYears: 20,
    mode: 'early', periodYears: 5, deferRatio: 100, spouse: false, dependents: 0
  };

  function applyValues(v) {
    joinUnit = 'year';
    applyJoinUnitUI();
    periodUnit = 'year';
    applyPeriodUnitUI();
    $('birthYear').value = v.birthYear;
    $('avgIncome').value = v.avgIncome;
    $('joinPeriod').value = v.joinYears;
    $('period').value = v.periodYears;
    $('deferRatio').value = String(v.deferRatio);
    $('spouse').checked = !!v.spouse;
    $('dependents').value = v.dependents;
    scenarioMode = v.mode;
    applyScenarioUI();
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.scenario-btn').forEach(function (b) {
      b.addEventListener('click', function () { setScenario(b.getAttribute('data-scenario')); });
    });
    document.querySelectorAll('.join-unit-btn').forEach(function (b) {
      b.addEventListener('click', function () { setJoinUnit(b.getAttribute('data-junit')); });
    });
    document.querySelectorAll('.period-unit-btn').forEach(function (b) {
      b.addEventListener('click', function () { setPeriodUnit(b.getAttribute('data-punit')); });
    });
    document.querySelectorAll('.birth-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('birthYear').value = b.getAttribute('data-birth');
        render();
      });
    });
    document.querySelectorAll('.income-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('avgIncome').value = b.getAttribute('data-income');
        render();
      });
    });
    document.querySelectorAll('.join-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        joinUnit = 'year';
        applyJoinUnitUI();
        $('joinPeriod').value = b.getAttribute('data-years');
        render();
      });
    });
    document.querySelectorAll('.period-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        periodUnit = 'year';
        applyPeriodUnitUI();
        $('period').value = b.getAttribute('data-years');
        render();
      });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      joinUnit = 'year';
      applyJoinUnitUI();
      periodUnit = 'year';
      applyPeriodUnitUI();
      $('birthYear').value = '';
      $('avgIncome').value = '';
      $('joinPeriod').value = '';
      $('period').value = '';
      $('deferRatio').value = '100';
      $('spouse').checked = false;
      $('dependents').value = '';
      setScenario('normal');
      render();
    });

    applyJoinUnitUI();
    applyPeriodUnitUI();
    applyScenarioUI();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      compute: compute,
      startAgeFor: startAgeFor,
      fmtCompact: fmtCompact,
      fmtAge: fmtAge
    };
  }
})();
