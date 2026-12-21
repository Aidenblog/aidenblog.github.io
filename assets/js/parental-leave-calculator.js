/* 2026 육아휴직 급여 계산기 (한국어 웹앱, 브라우저 전용)
 * 근거: 고용보험법 시행령 제95조(육아휴직 급여)·제95조의3(출생 후 18개월 이내 자녀 특례·한부모 특례)
 *       [시행 2026. 9. 18.] — 2025.1.1. 개편(상한 인상·사후지급금 폐지), 2025.2.23. 육아휴직 1년 6개월 확대
 * 계산 가정:
 *  - 육아휴직 시작일을 기준으로 한 월 통상임금(세전)만 사용. 초과근로수당·상여 등 변동 항목은 통상임금에서 제외.
 *  - 일반 육아휴직(제95조①)
 *      1~3개월: 월 통상임금 100%, 상한 250만 원, 하한 70만 원
 *      4~6개월: 월 통상임금 100%, 상한 200만 원, 하한 70만 원
 *      7개월~종료: 월 통상임금 80%, 상한 160만 원, 하한 70만 원
 *  - 부모함께육아휴직제(구 6+6, 제95조의3①): 자녀 생후 18개월 이내, 부모 모두 육아휴직
 *      부모가 공통으로 사용한 기간(각자의 사용 개월 중 짧은 쪽, 최대 6개월)까지 통상임금 100%
 *      상한: 1개월 250만 · 2개월 250만 · 3개월 300만 · 4개월 350만 · 5개월 400만 · 6개월 450만 원, 하한 70만 원
 *      공통 사용 기간을 넘은 1~6개월 구간은 일반 상한(1~3개월 250만, 4~6개월 200만), 7개월 이후는 일반과 같이 80%·상한 160만 원
 *  - 한부모 특례(제95조의3③): 「한부모가족지원법」 제4조제1호의 모 또는 부
 *      1~3개월 통상임금 100%, 상한 300만 원, 하한 70만 원 / 4~6개월 200만 원 / 7개월 이후 80%·160만 원
 *  - 원 단위 정책: 통상임금 × 지급률은 원 미만 반올림(사사오입). 월 단위 미만(1개월 미만 일할) 휴직은 계산하지 않음.
 *  - 회사(사업주)가 육아휴직을 이유로 지급한 금품은 반영하지 않음(합산액이 월 통상임금을 넘으면 초과분 감액).
 *  - 육아휴직 급여는 소득세법 제12조에 따른 비과세 소득(세금 공제 없음).
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var W = 10000; // 만원 -> 원
  var FLOOR = 700000; // 월 하한액 70만 원
  var MAX_MONTHS = 18;
  var TOGETHER_CAPS = [2500000, 2500000, 3000000, 3500000, 4000000, 4500000];
  var GENERAL_CAPS_1_3 = 2500000;
  var GENERAL_CAPS_4_6 = 2000000;
  var GENERAL_CAP_7 = 1600000;
  var SINGLE_CAP_1_3 = 3000000;

  var MODES = {
    general: { key: 'general', label: '일반 육아휴직', short: '일반' },
    together: { key: 'together', label: '부모함께육아휴직제 (6+6)', short: '부모함께(6+6)' },
    single: { key: 'single', label: '한부모 특례', short: '한부모 특례' }
  };
  var MODE_ORDER = ['general', 'together', 'single'];

  // ---------- 유틸 ----------
  function roundWon(x) {
    if (!isFinite(x)) return 0;
    return Math.floor(x + 0.5 + 1e-7);
  }

  function clampInt(v, lo, hi) {
    v = Math.floor(Number(v) || 0);
    if (v < lo) v = lo;
    if (v > hi) v = hi;
    return v;
  }

  // ---------- 월별 규칙 ----------
  // k: 개월차(1부터), mode: general | together | single, common: 부모 공통 사용 개월(함께 특례 적용 개월)
  function ruleForMonth(k, mode, common) {
    var rate, cap, basis;
    if (mode === 'together' && k <= 6) {
      if (k <= common) {
        rate = 1;
        cap = TOGETHER_CAPS[k - 1];
        basis = 'together';
      } else {
        rate = 1;
        cap = k <= 3 ? GENERAL_CAPS_1_3 : GENERAL_CAPS_4_6;
        basis = 'general';
      }
      return { rate: rate, cap: cap, floor: FLOOR, basis: basis };
    }
    if (k <= 3) {
      rate = 1;
      cap = mode === 'single' ? SINGLE_CAP_1_3 : GENERAL_CAPS_1_3;
      basis = 'general';
    } else if (k <= 6) {
      rate = 1;
      cap = GENERAL_CAPS_4_6;
      basis = 'general';
    } else {
      rate = 0.8;
      cap = GENERAL_CAP_7;
      basis = 'general-80';
    }
    return { rate: rate, cap: cap, floor: FLOOR, basis: basis };
  }

  // 월별 스케줄 계산 (mode는 이미 적용 가능한 제도로 확정된 값)
  function calcSchedule(wage, months, mode, spouseMonths) {
    var common = 0;
    if (mode === 'together') {
      common = Math.min(6, months, Math.max(0, spouseMonths));
    }
    var schedule = [];
    var total = 0;
    var capMonths = 0;
    var floorMonths = 0;
    var maxMonthly = 0;
    var p1 = 0, p2 = 0, p3 = 0;
    var p1n = 0, p2n = 0, p3n = 0;

    for (var k = 1; k <= months; k++) {
      var rule = ruleForMonth(k, mode, common);
      var raw = roundWon(wage * rule.rate);
      var amount, applied;
      if (raw > rule.cap) {
        amount = rule.cap;
        applied = 'cap';
        capMonths++;
      } else if (raw < rule.floor) {
        amount = rule.floor;
        applied = 'floor';
        floorMonths++;
      } else {
        amount = raw;
        applied = 'raw';
      }
      total += amount;
      if (amount > maxMonthly) maxMonthly = amount;
      if (k <= 3) { p1 += amount; p1n++; }
      else if (k <= 6) { p2 += amount; p2n++; }
      else { p3 += amount; p3n++; }

      schedule.push({
        month: k,
        rate: rule.rate,
        basis: rule.basis,
        special: mode === 'together' && k <= common,
        cap: rule.cap,
        floor: rule.floor,
        raw: raw,
        amount: amount,
        applied: applied
      });
    }

    return {
      schedule: schedule,
      total: total,
      avg: months > 0 ? total / months : 0,
      maxMonthly: maxMonthly,
      capMonths: capMonths,
      floorMonths: floorMonths,
      commonMonths: common,
      byPeriod: {
        p1: { months: p1n, total: p1 },
        p2: { months: p2n, total: p2 },
        p3: { months: p3n, total: p3 }
      },
      replacementRate: (wage > 0 && months > 0) ? total / (wage * months) : 0
    };
  }

  // ---------- 통합 계산 ----------
  // st: { monthlyWageWon, months, mode, spouseMonths, childWithin18 }
  function compute(st) {
    st = st || {};
    var wage = Math.max(0, roundWon(Number(st.monthlyWageWon) || 0));
    var reqMonths = Math.max(0, Math.floor(Number(st.months) || 0));
    var mode = MODES[st.mode] ? st.mode : 'general';
    var spouseMonths = clampInt(st.spouseMonths === undefined ? 0 : st.spouseMonths, 0, 24);
    var childWithin18 = st.childWithin18 !== false;
    var warnings = [];
    var months = reqMonths;

    if (months > MAX_MONTHS) {
      warnings.push('육아휴직은 최대 1년 6개월(18개월)까지입니다. 18개월로 계산했습니다.');
      months = MAX_MONTHS;
    }
    if (wage > 100000000) {
      warnings.push('월 통상임금이 1억 원을 넘습니다. 입력한 금액이 맞는지 확인해 주세요.');
    }

    var effectiveMode = mode;
    var togetherEligible = (mode === 'together') && childWithin18 && spouseMonths >= 1;

    if (mode === 'together') {
      if (!childWithin18) {
        warnings.push('부모함께육아휴직제는 육아휴직 개시 시점에 자녀가 생후 18개월 이내여야 적용됩니다. 일반 육아휴직 급여로 계산했습니다.');
        effectiveMode = 'general';
      } else if (spouseMonths < 1) {
        warnings.push('부모함께육아휴직제는 부모가 모두 육아휴직을 사용해야 적용됩니다. 배우자 사용 기간이 0개월이면 일반 육아휴직 급여가 적용됩니다.');
        effectiveMode = 'general';
      }
    }

    // 12개월 초과 가능 여부 안내 (2025.2.23. 시행: 부모 모두 3개월 이상 사용·한부모·중증장애아동 부모는 18개월)
    if (months > 12) {
      if (effectiveMode === 'general') {
        warnings.push('일반 육아휴직은 원칙적으로 12개월까지입니다. 부모가 모두 3개월 이상 육아휴직을 사용했거나 한부모·중증장애아동 부모인 경우에만 최대 18개월까지 사용할 수 있습니다.');
      } else if (effectiveMode === 'together' && spouseMonths < 3) {
        warnings.push('18개월까지 육아휴직을 쓰려면 부모가 모두 3개월 이상 육아휴직을 사용해야 합니다. 배우자 사용 기간이 3개월 미만이면 원칙적으로 12개월까지입니다.');
      }
    }

    var has = wage > 0 && months > 0;
    if (!has) {
      return {
        has: false,
        mode: mode,
        effectiveMode: effectiveMode,
        wage: wage,
        months: months,
        spouseMonths: spouseMonths,
        childWithin18: childWithin18,
        togetherEligible: togetherEligible,
        commonMonths: 0,
        total: 0,
        avg: 0,
        maxMonthly: 0,
        replacementRate: 0,
        capMonths: 0,
        floorMonths: 0,
        byPeriod: { p1: { months: 0, total: 0 }, p2: { months: 0, total: 0 }, p3: { months: 0, total: 0 } },
        schedule: [],
        comparison: [],
        hintTogetherSaving: 0,
        hintSingleSaving: 0,
        warnings: warnings
      };
    }

    var primary = calcSchedule(wage, months, effectiveMode, spouseMonths);
    var general = calcSchedule(wage, months, 'general', spouseMonths);
    var together = calcSchedule(wage, months, 'together', spouseMonths);
    var single = calcSchedule(wage, months, 'single', spouseMonths);

    var comparison = MODE_ORDER.map(function (key) {
      var s = key === 'general' ? general : (key === 'together' ? together : single);
      var note;
      if (key === 'general') {
        note = '기본 상한 250·200·160만 원';
      } else if (key === 'together') {
        if (!childWithin18) note = '생후 18개월 이내 자녀일 때 적용';
        else if (spouseMonths < 1) note = '배우자 육아휴직 사용 시 적용';
        else note = '특례 ' + s.commonMonths + '개월 적용 · 배우자 ' + spouseMonths + '개월 사용 기준';
      } else {
        note = '첫 3개월 상한 300만 원';
      }
      return {
        key: key,
        label: MODES[key].label,
        short: MODES[key].short,
        total: s.total,
        diff: s.total - general.total,
        note: note
      };
    });

    // Together hint: 배우자 미사용이면 6개월 사용을 가정했을 때의 참고 절감액
    var togetherRef = calcSchedule(wage, months, 'together', spouseMonths >= 1 ? spouseMonths : 6);
    var hintTogetherSaving = childWithin18 ? (togetherRef.total - general.total) : 0;
    var hintSingleSaving = single.total - general.total;

    return {
      has: true,
      mode: mode,
      effectiveMode: effectiveMode,
      wage: wage,
      months: months,
      spouseMonths: spouseMonths,
      childWithin18: childWithin18,
      togetherEligible: togetherEligible,
      commonMonths: primary.commonMonths,
      total: primary.total,
      avg: primary.avg,
      maxMonthly: primary.maxMonthly,
      replacementRate: primary.replacementRate,
      capMonths: primary.capMonths,
      floorMonths: primary.floorMonths,
      byPeriod: primary.byPeriod,
      schedule: primary.schedule,
      comparison: comparison,
      hintTogetherSaving: hintTogetherSaving,
      hintSingleSaving: hintSingleSaving,
      warnings: warnings
    };
  }

  // ---------- 상태 ----------
  var modeMode = 'general';

  function readState() {
    return {
      monthlyWageWon: num('monthlyWage') * W,
      months: Math.round(num('months')),
      mode: modeMode,
      spouseMonths: modeMode === 'together' ? Math.floor(num('spouseMonths')) : 0,
      childWithin18: modeMode === 'together' ? !!($('childWithin18') && $('childWithin18').checked) : true
    };
  }

  // ---------- 렌더링 ----------
  function $(id) { return document.getElementById(id); }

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

  function pct(v, digits) {
    return (v * 100).toFixed(digits === undefined ? 1 : digits) + '%';
  }

  function row(label, value, cls, valueCls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '">' + value + '</td></tr>';
  }

  function basisLabel(m) {
    if (m.basis === 'together') return '6+6 특례 100%';
    if (m.basis === 'general-80') return '통상임금 80%';
    if (m.rate === 1) return (m.basis === 'general' && modeMode === 'single' && m.month <= 3) ? '한부모 100%' : '통상임금 100%';
    return '통상임금 80%';
  }

  function render() {
    var st = readState();
    var r = compute(st);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');
    var refund = $('refundBox');

    if (!r.has) {
      mainAmount.textContent = '0원';
      mainSub.textContent = '월 통상임금과 육아휴직 기간을 입력하면 월별·총 예상 수령액이 바로 계산됩니다.';
      if (badge) badge.style.display = 'none';
      if (refund) refund.style.display = 'none';
      $('statAvg').textContent = '0원';
      $('statMax').textContent = '0원';
      $('statRate').textContent = '0%';
    } else {
      mainAmount.textContent = fmtWon(r.total);
      if (badge) {
        badge.style.display = 'inline-block';
        if (r.effectiveMode === 'together') {
          badge.className = 'res-badge cap';
          badge.textContent = '부모함께육아휴직제 · 특례 ' + r.commonMonths + '개월 적용 · ' + r.months + '개월';
        } else if (r.effectiveMode === 'single') {
          badge.className = 'res-badge cap';
          badge.textContent = '한부모 특례 · 첫 3개월 상한 300만 원 · ' + r.months + '개월';
        } else {
          badge.className = 'res-badge mid';
          badge.textContent = '일반 육아휴직 · ' + r.months + '개월';
        }
      }
      mainSub.innerHTML = esc('월 통상임금 ' + fmtWon(r.wage) + ' · 월평균 ' + fmtWon(r.avg) + ' · 첫 달 ' + fmtWon(r.schedule[0].amount)) +
        '<br>' + esc('세전 기준 · 육아휴직 급여는 비과세(소득세 0원)');

      $('statAvg').textContent = fmtWon(r.avg);
      $('statMax').textContent = fmtWon(r.maxMonthly);
      $('statRate').textContent = pct(r.replacementRate, 1);

      if (refund) {
        refund.style.display = 'block';
        if (r.effectiveMode === 'together') {
          refund.innerHTML = '일반 육아휴직 대비 <b>+' + esc(fmtWon(r.comparison[1].diff)) + '</b> 더 받음 · ' +
            esc('부모 공통 사용 ' + r.commonMonths + '개월까지 상향 상한 적용');
        } else if (r.effectiveMode === 'single') {
          refund.innerHTML = '일반 육아휴직 대비 <b>+' + esc(fmtWon(r.comparison[2].diff)) + '</b> 더 받음 · ' +
            esc('첫 3개월 상한 300만 원(일반 250만 원)');
        } else {
          var hints = [];
          if (r.hintTogetherSaving > 0) hints.push('부모함께(배우자 ' + (r.spouseMonths >= 1 ? r.spouseMonths : 6) + '개월 사용 시) <b>+' + esc(fmtWon(r.hintTogetherSaving)) + '</b>');
          if (r.hintSingleSaving > 0) hints.push('한부모 특례이면 <b>+' + esc(fmtWon(r.hintSingleSaving)) + '</b>');
          refund.innerHTML = hints.length
            ? '같은 조건에서 ' + hints.join(' · ') + ' 더 받을 수 있습니다.'
            : '일반 육아휴직 기준으로 계산했습니다.';
        }
      }
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      var modeLabel = MODES[r.effectiveMode].label;
      h += '<tr class="section-row"><td colspan="2">1. 입력 조건</td></tr>';
      h += row('월 통상임금 (세전)', fmtWon(r.wage));
      h += row('육아휴직 기간', esc(r.months + '개월'));
      h += row('적용 제도', esc(modeLabel));
      if (r.mode === 'together') {
        h += row('배우자 육아휴직 사용 기간', esc(r.spouseMonths + '개월'));
        h += row('자녀 생후 18개월 이내', r.childWithin18 ? '예' : '아니오');
        h += row('특례(6+6) 적용 개월', r.effectiveMode === 'together' ? esc(r.commonMonths + '개월 (부모 공통 사용 기간, 최대 6개월)') : '0개월 (일반 급여 적용)');
      }

      h += '<tr class="section-row"><td colspan="2">2. 구간별 예상 수령액</td></tr>';
      h += row('1~3개월 (' + r.byPeriod.p1.months + '개월)', fmtWon(r.byPeriod.p1.total));
      h += row('4~6개월 (' + r.byPeriod.p2.months + '개월)', fmtWon(r.byPeriod.p2.total));
      h += row('7개월 이후 (' + r.byPeriod.p3.months + '개월)', r.byPeriod.p3.months > 0 ? fmtWon(r.byPeriod.p3.total) : '<span class="zero">없음</span>');
      h += row('총 예상 수령액 (' + r.months + '개월)', fmtWon(r.total), 'total');
      h += row('월 평균 수령액', fmtWon(r.avg));
      h += row('최고 월 수령액', fmtWon(r.maxMonthly));
      h += row('상한 적용 개월 수', esc(r.capMonths + '개월'));
      h += row('하한 적용 개월 수 (월 70만 원)', esc(r.floorMonths + '개월'));
      h += row('통상임금 대체율', esc(pct(r.replacementRate, 1)) + ' <span style="font-weight:500;color:#5b6b7f">(' + esc(fmtWon(r.total) + ' ÷ ' + fmtWon(r.wage * r.months)) + ')</span>');

      h += '<tr class="section-row"><td colspan="2">3. 적용 기준 (고용보험법 시행령 제95조·제95조의3)</td></tr>';
      if (r.effectiveMode === 'together') {
        h += row('1~6개월 (부모 공통 사용 ' + r.commonMonths + '개월)', '통상임금 100% · 상한 ' + esc(r.schedule.slice(0, r.commonMonths).map(function (m) { return (m.cap / 10000) + '만'; }).join(' → ')) + ' 원 · 하한 70만 원');
        if (r.commonMonths < 6 && r.months > r.commonMonths) {
          h += row(r.commonMonths + 1 + '~6개월', '일반 상한 적용 (1~3개월 250만 원, 4~6개월 200만 원) · 통상임금 100%');
        }
      } else if (r.effectiveMode === 'single') {
        h += row('1~3개월', '통상임금 100% · 상한 300만 원 · 하한 70만 원');
        h += row('4~6개월', '통상임금 100% · 상한 200만 원 · 하한 70만 원');
      } else {
        h += row('1~3개월', '통상임금 100% · 상한 250만 원 · 하한 70만 원');
        h += row('4~6개월', '통상임금 100% · 상한 200만 원 · 하한 70만 원');
      }
      h += row('7개월 이후', '통상임금 80% · 상한 160만 원 · 하한 70만 원');
      h += row('지급 방식', '2025.1.1. 이후 사후지급금 폐지 — 매월 전액 지급 · 비과세');
    } else {
      h += '<tr><td colspan="2" class="zero">월 통상임금과 육아휴직 기간을 입력하면 상세 내역이 표시됩니다.</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    // 월별 예상 수령액 표
    var mh = '';
    if (r.has) {
      r.schedule.forEach(function (m) {
        var cls = m.special ? ' class="special"' : '';
        var appliedText, appliedCls;
        if (m.applied === 'cap') { appliedText = '상한 적용'; appliedCls = 'applied-cap'; }
        else if (m.applied === 'floor') { appliedText = '하한 적용'; appliedCls = 'applied-floor'; }
        else { appliedText = '해당 없음'; appliedCls = 'applied-raw'; }
        mh += '<tr' + cls + '>' +
          '<td>' + m.month + '개월차</td>' +
          '<td>' + esc(basisLabel(m)) + '</td>' +
          '<td class="num">' + esc(fmtWon(m.raw)) + '</td>' +
          '<td class="num">' + esc(fmtWon(m.cap)) + '</td>' +
          '<td class="num"><strong>' + esc(fmtWon(m.amount)) + '</strong></td>' +
          '<td class="' + appliedCls + '">' + appliedText + '</td>' +
          '</tr>';
      });
      mh += '<tr class="total-row">' +
        '<td colspan="4">총 예상 수령액 (' + r.months + '개월)</td>' +
        '<td class="num">' + esc(fmtWon(r.total)) + '</td>' +
        '<td>상한 ' + r.capMonths + ' · 하한 ' + r.floorMonths + '</td>' +
        '</tr>';
    } else {
      mh = '<tr><td colspan="6" class="zero">월 통상임금과 육아휴직 기간을 입력하면 월별 예상 수령액이 표시됩니다.</td></tr>';
    }
    $('monthlyBody').innerHTML = mh;

    // 3제도 비교표
    var ch = '';
    if (r.has) {
      r.comparison.forEach(function (c) {
        var cur = c.key === r.effectiveMode ? ' class="current"' : '';
        var diffText;
        if (c.key === 'general') diffText = '—';
        else if (c.diff > 0) diffText = '+' + fmtWon(c.diff);
        else if (c.diff === 0) diffText = '동일';
        else diffText = fmtWon(c.diff);
        ch += '<tr' + cur + '>' +
          '<td>' + esc(c.label) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.total)) + '</td>' +
          '<td class="num save">' + esc(diffText) + '</td>' +
          '<td>' + esc(c.note) + '</td>' +
          '</tr>';
      });
      $('compareNote').textContent = '같은 통상임금(' + fmtWon(r.wage) + ')·' + r.months + '개월 기준 · 부모함께는 배우자 ' +
        r.spouseMonths + '개월 사용·생후 18개월 이내 자녀 조건을 적용했습니다 · 금액은 세전(비과세)입니다.';
    } else {
      ch = '<tr><td colspan="4" class="zero">월 통상임금과 육아휴직 기간을 입력하면 세 제도의 총액을 비교해 드립니다.</td></tr>';
      $('compareNote').textContent = '';
    }
    $('compareBody').innerHTML = ch;

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 입력 방식 ----------
  var MODE_HINTS = {
    general: '일반 육아휴직 급여: 1~3개월 통상임금 100%(상한 250만 원), 4~6개월 100%(상한 200만 원), 7개월 이후 80%(상한 160만 원), 하한 70만 원.',
    together: '부모함께육아휴직제(구 6+6): 자녀 생후 18개월 이내이고 부모가 모두 육아휴직을 쓰면 공통 사용 기간(최대 6개월)의 상한이 250→250→300→350→400→450만 원으로 올라갑니다.',
    single: '한부모 특례: 「한부모가족지원법」 제4조제1호의 모 또는 부에 해당하면 첫 3개월 상한이 250만 원에서 300만 원으로 올라갑니다.'
  };

  function applyModeUI() {
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-mode') === modeMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('modeHint')) $('modeHint').textContent = MODE_HINTS[modeMode];
    var tf = $('togetherFields');
    if (tf) {
      if (modeMode === 'together') tf.removeAttribute('hidden');
      else tf.setAttribute('hidden', '');
    }
  }

  function setMode(newMode) {
    if (!MODES[newMode]) return;
    modeMode = newMode;
    applyModeUI();
    render();
  }

  // ---------- 예시 / 초기화 ----------
  var EXAMPLE = { wage: 350, months: 12, mode: 'general', spouseMonths: 6, childWithin18: true };

  function applyValues(v) {
    modeMode = v.mode;
    $('monthlyWage').value = v.wage;
    $('months').value = v.months;
    $('spouseMonths').value = v.spouseMonths;
    if ($('childWithin18')) $('childWithin18').checked = !!v.childWithin18;
    applyModeUI();
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });
    document.querySelectorAll('.wage-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('monthlyWage').value = b.getAttribute('data-wage');
        render();
      });
    });
    document.querySelectorAll('.months-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('months').value = b.getAttribute('data-months');
        render();
      });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      $('monthlyWage').value = '';
      $('months').value = '';
      $('spouseMonths').value = '';
      if ($('childWithin18')) $('childWithin18').checked = true;
      setMode('general');
      render();
    });

    // 부모함께육아휴직제 선택 시 배우자 기본값(6개월) 채움
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-mode') === 'together' && $('spouseMonths') && !$('spouseMonths').value) {
          $('spouseMonths').value = 6;
          render();
        }
      });
    });

    applyModeUI();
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
      calcSchedule: calcSchedule,
      ruleForMonth: ruleForMonth,
      MODES: MODES,
      MODE_ORDER: MODE_ORDER,
      CONSTS: {
        FLOOR: FLOOR,
        MAX_MONTHS: MAX_MONTHS,
        TOGETHER_CAPS: TOGETHER_CAPS,
        GENERAL_CAPS_1_3: GENERAL_CAPS_1_3,
        GENERAL_CAPS_4_6: GENERAL_CAPS_4_6,
        GENERAL_CAP_7: GENERAL_CAP_7,
        SINGLE_CAP_1_3: SINGLE_CAP_1_3
      }
    };
  }
})();
