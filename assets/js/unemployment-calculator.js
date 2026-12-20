/* 2026 실업급여(구직급여) 계산기 (한국어 웹앱, 브라우저 전용)
 * 근거:
 *  - 고용보험법 제45조(기초일액)·제46조(구직급여일액, 평균임금의 60%, 최저임금의 80% 하한)·제50조 및 별표 1(소정급여일수)
 *  - 고용보험법 시행령 제68조(기초일액 상한) — 2026.1.1. 이후 이직자: 상한 68,100원(기초일액 113,500원 × 60%)
 *  - 2026년 적용 최저임금 고시(고용노동부고시 제2025-47호): 시간급 10,320원 → 1일 하한 66,048원(8시간, 10,320원 × 8시간 × 80%)
 *  - 2025년 이직자(종전 기준): 상한 66,000원(기초일액 110,000원 × 60%), 하한 64,192원(2025년 최저시급 10,030원 × 8시간 × 80%)
 *  - 고용노동부 고객상담센터 1350 안내(2026-01-28)
 * 2026년 기준의 간이 추정치입니다. 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // 이직일 기준별 상한·하한 규칙
  var RULES = {
    '2026': {
      cap: 68100,
      capBase: 113500,
      hourlyFloor: 8256, // 10,320원 × 80%
      minWage: 10320,
      label: '2026년 1월 1일 이후 이직',
      shortLabel: '2026년 기준'
    },
    '2025': {
      cap: 66000,
      capBase: 110000,
      hourlyFloor: 8024, // 10,030원 × 80%
      minWage: 10030,
      label: '2025년 이직(종전 기준)',
      shortLabel: '2025년 기준'
    }
  };

  // 소정급여일수: [1년 미만, 1~3년, 3~5년, 5~10년, 10년 이상]
  var DAYS_TABLE = {
    under50: [120, 150, 180, 210, 240],
    over50: [120, 180, 210, 240, 270]
  };
  var CAREER_LABELS = ['1년 미만', '1년 이상~3년 미만', '3년 이상~5년 미만', '5년 이상~10년 미만', '10년 이상'];
  var AGE_LABELS = { under50: '50세 미만', over50: '50세 이상 또는 장애인' };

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

  function hoursLabel(hours) {
    return hours >= 8 ? '8시간' : (hours <= 4 ? '4시간 이하(4시간 기준)' : hours + '시간');
  }

  // ---------- 계산 ----------
  // st: { ref: '2026'|'2025', mode: 'monthly'|'daily', amountWon: number, hours: 8|7|6|5|4, age: 'under50'|'over50', career: 0~4 }
  function compute(st) {
    var warnings = [];
    var rules = RULES[st.ref] || RULES['2026'];
    var age = st.age === 'over50' ? 'over50' : 'under50';
    var careerIdx = Math.max(0, Math.min(4, Math.floor(st.career || 0)));
    var hours = [8, 7, 6, 5, 4].indexOf(st.hours) >= 0 ? st.hours : 8;
    var effHours = hours < 4 ? 4 : hours;
    var days = DAYS_TABLE[age][careerIdx];
    var floorAmt = Math.min(rules.cap, Math.round(rules.hourlyFloor * effHours));

    var amountWon = Math.max(0, st.amountWon || 0);
    var monthlyWage = st.mode === 'monthly' ? amountWon : amountWon * 30;
    var dailyBaseRaw = st.mode === 'monthly' ? amountWon / 30 : amountWon;
    var dailyBase = Math.round(dailyBaseRaw);
    var sixty = floorWon(dailyBaseRaw * 0.6);

    var payout = 0;
    var applied = 'none';
    if (amountWon > 0) {
      if (sixty > rules.cap) {
        payout = rules.cap;
        applied = 'cap';
      } else if (sixty < floorAmt) {
        payout = floorAmt;
        applied = 'floor';
      } else {
        payout = sixty;
        applied = 'mid';
      }
      if (applied === 'cap') {
        warnings.push('기초일액의 60%(' + fmtWon(sixty) + ')가 1일 상한액 ' + fmtWon(rules.cap) +
          '을 넘어 상한액을 적용했습니다.');
      } else if (applied === 'floor') {
        warnings.push('기초일액의 60%(' + fmtWon(sixty) + ')가 1일 하한액 ' + fmtWon(floorAmt) +
          '보다 낮아 하한액을 적용했습니다.');
      }
    }

    var monthlyAmount = payout * 30;
    var totalAmount = payout * days;

    return {
      ref: st.ref || '2026',
      rules: rules,
      mode: st.mode,
      amountWon: amountWon,
      monthlyWage: monthlyWage,
      dailyBase: dailyBase,
      sixty: sixty,
      cap: rules.cap,
      floorAmt: floorAmt,
      effectiveHours: effHours,
      hours: hours,
      age: age,
      ageLabel: AGE_LABELS[age],
      careerIdx: careerIdx,
      careerLabel: CAREER_LABELS[careerIdx],
      days: days,
      payout: payout,
      applied: applied,
      monthlyAmount: monthlyAmount,
      totalAmount: totalAmount,
      waitDays: 7,
      claimMonths: 12,
      warnings: warnings
    };
  }

  // ---------- 상태 읽기 ----------
  var refYear = '2026';
  var wageMode = 'monthly';
  var workHours = 8;

  function readState() {
    var raw = num('wage');
    return {
      ref: refYear,
      mode: wageMode,
      amountWon: wageMode === 'monthly' ? raw * W : raw,
      hours: workHours,
      age: $('age') ? $('age').value : 'under50',
      career: $('career') ? parseInt($('career').value, 10) || 0 : 0
    };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls, valueCls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '">' + value + '</td></tr>';
  }

  function appliedBadge(r) {
    if (r.applied === 'cap') return { cls: 'cap', text: '상한액 적용' };
    if (r.applied === 'floor') return { cls: 'floor', text: '하한액 적용' };
    if (r.applied === 'mid') return { cls: 'mid', text: '기초일액 60% 적용' };
    return null;
  }

  function render() {
    var st = readState();
    var r = compute(st);
    var has = r.amountWon > 0;

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');

    if (!has) {
      mainAmount.textContent = '0원';
      mainSub.textContent = '최근 3개월 평균 월급을 입력하면 예상 1일 구직급여액이 바로 계산됩니다.';
      if (badge) badge.style.display = 'none';
    } else {
      var b = appliedBadge(r);
      mainAmount.textContent = fmtWon(r.payout);
      if (badge && b) {
        badge.style.display = 'inline-block';
        badge.className = 'res-badge ' + b.cls;
        badge.textContent = b.text;
      }
      var resultText;
      if (r.applied === 'cap') resultText = '상한액 ' + fmtWon(r.cap) + ' 적용';
      else if (r.applied === 'floor') resultText = '하한액 ' + fmtWon(r.floorAmt) + ' 적용';
      else resultText = '60% 그대로 적용';
      var basisText = r.mode === 'monthly'
        ? '1일 기초일액 ' + fmtWon(r.dailyBase) + ' (월급 ÷ 30일) × 60% = ' + fmtWon(r.sixty)
        : '1일 기초일액 ' + fmtWon(r.dailyBase) + ' × 60% = ' + fmtWon(r.sixty);
      mainSub.innerHTML = esc(basisText) + ' → ' + esc(resultText) +
        '<br>' + esc(r.rules.label + ' · 상한 ' + fmtWon(r.cap) + ' · 하한 ' + fmtWon(r.floorAmt) + ' (' + hoursLabel(r.hours) + ')');
    }

    $('statMonthly').textContent = has ? fmtWon(r.monthlyAmount) : '0원';
    $('statTotal').textContent = has ? fmtWon(r.totalAmount) : '0원';
    $('statDays').textContent = r.days + '일';

    var h = '';
    if (has) {
      var appliedText = r.applied === 'cap' ? '상한액 적용'
        : (r.applied === 'floor' ? '하한액 적용 (소정근로시간 ' + r.effectiveHours + '시간 기준)' : '60% 그대로 적용');

      h += '<tr class="section-row"><td colspan="2">1일 구직급여액 (' + esc(r.rules.label) + ')</td></tr>';
      h += row('1일 기초일액' + (r.mode === 'monthly' ? ' (평균 월급 ÷ 30일)' : ' (직접 입력)'), fmtWon(r.dailyBase));
      h += row('기초일액 × 60%', fmtWon(r.sixty));
      h += row('적용 한도', '상한 ' + fmtWon(r.cap) + ' · 하한 ' + fmtWon(r.floorAmt));
      h += row('적용 결과', esc(appliedText), '');
      h += row('예상 1일 구직급여액', fmtWon(r.payout), 'total');

      h += '<tr class="section-row"><td colspan="2">받는 기간 · 예상 수령액</td></tr>';
      h += row('소정급여일수 (' + esc(r.ageLabel) + ' · ' + esc(r.careerLabel) + ')', r.days + '일');
      h += row('예상 월 수령액 (30일 환산)', fmtWon(r.monthlyAmount));
      h += row('총 예상 수령액 (' + r.days + '일)', fmtWon(r.totalAmount), 'total');
      h += row('대기기간 (실업신고일부터)', r.waitDays + '일 · 지급 대상 아님');

      h += '<tr class="section-row"><td colspan="2">기간 안내</td></tr>';
      h += row('수급기한', '이직일 다음 날부터 ' + r.claimMonths + '개월');
      h += row('평균 월급 환산 (참고)', fmtWon(r.monthlyWage));
    } else {
      h += '<tr><td colspan="2" class="zero">급여를 입력하면 상세 내역이 표시됩니다.</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 이직일 기준 (2026 / 2025) ----------
  function setRef(newRef, convert) {
    if (!RULES[newRef]) return;
    refYear = newRef;
    document.querySelectorAll('.ref-btn').forEach(function (b) {
      var on = b.getAttribute('data-ref') === refYear;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var note = $('refNote');
    if (note) {
      var r = RULES[refYear];
      note.textContent = r.label + ' · 1일 상한 ' + fmtWon(r.cap) + '(기초일액 ' + fmtWon(r.capBase) + ' × 60%) · 1일 하한(8시간) ' +
        fmtWon(r.hourlyFloor * 8) + '(최저시급 ' + fmtWon(r.minWage) + ' × 8시간 × 80%)';
    }
    render();
  }

  // ---------- 급여 입력 방식 (월급 / 1일 평균임금) ----------
  function setWageMode(newMode, convert) {
    if (newMode !== 'monthly' && newMode !== 'daily') return;
    var el = $('wage');
    var cur = parseFloat(String(el.value).replace(/,/g, ''));
    if (convert && isFinite(cur) && cur > 0 && newMode !== wageMode) {
      if (newMode === 'daily') {
        el.value = String(Math.round(cur * W / 30));
      } else {
        el.value = String(Math.round((cur * 30 / W) * 10) / 10);
      }
    }
    wageMode = newMode;
    document.querySelectorAll('.wage-mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-mode') === wageMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var labelEl = $('wageLabel');
    var unitEl = $('wageUnit');
    var hintEl = $('wageHint');
    if (labelEl) labelEl.textContent = wageMode === 'monthly' ? '최근 3개월 평균 월급 (세전)' : '1일 평균임금 (기초일액, 세전)';
    if (unitEl) unitEl.textContent = wageMode === 'monthly' ? '만원' : '원';
    if (hintEl) {
      hintEl.textContent = wageMode === 'monthly'
        ? '최근 3개월 월급을 평균한 세전 금액. 월급 350만 원이면 350을 입력하세요. 1일 기초일액 = 월급 ÷ 30일.'
        : '퇴직 전 3개월 평균임금을 1일 기준으로 계산한 금액(원). 예: 110,000원이면 110000. 모르면 월급 입력으로 두세요.';
    }
    el.setAttribute('placeholder', wageMode === 'monthly' ? '예: 350' : '예: 110000');
    el.setAttribute('step', wageMode === 'monthly' ? '1' : '100');
    render();
  }

  // ---------- 소정근로시간 (하한액 비례) ----------
  function setHours(newHours, silent) {
    var h = parseInt(newHours, 10);
    if ([8, 7, 6, 5, 4].indexOf(h) < 0) h = 8;
    workHours = h;
    document.querySelectorAll('.hours-btn').forEach(function (b) {
      var on = parseInt(b.getAttribute('data-hours'), 10) === workHours;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (!silent) render();
  }

  // ---------- 초기화 / 예시 ----------
  var EXAMPLE = { ref: '2026', mode: 'monthly', wage: 350, hours: 8, age: 'under50', career: 2 };

  function applyValues(v) {
    $('wage').value = '';
    $('age').value = v.age;
    $('career').value = String(v.career);
    setRef(v.ref, false);
    setWageMode(v.mode, false);
    setHours(v.hours, true);
    $('wage').value = v.wage;
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.ref-btn').forEach(function (b) {
      b.addEventListener('click', function () { setRef(b.getAttribute('data-ref'), true); });
    });
    document.querySelectorAll('.wage-mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setWageMode(b.getAttribute('data-mode'), true); });
    });
    document.querySelectorAll('.hours-btn').forEach(function (b) {
      b.addEventListener('click', function () { setHours(b.getAttribute('data-hours'), false); });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      $('wage').value = '';
      $('age').value = 'under50';
      $('career').value = '0';
      setRef('2026', false);
      setWageMode('monthly', false);
      setHours(8, true);
      render();
    });

    setRef('2026', false);
    setWageMode('monthly', false);
    setHours(8, true);
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      compute: compute,
      RULES: RULES,
      DAYS_TABLE: DAYS_TABLE,
      CAREER_LABELS: CAREER_LABELS
    };
  }
})();
