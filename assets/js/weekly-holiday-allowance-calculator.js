/* 2026~2027 알바·직장인 주휴수당 & 연차수당 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-22, 근로기준법·고용노동부 고시·대법원 판례·고용노동부 안내):
 *  - 최저임금: 2026년 시간급 10,320원(월 환산 2,156,880원·일급 82,560원, 고용노동부고시 제2025-47호),
 *    2027년 시간급 10,700원(월 환산 2,236,300원·일급 85,600원, 고용노동부고시 제2026-60호·3.7% 인상)
 *  - 주휴수당 요건(근로기준법 제55조 제1항·제18조 제3항): 4주 평균 1주 소정근로시간 15시간 이상,
 *    1주간 소정근로일 개근, 7일째 되는 날까지 근로관계 유지(고용노동부 행정해석 2021.8.4. 임금근로시간과-1736으로
 *    '다음 주 근로 예정' 요건 폐기). 5인 미만 사업장도 적용(시행령 별표 1, 2026.12.8. 시행)
 *  - 주휴수당 = 주 40시간 이상 8시간 × 시급 / 주 40시간 미만 (1주 소정근로시간 ÷ 40) × 8 × 시급
 *    (대법원 2025.8.14. 선고 2022다291153과 동일값)
 *  - 주휴시간 = min(1주 소정근로시간, 40) ÷ 40 × 8
 *  - 월 환산 = 주휴수당 × 4.345주(10원 단위 반올림), 연간 = 주휴수당 × 52주
 *  - 월급제 209시간 = 주 40시간 × 4.345 + 주휴 8시간 × 4.345 (월 환산 2,156,880 / 2,236,300원)
 *  - 연차유급휴가(근로기준법 제60조): 1년 미만 월 개근 1일(최대 11일) / 1년 이상 80% 출근 15일 /
 *    3년 이상 최초 1년 초과 매 2년마다 +1일(최대 25일, 21년 이상). 상시 5인 이상 사업장에만 적용
 *  - 연차수당 = 1일 통상임금 × 미사용 잔여일수, 1일 통상임금 = 월 통상임금 ÷ 209 × 8 (원 미만 반올림)
 *  - 청구권 소멸시효 3년(제49조), 퇴직 후 14일 이내 금품청산(제36조),
 *    임금·수당 체불 벌칙 2026.10.8.부터 5년 이하 징역·5천만 원 이하 벌금(제107조 제1항)
 *  - 실제 급여·연차는 근로계약·취업규칙·회사 정산 방식에 따라 달라질 수 있는 참고용 추정치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var MIN_WAGE = { 2026: 10320, 2027: 10700 };
  var MIN_WAGE_MONTHLY = { 2026: 2156880, 2027: 2236300 };
  var MIN_WAGE_DAILY = { 2026: 82560, 2027: 85600 };
  var MIN_WEEKLY_HOURS = 15;          // 4주 평균 1주 소정근로시간 15시간 이상
  var FULL_WEEK_HOURS = 40;           // 주 40시간 기준
  var HOLIDAY_HOURS_FULL = 8;         // 주 40시간 이상 주휴시간
  var WEEKS_PER_MONTH_X1000 = 4345;   // 4.345주
  var WEEKS_PER_YEAR = 52;
  var MONTHLY_HOURS = 209;            // 월 소정근로시간(주 40시간 + 주휴 8시간 기준)
  var MAX_LEAVE_DAYS = 25;            // 연차 상한(21년 이상)
  var TENURE_TABLE_HOURS = [15, 20, 24, 30, 35, 40];
  var WAGE_TABLE = [2156880, 2236300, 2500000, 3000000, 4000000, 5000000];

  function normalizeYear(y) { return Number(y) === 2027 ? 2027 : 2026; }

  // ---------- 유틸 ----------
  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtHours(h) {
    var v = Math.round((h || 0) * 100) / 100;
    if (v % 1 === 0) return v.toLocaleString('ko-KR') + '시간';
    return String(v) + '시간';
  }

  function fmtDays(d) {
    var v = Math.round((d || 0) * 10) / 10;
    if (v % 1 === 0) return v.toLocaleString('ko-KR') + '일';
    return String(v) + '일';
  }

  function fmtPct(v) {
    return (Math.round((v || 0) * 10) / 10).toFixed(1) + '%';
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

  // 양의 정수 나눗셈 반올림(사사오입): floor(num / den + 0.5)
  function roundDiv(num, den) {
    if (!(den > 0)) return 0;
    num = Math.max(0, Math.round(num));
    return Math.floor((2 * num + den) / (2 * den));
  }

  // 주휴수당(주간) → 월 환산(×4.345주, 10원 단위 반올림)
  function monthlyFromWeekly(weekly) {
    weekly = Math.max(0, Math.round(weekly));
    return Math.floor((2 * weekly * WEEKS_PER_MONTH_X1000 + 10000) / 20000) * 10;
  }

  // ---------- 탭 1: 주휴수당 핵심 계산 ----------
  // o: { year, mode:'days'|'weekly', dailyHours, weeklyDays, weeklyHours, hourly, attended, employed7, included }
  function coreWeekly(o) {
    o = o || {};
    var year = normalizeYear(o.year);
    var minWage = MIN_WAGE[year];
    var minWageMonthly = MIN_WAGE_MONTHLY[year];
    var minWageDaily = MIN_WAGE_DAILY[year];
    var mode = o.mode === 'weekly' ? 'weekly' : 'days';
    var dailyHours = Math.max(0, Number(o.dailyHours) || 0);
    var weeklyDays = Math.max(0, Math.round(Number(o.weeklyDays) || 0));
    var directWeekly = Math.max(0, Number(o.weeklyHours) || 0);
    var W10 = mode === 'weekly' ? Math.round(directWeekly * 10) : Math.round(dailyHours * 10) * weeklyDays;
    var W = W10 / 10;
    var hourly = Math.max(0, Math.round(Number(o.hourly) || 0));
    var attended = o.attended !== false;
    var employed7 = o.employed7 !== false;
    var included = !!o.included;
    var has = W10 > 0 && hourly > 0;
    var eligible = W10 >= MIN_WEEKLY_HOURS * 10;
    var occurs = has && eligible && attended && employed7;

    var cappedW10 = Math.min(W10, FULL_WEEK_HOURS * 10);
    var holidayHours = cappedW10 / 50; // 주휴시간: min(W,40) ÷ 40 × 8 = min(W10,400) ÷ 50
    var baseHourly = hourly;
    var weeklyHoliday = 0;
    if (occurs) {
      if (included) {
        // 포괄시급 → 기본 시급 = 포괄시급 × 주 소정근로시간 ÷ (주 소정근로시간 + 주휴시간), 원 미만 반올림
        baseHourly = (W10 <= FULL_WEEK_HOURS * 10)
          ? roundDiv(hourly * 5, 6)
          : roundDiv(hourly * W10, W10 + 80);
      }
      weeklyHoliday = roundDiv(baseHourly * cappedW10, 50);
    }
    var weeklyWorkPay = roundDiv(baseHourly * W10, 10);
    var effectiveHourly = occurs ? roundDiv((weeklyWorkPay + weeklyHoliday) * 10, W10) : hourly;
    var monthlyHoliday = monthlyFromWeekly(weeklyHoliday);
    var monthlyBase = monthlyFromWeekly(weeklyWorkPay);
    var monthlyTotal = monthlyBase + monthlyHoliday;
    var annualHoliday = weeklyHoliday * WEEKS_PER_YEAR;
    var belowMin = has && baseHourly < minWage;
    var includedBelowMin = included && occurs && hourly >= minWage && baseHourly < minWage;

    return {
      year: year,
      minWage: minWage,
      minWageMonthly: minWageMonthly,
      minWageDaily: minWageDaily,
      mode: mode,
      dailyHours: dailyHours,
      weeklyDays: weeklyDays,
      weeklyHours: W,
      weeklyHoursTenths: W10,
      hourly: hourly,
      included: included,
      attended: attended,
      employed7: employed7,
      has: has,
      eligible: eligible,
      occurs: occurs,
      holidayHours: holidayHours,
      baseHourly: baseHourly,
      weeklyHoliday: weeklyHoliday,
      weeklyWorkPay: weeklyWorkPay,
      effectiveHourly: effectiveHourly,
      monthlyHoliday: monthlyHoliday,
      monthlyBase: monthlyBase,
      monthlyTotal: monthlyTotal,
      annualHoliday: annualHoliday,
      belowMin: belowMin,
      includedBelowMin: includedBelowMin
    };
  }

  function computeWeekly(st) {
    st = st || {};
    var r = coreWeekly(st);
    var warnings = [];
    var codes = [];
    function warn(code, text) {
      codes.push(code);
      warnings.push(text);
    }

    if (r.has) {
      if (!r.eligible) {
        warn('under_15', '4주 평균 1주 소정근로시간이 ' + fmtHours(r.weeklyHours) + '으로 15시간 미만이라 주휴수당이 발생하지 않습니다(근로기준법 제18조 제3항). 딱 15시간이면 개근할 경우 발생합니다.');
      } else {
        if (!r.attended) {
          warn('not_attended', '1주간 소정근로일에 결근(미개근)하여 주휴수당이 발생하지 않습니다. 지각·조퇴와 법정휴가·휴일은 결근으로 보지 않습니다(제55조 제1항·시행령 제30조).');
        }
        if (!r.employed7) {
          warn('not_employed7', '7일째 되는 날까지 근로관계가 유지되지 않아 주휴수당이 발생하지 않습니다. 월~금 개근 후 토요일에 퇴직하면 발생하지 않고, 일요일(주휴일)까지 재직하고 월요일에 퇴직하면 발생합니다.');
        }
      }
      if (r.weeklyHoursTenths > FULL_WEEK_HOURS * 10) {
        warn('over_40', '주 소정근로시간이 40시간을 넘습니다. 주휴수당은 40시간 기준 8시간 × 시급으로 계산하며, 40시간 초과분은 연장근로 가산수당(50%)이 별도로 붙습니다(제56조).');
      }
      if (r.belowMin) {
        if (r.includedBelowMin) {
          warn('included_below_min', '포괄시급 ' + fmtWon(r.hourly) + '은 최저임금 이상이지만, 주휴수당을 뺀 기본 시급이 ' + fmtWon(r.baseHourly) + '으로 ' + r.year + '년 최저임금 ' + fmtWon(r.minWage) + ' 미만입니다. 주휴수당을 포함해도 기본 시급은 최저임금 이상이어야 합니다.');
        } else {
          warn('below_min', '입력한 시급 ' + fmtWon(r.baseHourly) + '이 ' + r.year + '년 최저임금 ' + fmtWon(r.minWage) + '보다 낮습니다. 최저임금 미달이므로 최저임금 이상으로 정산해야 합니다(최저임금법).');
        }
      }
      if (r.included && r.occurs) {
        warn('included_applied', '주휴수당 포함(포괄) 시급으로 계산했습니다. 포괄시급 ' + fmtWon(r.hourly) + ' → 기본 시급 ' + fmtWon(r.baseHourly) + ', 주휴수당 ' + fmtWon(r.weeklyHoliday) + '.');
      }
    }

    // 주 소정근로시간별 비교표 (개근·7일째 재직 가정)
    var scenarios = [];
    for (var i = 0; i < TENURE_TABLE_HOURS.length; i++) {
      var hrs = TENURE_TABLE_HOURS[i];
      var s = coreWeekly({
        year: r.year,
        mode: 'weekly',
        weeklyHours: hrs,
        hourly: r.hourly,
        attended: true,
        employed7: true,
        included: r.included
      });
      scenarios.push({
        hours: hrs,
        holidayHours: s.holidayHours,
        weeklyHoliday: s.weeklyHoliday,
        monthlyHoliday: s.monthlyHoliday,
        effectiveHourly: s.effectiveHourly,
        active: r.has && r.weeklyHoursTenths === hrs * 10
      });
    }

    r.warnings = warnings;
    r.warningCodes = codes;
    r.scenarios = scenarios;
    return r;
  }

  // ---------- 탭 2: 연차휴가·연차수당 핵심 계산 ----------
  function statutoryLeave(totalMonths) {
    totalMonths = Math.max(0, Math.floor(Number(totalMonths) || 0));
    if (totalMonths <= 0) return 0;
    if (totalMonths < 12) return Math.min(11, totalMonths);
    var y = Math.floor(totalMonths / 12);
    if (y < 3) return 15;
    return Math.min(MAX_LEAVE_DAYS, 15 + Math.floor((y - 1) / 2));
  }

  // o: { fivePlus, wageMode:'monthly'|'hourly', monthlyWage, hourlyWage, weeklyHours, leaveMode:'tenure'|'days', years, months, remainingDays }
  function coreAnnual(o) {
    o = o || {};
    var fivePlus = o.fivePlus !== false;
    var wageMode = o.wageMode === 'hourly' ? 'hourly' : 'monthly';
    var leaveMode = o.leaveMode === 'days' ? 'days' : 'tenure';
    var monthlyInput = Math.max(0, Math.round(Number(o.monthlyWage) || 0));
    var hourlyInput = Math.max(0, Math.round(Number(o.hourlyWage) || 0));
    var weeklyHoursInput = Math.max(0, Number(o.weeklyHours) || 0);
    var W10 = Math.round(weeklyHoursInput * 10);
    // 시급 모드: 월 통상임금 = 시급 × 209시간 × (주 소정근로시간 ÷ 40)
    var monthlyWage = wageMode === 'monthly'
      ? monthlyInput
      : roundDiv(hourlyInput * MONTHLY_HOURS * W10, 400);
    var wageReady = monthlyWage > 0;
    var timeWage = roundDiv(monthlyWage, MONTHLY_HOURS);
    var dailyOrdinary = roundDiv(monthlyWage * 8, MONTHLY_HOURS);

    var years = Math.max(0, Math.floor(Number(o.years) || 0));
    var months = Math.max(0, Math.min(11, Math.floor(Number(o.months) || 0)));
    var totalMonths = years * 12 + months;
    var accruedDays = statutoryLeave(totalMonths);

    var daysInput = Math.max(0, Number(o.remainingDays) || 0);
    var D10 = Math.round(daysInput * 10);
    var remainingTenths = leaveMode === 'tenure' ? (fivePlus ? accruedDays * 10 : 0) : D10;
    var remainingDays = remainingTenths / 10;
    var has = wageReady && (leaveMode === 'tenure' ? totalMonths > 0 : D10 > 0);
    var applied = fivePlus;
    var unusedPay = (has && applied) ? roundDiv(dailyOrdinary * remainingTenths, 10) : 0;

    return {
      fivePlus: fivePlus,
      applied: applied,
      wageMode: wageMode,
      leaveMode: leaveMode,
      monthlyInput: monthlyInput,
      hourlyInput: hourlyInput,
      weeklyHoursInput: weeklyHoursInput,
      weeklyHoursTenths: W10,
      monthlyWage: monthlyWage,
      wageReady: wageReady,
      timeWage: timeWage,
      dailyOrdinary: dailyOrdinary,
      years: years,
      months: months,
      totalMonths: totalMonths,
      accruedDays: accruedDays,
      daysInput: daysInput,
      remainingDaysInputTenths: D10,
      remainingTenths: remainingTenths,
      remainingDays: remainingDays,
      has: has,
      unusedPay: unusedPay
    };
  }

  function computeAnnual(st) {
    st = st || {};
    var r = coreAnnual(st);
    var warnings = [];
    var codes = [];
    function warn(code, text) {
      codes.push(code);
      warnings.push(text);
    }

    if (r.has) {
      if (!r.applied) {
        warn('under_5', '상시근로자 5인 미만 사업장은 연차유급휴가(근로기준법 제60조)가 적용되지 않아 법정 연차수당이 발생하지 않습니다. 취업규칙·근로계약으로 연차를 약정했다면 약정에 따릅니다.');
      }
      if (r.leaveMode === 'tenure') {
        if (r.totalMonths > 0 && r.totalMonths < 12) {
          warn('under_1y', '계속근로기간이 1년 미만이라 1개월 개근마다 1일(최대 11일)의 연차가 발생합니다. 1년을 딱 채운 날 퇴사하면 15일은 생기지 않습니다.');
        }
        if (r.accruedDays >= MAX_LEAVE_DAYS) {
          warn('cap_25', '계속근로기간 21년 이상으로 법정 연차 상한 25일이 적용됩니다(근로기준법 제60조 제4항).');
        }
      } else {
        if (r.remainingDays > MAX_LEAVE_DAYS) {
          warn('days_over_25', '미사용 잔여일수가 25일을 넘습니다. 법정 연차 상한(21년 이상 25일)과 회사 연차 발생 내역을 확인하세요.');
        }
      }
      if (r.wageMode === 'monthly' && r.monthlyWage > 0 && r.monthlyWage < MIN_WAGE_MONTHLY[2026]) {
        warn('below_min_monthly', '입력한 월 통상임금이 2026년 최저임금 월 환산액 2,156,880원(209시간)보다 낮습니다. 주 40시간 근무 기준 최저임금 미달 여부를 확인하세요.');
      }
      if (r.wageMode === 'hourly' && r.hourlyInput > 0 && r.hourlyInput < MIN_WAGE[2026]) {
        warn('below_min_hourly', '입력한 시급이 2026년 최저임금 10,320원보다 낮습니다.');
      }
    }

    // 월 통상임금별 비교표
    var scenarios = [];
    for (var i = 0; i < WAGE_TABLE.length; i++) {
      var amt = WAGE_TABLE[i];
      var tw = roundDiv(amt, MONTHLY_HOURS);
      var dw = roundDiv(amt * 8, MONTHLY_HOURS);
      scenarios.push({
        amount: amt,
        timeWage: tw,
        dailyOrdinary: dw,
        pay5: roundDiv(dw * 50, 10),
        pay11: roundDiv(dw * 110, 10),
        pay15: roundDiv(dw * 150, 10),
        active: r.has && r.monthlyWage === amt
      });
    }

    r.warnings = warnings;
    r.warningCodes = codes;
    r.scenarios = scenarios;
    return r;
  }

  // ---------- 탭 1 상태·렌더링 ----------
  var currentYear = 2026;

  function readWeeklyState() {
    return {
      year: currentYear,
      hourly: num('hourly'),
      mode: currentWorkMode(),
      dailyHours: num('dailyHours'),
      weeklyDays: num('weeklyDays'),
      weeklyHours: num('weeklyHours'),
      attended: !!($('attended') && $('attended').checked),
      employed7: !!($('employed7') && $('employed7').checked),
      included: !!($('wageIncluded') && $('wageIncluded').checked)
    };
  }

  function currentWorkMode() {
    var b = document.querySelector('.workmode-btn.active');
    return (b && b.getAttribute('data-wmode') === 'weekly') ? 'weekly' : 'days';
  }

  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function updateYearUI() {
    document.querySelectorAll('.year-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-year')) === currentYear;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var hint = $('yearHint');
    if (hint) {
      hint.textContent = currentYear === 2026
        ? '2026년 최저임금: 시간급 10,320원 · 일급(8시간) 82,560원 · 월 환산(209시간) 2,156,880원 (고용노동부고시 제2025-47호)'
        : '2027년 최저임금: 시간급 10,700원 · 일급(8시간) 85,600원 · 월 환산(209시간) 2,236,300원 (고용노동부고시 제2026-60호, 3.7% 인상)';
    }
    var minBtn = $('minWagePreset');
    if (minBtn) minBtn.textContent = '최저임금 ' + fmtWon(MIN_WAGE[currentYear]);
  }

  function setWorkMode(mode) {
    var weekly = mode === 'weekly';
    document.querySelectorAll('.workmode-btn').forEach(function (b) {
      var on = (b.getAttribute('data-wmode') === 'weekly') === weekly;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('daysFields')) $('daysFields').hidden = weekly;
    if ($('weeklyField')) $('weeklyField').hidden = !weekly;
    if (weekly && $('weeklyHours') && !$('weeklyHours').value) {
      var d = num('dailyHours'), n = num('weeklyDays');
      if (d > 0 && n > 0) $('weeklyHours').value = Math.round(d * n * 10) / 10;
    }
  }

  function setYear(y) {
    var prev = currentYear;
    currentYear = normalizeYear(y);
    var hEl = $('hourly');
    if (hEl) {
      var cur = parseFloat(String(hEl.value).replace(/,/g, ''));
      if (!isFinite(cur) || cur <= 0 || Math.round(cur) === MIN_WAGE[prev]) {
        hEl.value = MIN_WAGE[currentYear];
      }
    }
    updateYearUI();
    renderWeekly();
  }

  function renderWeekly() {
    var st = readWeeklyState();
    var r = computeWeekly(st);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');
    var badge2 = $('resBadge2');
    var box = $('refundBox');
    if (!mainAmount) return;

    if (!r.has) {
      mainAmount.textContent = '—';
      if (mainSub) mainSub.textContent = '시급과 1일 근무시간·주 근무일수(또는 주 소정근로시간)를 입력하면 주휴수당과 월 예상 급여를 바로 계산합니다.';
      if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
      if (badge2) { badge2.style.display = 'none'; badge2.textContent = ''; }
      if (box) box.style.display = 'none';
      ['statWeeklyHours', 'statHolidayHours', 'statWeekly', 'statEffective', 'statMonthlyHoliday', 'statMonthlyBase', 'statMonthlyTotal', 'statAnnual'].forEach(function (id) {
        if ($(id)) $(id).textContent = '—';
      });
    } else {
      mainAmount.textContent = fmtWon(r.weeklyHoliday);

      if (badge) {
        badge.style.display = 'inline-block';
        if (r.occurs) {
          badge.className = 'res-badge cap';
          badge.textContent = '주휴수당 발생 · 주 ' + fmtHours(r.weeklyHours) + ' · 15시간 이상·개근·7일 재직';
        } else if (!r.eligible) {
          badge.className = 'res-badge floor';
          badge.textContent = '주 15시간 미만 — 주휴수당 미발생';
        } else if (!r.attended) {
          badge.className = 'res-badge floor';
          badge.textContent = '소정근로일 미개근 — 주휴수당 미발생';
        } else {
          badge.className = 'res-badge floor';
          badge.textContent = '7일째 근로관계 미유지 — 주휴수당 미발생';
        }
      }
      if (badge2) {
        if (r.belowMin) {
          badge2.style.display = 'inline-block';
          badge2.className = 'res-badge floor';
          badge2.textContent = r.includedBelowMin ? '포괄시급 기본 시급 최저임금 미달' : r.year + '년 최저임금 미달';
        } else {
          badge2.style.display = 'none';
          badge2.textContent = '';
        }
      }

      var subParts = [];
      if (r.occurs) {
        subParts.push('주휴시간 ' + fmtHours(r.holidayHours) + ' × 시급 ' + fmtWon(r.baseHourly));
        subParts.push('주휴수당 포함 실질 시급 ' + fmtWon(r.effectiveHourly));
      } else if (!r.eligible) {
        subParts.push('주 소정근로시간 ' + fmtHours(r.weeklyHours) + ' — 4주 평균 15시간 이상이어야 발생');
      } else if (!r.attended) {
        subParts.push('1주간 소정근로일 개근이 요건입니다');
      } else {
        subParts.push('7일째 되는 날까지 근로관계가 유지되어야 발생합니다');
      }
      subParts.push('월 예상 급여(세전) ' + fmtWon(r.monthlyTotal));
      if (mainSub) mainSub.textContent = subParts.join(' · ');

      $('statWeeklyHours').textContent = fmtHours(r.weeklyHours);
      $('statHolidayHours').textContent = fmtHours(r.holidayHours);
      $('statWeekly').textContent = fmtWon(r.weeklyHoliday);
      $('statEffective').textContent = fmtWon(r.effectiveHourly);
      $('statMonthlyHoliday').textContent = fmtWon(r.monthlyHoliday);
      $('statMonthlyBase').textContent = fmtWon(r.monthlyBase);
      $('statMonthlyTotal').textContent = fmtWon(r.monthlyTotal);
      $('statAnnual').textContent = fmtWon(r.annualHoliday);

      if (box) {
        box.style.display = 'block';
        var lines = [];
        if (r.occurs) {
          lines.push('주휴수당 <strong>' + fmtWon(r.weeklyHoliday) + '</strong> — 월 환산 <strong>' + fmtWon(r.monthlyHoliday) + '</strong>(×4.345주), 연간 <strong>' + fmtWon(r.annualHoliday) + '</strong>(×52주)');
          lines.push('월 예상 급여(세전) <strong>' + fmtWon(r.monthlyTotal) + '</strong> = 월 기본급 ' + fmtWon(r.monthlyBase) + ' + 월 주휴수당 ' + fmtWon(r.monthlyHoliday));
        } else {
          lines.push('주휴수당이 발생하지 않아 주휴수당은 0원입니다. 사유는 아래 안내를 확인하세요.');
        }
        box.innerHTML = lines.join('<br>');
      }
    }

    // ---------- 상세 내역 ----------
    var h = '';
    if (!r.has) {
      h += '<tr><td>시급과 근로시간을 입력하면 주휴수당 계산 단계가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    } else {
      h += '<tr class="section-row"><td colspan="2">1. 적용 기준과 근로 조건 (' + r.year + '년)</td></tr>';
      h += row('적용 연도 최저임금', fmtWon(r.minWage) + ' (일급 ' + fmtWon(r.minWageDaily) + ' · 월 환산 ' + fmtWon(r.minWageMonthly) + ')');
      h += row('입력 시급', fmtWon(r.hourly) + (r.included ? ' (주휴수당 포함 포괄시급)' : ' (기본 시급)'));
      if (r.mode === 'weekly') {
        h += row('주 소정근로시간 (직접 입력)', fmtHours(r.weeklyHours));
      } else {
        h += row('1일 근로시간 × 주 근무일수', fmtHours(r.dailyHours) + ' × ' + r.weeklyDays + '일 = ' + fmtHours(r.weeklyHours));
      }
      h += row('4주 평균 1주 소정근로시간 15시간 이상', r.eligible ? '충족 (' + fmtHours(r.weeklyHours) + ')' : '미충족 (' + fmtHours(r.weeklyHours) + ' — 15시간 미만)', '', r.eligible ? '' : 'zero');
      h += row('1주간 소정근로일 개근', r.attended ? '예' : '아니오 (미개근)');
      h += row('7일째 되는 날까지 근로관계 유지', r.employed7 ? '예 (다음 주 근무 예정은 요건 아님)' : '아니오 (7일째 전 퇴직)');
      h += row('주휴수당 발생 여부', r.occurs ? '발생' : '미발생', 'total');

      h += '<tr class="section-row"><td colspan="2">2. 주휴수당 계산</td></tr>';
      if (r.occurs) {
        if (r.included) {
          h += row('기본 시급 환산', fmtWon(r.baseHourly) + ' (포괄시급 ' + fmtWon(r.hourly) + ' × 주 소정근로시간 ÷ (주 소정근로시간 + 주휴시간), 원 미만 반올림)');
        }
        h += row('주휴시간', fmtHours(r.holidayHours) + (r.weeklyHoursTenths >= 400 ? ' (주 40시간 이상 → 8시간)' : ' (주 ' + fmtHours(r.weeklyHours) + ' ÷ 40 × 8)'));
        h += row('주휴수당 (주간)', fmtWon(r.weeklyHoliday) + ' (' + fmtHours(r.holidayHours) + ' × ' + fmtWon(r.baseHourly) + ')', 'total');
      } else {
        h += row('주휴수당 (주간)', '0원 — ' + (!r.eligible ? '4주 평균 1주 소정근로시간 15시간 미만' : (!r.attended ? '1주간 소정근로일 미개근' : '7일째 되는 날까지 근로관계 미유지')), 'total');
      }

      h += '<tr class="section-row"><td colspan="2">3. 실질 시급·월 환산·연간 환산</td></tr>';
      h += row('주 소정근로 임금 (주간)', fmtWon(r.weeklyWorkPay) + ' (' + fmtHours(r.weeklyHours) + ' × ' + fmtWon(r.baseHourly) + ')');
      h += row('주휴수당 포함 실질 시급', fmtWon(r.effectiveHourly) + ' ((주 소정근로 임금 + 주휴수당) ÷ 주 소정근로시간)');
      h += row('월 환산 주휴수당 (×4.345주)', fmtWon(r.monthlyHoliday) + (r.weeklyHoliday > 0 ? ' (' + fmtWon(r.weeklyHoliday) + ' × 4.345, 10원 단위 반올림)' : ''));
      h += row('월 기본급 (소정근로)', fmtWon(r.monthlyBase) + ' (' + fmtWon(r.weeklyWorkPay) + ' × 4.345, 10원 단위 반올림)');
      h += row('월 예상 급여 (세전, 기본급+주휴수당)', fmtWon(r.monthlyTotal), 'total');
      h += row('연간 주휴수당 (×52주)', fmtWon(r.annualHoliday) + (r.weeklyHoliday > 0 ? ' (' + fmtWon(r.weeklyHoliday) + ' × 52)' : ''));
      h += row('최저임금 비교', r.belowMin ? ('미달 — ' + (r.includedBelowMin ? '포괄시급 기준 기본 시급 ' + fmtWon(r.baseHourly) : '시급 ' + fmtWon(r.baseHourly)) + ' < ' + fmtWon(r.minWage)) : (fmtWon(r.baseHourly) + ' ≥ ' + fmtWon(r.minWage) + ' (충족)'), '', r.belowMin ? 'zero' : '');
      h += row('월급제 209시간 최저임금 월 환산', fmtWon(r.minWageMonthly) + ' — 월급제는 주휴수당이 월급에 포함되어 있으므로 별도 가산하지 않고 이 금액 이상인지 확인');
    }
    if ($('breakdownBody')) $('breakdownBody').innerHTML = h;

    // 경고
    var w = '';
    for (var i = 0; i < r.warnings.length; i++) {
      w += '<p>' + esc(r.warnings[i]) + '</p>';
    }
    if ($('warnings')) $('warnings').innerHTML = w;

    // 주 소정근로시간별 비교표
    var sh = '';
    if (!r.has) {
      sh += '<tr><td colspan="5" style="text-align:center;color:var(--muted)">시급과 근로시간을 입력하면 15·20·24·30·35·40시간별 주휴수당 비교표가 표시됩니다.</td></tr>';
    } else {
      for (var j = 0; j < r.scenarios.length; j++) {
        var sc = r.scenarios[j];
        sh += '<tr' + (sc.active ? ' class="current"' : '') + '>' +
          '<td>' + sc.hours + '시간</td>' +
          '<td>' + fmtHours(sc.holidayHours) + '</td>' +
          '<td class="save">' + fmtWon(sc.weeklyHoliday) + '</td>' +
          '<td>' + fmtWon(sc.monthlyHoliday) + '</td>' +
          '<td>' + fmtWon(sc.effectiveHourly) + '</td>' +
          '</tr>';
      }
    }
    if ($('scenarioBody')) $('scenarioBody').innerHTML = sh;
    var noteEl = $('scenarioNote');
    if (noteEl) {
      noteEl.textContent = '개근·7일째 재직을 충족하고 ' + r.year + '년 최저임금 기준 시급 ' + fmtWon(r.hourly) +
        (r.included ? ' (주휴수당 포함 포괄시급)' : '') +
        '을 적용한 비교입니다. ' +
        (r.has && !r.scenarios.some(function (x) { return x.active; }) ? '현재 입력한 주 소정근로시간(' + fmtHours(r.weeklyHours) + ')은 위 6개 구간에 없어 음영 표시가 없습니다. ' : '') +
        '음영 행은 현재 입력한 주 소정근로시간과 같은 행입니다.';
    }
  }

  // ---------- 탭 2 상태·렌더링 ----------
  function currentWageMode() {
    var b = document.querySelector('.wagemode-btn.active');
    return (b && b.getAttribute('data-wmode') === 'hourly') ? 'hourly' : 'monthly';
  }

  function currentLeaveMode() {
    var b = document.querySelector('.leavemode-btn.active');
    return (b && b.getAttribute('data-lmode') === 'days') ? 'days' : 'tenure';
  }

  function readAnnualState() {
    return {
      fivePlus: !!($('fivePlus') && $('fivePlus').checked),
      wageMode: currentWageMode(),
      monthlyWage: num('monthlyWage'),
      hourlyWage: num('leaveHourly'),
      weeklyHours: num('leaveWeeklyHours'),
      leaveMode: currentLeaveMode(),
      years: num('years'),
      months: num('months'),
      remainingDays: num('remainingDays')
    };
  }

  function setWageMode(mode) {
    var hourly = mode === 'hourly';
    document.querySelectorAll('.wagemode-btn').forEach(function (b) {
      var on = (b.getAttribute('data-wmode') === 'hourly') === hourly;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('monthlyWageField')) $('monthlyWageField').hidden = hourly;
    if ($('hourlyFields')) $('hourlyFields').hidden = !hourly;
    if (hourly && $('leaveWeeklyHours') && !$('leaveWeeklyHours').value) $('leaveWeeklyHours').value = 40;
  }

  function setLeaveMode(mode) {
    var days = mode === 'days';
    document.querySelectorAll('.leavemode-btn').forEach(function (b) {
      var on = (b.getAttribute('data-lmode') === 'days') === days;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('tenureFields')) $('tenureFields').hidden = days;
    if ($('directDaysField')) $('directDaysField').hidden = !days;
  }

  function renderAnnual() {
    var st = readAnnualState();
    var r = computeAnnual(st);
    var mainAmount = $('leaveAmount');
    if (!mainAmount) return;

    var mainSub = $('leaveSub');
    var badge = $('leaveBadge');
    var badge2 = $('leaveBadge2');
    var box = $('leaveBox');

    if (!r.has) {
      mainAmount.textContent = '—';
      if (mainSub) mainSub.textContent = '통상임금과 계속근로기간(또는 미사용 잔여일수)을 입력하면 1일 통상임금과 예상 미사용 연차수당을 바로 계산합니다.';
      if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
      if (badge2) { badge2.style.display = 'none'; badge2.textContent = ''; }
      if (box) box.style.display = 'none';
      ['lStatDaily', 'lStatHourly', 'lStatMonthly', 'lStatTenure', 'lStatAccrued', 'lStatRemaining', 'lStatPay', 'lStatApplied'].forEach(function (id) {
        if ($(id)) $(id).textContent = '—';
      });
    } else {
      mainAmount.textContent = fmtWon(r.unusedPay);
      var tenureText = r.leaveMode === 'tenure'
        ? (r.years > 0 ? r.years + '년 ' + r.months + '개월' : r.months + '개월')
        : '직접 입력';

      if (badge) {
        badge.style.display = 'inline-block';
        if (!r.applied) {
          badge.className = 'res-badge floor';
          badge.textContent = '상시 5인 미만 — 법정 연차 미적용';
        } else if (r.leaveMode === 'tenure' && r.totalMonths < 12) {
          badge.className = 'res-badge mid';
          badge.textContent = '1년 미만 · 월 개근 1일 (최대 11일)';
        } else {
          badge.className = 'res-badge cap';
          badge.textContent = '5인 이상 적용 · ' + fmtDays(r.remainingDays) + ' × 1일 통상임금 ' + fmtWon(r.dailyOrdinary);
        }
      }
      if (badge2) {
        if (r.applied && r.leaveMode === 'tenure' && r.accruedDays >= MAX_LEAVE_DAYS) {
          badge2.style.display = 'inline-block';
          badge2.className = 'res-badge mid';
          badge2.textContent = '21년 이상 — 법정 상한 25일';
        } else if (!r.applied) {
          badge2.style.display = 'none';
          badge2.textContent = '';
        } else if (r.wageMode === 'monthly' && r.monthlyWage < MIN_WAGE_MONTHLY[2026]) {
          badge2.style.display = 'inline-block';
          badge2.className = 'res-badge floor';
          badge2.textContent = '2026 최저임금 월 환산액 미만';
        } else {
          badge2.style.display = 'none';
          badge2.textContent = '';
        }
      }

      var subParts = [];
      subParts.push('1일 통상임금 ' + fmtWon(r.dailyOrdinary) + ' (' + fmtWon(r.monthlyWage) + ' ÷ 209 × 8)');
      subParts.push('시간급 통상임금 ' + fmtWon(r.timeWage));
      if (r.leaveMode === 'tenure') subParts.push('법정 발생 연차 ' + fmtDays(r.accruedDays) + ' (전액 미사용 가정)');
      else subParts.push('미사용 잔여 ' + fmtDays(r.remainingDays));
      if (mainSub) mainSub.textContent = subParts.join(' · ');

      $('lStatDaily').textContent = fmtWon(r.dailyOrdinary);
      $('lStatHourly').textContent = fmtWon(r.timeWage);
      $('lStatMonthly').textContent = fmtWon(r.monthlyWage);
      $('lStatTenure').textContent = tenureText;
      $('lStatAccrued').textContent = r.leaveMode === 'tenure' ? fmtDays(r.accruedDays) : '— (직접 입력)';
      $('lStatRemaining').textContent = fmtDays(r.remainingDays);
      $('lStatPay').textContent = fmtWon(r.unusedPay);
      $('lStatApplied').textContent = r.applied ? '적용 (5인 이상)' : '미적용 (5인 미만)';

      if (box) {
        box.style.display = 'block';
        var lines = [];
        if (r.applied) {
          lines.push('예상 미사용 연차수당 <strong>' + fmtWon(r.unusedPay) + '</strong> — 1일 통상임금 ' + fmtWon(r.dailyOrdinary) + ' × ' + fmtDays(r.remainingDays));
          lines.push('청구권 소멸시효 3년(근로기준법 제49조) · 퇴직자는 퇴직일부터 14일 이내 금품청산(제36조)');
        } else {
          lines.push('상시 5인 미만 사업장은 연차유급휴가가 법적으로 발생하지 않아 예상 연차수당이 0원입니다. 취업규칙·근로계약으로 약정한 연차가 있으면 약정에 따릅니다.');
        }
        box.innerHTML = lines.join('<br>');
      }
    }

    // ---------- 상세 내역 ----------
    var h = '';
    if (!r.has) {
      h += '<tr><td>통상임금과 계속근로기간(또는 미사용 잔여일수)을 입력하면 연차수당 계산 단계가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    } else {
      h += '<tr class="section-row"><td colspan="2">1. 적용 대상과 통상임금</td></tr>';
      h += row('상시근로자 5인 이상 (연차 적용)', r.applied ? '예 — 연차유급휴가 적용' : '아니오 — 법정 연차 미적용 (5인 미만)', '', r.applied ? '' : 'zero');
      if (r.wageMode === 'monthly') {
        h += row('월 통상임금 (입력)', fmtWon(r.monthlyWage));
      } else {
        h += row('시급 × 주 소정근로시간 환산', fmtWon(r.hourlyInput) + ' × 209시간 × ' + fmtHours(r.weeklyHoursInput) + ' ÷ 40 = 월 ' + fmtWon(r.monthlyWage));
      }
      h += row('시간급 통상임금 (÷209)', fmtWon(r.timeWage) + (r.monthlyWage > 0 ? ' (' + fmtWon(r.monthlyWage) + ' ÷ 209, 원 미만 반올림)' : ''));
      h += row('1일 통상임금 (÷209 × 8)', fmtWon(r.dailyOrdinary) + (r.monthlyWage > 0 ? ' (' + fmtWon(r.monthlyWage) + ' × 8 ÷ 209, 원 미만 반올림)' : ''), 'total');

      h += '<tr class="section-row"><td colspan="2">2. 연차 발생 일수와 미사용 잔여일수</td></tr>';
      if (r.leaveMode === 'tenure') {
        var tenureLabel = r.years > 0 ? r.years + '년 ' + r.months + '개월' : r.months + '개월';
        h += row('계속근로기간', tenureLabel + ' (총 ' + r.totalMonths + '개월)');
        if (r.totalMonths < 12) {
          h += row('법정 발생 연차 (1년 미만)', fmtDays(r.accruedDays) + ' (1개월 개근 1일, 최대 11일)');
        } else if (r.years < 3) {
          h += row('법정 발생 연차 (1년 이상~3년 미만)', '15일 (1년간 출근율 80% 이상 가정)');
        } else {
          h += row('법정 발생 연차 (3년 이상)', fmtDays(r.accruedDays) + ' (15일 + 최초 1년 초과 매 2년마다 1일' + (r.accruedDays >= MAX_LEAVE_DAYS ? ', 상한 25일' : '') + ')');
        }
        h += row('미사용 잔여일수', r.applied ? fmtDays(r.remainingDays) + ' (발생 연차 전액 미사용 가정)' : '0일 (법정 연차 미적용)', 'total');
      } else {
        h += row('미사용 잔여일수 (직접 입력)', fmtDays(r.remainingDays));
      }

      h += '<tr class="section-row"><td colspan="2">3. 예상 미사용 연차수당</td></tr>';
      if (r.applied) {
        h += row('예상 미사용 연차수당', fmtWon(r.unusedPay) + ' (' + fmtWon(r.dailyOrdinary) + ' × ' + fmtDays(r.remainingDays) + ')', 'total');
      } else {
        h += row('예상 미사용 연차수당', '0원 — 상시 5인 미만 사업장은 연차유급휴가 미적용(약정 연차는 약정에 따름)', 'total');
      }
      h += row('청구권 소멸시효', '3년 (근로기준법 제49조) — 퇴직 후에도 3년 안에 청구 가능');
      h += row('퇴직 후 금품청산 기한', '퇴직일부터 14일 이내 (근로기준법 제36조)');
      h += row('임금·수당 체불 벌칙', '2026.10.8.부터 5년 이하 징역 또는 5천만 원 이하 벌금 (제107조 제1항, 공소시효 7년)');
    }
    if ($('leaveBreakdownBody')) $('leaveBreakdownBody').innerHTML = h;

    var w = '';
    for (var i = 0; i < r.warnings.length; i++) {
      w += '<p>' + esc(r.warnings[i]) + '</p>';
    }
    if ($('leaveWarnings')) $('leaveWarnings').innerHTML = w;

    var sh = '';
    if (!r.has) {
      sh += '<tr><td colspan="6" style="text-align:center;color:var(--muted)">통상임금과 근속기간(또는 잔여일수)을 입력하면 월 통상임금별 연차수당 비교표가 표시됩니다.</td></tr>';
    } else {
      for (var j = 0; j < r.scenarios.length; j++) {
        var sc = r.scenarios[j];
        sh += '<tr' + (sc.active ? ' class="current"' : '') + '>' +
          '<td>' + fmtWon(sc.amount) + '</td>' +
          '<td>' + fmtWon(sc.timeWage) + '</td>' +
          '<td>' + fmtWon(sc.dailyOrdinary) + '</td>' +
          '<td>' + fmtWon(sc.pay5) + '</td>' +
          '<td>' + fmtWon(sc.pay11) + '</td>' +
          '<td class="save">' + fmtWon(sc.pay15) + '</td>' +
          '</tr>';
      }
    }
    if ($('leaveScenarioBody')) $('leaveScenarioBody').innerHTML = sh;
    var noteEl = $('leaveScenarioNote');
    if (noteEl) {
      noteEl.textContent = '월 통상임금별 1일 통상임금(월 통상임금 ÷ 209 × 8, 원 미만 반올림)과 잔여일수 5·11·15일 기준 연차수당입니다. ' +
        (r.has && !r.scenarios.some(function (x) { return x.active; }) ? '현재 입력한 월 통상임금은 위 6개 구간에 없어 음영 표시가 없습니다. ' : '') +
        '음영 행은 현재 입력한 월 통상임금과 같은 행입니다.';
    }
  }

  // ---------- 예시 / 초기화 ----------
  // 예시 1: 카페 알바 주 3일 × 8시간 = 주 24시간, 2026 최저임금 10,320원 → 주휴수당 49,536원 · 월 215,230원
  var WEEKLY_EXAMPLE = {
    year: 2026, hourly: 10320, mode: 'days', dailyHours: 8, weeklyDays: 3,
    attended: true, employed7: true, included: false
  };
  // 예시 2: 월 통상임금 3,000,000원 · 계속근로 3년(발생 16일, 전액 미사용)
  var ANNUAL_EXAMPLE = {
    fivePlus: true, wageMode: 'monthly', monthlyWage: 3000000,
    leaveMode: 'tenure', years: 3, months: 0
  };

  function applyWeeklyValues(v) {
    currentYear = normalizeYear(v.year);
    $('hourly').value = v.hourly;
    setWorkMode(v.mode);
    if (v.mode === 'weekly') {
      $('weeklyHours').value = v.weeklyHours || (v.dailyHours * v.weeklyDays);
      $('dailyHours').value = '';
      $('weeklyDays').value = '';
    } else {
      $('dailyHours').value = v.dailyHours;
      $('weeklyDays').value = v.weeklyDays;
      $('weeklyHours').value = '';
    }
    $('attended').checked = !!v.attended;
    $('employed7').checked = !!v.employed7;
    $('wageIncluded').checked = !!v.included;
    updateYearUI();
    renderWeekly();
  }

  function applyAnnualValues(v) {
    $('fivePlus').checked = !!v.fivePlus;
    setWageMode(v.wageMode);
    $('monthlyWage').value = v.monthlyWage || '';
    $('leaveHourly').value = v.hourlyWage || '';
    $('leaveWeeklyHours').value = v.weeklyHours || '';
    setLeaveMode(v.leaveMode);
    $('years').value = v.years || '';
    $('months').value = v.months || '';
    $('remainingDays').value = v.remainingDays || '';
    renderAnnual();
  }

  function resetWeekly() {
    currentYear = 2026;
    $('hourly').value = MIN_WAGE[2026];
    setWorkMode('days');
    $('dailyHours').value = '';
    $('weeklyDays').value = '';
    $('weeklyHours').value = '';
    $('attended').checked = true;
    $('employed7').checked = true;
    $('wageIncluded').checked = false;
    updateYearUI();
    renderWeekly();
  }

  function resetAnnual() {
    $('fivePlus').checked = true;
    setWageMode('monthly');
    $('monthlyWage').value = '';
    $('leaveHourly').value = '';
    $('leaveWeeklyHours').value = '';
    setLeaveMode('tenure');
    $('years').value = '';
    $('months').value = '';
    $('remainingDays').value = '';
    renderAnnual();
  }

  // ---------- 탭 전환 ----------
  function showTab(tab) {
    var isAnnual = tab === 'annual';
    document.querySelectorAll('.tool-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === (isAnnual ? 'annual' : 'weekly');
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if ($('panelWeekly')) $('panelWeekly').hidden = isAnnual;
    if ($('panelAnnual')) $('panelAnnual').hidden = !isAnnual;
  }

  // ---------- 초기화 ----------
  function init() {
    var wf = $('weeklyForm');
    var af = $('annualForm');
    if (!wf && !af) return;

    document.querySelectorAll('.tool-tab').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });

    if (wf) {
      wf.addEventListener('input', function () { renderWeekly(); });
      wf.addEventListener('change', function () { renderWeekly(); });
      wf.addEventListener('submit', function (e) { e.preventDefault(); renderWeekly(); });
      document.querySelectorAll('.year-btn').forEach(function (b) {
        b.addEventListener('click', function () { setYear(b.getAttribute('data-year')); });
      });
      document.querySelectorAll('.workmode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setWorkMode(b.getAttribute('data-wmode')); renderWeekly(); });
      });
      document.querySelectorAll('.wage-preset').forEach(function (b) {
        b.addEventListener('click', function () {
          var mode = b.getAttribute('data-wage');
          $('hourly').value = mode === 'min' ? MIN_WAGE[currentYear] : mode;
          renderWeekly();
        });
      });
      document.querySelectorAll('.daily-preset').forEach(function (b) {
        b.addEventListener('click', function () { $('dailyHours').value = b.getAttribute('data-val'); renderWeekly(); });
      });
      document.querySelectorAll('.days-preset').forEach(function (b) {
        b.addEventListener('click', function () { $('weeklyDays').value = b.getAttribute('data-val'); renderWeekly(); });
      });
      document.querySelectorAll('.weekly-preset').forEach(function (b) {
        b.addEventListener('click', function () { $('weeklyHours').value = b.getAttribute('data-val'); renderWeekly(); });
      });
      if ($('exampleBtn')) $('exampleBtn').addEventListener('click', function () { applyWeeklyValues(WEEKLY_EXAMPLE); });
      if ($('resetBtn')) $('resetBtn').addEventListener('click', resetWeekly);
    }

    if (af) {
      af.addEventListener('input', function () { renderAnnual(); });
      af.addEventListener('change', function () { renderAnnual(); });
      af.addEventListener('submit', function (e) { e.preventDefault(); renderAnnual(); });
      document.querySelectorAll('.wagemode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setWageMode(b.getAttribute('data-wmode')); renderAnnual(); });
      });
      document.querySelectorAll('.leavemode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setLeaveMode(b.getAttribute('data-lmode')); renderAnnual(); });
      });
      document.querySelectorAll('.monthly-preset').forEach(function (b) {
        b.addEventListener('click', function () {
          setWageMode('monthly');
          $('monthlyWage').value = b.getAttribute('data-val');
          renderAnnual();
        });
      });
      if ($('leaveExampleBtn')) $('leaveExampleBtn').addEventListener('click', function () { applyAnnualValues(ANNUAL_EXAMPLE); });
      if ($('leaveResetBtn')) $('leaveResetBtn').addEventListener('click', resetAnnual);
    }

    updateYearUI();
    renderWeekly();
    renderAnnual();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeWeekly: computeWeekly,
      computeAnnual: computeAnnual,
      coreWeekly: coreWeekly,
      coreAnnual: coreAnnual,
      statutoryLeave: statutoryLeave,
      roundDiv: roundDiv,
      monthlyFromWeekly: monthlyFromWeekly,
      MIN_WAGE: MIN_WAGE,
      MIN_WAGE_MONTHLY: MIN_WAGE_MONTHLY,
      MIN_WAGE_DAILY: MIN_WAGE_DAILY,
      TENURE_TABLE_HOURS: TENURE_TABLE_HOURS,
      WAGE_TABLE: WAGE_TABLE,
      MAX_LEAVE_DAYS: MAX_LEAVE_DAYS
    };
  }
})();
