/* 2026~2027 자동차세 & 연납 할인 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-23, 지방세법·지방세법 시행령·지방세기본법·국고금 관리법):
 *  - 비영업용 승용자동차 cc당 세율(지방세법 제127조 제1항 제1호):
 *      1,000cc 이하 80원 / 1,600cc 이하 140원 / 1,600cc 초과 200원
 *  - 그 밖의 승용자동차(시행령 제123조 제2호: 전기·태양열·알코올 이용): 비영업용 연 100,000원 정액
 *      — 수소전기차도 전기로 움직이는 승용차로 보아 같은 정액 적용(지자체 고지서로 확인)
 *  - 차령 경감(제127조 제1항 제2호): 차령 3년 이상 각 기분세액 = A/2 − (A/2 × 5/100)(n − 2)
 *      (A = 경감 전 연세액, n = 차령, 2 ≤ n ≤ 12; 12년 초과는 12년으로 봄)
 *      → 경감률 0%(차령 2년 이하) / 5% × (n − 2) (3~12년) / 최대 50%(12년 이상)
 *      제2호는 제1호(배기량 기준) 차량만 대상 → 전기·수소차(제3호)는 차령 경감 없음
 *  - 차령 계산(시행령 제122조 제2항): 기산일 1~6월 → 과세연도 − 기산연도 + 1,
 *      7~12월 → 제1기분 과세연도 − 기산연도, 제2기분 과세연도 − 기산연도 + 1
 *      (차령기산일: 자동차관리법 시행령 제3조 — 제작연도에 등록 시 최초 신규등록일)
 *  - 지방교육세(제150조 제7호·제151조 제1항 제7호): 납부할 자동차세액의 30% (비영업용 승용차)
 *  - 연납 공제(제128조 제3항·시행령 제125조 제6항 이자율 5%):
 *      1월·3월: 연세액 × (납부기한 다음 날 ~ 12/31 일수 ÷ 365) × 5% → 1월 334일(약 4.57%)·3월 275일(약 3.77%)
 *      6월: 제2기분 세액 × 5% (연세액의 약 2.5%)
 *      9월: 제2기분 세액 × (92일 ÷ 184) × 5% (연세액의 약 1.25%)
 *      — 2026·2027년 모두 평년 365일. 2027년 1월 31일은 일요일 → 지방세기본법 제24조로 기한 2월 1일(월).
 *        지자체 연납 안내는 1월 31일 다음 날(2/1)부터 12/31까지 334일 기준(약 4.57%).
 *        기한 이월(2/1)을 글자 그대로 적용한 333일(약 4.56%) 해석 여지가 있어 하루치 차이(연세액 40만 원당 약 55원) 안내
 *  - 연세액(자동차세 본세) 10만 원 이하(제128조 제4항): 1기분 부과 시 전액 부과, 제2기분 세액 × 5% 공제
 *      → 6월 일괄 고지, 9월 연납 대상 아님
 *  - 끝수: 지방세기본법 제59조 → 국고금 관리법 제47조 제1항에 따라 10원 미만 절사
 *      — 기분세액·납부 자동차세·지방교육세를 각각 10원 미만 절사(공제 산식값은 원 단위까지 계산 후 납부액에서 절사)
 *  - 지자체 조례 가산(표준세율 50% 범위)·감면(장애인·국가유공자·다자녀 등)·신규등록/이전/말소 일할계산은 미반영
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var EV_ANNUAL_BASE = 100000;       // 전기·수소 등 그 밖의 승용차 비영업용 정액 본세
  var EDU_RATE_PCT = 30;             // 지방교육세 = 자동차세액의 30%
  var INTEREST_PCT = 5;              // 지방세법 시행령 제125조 제6항 이자율 5%
  var DAYS_IN_YEAR = 365;            // 2026·2027년 모두 평년
  var JAN_DAYS = 334;                // 2/1 ~ 12/31 (1월 31일 다음 날부터)
  var MAR_DAYS = 275;                // 4/1 ~ 12/31 (3월 31일 다음 날부터)
  var SEP_DAYS = 92;                 // 10/1 ~ 12/31 (9월 30일 다음 날부터)
  var SEP_DEN = 184;                 // 제2기분 기간 7/1 ~ 12/31
  var SMALL_THRESHOLD = 100000;      // 연세액(자동차세 본세) 10만 원 이하 → 제128조 제4항
  var TIMING_KEYS = ['jan', 'mar', 'jun', 'sep', 'none'];
  var CC_TABLE = [
    { label: '998cc 경차', cc: 998 },
    { label: '1,598cc 준중형', cc: 1598 },
    { label: '1,998cc 중형', cc: 1998 },
    { label: '2,497cc 대형', cc: 2497 },
    { label: '2,999cc', cc: 2999 },
    { label: '3,470cc', cc: 3470 },
    { label: '전기·수소차', ev: true }
  ];
  var TIMING_INFO = {
    jan: { name: '1월 연납', formula: '연세액 × 334/365 × 5%' },
    mar: { name: '3월 연납', formula: '연세액 × 275/365 × 5%' },
    jun: { name: '6월 연납', formula: '제2기분 × 5%' },
    sep: { name: '9월 연납', formula: '제2기분 × 92/184 × 5%' },
    none: { name: '미신청 (정기분 6·12월)', formula: '공제 없음' }
  };

  // ---------- 유틸 ----------
  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtWon2(v) {
    v = Math.round((v || 0) * 100) / 100;
    if (Math.abs(v - Math.round(v)) < 1e-9) return fmtWon(v);
    var parts = v.toFixed(2).split('.');
    return Number(parts[0]).toLocaleString('ko-KR') + '.' + parts[1] + '원';
  }

  function fmtPct2(v) {
    return (Math.round((v || 0) * 100) / 100).toFixed(2) + '%';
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

  // 양의 정수 분수 num/den을 10원 미만 절사: floor(num / den / 10) × 10
  function trunc10(num, den) {
    if (!(den > 0) || !(num > 0)) return 0;
    return Math.floor(num / (den * 10)) * 10;
  }

  function normalizeYear(y) { return Number(y) === 2026 ? 2026 : 2027; }
  function normalizeKind(k) { return k === 'ev' ? 'ev' : 'ice'; }
  function normalizeHalf(h) { return h === 'second' ? 'second' : 'first'; }
  function normalizeTiming(t) { return TIMING_KEYS.indexOf(t) >= 0 ? t : 'jan'; }

  function rateForCc(cc) {
    if (cc <= 1000) return 80;
    if (cc <= 1600) return 140;
    return 200;
  }

  function reductionPctFor(n) {
    if (n < 3) return 0;
    return 5 * (Math.min(n, 12) - 2);   // 3년 5% ~ 12년 이상 50%
  }

  // ---------- 핵심 계산 (순수 함수) ----------
  function coreCarTax(o) {
    o = o || {};
    var kind = normalizeKind(o.kind);
    var isEv = kind === 'ev';
    var cc = Math.max(0, Math.round(Number(o.cc) || 0));
    var regYear = Math.max(0, Math.round(Number(o.regYear) || 0));
    var regHalf = normalizeHalf(o.regHalf);
    var taxYear = normalizeYear(o.taxYear);
    var timing = normalizeTiming(o.timing);

    var rate = isEv ? 0 : rateForCc(cc);
    var baseAnnual = isEv ? EV_ANNUAL_BASE : cc * rate;   // 경감 전 연세액(본세)

    var n1 = 0, n2 = 0;
    if (!isEv) {
      if (regHalf === 'second') {
        n1 = taxYear - regYear;       // 7~12월 등록: 제1기분 차령
        n2 = taxYear - regYear + 1;   // 7~12월 등록: 제2기분 차령
      } else {
        n1 = n2 = taxYear - regYear + 1;
      }
      n1 = Math.max(1, n1);
      n2 = Math.max(1, n2);
    }
    var r1 = isEv ? 0 : reductionPctFor(n1);
    var r2 = isEv ? 0 : reductionPctFor(n2);

    var has = (isEv || cc > 0) && regYear > 0 && regYear <= taxYear;

    var base1 = 0, base2 = 0, edu1 = 0, edu2 = 0;
    if (has) {
      if (isEv) {
        base1 = base2 = EV_ANNUAL_BASE / 2;   // 50,000원씩
      } else {
        // 기분세액 = A/2 × (1 − r/100) = A × (100 − r) / 200 → 10원 미만 절사
        base1 = trunc10(baseAnnual * (100 - r1), 200);
        base2 = trunc10(baseAnnual * (100 - r2), 200);
      }
      edu1 = trunc10(base1 * EDU_RATE_PCT, 100);
      edu2 = trunc10(base2 * EDU_RATE_PCT, 100);
    }

    var annualTax = base1 + base2;          // 연세액(본세, 경감 후)
    var annualEdu = edu1 + edu2;            // 연간 지방교육세
    var annualTotal = annualTax + annualEdu;
    var small = has && annualTax <= SMALL_THRESHOLD;

    // 시기별 1차 계산 (10만 원 이하 보정 전)
    function rawTiming(key) {
      var out = {
        key: key, formula: TIMING_INFO[key].formula,
        deduction: 0, paidTax: 0, paidEdu: 0, total: 0, savings: 0, discountPct: 0,
        applicable: true, note: ''
      };
      if (!has) return out;
      if (key === 'none') {
        out.paidTax = annualTax;
        out.paidEdu = annualEdu;
        out.total = annualTotal;
        return out;
      }
      if (key === 'jan' || key === 'mar') {
        var days = key === 'jan' ? JAN_DAYS : MAR_DAYS;
        var den = DAYS_IN_YEAR * 100;
        var dedNum = annualTax * days * INTEREST_PCT;
        out.deduction = Math.floor((dedNum / den) * 100 + 0.5) / 100;
        out.paidTax = trunc10(annualTax * (den - days * INTEREST_PCT), den);
        out.paidEdu = trunc10(out.paidTax * EDU_RATE_PCT, 100);
        out.total = out.paidTax + out.paidEdu;
      } else if (key === 'jun') {
        out.deduction = Math.floor((base2 * INTEREST_PCT / 100) * 100 + 0.5) / 100;
        var paid2 = trunc10(base2 * (100 - INTEREST_PCT), 100);
        var edu2p = trunc10(paid2 * EDU_RATE_PCT, 100);
        out.paidTax = base1 + paid2;
        out.paidEdu = edu1 + edu2p;
        out.total = out.paidTax + out.paidEdu;
      } else if (key === 'sep') {
        var sden = SEP_DEN * 100;
        var sded = base2 * SEP_DAYS * INTEREST_PCT;
        out.deduction = Math.floor((sded / sden) * 100 + 0.5) / 100;
        var paid2s = trunc10(base2 * (sden - SEP_DAYS * INTEREST_PCT), sden);
        var edu2s = trunc10(paid2s * EDU_RATE_PCT, 100);
        out.paidTax = base1 + paid2s;
        out.paidEdu = edu1 + edu2s;
        out.total = out.paidTax + out.paidEdu;
      }
      out.savings = annualTotal - out.total;
      out.discountPct = annualTotal > 0 ? Math.round(out.savings / annualTotal * 10000) / 100 : 0;
      return out;
    }

    var timings = {};
    for (var i = 0; i < TIMING_KEYS.length; i++) {
      timings[TIMING_KEYS[i]] = rawTiming(TIMING_KEYS[i]);
    }

    // 연세액(본세) 10만 원 이하: 제128조 제4항 — 6월 일괄 고지(제2기분 × 5% 자동 공제)
    if (has && small) {
      var j = timings.jun;
      timings.jun.note = '연세액 10만 원 이하 — 6월 일괄 고지(제2기분 5% 공제)';
      timings.sep.paidTax = j.paidTax;
      timings.sep.paidEdu = j.paidEdu;
      timings.sep.total = j.total;
      timings.sep.savings = j.savings;
      timings.sep.discountPct = j.discountPct;
      timings.sep.applicable = false;
      timings.sep.note = '연세액 10만 원 이하 — 6월 일괄 고지(9월 연납 대상 아님)';
      timings.none.paidTax = j.paidTax;
      timings.none.paidEdu = j.paidEdu;
      timings.none.total = j.total;
      timings.none.savings = j.savings;
      timings.none.discountPct = j.discountPct;
      timings.none.note = '연세액 10만 원 이하 — 6월 일괄 고지(제2기분 5% 자동 공제)';
    }

    return {
      kind: kind, isEv: isEv, cc: cc, regYear: regYear, regHalf: regHalf,
      taxYear: taxYear, timing: timing,
      rate: rate, baseAnnual: baseAnnual,
      n1: n1, n2: n2, r1: r1, r2: r2,
      has: has,
      base1: base1, base2: base2, edu1: edu1, edu2: edu2,
      annualTax: annualTax, annualEdu: annualEdu, annualTotal: annualTotal,
      small: small,
      timings: timings
    };
  }

  function computeCarTax(st) {
    var r = coreCarTax(st);
    var warnings = [];
    var codes = [];
    function warn(code, text) { codes.push(code); warnings.push(text); }

    if (r.regYear > 0 && r.regYear > r.taxYear) {
      warn('reg_after', '최초 등록 연도가 과세연도보다 늦습니다. 과세연도 이전에 등록한 차량만 계산할 수 있습니다.');
    }
    if (r.has) {
      if (r.taxYear === 2026) {
        warn('tax_year_2026', '2026년은 이미 지난 과세연도입니다. 2026년 고지서 확인·비교용으로만 사용하세요. 다가오는 2027년 1월 연납은 과세연도를 2027년으로 선택하세요.');
      }
      if (r.regYear === r.taxYear) {
        warn('first_year', '과세연도에 최초 등록한 차량은 신규등록일 이후 기간만 일할 계산되어 고지됩니다. 이 계산기는 1년치 연세액을 기준으로 한 예상치입니다.');
      }
      if (r.isEv) {
        warn('ev_no_reduction', '전기·수소차는 배기량이 없어 자동차세 본세 연 10만 원 + 지방교육세 3만 원(연 13만 원) 정액이며, 차령 경감(매년 5%·최대 50%)은 적용되지 않습니다(지방세법 제127조 제1항 제3호·시행령 제123조 제2호).');
      } else {
        if (r.cc > 0 && r.cc < 600) {
          warn('cc_low', '배기량이 600cc 미만입니다. 자동차등록증의 총배기량을 입력했는지 확인하세요(경차 최대 1,000cc).');
        }
        if (r.cc > 10000) {
          warn('cc_high', '배기량이 10,000cc를 넘습니다. 자동차등록증의 총배기량(cc)을 입력했는지 확인하세요.');
        }
        if (r.n1 >= 12 || r.n2 >= 12) {
          warn('cap_50', '차령이 12년 이상이 되어 경감률이 최대 50%로 고정됩니다(지방세법 제127조 제1항 제2호).');
        }
        if (r.regHalf === 'second' && (r.n1 !== r.n2)) {
          warn('half_diff', '하반기(7~12월) 등록 차량은 제1기분 차령 ' + r.n1 + '년(' + r.r1 + '%)과 제2기분 차령 ' + r.n2 + '년(' + r.r2 + '%)이 달라 기분별 세액이 다릅니다(시행령 제122조 제2항).');
        }
      }
      if (r.small) {
        warn('small_100k', '연세액(자동차세 본세)이 ' + fmtWon(r.annualTax) + '으로 10만 원 이하입니다. 지방세법 제128조 제4항에 따라 6월에 1년분이 일괄 고지되고 제2기분 세액의 5%가 자동 공제됩니다. 1월·3월 연납은 가능하지만 6월·9월 연납은 대상이 아닙니다.');
        if (r.timing === 'sep') {
          warn('sep_not_applicable', '연세액 10만 원 이하 차량은 6월에 일괄 고지되어 9월 연납 대상이 아닙니다. 6월 일괄 고지 금액은 ' + fmtWon(r.timings.jun.total) + '입니다.');
        }
        if (r.timing === 'none') {
          warn('none_small', '연납을 신청하지 않아도 6월 일괄 고지에 제2기분 5% 공제가 자동 적용됩니다. 6월 일괄 고지 금액은 ' + fmtWon(r.timings.jun.total) + '입니다.');
        }
      }
    }

    var selected = r.timings[r.timing];
    r.savings = selected.savings;
    r.effectiveDiscountPct = selected.discountPct;

    // 비교표 (1·3·6·9월 연납 vs 정기분)
    var scenarios = [];
    for (var i = 0; i < TIMING_KEYS.length; i++) {
      var k = TIMING_KEYS[i];
      var t = r.timings[k];
      var name = TIMING_INFO[k].name;
      var formula = TIMING_INFO[k].formula;
      if (k === 'none' && r.small) {
        name = '미신청 (6월 일괄 고지)';
        formula = '제2기분 × 5% (제128조 제4항 자동)';
      } else if (k === 'jun' && r.small) {
        name = '6월 일괄 고지';
      } else if (k === 'sep' && r.small) {
        formula = '제2기분 × 92/184 × 5% (대상 아님)';
      }
      scenarios.push({
        key: k, name: name, formula: formula,
        total: t.total, savings: t.savings, discountPct: t.discountPct,
        active: r.has && k === r.timing,
        applicable: t.applicable,
        note: t.note
      });
    }

    // 배기량별 비교표 (현재 과세연도·최초 등록 연도·등록 시기 기준, 1월 연납)
    var ccTable = [];
    for (var c = 0; c < CC_TABLE.length; c++) {
      var row = CC_TABLE[c];
      var s = coreCarTax({
        kind: row.ev ? 'ev' : 'ice',
        cc: row.ev ? 0 : row.cc,
        regYear: r.regYear,
        regHalf: r.regHalf,
        taxYear: r.taxYear,
        timing: 'jan'
      });
      ccTable.push({
        label: row.label,
        cc: row.ev ? 0 : row.cc,
        ev: !!row.ev,
        r1: s.r1, r2: s.r2,
        annualTax: s.annualTax, annualEdu: s.annualEdu, annualTotal: s.annualTotal,
        janTotal: s.timings.jan.total, janSavings: s.timings.jan.savings,
        active: r.has && (row.ev ? r.isEv : (!r.isEv && r.cc === row.cc))
      });
    }

    r.warnings = warnings;
    r.warningCodes = codes;
    r.selected = selected;
    r.scenarios = scenarios;
    r.ccTable = ccTable;
    return r;
  }

  // ---------- 화면 상태 ----------
  var state = { kind: 'ice', regHalf: 'first', taxYear: 2027, timing: 'jan' };

  function readState() {
    return {
      kind: state.kind,
      cc: num('cc'),
      regYear: Math.round(num('regYear')),
      regHalf: state.regHalf,
      taxYear: state.taxYear,
      timing: state.timing
    };
  }

  function syncButtons() {
    document.querySelectorAll('.kind-btn').forEach(function (b) {
      var on = b.getAttribute('data-kind') === state.kind;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.half-btn').forEach(function (b) {
      var on = b.getAttribute('data-half') === state.regHalf;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.taxyear-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-year')) === state.taxYear;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.timing-btn').forEach(function (b) {
      var on = b.getAttribute('data-timing') === state.timing;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('ccField')) $('ccField').hidden = state.kind === 'ev';
    if ($('evNote')) $('evNote').hidden = state.kind !== 'ev';
  }

  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function reductionText(r) {
    if (r.isEv) return '0% (전기·수소차)';
    if (r.r1 === r.r2) return r.r1 + '% (차령 ' + r.n1 + '년)';
    return '1기분 ' + r.r1 + '%(차령 ' + r.n1 + '년) · 2기분 ' + r.r2 + '%(차령 ' + r.n2 + '년)';
  }

  function timingLabel(r, key) {
    if (key === 'none') return r.small ? r.taxYear + '년 6월 일괄 고지 납부액' : r.taxYear + '년 정기분 납부액 (6월·12월)';
    if (key === 'sep' && r.small) return r.taxYear + '년 6월 일괄 고지 납부액 (9월 연납 대상 아님)';
    if (key === 'jun' && r.small) return r.taxYear + '년 6월 일괄 고지 납부액';
    var month = { jan: '1월', mar: '3월', jun: '6월', sep: '9월' }[key];
    return r.taxYear + '년 ' + month + ' 연납 납부액';
  }

  function render() {
    var st = readState();
    var r = computeCarTax(st);
    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');
    var badge2 = $('resBadge2');
    var box = $('resBox');
    if (!mainAmount) return;

    var statIds = ['statAnnual', 'statReduction', 'statSavings', 'statEffective', 'statTax', 'statEdu', 'statPaid', 'statBest'];

    if (!r.has) {
      mainAmount.textContent = '—';
      if (mainSub) mainSub.textContent = '차종과 배기량(전기·수소차는 차종만), 최초 등록 연도를 선택하면 자동차세와 연납 절감액을 바로 계산합니다.';
      if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
      if (badge2) { badge2.style.display = 'none'; badge2.textContent = ''; }
      if (box) box.style.display = 'none';
      statIds.forEach(function (id) { if ($(id)) $(id).textContent = '—'; });
      if ($('resLabel')) $('resLabel').textContent = '선택 시기 납부액';
    } else {
      if ($('resLabel')) $('resLabel').textContent = timingLabel(r, r.timing);
      mainAmount.textContent = fmtWon(r.selected.total);

      if (badge) {
        badge.style.display = 'inline-block';
        if (r.small) {
          badge.className = 'res-badge mid';
          badge.textContent = '연세액 10만 원 이하 — 6월 일괄 고지(제2기분 5% 공제)';
        } else if (r.timing === 'none') {
          badge.className = 'res-badge floor';
          badge.textContent = '연납 미신청 — 공제 없음';
        } else {
          badge.className = 'res-badge cap';
          badge.textContent = '연납 절감 ' + fmtWon(r.selected.savings) + ' · 실효 ' + fmtPct2(r.selected.discountPct);
        }
      }
      if (badge2) {
        badge2.style.display = 'inline-block';
        if (r.isEv) {
          badge2.className = 'res-badge mid';
          badge2.textContent = '전기·수소차 정액 10만 원 + 지방교육세 3만 원 (차령 경감 없음)';
        } else if (r.r1 === 0 && r.r2 === 0) {
          badge2.className = 'res-badge mid';
          badge2.textContent = '차령 ' + r.n1 + '년 — 3년 미만 경감 없음';
        } else if (r.n1 >= 12 || r.n2 >= 12) {
          badge2.className = 'res-badge cap';
          badge2.textContent = '차령 12년 이상 — 최대 50% 경감';
        } else {
          badge2.className = 'res-badge cap';
          badge2.textContent = '차령 경감 ' + reductionText(r);
        }
      }

      var subParts = [];
      subParts.push('연간 합계 ' + fmtWon(r.annualTotal) + ' (자동차세 ' + fmtWon(r.annualTax) + ' + 지방교육세 ' + fmtWon(r.annualEdu) + ')');
      if (r.timing === 'none' && !r.small) subParts.push('정기분 6월·12월 납부 — 공제 없음');
      else subParts.push('절감 ' + fmtWon(r.selected.savings) + ' (실효 ' + fmtPct2(r.selected.discountPct) + ')');
      if (mainSub) mainSub.textContent = subParts.join(' · ');

      $('statAnnual').textContent = fmtWon(r.annualTotal);
      $('statReduction').textContent = reductionText(r);
      $('statSavings').textContent = fmtWon(r.selected.savings);
      $('statEffective').textContent = fmtPct2(r.selected.discountPct);
      $('statTax').textContent = fmtWon(r.annualTax);
      $('statEdu').textContent = fmtWon(r.annualEdu);
      $('statPaid').textContent = fmtWon(r.selected.total);
      var best = r.timings.jan.total <= r.timings.mar.total && r.timings.jan.total <= r.timings.jun.total ? r.timings.jan : r.timings.jun;
      $('statBest').textContent = (r.timings.jan.savings >= r.timings.mar.savings && r.timings.jan.savings >= r.timings.jun.savings)
        ? '1월 연납 (' + fmtWon(r.timings.jan.savings) + ' 절감)'
        : '6월 일괄 (' + fmtWon(r.timings.jun.savings) + ' 절감)';

      if (box) {
        box.style.display = 'block';
        var lines = [];
        if (r.small) {
          lines.push('연세액이 10만 원 이하라 <strong>6월 일괄 고지</strong> 대상입니다 — 제2기분 세액의 5%가 자동 공제되어 <strong>' + fmtWon(r.timings.jun.total) + '</strong>이 부과됩니다.');
          if (r.timings.jan.total < r.timings.jun.total) {
            lines.push('1월 연납이면 <strong>' + fmtWon(r.timings.jan.total) + '</strong>으로 ' + fmtWon(r.timings.jun.total - r.timings.jan.total) + ' 더 아낄 수 있습니다.');
          }
        } else if (r.timing === 'none') {
          lines.push('연납을 신청하지 않으면 6월·12월 정기분으로 <strong>' + fmtWon(r.annualTotal) + '</strong>을 냅니다. 1월에 연납하면 <strong>' + fmtWon(r.timings.jan.total) + '</strong>으로 ' + fmtWon(r.timings.jan.savings) + '을 아낄 수 있습니다.');
        } else {
          lines.push(timingLabel(r, r.timing) + ' <strong>' + fmtWon(r.selected.total) + '</strong> — 자동차세 ' + fmtWon(r.selected.paidTax) + ' + 지방교육세 ' + fmtWon(r.selected.paidEdu));
          lines.push('연간 자동차세 합계 ' + fmtWon(r.annualTotal) + ' 대비 절감 <strong>' + fmtWon(r.selected.savings) + '</strong>(실효 할인율 ' + fmtPct2(r.selected.discountPct) + ')');
        }
        box.innerHTML = lines.join('<br>');
      }
    }

    // ---------- 상세 내역 ----------
    var h = '';
    if (!r.has) {
      h += '<tr><td>차종과 배기량(또는 전기·수소차 선택), 최초 등록 연도를 입력하면 자동차세 계산 단계가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    } else {
      h += '<tr class="section-row"><td colspan="2">1. 차종·배기량과 차령 (' + r.taxYear + '년 과세연도)</td></tr>';
      h += row('차종', r.isEv ? '전기·수소차 (그 밖의 승용자동차, 정액)' : '비영업용 승용자동차 (내연기관·하이브리드)');
      if (r.isEv) {
        h += row('배기량', '없음 (전기·수소차)');
        h += row('세율', '비영업용 정액 연 ' + fmtWon(EV_ANNUAL_BASE) + ' (지방세법 제127조 제1항 제3호)');
      } else {
        var tier = r.cc <= 1000 ? '1,000cc 이하' : (r.cc <= 1600 ? '1,600cc 이하' : '1,600cc 초과');
        h += row('배기량 × cc당 세율', r.cc.toLocaleString('ko-KR') + 'cc × ' + r.rate + '원 = ' + fmtWon(r.baseAnnual) + ' (' + tier + ')');
      }
      h += row('최초 등록', r.regYear + '년 ' + (r.regHalf === 'second' ? '하반기(7~12월)' : '상반기(1~6월)') + ' — 차령기산일 기준');
      if (r.isEv) {
        h += row('차령 경감', '0% — 전기·수소차는 차령 경감 미적용');
      } else if (r.r1 === r.r2) {
        h += row('차령', r.n1 + '년 (과세연도 ' + r.taxYear + ' − ' + r.regYear + ' + 1)');
        h += row('차령 경감률', r.r1 + '%' + (r.n1 >= 3 ? ' (5% × (' + Math.min(r.n1, 12) + ' − 2)' + (r.n1 >= 12 ? ', 12년 이상 상한 50%' : '') + ')' : ' (3년 미만은 경감 없음)'));
      } else {
        h += row('차령 (1기분 / 2기분)', r.n1 + '년 / ' + r.n2 + '년 (하반기 등록은 1기분 차령 1년 적음)');
        h += row('차령 경감률', '1기분 ' + r.r1 + '% · 2기분 ' + r.r2 + '%');
      }

      h += '<tr class="section-row"><td colspan="2">2. 기분별 세액 — 10원 미만 절사 (지방세기본법 제59조·국고금 관리법 제47조)</td></tr>';
      h += row('1기분 자동차세', fmtWon(r.base1) + (r.isEv ? ' (50,000)' : ' (' + fmtWon(r.baseAnnual) + ' × ' + (100 - r.r1) + ' ÷ 200 → 절사)'));
      h += row('1기분 지방교육세 (30%)', fmtWon(r.edu1));
      h += row('2기분 자동차세', fmtWon(r.base2) + (r.isEv ? ' (50,000)' : ' (' + fmtWon(r.baseAnnual) + ' × ' + (100 - r.r2) + ' ÷ 200 → 절사)'));
      h += row('2기분 지방교육세 (30%)', fmtWon(r.edu2));
      h += row('연세액 자동차세 (본세)', fmtWon(r.annualTax), 'total');
      h += row('연간 지방교육세', fmtWon(r.annualEdu), 'total');
      h += row('연간 자동차세 합계', fmtWon(r.annualTotal) + ' (본세 + 지방교육세)', 'total');

      h += '<tr class="section-row"><td colspan="2">3. 연납 공제 — ' + TIMING_INFO[r.timing].name + '</td></tr>';
      if (r.timing === 'none') {
        if (r.small) {
          h += row('적용', '연세액 10만 원 이하 — 제128조 제4항에 따라 6월 일괄 고지, 제2기분 세액의 5% 자동 공제');
          h += row('공제액 (제2기분 × 5%)', fmtWon2(r.timings.jun.deduction));
          h += row('납부 자동차세', fmtWon(r.selected.paidTax));
          h += row('납부 지방교육세', fmtWon(r.selected.paidEdu));
          h += row('6월 일괄 고지 납부액', fmtWon(r.selected.total), 'total');
          h += row('절감액 (공제 전 연세액 대비)', fmtWon(r.selected.savings) + ' (' + fmtPct2(r.selected.discountPct) + ')', 'save');
        } else {
          h += row('적용', '연납 미신청 — 공제 없음 (6월 제1기분 + 12월 제2기분)');
          h += row('연간 납부액', fmtWon(r.annualTotal), 'total');
          h += row('절감액', '0원 (1월 연납 시 ' + fmtWon(r.timings.jan.savings) + ' 절감)', 'zero');
        }
      } else if (r.timing === 'sep' && r.small) {
        h += row('적용', '연세액 10만 원 이하 — 6월 일괄 고지되어 9월 연납 대상 아님');
        h += row('6월 일괄 고지 납부액', fmtWon(r.selected.total), 'total');
        h += row('절감액 (제2기분 5% 자동 공제)', fmtWon(r.selected.savings) + ' (' + fmtPct2(r.selected.discountPct) + ')', 'save');
      } else {
        h += row('공제 계산식', r.selected.formula);
        h += row('공제 산식값', fmtWon2(r.selected.deduction) + (r.timing === 'jan' || r.timing === 'mar' ? ' (연세액 ' + fmtWon(r.annualTax) + ' × ' + (r.timing === 'jan' ? '334' : '275') + ' ÷ 365 × 5%)' : ''));
        h += row('납부 자동차세', fmtWon(r.selected.paidTax));
        h += row('납부 지방교육세 (납부 자동차세의 30%)', fmtWon(r.selected.paidEdu));
        h += row('납부 합계', fmtWon(r.selected.total), 'total');
        h += row('절감액', fmtWon(r.selected.savings) + ' (연간 합계 ' + fmtWon(r.annualTotal) + ' − 납부 합계 ' + fmtWon(r.selected.total) + ')', 'save');
        h += row('실효 할인율', fmtPct2(r.selected.discountPct) + ' (절감액 ÷ 연간 합계)');
      }
    }
    if ($('breakdownBody')) $('breakdownBody').innerHTML = h;

    // 경고·안내
    var w = '';
    for (var i = 0; i < r.warnings.length; i++) {
      w += '<p>' + esc(r.warnings[i]) + '</p>';
    }
    if ($('warnings')) $('warnings').innerHTML = w;

    // 시기별 비교표
    var sh = '';
    if (!r.has) {
      sh += '<tr><td colspan="5" style="text-align:center;color:var(--muted)">차종·배기량과 최초 등록 연도를 입력하면 1·3·6·9월 연납과 정기분 비교표가 표시됩니다.</td></tr>';
    } else {
      for (var j = 0; j < r.scenarios.length; j++) {
        var sc = r.scenarios[j];
        sh += '<tr' + (sc.active ? ' class="current"' : '') + '>' +
          '<td>' + sc.name + '</td>' +
          '<td>' + sc.formula + '</td>' +
          '<td>' + fmtWon(sc.total) + '</td>' +
          '<td class="save">' + (sc.savings > 0 ? fmtWon(sc.savings) : '0원') + '</td>' +
          '<td>' + fmtPct2(sc.discountPct) + '</td>' +
          '</tr>';
      }
    }
    if ($('timingBody')) $('timingBody').innerHTML = sh;
    var noteEl = $('timingNote');
    if (noteEl) {
      noteEl.textContent = '2026·2027년은 평년 365일 기준입니다. 1월 연납 공제(334/365 × 5% ≈ 4.57%)가 가장 크고, 3월·6월·9월 순서로 줄어듭니다. ' +
        '2027년 1월 31일은 일요일이라 신청·납부 기한이 2월 1일(월)로 이월되며, 지자체 연납 안내는 1월 31일 다음 날(2/1)부터 12월 31일까지 334일 기준(약 4.57%)으로 계산합니다. ' +
        '기한 이월을 그대로 적용해 333일(약 4.56%)로 보는 해석도 있어 하루치 차이(연세액 40만 원당 약 55원)가 날 수 있습니다. ' +
        (r.small ? '연세액 10만 원 이하 차량은 제128조 제4항에 따라 6월 일괄 고지(제2기분 5% 자동 공제) 대상이며 9월 연납은 없습니다. ' : '') +
        '음영 행은 현재 선택한 시기입니다.';
    }

    // 배기량별 비교표
    var ch = '';
    if (!r.has) {
      ch += '<tr><td colspan="7" style="text-align:center;color:var(--muted)">최초 등록 연도와 과세연도를 입력하면 배기량별 연세액·1월 연납 비교표가 표시됩니다.</td></tr>';
    } else {
      for (var c = 0; c < r.ccTable.length; c++) {
        var rowc = r.ccTable[c];
        var redText = rowc.ev ? '0%' : (rowc.r1 === rowc.r2 ? rowc.r1 + '%' : rowc.r1 + '/' + rowc.r2 + '%');
        ch += '<tr' + (rowc.active ? ' class="current"' : '') + '>' +
          '<td>' + rowc.label + '</td>' +
          '<td>' + redText + '</td>' +
          '<td>' + fmtWon(rowc.annualTax) + '</td>' +
          '<td>' + fmtWon(rowc.annualEdu) + '</td>' +
          '<td>' + fmtWon(rowc.annualTotal) + '</td>' +
          '<td class="save">' + fmtWon(rowc.janTotal) + '</td>' +
          '<td>' + fmtWon(rowc.janSavings) + '</td>' +
          '</tr>';
      }
    }
    if ($('ccTableBody')) $('ccTableBody').innerHTML = ch;
    var ccNote = $('ccTableNote');
    if (ccNote) {
      ccNote.textContent = r.taxYear + '년 과세연도 · 최초 등록 ' + r.regYear + '년 ' + (r.regHalf === 'second' ? '하반기' : '상반기') + ' 기준으로 각 배기량의 연세액(본세 + 지방교육세)과 1월 연납 납부액을 계산한 비교입니다. ' +
        (r.has && !r.ccTable.some(function (x) { return x.active; }) ? '현재 입력한 배기량(' + r.cc.toLocaleString('ko-KR') + 'cc)은 위 6개 구간에 없어 음영 표시가 없습니다. ' : '') +
        '음영 행은 현재 입력한 차량과 같은 행입니다. 전기·수소차는 차령과 무관하게 정액 13만 원입니다.';
    }
  }

  // ---------- 예시·초기화 ----------
  var EXAMPLE = { kind: 'ice', cc: 1998, regYear: 2023, regHalf: 'first', taxYear: 2027, timing: 'jan' };

  function applyValues(v) {
    state.kind = normalizeKind(v.kind);
    state.regHalf = normalizeHalf(v.regHalf);
    state.taxYear = normalizeYear(v.taxYear);
    state.timing = normalizeTiming(v.timing);
    if ($('cc')) $('cc').value = v.cc ? v.cc : '';
    if ($('regYear')) $('regYear').value = v.regYear || '';
    syncButtons();
    render();
  }

  function resetAll() {
    applyValues({ kind: 'ice', cc: 0, regYear: 2023, regHalf: 'first', taxYear: 2027, timing: 'jan' });
  }

  // ---------- 초기화 ----------
  function init() {
    var form = $('carTaxForm');
    if (!form) return;

    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.kind-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.kind = normalizeKind(b.getAttribute('data-kind')); syncButtons(); render(); });
    });
    document.querySelectorAll('.half-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.regHalf = normalizeHalf(b.getAttribute('data-half')); syncButtons(); render(); });
    });
    document.querySelectorAll('.taxyear-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.taxYear = normalizeYear(b.getAttribute('data-year')); syncButtons(); render(); });
    });
    document.querySelectorAll('.timing-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.timing = normalizeTiming(b.getAttribute('data-timing')); syncButtons(); render(); });
    });
    document.querySelectorAll('.cc-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        state.kind = 'ice';
        if ($('cc')) $('cc').value = b.getAttribute('data-val');
        syncButtons();
        render();
      });
    });
    document.querySelectorAll('.regyear-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('regYear')) $('regYear').value = b.getAttribute('data-val');
        render();
      });
    });
    if ($('exampleBtn')) $('exampleBtn').addEventListener('click', function () { applyValues(EXAMPLE); });
    if ($('resetBtn')) $('resetBtn').addEventListener('click', resetAll);

    syncButtons();
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeCarTax: computeCarTax,
      coreCarTax: coreCarTax,
      trunc10: trunc10,
      rateForCc: rateForCc,
      reductionPctFor: reductionPctFor,
      EV_ANNUAL_BASE: EV_ANNUAL_BASE,
      EDU_RATE_PCT: EDU_RATE_PCT,
      INTEREST_PCT: INTEREST_PCT,
      DAYS_IN_YEAR: DAYS_IN_YEAR,
      JAN_DAYS: JAN_DAYS,
      MAR_DAYS: MAR_DAYS,
      SEP_DAYS: SEP_DAYS,
      SEP_DEN: SEP_DEN,
      SMALL_THRESHOLD: SMALL_THRESHOLD,
      TIMING_KEYS: TIMING_KEYS,
      CC_TABLE: CC_TABLE
    };
  }
})();
