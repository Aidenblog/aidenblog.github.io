/* 2026 퇴직금 & 퇴직소득세 실수령 계산기 (한국어 웹앱, 브라우저 전용)
 * 근거:
 *  - 근로자퇴직급여 보장법 제4조(1년 이상·주 15시간 이상 적용)·제8조(퇴직금 = 1년에 30일분 이상 평균임금)·제9조(14일 이내 지급, IRP 지급 원칙)
 *  - 근로기준법 제2조·같은 법 시행령 제2조(평균임금: 퇴직일 이전 3개월 임금총액 ÷ 그 기간의 총일수, 상여금·연차수당 3/12,
 *    평균임금이 통상임금보다 적으면 통상임금) — 고용노동부 퇴직금 계산기 산정 기준
 *  - 소득세법 제48조(퇴직소득공제: 근속연수공제, 환산급여, 환산급여공제)·제55조(기본세율)·제146조(원천징수·과세이연)
 *  - 지방세법 제103조의13(개인지방소득세 = 소득세의 10%)
 *  - 2023년 이후 소득세법 기준(근속연수공제·환산급여공제율), 2026년 귀속 기준
 *  - 연금수령 감면: 소득세법 제129조 제1항 제5호의3(2026.1.1. 이후 연금수령분부터 10년 이하 30%·10~20년 40%·20년 초과 50% 감면)
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원
  var DAY = 86400000;

  // ---------- 세율표 (소득세법 제55조 제1항, 2026년 현행) ----------
  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, deduction: 0, label: '1,400만 원 이하 6%' },
    { upTo: 50000000, rate: 0.15, deduction: 1260000, label: '1,400만~5,000만 원 15%' },
    { upTo: 88000000, rate: 0.24, deduction: 5760000, label: '5,000만~8,800만 원 24%' },
    { upTo: 150000000, rate: 0.35, deduction: 15440000, label: '8,800만~1억 5,000만 원 35%' },
    { upTo: 300000000, rate: 0.38, deduction: 19940000, label: '1억 5,000만~3억 원 38%' },
    { upTo: 500000000, rate: 0.40, deduction: 25940000, label: '3억~5억 원 40%' },
    { upTo: 1000000000, rate: 0.42, deduction: 35940000, label: '5억~10억 원 42%' },
    { upTo: Infinity, rate: 0.45, deduction: 65940000, label: '10억 원 초과 45%' }
  ];

  // ---------- 유틸 ----------
  function floorWon(n) {
    return Math.floor(n + 1e-6);
  }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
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

  function parseDate(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-');
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  function isoOf(d) {
    var y = d.getUTCFullYear();
    var m = ('0' + (d.getUTCMonth() + 1)).slice(-2);
    var dd = ('0' + d.getUTCDate()).slice(-2);
    return y + '-' + m + '-' + dd;
  }

  function addDays(d, n) {
    return new Date(d.getTime() + n * DAY);
  }

  function diffDays(a, b) {
    return Math.round((b.getTime() - a.getTime()) / DAY);
  }

  function addMonthsClamped(d, months) {
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + months;
    var day = d.getUTCDate();
    var first = new Date(Date.UTC(y, m, 1));
    var ty = first.getUTCFullYear(), tm = first.getUTCMonth();
    var lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return new Date(Date.UTC(ty, tm, Math.min(day, lastDay)));
  }

  function addYearsClamped(d, years) {
    var y = d.getUTCFullYear() + years;
    var m = d.getUTCMonth();
    var day = d.getUTCDate();
    var lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(day, lastDay)));
  }

  // 계속근로기간(마지막 근무일 포함)의 근속연수 — 1년 미만 끝자리는 1년으로 절상(소득세법 제48조)
  function serviceYearsForTax(start, end) {
    var endEx = addDays(end, 1); // 마지막 근무일 다음 날 = 퇴직일
    var full = endEx.getUTCFullYear() - start.getUTCFullYear();
    var anniv = addYearsClamped(start, full);
    if (anniv.getTime() > endEx.getTime()) full -= 1;
    if (full < 0) full = 0;
    anniv = addYearsClamped(start, full);
    if (anniv.getTime() === endEx.getTime()) return Math.max(1, full);
    return Math.max(1, full + 1);
  }

  // ---------- 2026년 퇴직소득세 ----------
  // 근속연수공제 (소득세법 제48조 제1항 제1호, 연수는 정수 — 1년 미만 절상)
  function serviceYearDeduction(years) {
    if (years <= 5) return 1000000 * years;
    if (years <= 10) return 5000000 + 2000000 * (years - 5);
    if (years <= 20) return 15000000 + 2500000 * (years - 10);
    return 40000000 + 3000000 * (years - 20);
  }

  // 환산급여공제 (소득세법 제48조 제1항 제2호)
  function convertedSalaryDeduction(converted) {
    if (converted <= 8000000) return converted; // 100%
    if (converted <= 70000000) return 8000000 + (converted - 8000000) * 0.60;
    if (converted <= 100000000) return 45200000 + (converted - 70000000) * 0.55;
    if (converted <= 300000000) return 61700000 + (converted - 100000000) * 0.45;
    return 151700000 + (converted - 300000000) * 0.35;
  }

  function bracketFor(base) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i].upTo) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  // amountWon: 퇴직소득금액(세전 퇴직금, 원), taxYears: 근속연수(1년 미만 절상한 정수)
  function calcSeveranceTax(amountWon, taxYears) {
    var amount = Math.max(0, amountWon || 0);
    var years = Math.max(1, Math.floor(taxYears || 1));

    var yearDeduction = serviceYearDeduction(years);
    var taxableIncome = Math.max(0, amount - yearDeduction);        // 퇴직소득금액 - 근속연수공제
    var converted = taxableIncome * 12 / years;                    // 환산급여
    var convertedDeducted = convertedSalaryDeduction(converted);   // 환산급여공제
    var taxBase = Math.max(0, converted - convertedDeducted);      // 퇴직소득과세표준 (환산 기준)
    var bracket = bracketFor(taxBase);
    var convertedTax = Math.max(0, taxBase * bracket.rate - bracket.deduction); // 환산산출세액
    var incomeTax = floorWon(convertedTax * years / 12);           // 산출세액 (원 미만 절사)
    var localTax = Math.floor(incomeTax * 0.1 / 10) * 10;          // 지방소득세 (10원 미만 절사)
    var totalTax = incomeTax + localTax;

    return {
      amount: amount,
      years: years,
      yearDeduction: yearDeduction,
      taxableIncome: taxableIncome,
      converted: converted,
      convertedDeduction: convertedDeducted,
      taxBase: taxBase,
      bracket: bracket,
      convertedTax: convertedTax,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      netAmount: amount - totalTax,
      effectiveRate: amount > 0 ? totalTax / amount : 0
    };
  }

  // ---------- 법정 퇴직금 + 퇴직소득세 통합 계산 ----------
  // st: { mode: 'date'|'years', startDate, endDate, years, monthlyWage(원), annualBonus(원), annualLeave(원), dailyOrdinary(원, 선택) }
  function compute(st) {
    var warnings = [];
    var mode = st.mode === 'years' ? 'years' : 'date';
    var invalid = false;
    var incomplete = false;
    var serviceDays = 0, taxYears = 0, periodDays = 0;
    var periodStart = '', periodEnd = '';
    var shortPeriod = false;

    if (mode === 'date') {
      var s = parseDate(st.startDate), e = parseDate(st.endDate);
      if (!s || !e) {
        incomplete = true;
      } else if (e.getTime() < s.getTime()) {
        invalid = true;
        warnings.push('퇴사일이 입사일보다 앞설 수 없습니다. 날짜를 확인해 주세요.');
      } else {
        serviceDays = diffDays(s, e) + 1; // 입사일·퇴사일(마지막 근무일) 모두 포함
        var retireNext = addDays(e, 1);   // 마지막 근무일 다음 날 = 퇴직일
        var rawStart = addMonthsClamped(retireNext, -3);
        var pStart = rawStart.getTime() < s.getTime() ? s : rawStart;
        periodDays = diffDays(pStart, e) + 1;
        periodStart = isoOf(pStart);
        periodEnd = isoOf(e);
        taxYears = serviceYearsForTax(s, e);
        if (pStart.getTime() === s.getTime() && periodDays < 89) shortPeriod = true;
      }
    } else {
      var yrs = Math.max(0, st.years || 0);
      if (yrs > 0) {
        serviceDays = yrs * 365;
        taxYears = Math.max(1, Math.ceil(yrs - 1e-9));
        periodDays = 90;
      }
    }

    if (invalid || incomplete) {
      serviceDays = 0; taxYears = 0; periodDays = 0;
    }

    var monthly = Math.max(0, st.monthlyWage || 0);
    var bonus = Math.max(0, st.annualBonus || 0);
    var leave = Math.max(0, st.annualLeave || 0);
    var ordinary = Math.max(0, st.dailyOrdinary || 0);

    var threeMonthBase = monthly * 3;
    var bonusPart = bonus * 3 / 12;
    var leavePart = leave * 3 / 12;
    var threeMonthTotal = threeMonthBase + bonusPart + leavePart;
    var avgDailyRaw = periodDays > 0 ? threeMonthTotal / periodDays : 0;
    var useOrdinary = ordinary > 0 && ordinary > avgDailyRaw;
    var appliedDaily = useOrdinary ? ordinary : avgDailyRaw;

    var gross = 0;
    if (serviceDays > 0 && appliedDaily > 0) {
      gross = floorWon(appliedDaily * 30 * (serviceDays / 365));
    }

    if (serviceDays > 0 && serviceDays < 365) {
      warnings.push('계속근로기간이 1년(365일) 미만입니다. 근로자퇴직급여 보장법상 법정 퇴직금은 1년 이상 계속근로한 경우에 지급됩니다. 아래 금액은 같은 계산식으로 산출한 참고값입니다.');
    }
    if (shortPeriod && serviceDays > 0) {
      warnings.push('재직기간이 3개월이 되지 않아 평균임금 산정기간을 입사일(' + periodStart + ')부터 퇴사일까지로 계산했습니다.');
    }
    if (useOrdinary && serviceDays > 0) {
      warnings.push('1일 통상임금(' + fmtWon(ordinary) + ')이 1일 평균임금(' + fmtWon(avgDailyRaw) + ')보다 커서 통상임금을 기준으로 계산했습니다(근로기준법 제2조 제2항).');
    }

    var tax = calcSeveranceTax(gross, taxYears || 1);
    var has = serviceDays > 0 && appliedDaily > 0;
    var belowYear = serviceDays > 0 && serviceDays < 365;

    return {
      mode: mode,
      invalid: invalid,
      incomplete: incomplete,
      has: has,
      belowYear: belowYear,
      serviceDays: serviceDays,
      taxYears: taxYears,
      periodDays: periodDays,
      periodStart: periodStart,
      periodEnd: periodEnd,
      monthlyWage: monthly,
      annualBonus: bonus,
      annualLeave: leave,
      dailyOrdinary: ordinary,
      threeMonthBase: threeMonthBase,
      bonusPart: bonusPart,
      leavePart: leavePart,
      threeMonthTotal: threeMonthTotal,
      avgDailyRaw: avgDailyRaw,
      useOrdinary: useOrdinary,
      appliedDaily: appliedDaily,
      gross: gross,
      tax: tax,
      net: tax.netAmount,
      warnings: warnings
    };
  }

  // ---------- 상태 읽기 ----------
  var inputMode = 'date';

  function readState() {
    return {
      mode: inputMode,
      startDate: $('startDate') ? $('startDate').value : '',
      endDate: $('endDate') ? $('endDate').value : '',
      years: num('years'),
      monthlyWage: num('monthlyWage') * W,
      annualBonus: num('annualBonus') * W,
      annualLeave: num('annualLeave') * W,
      dailyOrdinary: num('dailyOrdinary')
    };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls, valueCls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '">' + value + '</td></tr>';
  }

  function fmtDays(days) {
    var n = Math.round(days * 100) / 100;
    return n.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '일';
  }

  function render() {
    var st = readState();
    var r = compute(st);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');

    if (!r.has) {
      mainAmount.textContent = '0원';
      if (r.invalid) {
        mainSub.textContent = '입사일·퇴사일을 확인해 주세요. 퇴사일이 입사일보다 빠를 수 없습니다.';
      } else if (r.mode === 'date' && (!st.startDate || !st.endDate)) {
        mainSub.textContent = '입사일·퇴사일과 최근 3개월 급여를 입력하면 세후 실수령 퇴직금이 바로 계산됩니다.';
      } else if (r.mode === 'years' && !(st.years > 0)) {
        mainSub.textContent = '근속연수와 최근 3개월 급여를 입력하면 세후 실수령 퇴직금이 바로 계산됩니다.';
      } else {
        mainSub.textContent = '최근 3개월 급여를 입력하면 법정 퇴직금과 퇴직소득세를 계산합니다.';
      }
      if (badge) badge.style.display = 'none';
      $('statGross').textContent = '0원';
      $('statTax').textContent = '0원';
      $('statAvgDaily').textContent = '0원';
    } else {
      mainAmount.textContent = fmtWon(r.net);
      if (badge) {
        badge.style.display = 'inline-block';
        if (r.belowYear) {
          badge.className = 'res-badge floor';
          badge.textContent = '1년 미만 · 법정 지급 대상 아님(참고값)';
        } else {
          badge.className = 'res-badge cap';
          badge.textContent = r.useOrdinary ? '통상임금 적용' : '2026년 세법 기준';
        }
      }
      var serviceYearsText = (r.serviceDays / 365).toFixed(2);
      mainSub.innerHTML = esc('세전 ' + fmtWon(r.gross) + ' − 퇴직소득세·지방소득세 ' + fmtWon(r.tax.totalTax)) +
        '<br>' + esc('근속 ' + r.taxYears + '년 (' + fmtDays(r.serviceDays) + ', 약 ' + serviceYearsText + '년) · 1일 평균임금 ' + fmtWon(r.appliedDaily));

      $('statGross').textContent = fmtWon(r.gross);
      $('statTax').textContent = fmtWon(r.tax.totalTax);
      $('statAvgDaily').textContent = fmtWon(r.appliedDaily);
    }

    var h = '';
    if (r.has) {
      var t = r.tax;
      h += '<tr class="section-row"><td colspan="2">1. 법정 퇴직금 (근로자퇴직급여 보장법 제8조)</td></tr>';
      if (r.mode === 'date') {
        h += row('계속근로일수 (입사일·퇴사일 포함)', fmtDays(r.serviceDays) + ' (약 ' + (r.serviceDays / 365).toFixed(2) + '년)');
        h += row('평균임금 산정기간', esc(r.periodStart + ' ~ ' + r.periodEnd) + ' · ' + r.periodDays + '일');
      } else {
        h += row('계속근로일수 (근속연수 × 365일)', fmtDays(r.serviceDays));
        h += row('평균임금 산정기간 일수', '90일 (3개월 기준)');
      }
      h += row('최근 3개월 월평균 급여 × 3', fmtWon(r.threeMonthBase));
      if (r.bonusPart > 0) h += row('연간 상여금 × 3/12', fmtWon(r.bonusPart));
      if (r.leavePart > 0) h += row('미사용 연차수당 × 3/12', fmtWon(r.leavePart));
      h += row('3개월 임금총액', fmtWon(r.threeMonthTotal));
      h += row('1일 평균임금' + (r.useOrdinary ? ' (통상임금 적용 전)' : ''), fmtWon(r.avgDailyRaw));
      if (r.useOrdinary) {
        h += row('1일 통상임금 (입력값, 평균임금보다 큼)', fmtWon(r.dailyOrdinary));
      }
      h += row('적용 1일 임금', fmtWon(r.appliedDaily));
      h += row('1일 평균임금 × 30일', fmtWon(r.appliedDaily * 30));
      h += row('× (계속근로일수 ÷ 365)', '× ' + (r.serviceDays / 365).toFixed(4));
      h += row('세전 퇴직금', fmtWon(r.gross), 'total');

      h += '<tr class="section-row"><td colspan="2">2. 2026년 퇴직소득세 (소득세법 제48조·제55조)</td></tr>';
      h += row('퇴직소득금액 (세전 퇴직금)', fmtWon(t.amount));
      h += row('근속연수 (1년 미만 절상)', r.taxYears + '년');
      h += row('− 근속연수공제', fmtWon(t.yearDeduction));
      h += row('과세대상 퇴직소득 (퇴직소득금액 − 근속연수공제)', fmtWon(t.taxableIncome));
      h += row('환산급여 (× 12 ÷ ' + r.taxYears + ')', fmtWon(t.converted));
      h += row('− 환산급여공제', fmtWon(t.convertedDeduction));
      h += row('퇴직소득과세표준 (환산급여 − 환산급여공제)', fmtWon(t.taxBase));
      h += row('환산산출세액 (' + esc(t.bracket.label) + ')', fmtWon(t.convertedTax));
      h += row('산출세액 (환산산출세액 × ' + r.taxYears + ' ÷ 12, 원 미만 절사)', fmtWon(t.incomeTax));
      h += row('지방소득세 (산출세액 × 10%, 10원 미만 절사)', fmtWon(t.localTax));
      h += row('퇴직소득세 합계 (지방소득세 포함)', fmtWon(t.totalTax), 'total');

      h += '<tr class="section-row"><td colspan="2">3. 세후 실수령 퇴직금</td></tr>';
      h += row('세전 퇴직금', fmtWon(r.gross));
      h += row('− 퇴직소득세·지방소득세', fmtWon(t.totalTax));
      h += row('세후 실수령 퇴직금', fmtWon(r.net), 'total');
      h += row('실효세율 (퇴직소득세 합계 ÷ 세전 퇴직금)', (t.effectiveRate * 100).toFixed(2) + '%');
    } else {
      h += '<tr><td colspan="2" class="zero">재직기간과 최근 3개월 급여를 입력하면 상세 내역이 표시됩니다.</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');

    // 입력 중 표시되는 기간 요약
    var periodHint = $('periodHint');
    if (periodHint) {
      if (r.mode === 'date') {
        if (r.has || (r.serviceDays > 0)) {
          periodHint.textContent = '계속근로 ' + fmtDays(r.serviceDays) + ' (과세상 근속연수 ' + r.taxYears + '년) · 평균임금 산정기간 ' + r.periodStart + ' ~ ' + r.periodEnd + ' (' + r.periodDays + '일)';
        } else if (r.invalid) {
          periodHint.textContent = '입사일과 퇴사일을 확인해 주세요.';
        } else {
          periodHint.textContent = '입사일·퇴사일을 입력하면 계속근로일수와 평균임금 산정기간(3개월)이 자동 계산됩니다.';
        }
      } else {
        if (st.years > 0) {
          periodHint.textContent = '근속연수 ' + st.years + '년 → 계속근로 ' + fmtDays(st.years * 365) + ' (과세상 근속연수 ' + Math.max(1, Math.ceil(st.years - 1e-9)) + '년) · 평균임금 산정기간은 90일(3개월) 기준';
        } else {
          periodHint.textContent = '근속연수를 입력하면 계속근로일수(연수 × 365일)가 계산됩니다.';
        }
      }
    }
  }

  // ---------- 입력 방식 (입사일·퇴사일 / 근속연수) ----------
  function setMode(newMode) {
    if (newMode !== 'date' && newMode !== 'years') return;
    inputMode = newMode;
    document.querySelectorAll('.period-mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-mode') === inputMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var dateBox = $('dateFields');
    var yearsBox = $('yearsFields');
    if (dateBox) dateBox.style.display = inputMode === 'date' ? '' : 'none';
    if (yearsBox) yearsBox.style.display = inputMode === 'years' ? '' : 'none';
    render();
  }

  // ---------- 초기화 / 예시 ----------
  var EXAMPLE = {
    mode: 'date', startDate: '2023-01-01', endDate: '2025-12-31',
    years: '', monthlyWage: 300, annualBonus: 400, annualLeave: 60, dailyOrdinary: ''
  };

  function applyValues(v) {
    setMode(v.mode);
    $('startDate').value = v.startDate;
    $('endDate').value = v.endDate;
    $('years').value = v.years;
    $('monthlyWage').value = v.monthlyWage;
    $('annualBonus').value = v.annualBonus;
    $('annualLeave').value = v.annualLeave;
    $('dailyOrdinary').value = v.dailyOrdinary;
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.period-mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      $('startDate').value = '';
      $('endDate').value = '';
      $('years').value = '';
      $('monthlyWage').value = '';
      $('annualBonus').value = '';
      $('annualLeave').value = '';
      $('dailyOrdinary').value = '';
      setMode('date');
      render();
    });

    setMode('date');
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
      calcSeveranceTax: calcSeveranceTax,
      serviceYearDeduction: serviceYearDeduction,
      convertedSalaryDeduction: convertedSalaryDeduction,
      serviceYearsForTax: serviceYearsForTax,
      BRACKETS: BRACKETS
    };
  }
})();
