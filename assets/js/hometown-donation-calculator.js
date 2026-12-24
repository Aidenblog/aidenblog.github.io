/* 2026~2027 고향사랑기부제 세액공제 & 답례품 혜택 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-24 확인):
 *  - 조세특례제한법 제58조(고향사랑 기부금에 대한 세액공제 등), 법률 제21467호(시행 2026.9.18.) 기준 2026년 기부분:
 *      1. 10만 원 이하: 고향사랑 기부금 × 110분의 100
 *      2. 10만 원 초과 20만 원 이하: 10만 원 × 110분의 100 + (기부금 − 10만 원) × 100분의 40
 *      3. 20만 원 초과 2,000만 원 이하: 10만 원 × 110분의 100 + 10만 원 × 100분의 40 + (기부금 − 20만 원) × 100분의 15
 *         (특별재난지역 선포일부터 3개월 이내 기부: 20만 원 초과분 100분의 30 — 같은 법 시행령 제53조의2)
 *  - 2027년 1월 1일 이후 기부분: 조세특례제한법 일부개정법률(법률 제22152호, 2026.12.22. 공포, 2027.1.1. 시행) 제58조 제1항
 *      지방우대권역별 차등 (소득세 기준):
 *      1·2권역: 10~20만 원 40% / 20만 원 초과 15%
 *      3권역:   10~20만 원 50% / 20만 원 초과 15%
 *      4권역:   10~20만 원 50% / 20만 원 초과 25%
 *      (10만 원 이하 110분의 100은 모든 권역 동일, 특별재난지역 20만 원 초과분 30%는 모든 권역 동일)
 *      — 같은 조 제4항 신설: 둘 이상 지자체 기부 시 합계액 기준, 적용순서는 대통령령.
 *      — 세액공제용 권역 명단·적용순서는 2026-12-24 기준 시행령 미확정.
 *        계산기는 행정안전부 고시 제2026-66호(2026.11.3. 시행) 「지방우대지수 운영 및 관리 규정」 별표의
 *        1~4권역(229개 시군구) 잠정 구분으로 계산합니다.
 *      — 부칙 제51조: 2027.1.1. 전 기부분은 종전 규정 적용.
 *  - 개인지방소득세 10% 감면: 지방세특례제한법 제167조의2 제1항 (조특법상 소득세 세액공제액의 10%).
 *      → 소득세 40%·15% + 지방소득세 4%·1.5% = 지방소득세 포함 44%·16.5% (2026년 현행 안내 방식).
 *      이 조항은 법률 제12955호 부칙 제2조에 따라 2026년 12월 31일까지 적용(일몰).
 *      2029년까지 연장하는 개정안(의안 2221925)은 2026-12-24 기준 국회 심사 중이며, 12/2 통과 세법 개정안에는 미포함.
 *      → 2027년은 "지방소득세 특례 유지(가정)" 토글로 지방세 포함/소득세만(일몰)을 전환해 계산.
 *  - 연간 기부 한도: 1인 연 2,000만 원 (고향사랑기부금에 관한 법률 제8조, 2025.1.1. 상향).
 *  - 답례품: 기부금의 30% 이내 포인트 (같은 법 제9조·시행령 제5조), 유효기간 5년, 해당 지자체 답례품만 구매 가능.
 *  - 원 단위 절사: 소득세 공제액(계산식 합계) 원 미만 절사, 개인지방소득세 공제액은 소득세 공제액의 10%에서 원 미만 절사.
 *  - 결정세액 한도: 조세특례제한법 제58조 제2항(종합소득산출세액 한도), 이월공제 없음.
 *    → '결정세액 직접 입력' 또는 '연봉 간편 추정' 모드에서 한도 초과분을 잘라내고 경고.
 *  - 연봉 간편 추정: 2026년 귀속 근로소득공제(소득세법 제47조)·4대보험 근로자 부담(국민연금 4.75%·건강보험 3.595%·
 *    장기요양 0.9448%·고용보험 0.9%)·기본공제 본인 1명 150만 원·근로소득세액공제(제59조)·표준세액공제 13만 원만 반영한
 *    간이 추정치(연금저축·월세·신용카드·자녀 등 다른 공제 미반영 → 실제 결정세액보다 클 수 있음).
 *  - 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var DONATION_CAP = 20000000;     // 1인 연간 기부 한도 2,000만 원
  var B1 = 100000;                 // 10만 원 이하 구간
  var B2 = 200000;                 // 20만 원 이하 구간
  var GIFT_MAX_PCT = 30;           // 답례품 30% 이내
  var LOCAL_RATE_PCT = 10;         // 개인지방소득세 10% 감면(지방세특례제한법 제167조의2)
  var SPECIAL_C_RATE = 30;         // 특별재난지역 20만 원 초과분 30%(소득세 기준)
  var BASE_YEAR = 2026;
  var NEXT_YEAR = 2027;
  var REGION_KEYS = [1, 2, 3, 4];
  var YEAR_COLUMNS = [
    { key: 'y2026', label: '2026년 현행', year: 2026, region: 1 },
    { key: 'r12', label: '2027년 1·2권역', year: 2027, region: 1 },
    { key: 'r3', label: '2027년 3권역', year: 2027, region: 3 },
    { key: 'r4', label: '2027년 4권역', year: 2027, region: 4 }
  ];
  var AMOUNT_TABLE = [100000, 150000, 200000, 300000, 500000, 1000000, 2000000, 5000000];

  // 4대보험·근로소득세 간이 추정 상수 (2026년 귀속)
  var BASIC_DEDUCTION = 1500000;   // 기본공제 본인 1명 150만 원
  var STANDARD_CREDIT = 130000;    // 표준세액공제 13만 원
  var EARNED_DED_CAP = 20000000;   // 근로소득공제 최대 2,000만 원
  var NP_RATE = 0.0475, NP_LOW = 410000, NP_HIGH = 6590000;
  var HI_RATE = 0.03595, HI_LOW = 10080, HI_HIGH = 4591740;
  var LTC_RATIO = 0.9448 / 7.19;   // 장기요양 = 건강보험료 × 13.14%
  var EI_RATE = 0.009;

  // ---------- 유틸 ----------
  function fmtWon(n) {
    n = Math.round(n || 0);
    var neg = n < 0;
    return (neg ? '-' : '') + Math.abs(n).toLocaleString('ko-KR') + '원';
  }

  function fmtWon2(v) {
    v = Math.round((v || 0) * 100) / 100;
    if (Math.abs(v - Math.round(v)) < 1e-9) return fmtWon(v);
    var parts = v.toFixed(2).split('.');
    return Number(parts[0]).toLocaleString('ko-KR') + '.' + parts[1] + '원';
  }

  function fmtPct1(v) {
    return (Math.round((v || 0) * 10) / 10).toFixed(1) + '%';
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

  function rawNum(id) {
    var el = $(id);
    if (!el) return null;
    var s = String(el.value).replace(/,/g, '').trim();
    if (s === '') return null;
    var v = parseFloat(s);
    if (!isFinite(v) || v < 0) return null;
    return v;
  }

  function normalizeYear(y) { return Number(y) === NEXT_YEAR ? NEXT_YEAR : BASE_YEAR; }
  function normalizeRegion(r) {
    var n = Number(r);
    return (n === 1 || n === 2 || n === 3 || n === 4) ? n : 1;
  }
  function normalizeCapMode(m) { return (m === 'direct' || m === 'salary') ? m : 'none'; }

  var roundWon = function (x) { return isFinite(x) ? Math.floor(x + 0.5 + 1e-7) : 0; };
  var floor10 = function (x) { return Math.floor(x / 10 + 1e-6) * 10; };
  var floor1000 = function (x) { return Math.floor(x / 1000 + 1e-9) * 1000; };
  var floorWon = function (x) { return Math.floor(x + 1e-6); };

  // ---------- 소득세법 계산 (연봉 간편 추정용, 2026년 귀속) ----------
  function calcEarnedIncomeDeduction(gross) {
    if (!(gross > 0)) return 0;
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.max(0, Math.min(roundWon(d), EARNED_DED_CAP, gross));
  }

  function calcTax(taxBase) {
    if (!(taxBase > 0)) return 0;
    var brackets = [
      [14000000, 0.06, 0],
      [50000000, 0.15, 1260000],
      [88000000, 0.24, 5760000],
      [150000000, 0.35, 15440000],
      [300000000, 0.38, 19940000],
      [500000000, 0.40, 25940000],
      [1000000000, 0.42, 35940000],
      [Infinity, 0.45, 65940000]
    ];
    for (var i = 0; i < brackets.length; i++) {
      if (taxBase <= brackets[i][0]) {
        return Math.max(0, roundWon(taxBase * brackets[i][1] - brackets[i][2]));
      }
    }
    return 0;
  }

  function workCreditLimit(gross) {
    var lim;
    if (gross <= 33000000) return 740000;
    if (gross <= 70000000) lim = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    else if (gross <= 120000000) lim = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    else lim = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
    return floorWon(lim);
  }

  function calcWorkTaxCredit(tax, gross) {
    if (!(tax > 0)) return 0;
    var raw = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.30;
    return Math.min(roundWon(raw), workCreditLimit(gross));
  }

  function estimateInsurance(gross) {
    var zero = { np: 0, hi: 0, lt: 0, ei: 0, monthly: 0, total: 0 };
    if (!(gross > 0)) return zero;
    var m = gross / 12;
    var npBase = Math.min(Math.max(floor1000(m), NP_LOW), NP_HIGH);
    var np = floor10(npBase * NP_RATE);
    var hi = Math.min(Math.max(floor10(m * HI_RATE), HI_LOW), HI_HIGH);
    var lt = floor10(hi * LTC_RATIO);
    var ei = floor10(m * EI_RATE);
    var monthly = np + hi + lt + ei;
    return { np: np, hi: hi, lt: lt, ei: ei, monthly: monthly, total: monthly * 12 };
  }

  // 총급여(원) → 간이 추정 결정세액(소득세, 기부금 공제 전)
  function estimateDeterminedTax(gross) {
    gross = Math.max(0, Math.round(Number(gross) || 0));
    var out = {
      gross: gross, earnedDed: 0, earnedIncome: 0,
      insurance: { np: 0, hi: 0, lt: 0, ei: 0, monthly: 0, total: 0 },
      basicDed: 0, taxBase: 0, tax: 0, workCredit: 0, standardCredit: 0, determined: 0
    };
    if (!(gross > 0)) return out;
    out.earnedDed = calcEarnedIncomeDeduction(gross);
    out.earnedIncome = gross - out.earnedDed;
    out.insurance = estimateInsurance(gross);
    out.basicDed = BASIC_DEDUCTION;
    out.taxBase = Math.max(0, out.earnedIncome - out.insurance.total - out.basicDed);
    out.tax = calcTax(out.taxBase);
    out.workCredit = calcWorkTaxCredit(out.tax, gross);
    out.standardCredit = out.tax > 0 ? Math.min(STANDARD_CREDIT, Math.max(0, out.tax - out.workCredit)) : 0;
    out.determined = Math.max(0, out.tax - out.workCredit - out.standardCredit);
    return out;
  }

  // ---------- 세액공제 계산 (순수 함수) ----------
  // 소득세 기준 공제율(%) — 1구간은 100/110(분수), 2·3구간은 %.
  function ratesFor(year, region, special) {
    var rB = 40, rC = 15;
    if (year === NEXT_YEAR) {
      if (region === 3 || region === 4) rB = 50;
      if (region === 4) rC = 25;
    }
    if (special) rC = SPECIAL_C_RATE;
    return { rA: 100, rADen: 110, rB: rB, rC: rC };
  }

  function pctWithLocal(ratePct, localOn) {
    return localOn ? Math.round(ratePct * 1.1 * 100) / 100 : ratePct;
  }

  // 금액(원)에 대한 세액공제 (한도 적용 전)
  function coreCredit(amount, opt) {
    opt = opt || {};
    var year = normalizeYear(opt.year);
    var region = normalizeRegion(opt.region);
    var special = !!opt.special;
    var localOn = year === BASE_YEAR ? true : (opt.localOn === undefined ? true : !!opt.localOn);
    var r = ratesFor(year, region, special);
    var amt = Math.max(0, Math.round(Number(amount) || 0));
    var segA = Math.min(amt, B1);
    var segB = Math.max(0, Math.min(amt, B2) - B1);
    var segC = Math.max(0, amt - B2);

    // 소득세 공제: (segA×100/110) + (segB×rB/100) + (segC×rC/100) → 분모 11000 정수 계산 후 원 미만 절사
    var num = segA * 100 * 100 + segB * r.rB * 110 + segC * r.rC * 110;
    var incomeTax = Math.floor(num / 11000);
    var localTax = localOn ? Math.floor(incomeTax * LOCAL_RATE_PCT / 100) : 0;

    return {
      year: year, region: region, special: special, localOn: localOn,
      rates: r,
      ratesWithLocal: {
        a: localOn ? 100 : Math.round(100 * 100 / 110 * 100) / 100,
        b: pctWithLocal(r.rB, localOn),
        c: pctWithLocal(r.rC, localOn)
      },
      amount: amt,
      segA: segA, segB: segB, segC: segC,
      segAIncome: segA * 100 / 110,
      segBIncome: segB * r.rB / 100,
      segCIncome: segC * r.rC / 100,
      incomeTax: incomeTax,
      localTax: localTax,
      totalCredit: incomeTax + localTax
    };
  }

  // ---------- 전체 계산 ----------
  function computeHometown(st) {
    st = st || {};
    var year = normalizeYear(st.year);
    var region = normalizeRegion(st.region);
    var special = !!st.special;
    var localOn = year === BASE_YEAR ? true : (st.localOn === undefined ? true : !!st.localOn);
    var rawAmount = Math.max(0, Math.round(Number(st.amount) || 0));

    var giftPctRaw = Number(st.giftPct);
    if (!isFinite(giftPctRaw)) giftPctRaw = GIFT_MAX_PCT;
    if (giftPctRaw < 0) giftPctRaw = 0;
    var giftPct = Math.min(GIFT_MAX_PCT, giftPctRaw);

    var capMode = normalizeCapMode(st.capMode);
    var decisionTax = (st.decisionTax === null || st.decisionTax === undefined || st.decisionTax === '')
      ? null : Math.max(0, Math.round(Number(st.decisionTax) || 0));
    var salary = Math.max(0, Math.round(Number(st.salary) || 0));

    var eligible = Math.min(rawAmount, DONATION_CAP);
    var overLimit = Math.max(0, rawAmount - DONATION_CAP);
    var has = eligible > 0;

    var base = coreCredit(eligible, { year: year, region: region, special: special, localOn: localOn });

    // 결정세액 한도
    var capInfo = { mode: capMode, cap: null, appliedIncome: base.incomeTax, capped: false, lost: 0, estimate: null };
    if (capMode === 'direct' && decisionTax !== null) {
      capInfo.cap = decisionTax;
    } else if (capMode === 'salary' && salary > 0) {
      capInfo.estimate = estimateDeterminedTax(salary);
      capInfo.cap = capInfo.estimate.determined;
    }
    if (capInfo.cap !== null) {
      capInfo.appliedIncome = Math.min(base.incomeTax, capInfo.cap);
      capInfo.capped = capInfo.appliedIncome < base.incomeTax;
      capInfo.lost = base.incomeTax - capInfo.appliedIncome;
    }

    var appliedIncome = capInfo.appliedIncome;
    var appliedLocal = base.localOn ? Math.floor(appliedIncome * LOCAL_RATE_PCT / 100) : 0;
    var totalCredit = appliedIncome + appliedLocal;

    var giftValue = has ? Math.floor(eligible * giftPct / 100) : 0;
    var totalBenefit = totalCredit + giftValue;
    var net = totalBenefit - eligible;           // 양수 = 순이익
    var netBurden = eligible - totalBenefit;     // 양수 = 실질 부담
    var recoveryPct = eligible > 0 ? Math.round(totalBenefit / eligible * 1000) / 10 : 0;
    var creditPctOfDonation = eligible > 0 ? Math.round(totalCredit / eligible * 1000) / 10 : 0;

    // ---------- 경고·안내 ----------
    var warnings = [];
    var codes = [];
    function warn(code, text) { codes.push(code); warnings.push(text); }

    if (!has) {
      // 빈 상태: 경고 없음
    } else {
      if (overLimit > 0) {
        warn('over_limit', '1인 연간 기부 한도는 2,000만 원입니다(고향사랑기부금에 관한 법률 제8조). 한도를 넘는 ' + fmtWon(overLimit) + '은 세액공제·답례품 대상이 아니어서 한도 이내 금액 ' + fmtWon(DONATION_CAP) + '만 계산했습니다.');
      }
      if (giftPctRaw > GIFT_MAX_PCT) {
        warn('gift_cap', '답례품은 기부금의 30% 이내에서만 제공됩니다(고향사랑기부금에 관한 법률 제9조·시행령 제5조). ' + fmtWon2(giftPctRaw) + ' 대신 30%로 계산했습니다.');
      }
      if (year === BASE_YEAR) {
        warn('deadline_2026', '2026년 귀속은 2026년 12월 31일(목) 23시 30분 고향사랑e음 결제 완료분까지입니다(매일 01:00~23:30 결제 가능). 결제 후에는 취소·환불·지자체 변경이 되지 않으니 지자체와 금액을 먼저 정하세요.');
      } else {
        warn('year_2027', '2027년 1월 1일 이후 기부분부터 기부 지역(지방우대권역)에 따라 공제율이 달라집니다(조세특례제한법 일부개정법률 제58조, 법률 제22152호, 2026.12.22. 공포·2027.1.1. 시행). 세액공제에 적용할 권역 명단과 여러 지자체에 기부할 때의 적용순서는 2026년 12월 24일 기준 시행령에 아직 없어, 행정안전부 고시 제2026-66호 별표의 1~4권역 구분으로 계산했습니다.');
        if (localOn) {
          warn('local_sunset', '표시된 공제율(44%·55%·16.5%·27.5%)에는 개인지방소득세 10% 감면(지방세특례제한법 제167조의2)이 2027년에도 계속된다는 가정이 포함되어 있습니다. 이 조항은 2026년 12월 31일까지 적용되는 한시 특례이며, 연장되지 않으면 2027년에는 소득세 기준 공제율(10만 원 이하 90.91%, 40%·50%·15%·25%)만 적용되어 지방소득세 공제가 0원이 됩니다.');
        } else {
          warn('local_off', '지방소득세 10% 특례가 2026년 12월 31일로 일몰된다고 보고 소득세 공제만 계산했습니다(지방세특례제한법 제167조의2). 특례가 연장되면 소득세 공제액의 10%가 개인지방소득세에서 추가로 공제되어 지방세 포함 44%·55%·16.5%·27.5%가 됩니다.');
        }
      }
      if (special) {
        warn('special_disaster', '특별재난지역으로 선포된 지자체에 선포일부터 3개월 이내(조세특례제한법 시행령 제53조의2) 기부한 경우 20만 원 초과분에 30%(지방소득세 포함 33%)가 적용됩니다.');
      }
      if (capInfo.cap === 0) {
        warn('cap_zero', '결정세액이 0원이면 세액공제로 돌려받을 세금이 없습니다. 계산식상 공제액 ' + fmtWon(base.incomeTax) + ' 전액이 적용되지 않습니다. 세액공제는 낼 세금이 있어야 적용되며, 남은 금액을 다음 해로 넘기는 이월공제도 되지 않습니다.');
      } else if (capInfo.capped) {
        warn('cap_applied', '결정세액(기부금 공제 전) ' + fmtWon(capInfo.cap) + '을 한도로 소득세 공제가 ' + fmtWon(capInfo.appliedIncome) + '만 적용됩니다. 계산식상 공제액 ' + fmtWon(base.incomeTax) + ' 중 ' + fmtWon(capInfo.lost) + '은 공제되지 않습니다. 세액공제는 종합소득산출세액을 한도로 하며, 한도를 넘은 금액은 이월공제되지 않습니다(조세특례제한법 제58조 제2항).');
      }
      if (capMode === 'salary' && capInfo.estimate) {
        warn('salary_estimate', '연봉으로 추정한 결정세액 ' + fmtWon(capInfo.estimate.determined) + '은 총급여·4대보험·근로소득공제·기본공제(본인 1명 150만 원)·근로소득세액공제·표준세액공제 13만 원만 반영한 간이 추정치입니다. 연금저축·IRP·월세·신용카드·자녀 등 다른 공제를 반영하면 결정세액이 더 줄어들 수 있으니, 정확한 값은 홈택스 연말정산 미리보기나 급여명세서로 확인하세요.');
      }
      if (capMode === 'direct' && capInfo.cap === null) {
        warn('direct_empty', '결정세액을 입력하면 그 금액을 한도로 실제 적용되는 소득세 공제액을 계산합니다. 지금은 한도를 적용하지 않았습니다.');
      }
      if (capMode === 'salary' && salary <= 0) {
        warn('salary_empty', '연봉을 입력하면 결정세액을 간이 추정해 그 금액을 한도로 실제 적용되는 소득세 공제액을 계산합니다. 지금은 한도를 적용하지 않았습니다.');
      }
    }

    // ---------- 주요 기부금액별 비교표 ----------
    var amountTable = [];
    for (var i = 0; i < AMOUNT_TABLE.length; i++) {
      var a = AMOUNT_TABLE[i];
      var c = coreCredit(a, { year: year, region: region, special: special, localOn: localOn });
      var gv = Math.floor(a * giftPct / 100);
      var tb = c.totalCredit + gv;
      amountTable.push({
        amount: a,
        incomeTax: c.incomeTax,
        localTax: c.localTax,
        totalCredit: c.totalCredit,
        giftValue: gv,
        totalBenefit: tb,
        netBurden: a - tb,
        recoveryPct: Math.round(tb / a * 1000) / 10,
        active: has && a === eligible
      });
    }

    // ---------- 2026 vs 2027 권역별 비교 ----------
    var yearCompare = [];
    var base2026Total = null;
    for (var j = 0; j < YEAR_COLUMNS.length; j++) {
      var col = YEAR_COLUMNS[j];
      var cc = coreCredit(eligible, {
        year: col.year, region: col.region, special: special,
        localOn: col.year === BASE_YEAR ? true : localOn
      });
      var gv2 = has ? Math.floor(eligible * giftPct / 100) : 0;
      var tb2 = cc.totalCredit + gv2;
      if (col.year === BASE_YEAR) base2026Total = tb2;
      yearCompare.push({
        key: col.key, label: col.label, year: col.year, region: col.region,
        incomeTax: cc.incomeTax, localTax: cc.localTax, totalCredit: cc.totalCredit,
        giftValue: gv2, totalBenefit: tb2,
        diff: 0, active: false, has: has
      });
    }
    for (var k = 0; k < yearCompare.length; k++) {
      yearCompare[k].diff = yearCompare[k].totalBenefit - base2026Total;
      if (has) {
        if (year === BASE_YEAR) yearCompare[k].active = yearCompare[k].key === 'y2026';
        else if (region === 1 || region === 2) yearCompare[k].active = yearCompare[k].key === 'r12';
        else if (region === 3) yearCompare[k].active = yearCompare[k].key === 'r3';
        else yearCompare[k].active = yearCompare[k].key === 'r4';
      }
    }

    var basisMeta = {
      year: year, region: region, special: special, localOn: localOn,
      giftPct: giftPct, capMode: capMode, cap: capInfo.cap
    };

    return {
      has: has, year: year, region: region, special: special, localOn: localOn,
      rawAmount: rawAmount, amount: eligible, overLimit: overLimit,
      giftPct: giftPct, giftPctRaw: giftPctRaw,
      capMode: capMode, capInfo: capInfo,
      appliedIncome: appliedIncome, appliedLocal: appliedLocal, totalCredit: totalCredit,
      giftValue: giftValue, totalBenefit: totalBenefit,
      net: net, netBurden: netBurden,
      recoveryPct: recoveryPct, creditPctOfDonation: creditPctOfDonation,
      base: base,
      warnings: warnings, warningCodes: codes,
      amountTable: amountTable,
      yearCompare: yearCompare,
      basisMeta: basisMeta
    };
  }

  // ---------- 화면 상태 ----------
  var state = { year: 2026, region: 1, special: false, localOn: true, capMode: 'none' };

  function readState() {
    var dtRaw = rawNum('decisionTax');
    var salRaw = rawNum('salary');
    return {
      amount: num('amount'),
      year: state.year,
      region: state.region,
      special: state.special,
      localOn: state.localOn,
      giftPct: (function () {
        var el = $('giftPct');
        if (!el) return 30;
        if (String(el.value).trim() === '') return 30;
        var v = parseFloat(String(el.value).replace(/,/g, ''));
        return isFinite(v) ? v : 30;
      })(),
      capMode: state.capMode,
      decisionTax: dtRaw === null ? null : dtRaw * 10000,
      salary: salRaw === null ? 0 : salRaw * 10000
    };
  }

  function syncButtons() {
    document.querySelectorAll('.year-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-year')) === state.year;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.region-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-region')) === state.region;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.capmode-btn').forEach(function (b) {
      var on = b.getAttribute('data-capmode') === state.capMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('regionField')) $('regionField').hidden = state.year !== 2027;
    if ($('localField')) $('localField').hidden = state.year !== 2027;
    if ($('specialField')) $('specialField').hidden = state.year !== 2027;
    if ($('directField')) $('directField').hidden = state.capMode !== 'direct';
    if ($('salaryField')) $('salaryField').hidden = state.capMode !== 'salary';
    if ($('specialChk')) $('specialChk').checked = state.special;
    if ($('localChk')) $('localChk').checked = state.localOn;
  }

  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function regionName(r) {
    return { 1: '1권역 (수도권)', 2: '2권역 (비수도권 광역시 등)', 3: '3권역 (기타 비수도권)', 4: '4권역 (비수도권 우대지역)' }[r] || '1권역';
  }

  function regionShort(r) {
    return { 1: '1권역', 2: '2권역', 3: '3권역', 4: '4권역' }[r] || '1권역';
  }

  function yearLabel(r) {
    if (r.year === 2026) return '2026년 현행 (모든 지역 동일)';
    return '2027년 ' + regionShort(r.region);
  }

  function render() {
    var st = readState();
    var r = computeHometown(st);
    var base = r.base;

    var mainAmount = $('resAmount');
    if (!mainAmount) return;

    var statIds = ['statCredit', 'statIncome', 'statLocal', 'statGift', 'statTotal', 'statBurden', 'statRecovery', 'statDiff'];

    if (!r.has) {
      mainAmount.textContent = '—';
      if ($('resLabel')) $('resLabel').textContent = '총 혜택 (세액공제 + 답례품)';
      if ($('resSub')) $('resSub').textContent = '기부 금액을 입력하면 세액공제(2026년 100%·44%·16.5%, 2027년 권역별)와 답례품 30%를 합친 총 혜택, 실질 부담액을 바로 계산합니다.';
      if ($('resBadge')) { $('resBadge').style.display = 'none'; $('resBadge').textContent = ''; }
      if ($('resBadge2')) { $('resBadge2').style.display = 'none'; $('resBadge2').textContent = ''; }
      if ($('resBox')) $('resBox').style.display = 'none';
      statIds.forEach(function (id) { if ($(id)) $(id).textContent = '—'; });
    } else {
      if ($('resLabel')) $('resLabel').textContent = '총 혜택 (세액공제 + 답례품)';
      mainAmount.textContent = fmtWon(r.totalBenefit);

      if ($('resBadge')) {
        var b1 = $('resBadge');
        b1.style.display = 'inline-block';
        if (r.net >= 0) {
          b1.className = 'res-badge cap';
          b1.textContent = '낸 돈보다 +' + fmtWon(r.net) + ' · 회수율 ' + fmtPct1(r.recoveryPct);
        } else {
          b1.className = 'res-badge floor';
          b1.textContent = '실질 부담 ' + fmtWon(r.netBurden) + ' · 회수율 ' + fmtPct1(r.recoveryPct);
        }
      }
      if ($('resBadge2')) {
        var b2 = $('resBadge2');
        b2.style.display = 'inline-block';
        b2.className = 'res-badge mid';
        var tail = r.year === 2026
          ? '10만 원 이하 100% · 10~20만 원 44% · 20만 원 초과 16.5%'
          : regionShort(r.region) + ' 10~20만 원 ' + fmtPct2(base.ratesWithLocal.b) + ' · 20만 원 초과 ' + fmtPct2(base.ratesWithLocal.c) + (r.localOn ? ' (지방세 포함)' : ' (소득세만)');
        b2.textContent = r.year + '년 · ' + tail + (r.special ? ' · 특별재난지역' : '');
      }

      var subParts = [];
      subParts.push('세액공제 ' + fmtWon(r.totalCredit) + ' (소득세 ' + fmtWon(r.appliedIncome) + ' + 지방소득세 ' + fmtWon(r.appliedLocal) + ')');
      subParts.push('답례품 ' + fmtWon(r.giftValue) + ' (' + stripPct(r.giftPct) + '%)');
      if (r.capInfo.cap !== null && r.capInfo.capped) subParts.push('결정세액 한도 ' + fmtWon(r.capInfo.cap) + ' 적용');
      if ($('resSub')) $('resSub').textContent = subParts.join(' · ');

      $('statCredit').textContent = fmtWon(r.totalCredit);
      $('statIncome').textContent = fmtWon(r.appliedIncome);
      $('statLocal').textContent = base.localOn ? fmtWon(r.appliedLocal) : '0원 (특례 일몰)';
      $('statGift').textContent = fmtWon(r.giftValue);
      $('statTotal').textContent = fmtWon(r.totalBenefit);
      $('statBurden').textContent = r.net >= 0 ? '순이익 ' + fmtWon(r.net) : fmtWon(r.netBurden) + ' 부담';
      $('statRecovery').textContent = fmtPct1(r.recoveryPct) + ' (세액공제만 ' + fmtPct1(r.creditPctOfDonation) + ')';

      var activeCol = null;
      for (var y = 0; y < r.yearCompare.length; y++) if (r.yearCompare[y].active) activeCol = r.yearCompare[y];
      if ($('statDiff')) {
        if (r.year === 2026) {
          $('statDiff').textContent = '기준 연도 (2027년 최대 ' + (function () {
            var mx = 0;
            for (var y2 = 0; y2 < r.yearCompare.length; y2++) if (r.yearCompare[y2].diff > mx) mx = r.yearCompare[y2].diff;
            return '+' + fmtWon(mx);
          })() + ')';
        } else {
          $('statDiff').textContent = activeCol ? (activeCol.diff >= 0 ? '+' : '') + fmtWon(activeCol.diff) + ' (' + activeCol.label + ')' : '—';
        }
      }

      if ($('resBox')) {
        $('resBox').style.display = 'block';
        var lines = [];
        lines.push('총 혜택 <strong>' + fmtWon(r.totalBenefit) + '</strong> = 세액공제 ' + fmtWon(r.totalCredit) + ' + 답례품 ' + fmtWon(r.giftValue));
        if (r.net >= 0) lines.push('기부금 ' + fmtWon(r.amount) + '을 내고 <strong>' + fmtWon(r.totalBenefit) + '</strong>을 돌려받아 <strong>' + fmtWon(r.net) + ' 더 이득</strong>입니다(회수율 ' + fmtPct1(r.recoveryPct) + ').');
        else lines.push('기부금 ' + fmtWon(r.amount) + ' 중 <strong>' + fmtWon(r.netBurden) + '</strong>이 실질 부담입니다(회수율 ' + fmtPct1(r.recoveryPct) + ').');
        if (r.capInfo.capped) lines.push('결정세액 한도 ' + fmtWon(r.capInfo.cap) + '이 적용되어 소득세 공제가 ' + fmtWon(r.capInfo.lost) + ' 줄었습니다(이월공제 없음).');
        if (r.overLimit > 0) lines.push('연간 한도 2,000만 원을 넘는 ' + fmtWon(r.overLimit) + '은 계산에서 제외했습니다.');
        if (r.year === 2026) lines.push('2026년 귀속은 <strong>12월 31일 23시 30분</strong> 고향사랑e음 결제 완료분까지입니다.');
        $('resBox').innerHTML = lines.join('<br>');
      }
    }

    // ---------- 계산 상세 내역 ----------
    var h = '';
    if (!r.has) {
      h += '<tr><td>기부 금액을 입력하면 2026년·2027년 세액공제 계산 단계가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    } else {
      h += '<tr class="section-row"><td colspan="2">1. 기부금과 적용 기준 (' + r.year + '년' + (r.year === 2027 ? ' · ' + regionName(r.region) : '') + ')</td></tr>';
      h += row('기부 금액', fmtWon(r.rawAmount) + (r.overLimit > 0 ? ' (한도 초과 ' + fmtWon(r.overLimit) + ' 제외)' : ''));
      h += row('공제 대상 기부금 (연간 한도 2,000만 원)', fmtWon(r.amount));
      if (r.year === 2026) {
        h += row('적용 공제율 (지방소득세 포함)', '10만 원 이하 100% · 10~20만 원 44% · 20만 원 초과 ' + (r.special ? '33% (특별재난지역)' : '16.5%'));
      } else {
        h += row('적용 권역', regionName(r.region) + ' — 행안부 고시 제2026-66호 별표 기준(시행령 미확정)');
        h += row('적용 공제율 (소득세 기준)', '10만 원 이하 100/110 · 10~20만 원 ' + base.rates.rB + '% · 20만 원 초과 ' + base.rates.rC + '%' + (r.special ? ' (특별재난지역 30%)' : ''));
        h += row('지방소득세 포함 공제율', '10만 원 이하 ' + fmtPct2(base.ratesWithLocal.a) + ' · 10~20만 원 ' + fmtPct2(base.ratesWithLocal.b) + ' · 20만 원 초과 ' + fmtPct2(base.ratesWithLocal.c) + (r.localOn ? '' : ' (특례 일몰 반영)'));
      }

      h += '<tr class="section-row"><td colspan="2">2. 기부 구간별 세액공제 (소득세 기준, 원 미만 절사)</td></tr>';
      h += row('10만 원 이하 × 100/110', fmtWon2(base.segAIncome) + ' (' + fmtWon(base.segA) + ' × 100 ÷ 110)');
      h += row('10만 원 초과 ~ 20만 원 × ' + base.rates.rB + '%', base.segB > 0 ? fmtWon2(base.segBIncome) + ' (' + fmtWon(base.segB) + ' × ' + base.rates.rB + '%)' : '0원 (해당 없음)');
      h += row('20만 원 초과 ~ 2,000만 원 × ' + base.rates.rC + '%', base.segC > 0 ? fmtWon2(base.segCIncome) + ' (' + fmtWon(base.segC) + ' × ' + base.rates.rC + '%)' : '0원 (해당 없음)');
      h += row('소득세 공제 계획액 (원 미만 절사)', fmtWon(base.incomeTax), 'total');

      h += '<tr class="section-row"><td colspan="2">3. 결정세액 한도 적용 (' + (r.capMode === 'none' ? '한도 미적용 — 충분 가정' : (r.capMode === 'direct' ? '결정세액 직접 입력' : '연봉 간편 추정')) + ')</td></tr>';
      if (r.capMode === 'none') {
        h += row('한도 적용', '적용 안 함 — 결정세액이 공제액보다 충분하다고 가정');
      } else if (r.capInfo.cap === null) {
        h += row('한도 적용', r.capMode === 'direct' ? '결정세액 미입력 — 한도 적용 안 함' : '연봉 미입력 — 한도 적용 안 함');
      } else {
        if (r.capMode === 'direct') {
          h += row('결정세액 (기부금 공제 전, 소득세)', fmtWon(r.capInfo.cap));
        } else {
          var e = r.capInfo.estimate;
          h += row('총급여 (연봉)', fmtWon(e.gross));
          h += row('근로소득공제', '−' + fmtWon(e.earnedDed));
          h += row('4대보험료 공제 (국민연금·건강·장기요양·고용)', '−' + fmtWon(e.insurance.total) + ' (월 ' + fmtWon(e.insurance.monthly) + ' × 12)');
          h += row('기본공제 (본인 1명)', '−' + fmtWon(e.basicDed));
          h += row('과세표준', fmtWon(e.taxBase));
          h += row('산출세액 (누진세율 6~45%)', fmtWon(e.tax));
          h += row('근로소득세액공제', '−' + fmtWon(e.workCredit));
          h += row('표준세액공제', '−' + fmtWon(e.standardCredit));
          h += row('추정 결정세액 (기부금 공제 전)', fmtWon(e.determined), 'total');
        }
      }
      h += row('실제 적용 소득세 공제', fmtWon(r.appliedIncome) + (r.capInfo.capped ? ' (한도 초과 ' + fmtWon(r.capInfo.lost) + ' 공제 불가)' : ''), r.capInfo.capped ? 'total' : '');
      h += row('개인지방소득세 공제 (' + LOCAL_RATE_PCT + '%' + (base.localOn ? '' : ' — 특례 일몰') + ')', fmtWon(r.appliedLocal));
      h += row('세액공제 합계 (소득세 + 지방소득세)', fmtWon(r.totalCredit) + ' (기부금의 ' + fmtPct1(r.creditPctOfDonation) + ')', 'total');

      h += '<tr class="section-row"><td colspan="2">4. 답례품과 총 혜택</td></tr>';
      h += row('답례품 환산 가치 (기부금의 ' + stripPct(r.giftPct) + '%)', fmtWon(r.giftValue));
      h += row('총 혜택 (세액공제 + 답례품)', fmtWon(r.totalBenefit), 'total');
      h += row(r.net >= 0 ? '순이익 (총 혜택 − 기부금)' : '실질 부담액 (기부금 − 총 혜택)', r.net >= 0 ? fmtWon(r.net) : fmtWon(r.netBurden), r.net >= 0 ? 'save' : '', '');
      h += row('기부금 대비 회수율', fmtPct1(r.recoveryPct) + ' (총 혜택 ÷ 기부금)');
    }
    if ($('breakdownBody')) $('breakdownBody').innerHTML = h;

    // 경고·안내
    var w = '';
    for (var wi = 0; wi < r.warnings.length; wi++) w += '<p>' + esc(r.warnings[wi]) + '</p>';
    if ($('warnings')) $('warnings').innerHTML = w;

    // ---------- 기부 구간별 명세표 ----------
    var bh = '';
    if (!r.has) {
      bh += '<tr><td colspan="7" style="text-align:center;color:var(--muted)">기부 금액을 입력하면 구간별 세액공제 명세가 표시됩니다.</td></tr>';
    } else {
      var segs = [
        { label: '10만 원 이하', amt: base.segA, rateText: '100/110 (' + fmtPct2(r.localOn ? 100 : 90.91) + ')', inc: base.segAIncome, local: base.localOn ? base.segAIncome * 0.1 : 0, income: Math.floor(base.segA * 100 / 110 + 1e-9) },
        { label: '10만 원 초과 ~ 20만 원', amt: base.segB, rateText: base.rates.rB + '% (' + fmtPct2(base.ratesWithLocal.b) + ')', inc: base.segBIncome, local: base.localOn ? base.segBIncome * 0.1 : 0, income: Math.floor(base.segB * base.rates.rB / 100 + 1e-9) },
        { label: '20만 원 초과 ~ 2,000만 원', amt: base.segC, rateText: base.rates.rC + '% (' + fmtPct2(base.ratesWithLocal.c) + ')', inc: base.segCIncome, local: base.localOn ? base.segCIncome * 0.1 : 0, income: Math.floor(base.segC * base.rates.rC / 100 + 1e-9) }
      ];
      for (var si = 0; si < segs.length; si++) {
        var sg = segs[si];
        var incText = sg.amt > 0 ? (sg.label === '10만 원 이하' ? fmtWon2(sg.inc) + ' → ' + fmtWon(sg.income) : fmtWon(sg.income)) : '—';
        var locText = sg.amt > 0 ? (base.localOn ? fmtWon(Math.floor(sg.income * 10 / 100)) : '0원') : '—';
        bh += '<tr' + (sg.amt > 0 ? ' class="current"' : '') + '>' +
          '<td>' + sg.label + '</td>' +
          '<td>' + (sg.amt > 0 ? fmtWon(sg.amt) : '—') + '</td>' +
          '<td>' + sg.rateText + '</td>' +
          '<td>' + incText + '</td>' +
          '<td>' + locText + '</td>' +
          '<td class="save">' + (sg.amt > 0 ? fmtWon(sg.income + Math.floor(sg.income * (base.localOn ? 10 : 0) / 100)) : '—') + '</td>' +
          '</tr>';
      }
      bh += '<tr class="current"><td><strong>합계 (한도 적용 전)</strong></td><td>' + fmtWon(base.amount) + '</td><td>—</td><td>' + fmtWon(base.incomeTax) + '</td><td>' + fmtWon(base.localTax) + '</td><td class="save">' + fmtWon(base.totalCredit) + '</td></tr>';
    }
    if ($('bracketBody')) $('bracketBody').innerHTML = bh;
    if ($('bracketNote')) {
      $('bracketNote').textContent = '공제율은 소득세 기준이며 괄호 안은 개인지방소득세 10% 감면을 포함한 비율입니다' + (r.year === 2027 && r.localOn ? ' (2026년 12월 31일 일몰 예정 특례가 계속된다는 가정)' : '') + '. 구간별 금액은 원 단위까지 보여주고, 합계는 전체 공제액을 원 미만 절사한 값입니다. 음영 행은 현재 입력한 기부금이 걸치는 구간입니다.' +
        (base.localOn ? '' : ' 지방소득세 특례를 반영하지 않아 지방소득세 공제는 0원입니다.');
    }

    // ---------- 주요 기부금액별 비교표 ----------
    var ah = '';
    if (!r.has) {
      ah += '<tr><td colspan="8" style="text-align:center;color:var(--muted)">기부 금액을 입력하면 주요 기부금액별 비교표가 표시됩니다.</td></tr>';
    } else {
      for (var ai = 0; ai < r.amountTable.length; ai++) {
        var at = r.amountTable[ai];
        ah += '<tr' + (at.active ? ' class="current"' : '') + '>' +
          '<td>' + fmtWon(at.amount) + '</td>' +
          '<td>' + fmtWon(at.incomeTax) + '</td>' +
          '<td>' + fmtWon(at.localTax) + '</td>' +
          '<td>' + fmtWon(at.totalCredit) + '</td>' +
          '<td>' + fmtWon(at.giftValue) + '</td>' +
          '<td class="save">' + fmtWon(at.totalBenefit) + '</td>' +
          '<td>' + (at.netBurden > 0 ? fmtWon(at.netBurden) : '순이익 ' + fmtWon(-at.netBurden)) + '</td>' +
          '<td>' + fmtPct1(at.recoveryPct) + '</td>' +
          '</tr>';
      }
    }
    if ($('amountTableBody')) $('amountTableBody').innerHTML = ah;
    if ($('amountTableNote')) {
      $('amountTableNote').textContent = r.year + '년 · ' + (r.year === 2027 ? regionShort(r.region) : '모든 지역 동일') + ' · 답례품 ' + stripPct(r.giftPct) + '% · 결정세액 한도 미적용(충분 가정) 기준입니다. 음영 행은 현재 입력한 기부금과 같은 금액입니다.' +
        (r.has && !r.amountTable.some(function (x) { return x.active; }) ? ' 현재 금액(' + fmtWon(r.amount) + ')은 표의 8개 금액과 달라 음영 표시가 없습니다.' : '') +
        ' 원 단위 절사로 공식 안내 금액(예: 10만 원→10만 원, 20만 원→14만 4,000원)과 1원 차이가 날 수 있습니다.';
    }

    // ---------- 2026 vs 2027 비교표 ----------
    var yh = '';
    if (!r.has) {
      yh += '<tr><td colspan="6" style="text-align:center;color:var(--muted)">기부 금액을 입력하면 2026년 현행과 2027년 권역별 혜택을 비교합니다.</td></tr>';
    } else {
      yh += '<tr' + (r.year === 2026 ? ' class="current"' : '') + '><td>2026년 현행 (모든 지역)</td><td>' + fmtWon(r.yearCompare[0].incomeTax) + '</td><td>' + fmtWon(r.yearCompare[0].localTax) + '</td><td>' + fmtWon(r.yearCompare[0].giftValue) + '</td><td class="save">' + fmtWon(r.yearCompare[0].totalBenefit) + '</td><td>기준</td></tr>';
      for (var yi = 1; yi < r.yearCompare.length; yi++) {
        var yc = r.yearCompare[yi];
        yh += '<tr' + (yc.active ? ' class="current"' : '') + '>' +
          '<td>' + yc.label + (yc.year === 2027 && !r.localOn ? ' (지방세 특례 일몰)' : '') + '</td>' +
          '<td>' + fmtWon(yc.incomeTax) + '</td>' +
          '<td>' + fmtWon(yc.localTax) + '</td>' +
          '<td>' + fmtWon(yc.giftValue) + '</td>' +
          '<td class="save">' + fmtWon(yc.totalBenefit) + '</td>' +
          '<td>' + (yc.diff > 0 ? '+' : '') + fmtWon(yc.diff) + '</td>' +
          '</tr>';
      }
    }
    if ($('yearTableBody')) $('yearTableBody').innerHTML = yh;
    if ($('yearTableNote')) {
      $('yearTableNote').textContent = '기부금 ' + (r.has ? fmtWon(r.amount) : '—') + ' · 답례품 ' + stripPct(r.giftPct) + '% · 결정세액 한도 미적용(충분 가정) 기준입니다. 2027년 공제율은 2026년 12월 22일 공포된 조세특례제한법 개정(법률 제22152호, 2027년 1월 1일 시행)의 권역별 소득세 공제율에 지방소득세 10% 감면(지방세특례제한법 제167조의2' + (r.localOn ? ' 유지 가정' : ' 일몰 반영 — 지방세 공제 없음') + ')을 적용한 값입니다. 세액공제용 권역 명단은 조세특례제한법 시행령이 정하며 2026년 12월 24일 기준 미확정입니다. 음영 행은 현재 선택한 연도·권역입니다.';
    }
  }

  function stripPct(v) {
    var s = String(Math.round((v || 0) * 100) / 100);
    return s;
  }

  // ---------- 예시·초기화 ----------
  var EXAMPLE = { amount: 200000, year: 2026, region: 1, special: false, localOn: true, giftPct: 30, capMode: 'none', decisionTax: '', salary: '' };

  function applyValues(v) {
    state.year = normalizeYear(v.year);
    state.region = normalizeRegion(v.region);
    state.special = !!v.special;
    state.localOn = v.localOn === undefined ? true : !!v.localOn;
    state.capMode = normalizeCapMode(v.capMode);
    if ($('amount')) $('amount').value = v.amount ? v.amount : '';
    if ($('giftPct')) $('giftPct').value = (v.giftPct === undefined || v.giftPct === null) ? 30 : v.giftPct;
    if ($('decisionTax')) $('decisionTax').value = (v.decisionTax === undefined || v.decisionTax === null) ? '' : v.decisionTax;
    if ($('salary')) $('salary').value = (v.salary === undefined || v.salary === null) ? '' : v.salary;
    syncButtons();
    render();
  }

  function resetAll() {
    applyValues({ amount: 0, year: 2026, region: 1, special: false, localOn: true, giftPct: 30, capMode: 'none', decisionTax: '', salary: '' });
  }

  // ---------- 초기화 ----------
  function init() {
    var form = $('hometownForm');
    if (!form) return;

    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.year-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.year = normalizeYear(b.getAttribute('data-year')); syncButtons(); render(); });
    });
    document.querySelectorAll('.region-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.region = normalizeRegion(b.getAttribute('data-region')); syncButtons(); render(); });
    });
    document.querySelectorAll('.capmode-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.capMode = normalizeCapMode(b.getAttribute('data-capmode')); syncButtons(); render(); });
    });
    if ($('specialChk')) $('specialChk').addEventListener('change', function () { state.special = !!$('specialChk').checked; render(); });
    if ($('localChk')) $('localChk').addEventListener('change', function () { state.localOn = !!$('localChk').checked; render(); });

    document.querySelectorAll('.amount-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('amount')) $('amount').value = b.getAttribute('data-val');
        render();
      });
    });
    document.querySelectorAll('.gift-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('giftPct')) $('giftPct').value = b.getAttribute('data-val');
        render();
      });
    });
    document.querySelectorAll('.decision-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('decisionTax')) $('decisionTax').value = b.getAttribute('data-val');
        render();
      });
    });
    document.querySelectorAll('.salary-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('salary')) $('salary').value = b.getAttribute('data-val');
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
      computeHometown: computeHometown,
      coreCredit: coreCredit,
      ratesFor: ratesFor,
      estimateDeterminedTax: estimateDeterminedTax,
      calcEarnedIncomeDeduction: calcEarnedIncomeDeduction,
      calcTax: calcTax,
      estimateInsurance: estimateInsurance,
      DONATION_CAP: DONATION_CAP,
      B1: B1,
      B2: B2,
      GIFT_MAX_PCT: GIFT_MAX_PCT,
      LOCAL_RATE_PCT: LOCAL_RATE_PCT,
      SPECIAL_C_RATE: SPECIAL_C_RATE,
      AMOUNT_TABLE: AMOUNT_TABLE,
      YEAR_COLUMNS: YEAR_COLUMNS
    };
  }
})();
