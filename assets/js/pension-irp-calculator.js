/* 2026~2027 연금저축·IRP 세액공제 & ISA 전환·연금소득세 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-28 확인):
 *  - 연금계좌 세액공제: 소득세법 제59조의3(연금계좌세액공제), 2026.1.1. 시행본(법률 제21223호) 및
 *    2027.1.1. 시행본(법률 제22151호, 2026.12.22. 공포)
 *      · 공제율: 종합소득금액 4,500만 원 이하(근로소득만 있으면 총급여액 5,500만 원 이하) 15%, 그 밖 12%
 *        → 개인지방소득세 10% 포함 16.5% / 13.2%
 *      · 한도: 연금저축계좌 납입액 연 600만 원, (연금저축 600만 이내 + 퇴직연금계좌 납입액) 합산 연 900만 원
 *        → 연금저축 단독 900만 원은 600만 원까지만 인정. IRP 단독 900만 원은 전액 인정
 *      · 공제 제외: 퇴직소득 과세이연분(이연퇴직소득), 연금계좌 간 계약이전으로 납입된 금액,
 *        회사가 넣는 DC형 부담금 등
 *      · 연금계좌 납입한도: 연 1,800만 원(소득세법 시행령 제40조의2 제2항, 세액공제 한도와 별개)
 *      · ISA 만기 전환(소득세법 제59조의3 제3항·제4항): ISA 계약기간 만료일부터 60일 이내(시행령 제118조의2 제3항)
 *        연금계좌로 납입한 전환금액의 10% 또는 300만 원 중 적은 금액을 추가 한도로 인정
 *        → 2026년: 직전 과세기간과 해당 과세기간에 걸쳐 납입한 경우 직전 적용액 차감
 *        → 2027.1.1. 이후 납입분(법률 제22151호): 직전 2개 과세기간에 적용받은 금액 합계를 300만 원에서 차감,
 *           생산적금융 ISA(조세특례제한법 제91조의29, 2027.1.1. 신설)도 전환 대상
 *      · 2027.1.1. 이후 납입분(법률 제22151호, 제59조의3 제1항): 대통령령으로 정하는 청년이 퇴직연금계좌(IRP·DC)에
 *        납입한 금액은 소득 수준과 관계없이 15% → 청년 기준은 시행령 미공포(2026-12-28 기준, 정부안 만 15~34세·병역 최대 6년)
 *        연금저축계좌 납입액은 청년이어도 15%/12% 그대로. 2026년 귀속에는 적용되지 않음.
 *  - 세액공제 한도: 해당 과세기간 종합소득산출세액 한도, 이월공제 없음(소득세법 제59조의3 제1항).
 *    → '한도 미적용' / '결정세액 직접 입력' / '총급여로 간편 추정'(2026년 귀속 근로소득 기준, 근로자만)
 *  - 연금 수령 시 과세(소득세법 제129조 제1항 제5호의2, 제14조 제3항 제9호, 제64조의4):
 *      · 세액공제 받은 납입액+운용수익을 연금으로 받으면 나이별 원천징수: 70세 미만 5%, 70~79세 4%, 80세 이상 3%
 *        → 지방소득세 10% 포함 5.5% / 4.4% / 3.3%. 종신계약은 2026.1.1. 수령분부터 3%(3.3%), 나이 요건과 겹치면 낮은 세율
 *      · 사적연금 연간 합계 1,500만 원 이하 → 분리과세 종결(2024.1.1. 수령분부터 종전 1,200만 원 → 1,500만 원)
 *      · 연 1,500만 원 초과 → 전액 종합과세 또는 15%(지방소득세 포함 16.5%) 분리과세 선택(제64조의4, 연금소득공제 미적용)
 *      · 연금수령 요건: 55세 이후 연금수령 개시 신청 + 가입일부터 5년 경과 + 연금수령한도 이내
 *        (시행령 제40조의2 제3항: 연금수령한도 = 과세기간 개시일 현재 평가액 ÷ (11 − 연금수령연차) × 120%,
 *         1년차 = 평가액의 12%. 한도 초과 인출분은 연금외수령으로 보아 16.5% 기타소득세)
 *  - 연금외수령(중도해지): 세액공제 받은 납입액+운용수익 × 15%(지방소득세 포함 16.5%) 기타소득세
 *    (소득세법 제21조 제1항 제21호, 제129조 제1항 제6호 나목)
 *    단, 부득이한 사유(시행령 제20조의2: 천재지변, 사망·해외이주, 3개월 이상 요양, 15일 이상 입원 재난,
 *    파산·개인회생, 금융회사 영업정지 등, 확인일부터 6개월 이내 서류 제출)면 연금소득세율(3.3~5.5%) 적용
 *  - 절사: 지방소득세는 소득세액의 10%에서 10원 미만 절사(floor10), 원천징수 소득세는 원 미만 절사(floor)
 *  - 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var PENSION_CAP = 6000000;          // 연금저축 세액공제 한도 연 600만 원
  var COMBINED_CAP = 9000000;         // 연금저축 + 퇴직연금(IRP·DC) 합산 한도 연 900만 원
  var ANNUAL_PAID_LIMIT = 18000000;   // 연금계좌 납입한도 연 1,800만 원 (세액공제 한도와 별개)
  var ISA_ADD_RATE = 0.10;            // ISA 전환금액의 10%
  var ISA_ADD_CAP = 3000000;          // 추가 한도 최대 300만 원
  var RATE_HIGH_BRACKET = 12;         // 소득 기준 초과 시 소득세 공제율 12%
  var RATE_LOW_BRACKET = 15;          // 소득 기준 이하 시 소득세 공제율 15%
  var LOCAL_PCT = 10;                 // 개인지방소득세 10% (소득세 공제액 기준)
  var THRESH_EMPLOYEE = 55000000;     // 근로소득만: 총급여액 5,500만 원
  var THRESH_BUSINESS = 45000000;     // 그 밖: 종합소득금액 4,500만 원
  var YOUTH_RATE_PCT = 15;            // 2027년 청년 퇴직연금계좌 15%(소득세법 제59조의3 제1항, 법률 제22151호)
  var PRIVATE_PENSION_THRESHOLD = 15000000; // 사적연금 분리과세 기준 연 1,500만 원
  var SEPARATE_OVER_PCT = 16.5;       // 1,500만 원 초과 시 분리과세 선택 16.5% (15% + 지방세 10%)
  var SURRENDER_PCT = 16.5;           // 연금외수령 기타소득세 16.5% (15% + 지방세 10%)
  var AGE_RATES = { under70: 5.5, '70s': 4.4, '80plus': 3.3 }; // 지방소득세 포함
  var AGE_INCOME_RATES = { under70: 5, '70s': 4, '80plus': 3 }; // 소득세만
  var LIFE_RATE_PCT = 3.3;            // 종신계약 3%(지방세 포함 3.3%), 2026.1.1. 수령분부터

  // 연봉 간이 추정 상수 (2026년 귀속, 기존 연말정산 계산기와 동일)
  var BASIC_DEDUCTION = 1500000;
  var STANDARD_CREDIT = 130000;
  var EARNED_DED_CAP = 20000000;
  var NP_RATE = 0.0475, NP_LOW = 410000, NP_HIGH = 6590000;
  var HI_RATE = 0.03595, HI_LOW = 10080, HI_HIGH = 4591740;
  var LTC_RATIO = 0.9448 / 7.19;
  var EI_RATE = 0.009;

  var SCENARIOS = [
    { label: '연금저축 600만 원 단독', pension: 600, irp: 0, isa: 0 },
    { label: '연금저축 600 + IRP 300', pension: 600, irp: 300, isa: 0 },
    { label: 'IRP 900만 원 단독', pension: 0, irp: 900, isa: 0 },
    { label: '연금저축 900만 원 단독', pension: 900, irp: 0, isa: 0 },
    { label: '연금저축 600 + IRP 600', pension: 600, irp: 600, isa: 0 },
    { label: '연금저축 600 + IRP 300 + ISA 3,000만 전환', pension: 600, irp: 300, isa: 3000 },
    { label: 'IRP 900 + ISA 5,000만 전환', pension: 0, irp: 900, isa: 5000 }
  ];

  // ---------- 유틸 ----------
  function fmtWon(n) {
    n = Math.round(n || 0);
    var neg = n < 0;
    return (neg ? '-' : '') + Math.abs(n).toLocaleString('ko-KR') + '원';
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

  var roundWon = function (x) { return isFinite(x) ? Math.floor(x + 0.5 + 1e-7) : 0; };
  var floor10 = function (x) { return Math.floor(x / 10 + 1e-6) * 10; };
  var floor1000 = function (x) { return Math.floor(x / 1000 + 1e-9) * 1000; };
  var floorWon = function (x) { return Math.floor(x + 1e-6); };

  function toWon(man) {
    var v = Number(man);
    if (!isFinite(v) || v < 0) v = 0;
    return roundWon(v * 10000);
  }

  function pctWithLocal(ratePct) {
    // 15 → 16.5, 12 → 13.2 (소수 둘째 자리 반올림)
    return Math.round(ratePct * 1.1 * 100) / 100;
  }

  function fmtRatePct(v) {
    // 16.5 → '16.5%', 13.2 → '13.2%', 16 → '16%'
    var r = Math.round((v || 0) * 100) / 100;
    return (Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : String(r)) + '%';
  }

  // ---------- 소득세법 계산 (총급여 간편 추정용, 2026년 귀속) ----------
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

  // 총급여(원) → 간이 추정 결정세액(소득세, 연금계좌 공제 전)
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

  // ---------- 세액공제 핵심 계산 (순수 함수) ----------
  function coreCredit(opt) {
    var incomeType = opt.incomeType === 'business' ? 'business' : 'employee';
    var year = Number(opt.year) === 2027 ? 2027 : 2026;
    var youth = !!opt.youth && year === 2027;
    var lowBracket = !!opt.lowBracket;
    var basePct = lowBracket ? RATE_LOW_BRACKET : RATE_HIGH_BRACKET;

    var bankW = toWon(opt.pension || 0);
    var irpW = toWon(opt.irp || 0);
    var isaW = toWon(opt.isa || 0);

    var bankEligible = Math.min(bankW, PENSION_CAP);
    var irpBasic = Math.min(irpW, Math.max(0, COMBINED_CAP - bankEligible));
    var isaRawAmt = floorWon(isaW * ISA_ADD_RATE);
    var isaAddCap = Math.min(isaRawAmt, ISA_ADD_CAP);
    var pool = bankEligible + irpW + isaW;
    var totalCap = COMBINED_CAP + isaAddCap;
    var eligibleTotal = Math.min(pool, totalCap);
    var isaEligible = Math.max(0, eligibleTotal - bankEligible - irpBasic);

    var bankExcess = bankW - bankEligible;
    var combinedExcess = Math.max(0, (bankEligible + irpW) - COMBINED_CAP);
    var isaExcess = isaW - isaEligible;
    var isaCapApplied = isaRawAmt > ISA_ADD_CAP;

    var irpPct = youth ? YOUTH_RATE_PCT : basePct;
    var isaPct = youth ? YOUTH_RATE_PCT : basePct;

    var bankIncome = roundWon(bankEligible * basePct / 100);
    var irpIncome = roundWon(irpBasic * irpPct / 100);
    var isaIncome = roundWon(isaEligible * isaPct / 100);
    var incomeTax = bankIncome + irpIncome + isaIncome;
    var fullLocal = floor10(incomeTax * LOCAL_PCT / 100);

    // 적용 공제율 라벨
    var usedRates = [];
    if (bankEligible > 0) usedRates.push(basePct);
    if (irpBasic > 0) usedRates.push(irpPct);
    if (isaEligible > 0) usedRates.push(isaPct);
    var uniq = [];
    for (var i = 0; i < usedRates.length; i++) if (uniq.indexOf(usedRates[i]) < 0) uniq.push(usedRates[i]);
    var mixed = uniq.length > 1;
    var primaryPct = uniq.length ? uniq[uniq.length - 1] : basePct; // 혼합이면 더 높은(15%) 기준
    if (uniq.indexOf(15) >= 0) primaryPct = 15;
    var rateLabel;
    if (!mixed) rateLabel = fmtRatePct(pctWithLocal(primaryPct));
    else rateLabel = fmtRatePct(pctWithLocal(15)) + '·' + fmtRatePct(pctWithLocal(12)) + ' 혼합';

    var basicUsed = bankEligible + irpBasic;
    var basicRemain = Math.max(0, COMBINED_CAP - basicUsed);
    var bankRemain = Math.max(0, PENSION_CAP - bankEligible);
    var extraPct = youth ? YOUTH_RATE_PCT : basePct;
    var extraIncome = basicRemain > 0 ? roundWon(basicRemain * extraPct / 100) : 0;
    var extraLocal = basicRemain > 0 ? floor10(extraIncome * LOCAL_PCT / 100) : 0;
    var extraRefund = extraIncome + extraLocal;

    var isaCapRemain = Math.max(0, ISA_ADD_CAP - isaAddCap);
    var isaNeededTransfer = isaCapRemain * 10;
    var isaPotentialIncome = isaCapRemain > 0 ? roundWon(isaCapRemain * isaPct / 100) : 0;
    var isaPotentialLocal = isaCapRemain > 0 ? floor10(isaPotentialIncome * LOCAL_PCT / 100) : 0;
    var isaPotentialRefund = isaPotentialIncome + isaPotentialLocal;

    var paidTotal = bankW + irpW + isaW;
    var overAnnualLimit = Math.max(0, (bankW + irpW) - ANNUAL_PAID_LIMIT);

    return {
      incomeType: incomeType, year: year, youthApplied: youth,
      lowBracket: lowBracket, baseRatePct: basePct, irpRatePct: irpPct, isaRatePct: isaPct,
      rateLabel: rateLabel, mixed: mixed,
      rates: {
        bankPct: basePct, irpPct: irpPct, isaPct: isaPct,
        bankWithLocal: pctWithLocal(basePct), irpWithLocal: pctWithLocal(irpPct), isaWithLocal: pctWithLocal(isaPct)
      },
      paid: { bank: bankW, irp: irpW, isa: isaW, total: paidTotal },
      limit: {
        pensionCap: PENSION_CAP, combinedCap: COMBINED_CAP, isaAddCap: isaAddCap, isaRawAmt: isaRawAmt,
        isaCapApplied: isaCapApplied, pool: pool, totalCap: totalCap, eligibleTotal: eligibleTotal,
        bankEligible: bankEligible, irpBasic: irpBasic, isaEligible: isaEligible,
        bankExcess: bankExcess, combinedExcess: combinedExcess, isaExcess: isaExcess,
        overAnnualLimit: overAnnualLimit
      },
      tax: {
        bankIncome: bankIncome, irpIncome: irpIncome, isaIncome: isaIncome,
        incomeTax: incomeTax, fullLocal: fullLocal
      },
      remaining: {
        basicUsed: basicUsed, basicRemain: basicRemain, bankRemain: bankRemain,
        extraIncome: extraIncome, extraLocal: extraLocal, extraRefund: extraRefund,
        isaCapRemain: isaCapRemain, isaNeededTransfer: isaNeededTransfer,
        isaPotentialIncome: isaPotentialIncome, isaPotentialLocal: isaPotentialLocal, isaPotentialRefund: isaPotentialRefund
      }
    };
  }

  // 시나리오 비교 (결정세액 한도 미적용 기준)
  function buildScenarios(opt) {
    var rows = [];
    var curPension = Number(opt.pension) || 0;
    var curIrp = Number(opt.irp) || 0;
    var curIsa = Number(opt.isa) || 0;
    for (var i = 0; i < SCENARIOS.length; i++) {
      var sc = SCENARIOS[i];
      var c = coreCredit({
        incomeType: opt.incomeType, year: opt.year, youth: opt.youth, lowBracket: opt.lowBracket,
        pension: sc.pension, irp: sc.irp, isa: sc.isa
      });
      var localTax = floor10(c.tax.incomeTax * LOCAL_PCT / 100);
      rows.push({
        label: sc.label, pension: sc.pension, irp: sc.irp, isa: sc.isa,
        paid: c.paid.total, eligible: c.limit.eligibleTotal,
        excess: c.paid.total - c.limit.eligibleTotal,
        rateLabel: c.rateLabel, incomeTax: c.tax.incomeTax, localTax: localTax,
        totalCredit: c.tax.incomeTax + localTax,
        active: curPension === sc.pension && curIrp === sc.irp && curIsa === sc.isa
      });
    }
    return rows;
  }

  function computeCredit(st) {
    st = st || {};
    var incomeType = st.incomeType === 'business' ? 'business' : 'employee';
    var year = Number(st.year) === 2027 ? 2027 : 2026;
    var youth = !!st.youth && year === 2027;
    var incomeProvided = st.income !== null && st.income !== undefined && st.income !== '' && isFinite(Number(st.income));
    var incomeMan = incomeProvided ? Math.max(0, Number(st.income)) : 0;
    var pensionMan = Math.max(0, Number(st.pension) || 0);
    var irpMan = Math.max(0, Number(st.irp) || 0);
    var isaMan = Math.max(0, Number(st.isa) || 0);
    var capMode = (st.capMode === 'direct' || st.capMode === 'salary') ? st.capMode : 'none';
    var dtProvided = st.decisionTax !== null && st.decisionTax !== undefined && st.decisionTax !== '' && isFinite(Number(st.decisionTax));
    var decisionTaxMan = dtProvided ? Math.max(0, Number(st.decisionTax)) : null;

    var thresholdMan = (incomeType === 'employee') ? THRESH_EMPLOYEE / 10000 : THRESH_BUSINESS / 10000;
    var lowBracket = incomeMan <= thresholdMan;

    var has = incomeProvided || (pensionMan + irpMan + isaMan) > 0;

    var core = coreCredit({
      incomeType: incomeType, year: year, youth: youth, lowBracket: lowBracket,
      pension: pensionMan, irp: irpMan, isa: isaMan
    });

    var warnings = [];
    var codes = [];
    function add(code, text) { codes.push(code); warnings.push(text); }

    // 결정세액 한도
    var effectiveCapMode = capMode;
    if (capMode === 'salary' && incomeType === 'business') effectiveCapMode = 'none';
    var cap = null;
    var estimate = null;
    if (has) {
      if (effectiveCapMode === 'direct') {
        if (decisionTaxMan !== null) cap = roundWon(decisionTaxMan * 10000);
      } else if (effectiveCapMode === 'salary') {
        if (incomeProvided) {
          estimate = estimateDeterminedTax(incomeMan * 10000);
          cap = estimate.determined;
        }
      }
    }
    var incomeTax = core.tax.incomeTax;
    var appliedIncome = cap === null ? incomeTax : Math.min(incomeTax, cap);
    var capped = cap !== null && cap < incomeTax;
    var lost = incomeTax - appliedIncome;
    var appliedLocal = floor10(appliedIncome * LOCAL_PCT / 100);
    var totalCredit = appliedIncome + appliedLocal;

    if (has) {
      // 1. 적용 연도
      if (year === 2026) {
        add('deadline_2026', '2026년 귀속은 2026년 12월 31일(목)까지 납입·처리가 끝난 금액만 인정됩니다. IRP는 오후 4~5시에 마감하는 금융사가 많으니 30일(수)까지 넣는 게 안전합니다.');
      } else {
        add('year_2027', '2027년 귀속(2027년 1월 1일 이후 납입분) 기준입니다. 2027년 1~2월에 하는 2026년 귀속 연말정산에는 2026년 기준(16.5%·13.2%)이 적용됩니다.');
      }
      // 2. 소득 기준
      if (!incomeProvided) {
        add('income_empty', '총급여(종합소득금액)를 입력하지 않아 ' + thresholdMan.toLocaleString('ko-KR') + '만 원 이하(15%, 지방세 포함 16.5%)로 가정했습니다.');
      } else if (incomeMan === thresholdMan) {
        add('threshold_exact', thresholdMan.toLocaleString('ko-KR') + '만 원과 정확히 같아 15% 구간(이하)입니다. 1원이라도 넘으면 12% 구간(지방세 포함 13.2%)으로 내려갑니다.');
      } else if (incomeMan > thresholdMan && incomeMan <= thresholdMan + 100) {
        add('threshold_over_near', '기준 ' + thresholdMan.toLocaleString('ko-KR') + '만 원을 100만 원 이내로 넘어 12% 구간(13.2%)입니다. 비과세 소득(식대 등)을 빼면 총급여가 기준 이하가 될 수 있으니 급여명세서·홈택스로 실제 총급여를 확인하세요.');
      } else if (incomeMan < thresholdMan && incomeMan >= thresholdMan - 100) {
        add('threshold_under_near', '기준 ' + thresholdMan.toLocaleString('ko-KR') + '만 원에 가까운 15% 구간(16.5%)입니다. 비과세 소득을 빼기 전 연봉으로 입력했다면 실제 총급여가 1원이라도 넘지 않는지 확인하세요(넘으면 13.2%).');
      }
      // 3. 2027 청년 퇴직연금 15%
      if (core.youthApplied && core.baseRatePct === 12) {
        add('youth_estimated', '청년 퇴직연금계좌(IRP·DC) 15% 적용은 대통령령으로 정하는 청년(정부안 만 15~34세·병역 최대 6년 가산)에 한정되며, 청년 기준 시행령이 아직 공포되지 않았습니다(2026-12-28 기준). 체크 시 15% 적용으로 계산한 가정입니다.');
      }
      // 4. 연금저축 600만 초과
      if (core.limit.bankExcess > 0) {
        add('pension_over_600', '연금저축 납입액 중 600만 원을 넘는 ' + fmtWon(core.limit.bankExcess) + '은 세액공제 대상이 아닙니다. IRP를 함께 넣으면 합산 900만 원까지 공제받을 수 있습니다(16.5% 구간이면 연금저축 초과분 300만 원당 495,000원 손실).');
      }
      // 5. 합산 900만 초과
      if (core.limit.combinedExcess > 0) {
        add('irp_over_cap', '연금저축 600만 원 이내 금액과 IRP를 합한 금액 중 900만 원을 넘는 ' + fmtWon(core.limit.combinedExcess) + '은 세액공제 대상이 아닙니다(과세이연만 됩니다).');
      }
      // 6. ISA 300만 상한
      if (core.limit.isaCapApplied) {
        add('isa_over_300', 'ISA 전환금액의 10%는 ' + fmtWon(core.limit.isaRawAmt) + '이지만 추가 한도 상한 300만 원이 적용되었습니다. 추가 한도는 전환금액의 10%와 300만 원 중 적은 금액입니다.');
      }
      // 7. ISA 전환계좌 가정
      if (core.paid.isa > 0) {
        add('isa_assumed_irp', 'ISA 전환금액은 퇴직연금계좌(IRP)로 납입한 것으로 가정했습니다. 연금저축계좌로 넣으면 연금저축 600만 원 한도에 걸릴 수 있으니 IRP로 옮기는 편이 안전합니다. 전환금액도 연금계좌 납입액에 포함되어 기본 900만 원 한도를 먼저 채웁니다.');
      }
      // 8. 연 1,800만 납입한도
      if (core.limit.overAnnualLimit > 0) {
        add('over_annual_1800', '연금계좌 연간 납입한도 1,800만 원을 넘는 ' + fmtWon(core.limit.overAnnualLimit) + '이 있습니다(소득세법 시행령 제40조의2 제2항). ISA 전환금액·주택차액 등은 별도 한도입니다.');
      }
      // 9. 한도 모드 관련
      if (capMode === 'salary' && incomeType === 'business') {
        add('salary_employee_only', '총급여 간편 추정은 근로소득자만 지원합니다. 종합소득자는 결정세액 직접 입력을 이용하세요 — 한도 미적용으로 계산했습니다.');
      }
      if (effectiveCapMode === 'salary' && !incomeProvided) {
        add('salary_empty', '총급여를 입력하지 않아 결정세액 한도를 적용하지 못했습니다.');
      }
      if (effectiveCapMode === 'direct' && decisionTaxMan === null) {
        add('cap_empty', '결정세액을 입력하지 않아 한도를 적용하지 않았습니다.');
      }
      if (cap !== null && cap === 0) {
        add('cap_zero', '결정세액이 0원입니다. 낼 세금이 없으면 연금저축·IRP에 넣어도 돌려받을 세액공제가 없습니다.');
      }
      if (capped) {
        add('cap_applied', '결정세액 한도 ' + fmtWon(cap) + '이 적용되어 소득세 공제가 ' + fmtWon(lost) + ' 줄었습니다(이월공제 없음).');
      }
    }

    var scenarios = buildScenarios({
      incomeType: incomeType, year: year, youth: youth, lowBracket: lowBracket,
      pension: pensionMan, irp: irpMan, isa: isaMan
    });

    return {
      has: has,
      incomeType: incomeType, year: year, youthApplied: core.youthApplied,
      capMode: effectiveCapMode, capModeInput: capMode,
      incomeProvided: incomeProvided, incomeMan: incomeMan, thresholdMan: thresholdMan,
      lowBracket: lowBracket, baseRatePct: core.baseRatePct,
      rateLabel: core.rateLabel, mixed: core.mixed,
      paidTotal: core.paid.total,
      eligibleTotal: core.limit.eligibleTotal,
      bankEligible: core.limit.bankEligible, irpBasic: core.limit.irpBasic, isaEligible: core.limit.isaEligible,
      isaAddCap: core.limit.isaAddCap,
      incomeTax: incomeTax, fullLocal: core.tax.fullLocal,
      appliedIncome: appliedIncome, appliedLocal: appliedLocal, totalCredit: totalCredit,
      capped: capped, lost: lost,
      capInfo: {
        mode: effectiveCapMode, cap: cap, appliedIncome: appliedIncome, capped: capped, lost: lost, estimate: estimate
      },
      rates: core.rates, limit: core.limit, tax: core.tax, remaining: core.remaining,
      paid: core.paid,
      scenarios: scenarios,
      warnings: warnings, warningCodes: codes
    };
  }

  // ---------- 연금 수령·중도해지 세금 계산 (순수 함수) ----------
  function normalizeAge(a) {
    return (a === '70s' || a === '80plus') ? a : 'under70';
  }

  function ageLabel(a) {
    return { under70: '55~69세', '70s': '70~79세', '80plus': '80세 이상' }[a] || '55~69세';
  }

  function computeWithdraw(st) {
    st = st || {};
    var corpusMan = Math.max(0, Number(st.corpus) || 0);
    var corpus = toWon(corpusMan);
    var age = normalizeAge(st.age);
    var life = !!st.life;
    var wmode = st.wmode === 'annual' ? 'annual' : 'years';
    var yearsProvided = st.years !== null && st.years !== undefined && st.years !== '' && isFinite(Number(st.years)) && Number(st.years) > 0;
    var annualProvided = st.annual !== null && st.annual !== undefined && st.annual !== '' && isFinite(Number(st.annual)) && Number(st.annual) > 0;
    var yearsVal = wmode === 'years' && yearsProvided ? Number(st.years) : null;
    var annualValMan = wmode === 'annual' && annualProvided ? Number(st.annual) : null;
    var has = corpus > 0 && (wmode === 'years' ? yearsVal !== null : annualValMan !== null);

    var zero = {
      has: false, corpus: corpus, corpusMan: corpusMan, age: age, life: life, wmode: wmode,
      years: yearsVal, annualMan: 0, annual: 0, impliedYears: 0,
      ageRatePct: AGE_RATES[age], ratePct: life ? LIFE_RATE_PCT : AGE_RATES[age],
      incomeTaxPct: life ? 3 : AGE_INCOME_RATES[age],
      annualIncomeTax: 0, annualLocalTax: 0, annualTax: 0, annualAfter: 0,
      totalTax: 0, totalAfter: 0, effectiveRatePct: 0,
      thresholdExceeded: false,
      separateOver: { income: 0, local: 0, tax: 0, after: 0 },
      surrender: { income: 0, local: 0, tax: 0, after: 0 },
      hardship: { income: 0, local: 0, tax: 0, after: 0 },
      limit1: 0, limitExcess: 0, limitExcessTax: 0,
      rateTable: [], compareRows: [],
      warnings: [], warningCodes: []
    };
    if (!has) return zero;

    var annual = wmode === 'years' ? roundWon(corpus / yearsVal) : toWon(annualValMan);
    if (!(annual > 0)) return zero;
    var impliedYears = corpus / annual;

    var ageRatePct = AGE_RATES[age];
    var ratePct = life ? Math.min(ageRatePct, LIFE_RATE_PCT) : ageRatePct;
    // 소득세율: 지방소득세 포함 세율 5.5·4.4·3.3 → 5%·4%·3% (부동소수점 오차 방지 위해 직접 매핑)
    var incomeRatePct = ratePct === 5.5 ? 5 : (ratePct === 4.4 ? 4 : 3);

    var annualIncomeTax = floorWon(annual * incomeRatePct / 100);
    var annualLocalTax = floor10(annualIncomeTax * LOCAL_PCT / 100);
    var annualTax = annualIncomeTax + annualLocalTax;
    var annualAfter = annual - annualTax;
    var totalTax = roundWon(annualTax * impliedYears);
    var totalAfter = corpus - totalTax;
    var effectiveRatePct = corpus > 0 ? Math.round(totalTax / corpus * 100 * 100) / 100 : 0;

    var thresholdExceeded = annual > PRIVATE_PENSION_THRESHOLD;

    var sepIncome = floorWon(annual * 15 / 100);
    var sepLocal = floor10(sepIncome * LOCAL_PCT / 100);
    var separateOver = { income: sepIncome, local: sepLocal, tax: sepIncome + sepLocal, after: annual - sepIncome - sepLocal };

    var surIncome = floorWon(corpus * 15 / 100);
    var surLocal = floor10(surIncome * LOCAL_PCT / 100);
    var surrender = { income: surIncome, local: surLocal, tax: surIncome + surLocal, after: corpus - surIncome - surLocal };

    var hdIncome = floorWon(corpus * incomeRatePct / 100);
    var hdLocal = floor10(hdIncome * LOCAL_PCT / 100);
    var hardship = { income: hdIncome, local: hdLocal, tax: hdIncome + hdLocal, after: corpus - hdIncome - hdLocal };

    var limit1 = floorWon(corpus * 12 / 100); // 1년차 연금수령한도 = 평가액 ÷ (11 − 1) × 120%
    var limitExcess = Math.max(0, annual - limit1);
    var lexIncome = floorWon(limitExcess * 15 / 100);
    var lexLocal = floor10(lexIncome * LOCAL_PCT / 100);
    var limitExcessTax = lexIncome + lexLocal;

    var warnings = [];
    var codes = [];
    function add(code, text) { codes.push(code); warnings.push(text); }

    if (thresholdExceeded) {
      add('over_1500', '연간 연금액 ' + fmtWon(annual) + '이 사적연금 분리과세 기준 1,500만 원을 넘습니다. 넘는 부분이 아니라 전액이 종합과세 또는 16.5% 분리과세 대상이 됩니다(연금소득공제 미적용). 연금 수령액을 1,500만 원 이하로 나누는 방안을 검토하세요.');
    }
    if (limitExcess > 0) {
      add('over_limit', '연간 연금액 ' + fmtWon(annual) + '이 1년차 연금수령한도 ' + fmtWon(limit1) + '(적립금의 12%)를 넘습니다. 초과분 ' + fmtWon(limitExcess) + '은 연금외수령으로 보아 기타소득세 16.5%(약 ' + fmtWon(limitExcessTax) + ')가 붙습니다. 한도는 2년차부터 매년 달라집니다.');
    }

    // 나이·종신별 비교표
    var rateTable = [];
    var keys = ['under70', '70s', '80plus', 'life'];
    for (var k = 0; k < keys.length; k++) {
      var kk = keys[k];
      var rp = kk === 'life' ? LIFE_RATE_PCT : AGE_RATES[kk];
      var ir = kk === 'life' ? 3 : AGE_INCOME_RATES[kk];
      var inc = floorWon(annual * ir / 100);
      var loc = floor10(inc * LOCAL_PCT / 100);
      var tx = inc + loc;
      rateTable.push({
        key: kk, label: kk === 'life' ? '종신계약 (나이 무관)' : ageLabel(kk),
        ratePct: rp, incomeTaxPct: ir,
        annualIncomeTax: inc, annualLocalTax: loc, annualTax: tx, annualAfter: annual - tx,
        totalTax: roundWon(tx * impliedYears),
        active: life ? kk === 'life' : kk === age
      });
    }

    // 연금 수령 vs 중도해지 비교 행
    var compareRows = [
      {
        key: 'pensionAge', label: '연금 수령 — 나이별 원천징수 (' + fmtPct1(ratePct) + ')',
        base: annual, rateText: fmtPct1(ratePct),
        tax: annualTax, after: annualAfter,
        note: thresholdExceeded ? '1,500만 원 초과 → 아래 16.5% 분리과세 또는 종합과세 대상 (원천징수는 중간납부)' : '연 1,500만 원 이하 → 이 세율의 분리과세로 과세 종결',
        active: !thresholdExceeded
      },
      {
        key: 'pension165', label: '연금 수령 — 16.5% 분리과세 (1,500만 원 초과 시 선택)',
        base: annual, rateText: '16.5%',
        tax: separateOver.tax, after: separateOver.after,
        note: '전액 16.5%(소득세 15% + 지방세 1.5%), 연금소득공제 미적용. 종합과세와 유리한 쪽을 선택(소득세법 제64조의4)',
        active: thresholdExceeded
      },
      {
        key: 'comprehensive', label: '연금 수령 — 종합과세 (1,500만 원 초과 시 선택)',
        base: annual, rateText: '기본세율 6~45%',
        tax: null, after: null,
        note: '다른 소득과 합산. 연금소득공제(한도 900만 원) 적용 후 기본세율 — 다른 소득이 적으면 유리, 한계세율이 15%를 넘으면 16.5% 선택이 유리',
        active: false
      },
      {
        key: 'surrender', label: '중도해지 (연금외수령) — 기타소득세 16.5%',
        base: corpus, rateText: '16.5%',
        tax: surrender.tax, after: surrender.after,
        note: '세액공제 받은 납입액 + 운용수익 전액. 부득이한 사유에 해당하지 않을 때',
        active: false
      },
      {
        key: 'hardship', label: '부득이한 사유 인출 — 연금소득세 ' + fmtPct1(ratePct),
        base: corpus, rateText: fmtPct1(ratePct),
        tax: hardship.tax, after: hardship.after,
        note: '3개월 이상 요양·사망·해외이주·파산·개인회생·천재지변·금융사 영업정지 등, 확인일부터 6개월 내 서류 제출(시행령 제20조의2)',
        active: false
      }
    ];

    return {
      has: true, corpus: corpus, corpusMan: corpusMan, age: age, life: life, wmode: wmode,
      years: yearsVal, annualMan: annual / 10000, annual: annual, impliedYears: impliedYears,
      ageRatePct: ageRatePct, ratePct: ratePct, incomeTaxPct: incomeRatePct,
      annualIncomeTax: annualIncomeTax, annualLocalTax: annualLocalTax, annualTax: annualTax, annualAfter: annualAfter,
      totalTax: totalTax, totalAfter: totalAfter, effectiveRatePct: effectiveRatePct,
      thresholdExceeded: thresholdExceeded,
      separateOver: separateOver, surrender: surrender, hardship: hardship,
      limit1: limit1, limitExcess: limitExcess, limitExcessTax: limitExcessTax,
      rateTable: rateTable, compareRows: compareRows,
      warnings: warnings, warningCodes: codes
    };
  }

  // ======================================================================
  // DOM 렌더링 (브라우저 전용)
  // ======================================================================
  var state = {
    incomeType: 'employee', year: 2026, youth: false, capMode: 'none',
    wAge: 'under70', wLife: false, wmode: 'years'
  };

  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function readCreditState() {
    return {
      incomeType: state.incomeType,
      year: state.year,
      youth: state.year === 2027 ? state.youth : false,
      income: rawNum('income'),
      pension: num('pension'),
      irp: num('irp'),
      isa: num('isa'),
      capMode: state.capMode,
      decisionTax: rawNum('decisionTax')
    };
  }

  function syncCreditButtons() {
    document.querySelectorAll('.itype-btn').forEach(function (b) {
      var on = b.getAttribute('data-itype') === state.incomeType;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.year-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-year')) === state.year;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.capmode-btn').forEach(function (b) {
      var on = b.getAttribute('data-capmode') === state.capMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('incomeLabel')) $('incomeLabel').textContent = state.incomeType === 'business' ? '종합소득금액' : '총급여 (세전 연봉)';
    if ($('incomeUnit')) $('incomeUnit').textContent = '만원';
    if ($('thresholdNote')) {
      $('thresholdNote').textContent = state.incomeType === 'business'
        ? '근로소득 외 종합소득이 있으면 종합소득금액 4,500만 원 이하일 때 15%(지방세 포함 16.5%), 초과 시 12%(13.2%)입니다(소득세법 제59조의3 제1항).'
        : '근로소득만 있으면 총급여 5,500만 원 이하일 때 15%(지방세 포함 16.5%), 초과 시 12%(13.2%)입니다. 비과세 소득(식대 등)은 총급여에서 빠집니다.';
    }
    if ($('youthField')) $('youthField').hidden = state.year !== 2027;
    if ($('youthChk')) $('youthChk').checked = state.year === 2027 && state.youth;
    if ($('directField')) $('directField').hidden = state.capMode !== 'direct';
    if ($('salaryField')) $('salaryField').hidden = state.capMode !== 'salary';
    var salBtn = document.querySelector('.capmode-btn[data-capmode="salary"]');
    if (salBtn) salBtn.hidden = state.incomeType === 'business';
  }

  function renderCredit() {
    var st = readCreditState();
    var r = computeCredit(st);
    if (!$('resAmount')) return;

    if (!r.has) {
      $('resAmount').textContent = '—';
      if ($('resSub')) $('resSub').textContent = '총급여와 연금저축·IRP·ISA 전환 납입액을 입력하면 예상 세액공제 환급액(국세 + 지방소득세)과 한도까지 남은 금액을 바로 계산합니다.';
      if ($('resBadge')) { $('resBadge').style.display = 'none'; $('resBadge').textContent = ''; }
      if ($('resBadge2')) { $('resBadge2').style.display = 'none'; $('resBadge2').textContent = ''; }
      if ($('resBox')) $('resBox').style.display = 'none';
      ['statEligible', 'statRate', 'statIncome', 'statLocal', 'statTotal', 'statRemain', 'statExtra', 'statPaid'].forEach(function (id) {
        if ($(id)) $(id).textContent = '—';
      });
      if ($('breakdownBody')) $('breakdownBody').innerHTML = '<tr><td>총급여와 납입액을 입력하면 세액공제 계산 단계가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
      if ($('warnings')) $('warnings').innerHTML = '';
      if ($('limitBody')) $('limitBody').innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted)">납입액을 입력하면 공제 대상 납입액 산정 내역이 표시됩니다.</td></tr>';
      if ($('limitNote')) $('limitNote').textContent = '';
      if ($('remainBox')) $('remainBox').innerHTML = '<p class="compare-note">총급여와 납입액을 입력하면 한도까지 남은 금액과 추가 납입 시 받을 수 있는 환급액을 계산합니다.</p>';
      renderScenarioTable(r);
      return;
    }

    var lim = r.limit;
    var rem = r.remaining;

    $('resAmount').textContent = fmtWon(r.totalCredit);
    if ($('resBadge')) {
      var b1 = $('resBadge');
      b1.style.display = 'inline-block';
      if (r.capped) { b1.className = 'res-badge floor'; b1.textContent = '결정세액 한도 적용 · ' + fmtWon(r.lost) + ' 잘림'; }
      else if (r.eligibleTotal === 0) { b1.className = 'res-badge floor'; b1.textContent = '공제 대상 납입액 없음'; }
      else { b1.className = 'res-badge cap'; b1.textContent = '공제 대상 ' + fmtWon(r.eligibleTotal) + ' · ' + r.rateLabel; }
    }
    if ($('resBadge2')) {
      var b2 = $('resBadge2');
      b2.style.display = 'inline-block';
      b2.className = 'res-badge mid';
      var yrTail = r.year === 2026 ? '2026년 귀속 · 12월 31일 마감' : '2027년 귀속 · 1월 1일 이후 납입분';
      b2.textContent = yrTail + (r.youthApplied ? ' · 청년 IRP 15% 가정' : '');
    }

    var subParts = [];
    subParts.push('소득세 ' + fmtWon(r.appliedIncome) + ' + 지방소득세 ' + fmtWon(r.appliedLocal));
    subParts.push(r.incomeType === 'employee' ? ('총급여 ' + (r.incomeProvided ? r.incomeMan.toLocaleString('ko-KR') + '만 원' : '미입력') + (r.lowBracket ? ' (15% 구간)' : ' (12% 구간)'))
      : ('종합소득금액 ' + (r.incomeProvided ? r.incomeMan.toLocaleString('ko-KR') + '만 원' : '미입력') + (r.lowBracket ? ' (15% 구간)' : ' (12% 구간)')));
    if (r.capInfo.cap !== null) subParts.push('결정세액 한도 ' + fmtWon(r.capInfo.cap));
    if ($('resSub')) $('resSub').textContent = subParts.join(' · ');

    $('statEligible').textContent = fmtWon(r.eligibleTotal) + ' (연금저축 ' + fmtWon(r.bankEligible) + ' + IRP ' + fmtWon(r.irpBasic) + ' + ISA ' + fmtWon(r.isaEligible) + ')';
    var rateDetail = r.mixed
      ? ('연금저축 ' + r.rates.bankPct + '% · IRP·ISA ' + r.rates.irpPct + '% + 지방세 10%')
      : ('소득세 ' + r.baseRatePct + '% + 지방세 10%');
    $('statRate').textContent = r.rateLabel + ' (' + rateDetail + ')';
    $('statIncome').textContent = fmtWon(r.appliedIncome);
    $('statLocal').textContent = fmtWon(r.appliedLocal);
    $('statTotal').textContent = fmtWon(r.totalCredit);
    $('statRemain').textContent = rem.basicRemain > 0 ? fmtWon(rem.basicRemain) : '기본 한도 소진';
    $('statExtra').textContent = rem.basicRemain > 0 ? '+' + fmtWon(rem.extraRefund) : (rem.isaCapRemain > 0 ? 'ISA 전환 시 최대 +' + fmtWon(rem.isaPotentialRefund) : '0원');
    $('statPaid').textContent = fmtWon(r.paidTotal) + (r.paidTotal > 0 ? ' (공제 대상 ' + fmtPct1(r.paidTotal > 0 ? r.eligibleTotal / r.paidTotal * 100 : 0) + ')' : '');

    if ($('resBox')) {
      $('resBox').style.display = 'block';
      var lines = [];
      lines.push('세액공제 합계 <strong>' + fmtWon(r.totalCredit) + '</strong> = 소득세 ' + fmtWon(r.appliedIncome) + ' + 지방소득세 ' + fmtWon(r.appliedLocal) + ' (공제 대상 ' + fmtWon(r.eligibleTotal) + ' × ' + r.rateLabel + ')');
      if (r.capped) lines.push('결정세액 한도 ' + fmtWon(r.capInfo.cap) + '으로 소득세 공제가 ' + fmtWon(r.lost) + ' 줄었습니다(이월공제 없음).');
      if (rem.basicRemain > 0) lines.push('한도까지 <strong>' + fmtWon(rem.basicRemain) + '</strong> 남았습니다 — 추가 납입하면 <strong>+' + fmtWon(rem.extraRefund) + '</strong> 더 돌려받을 수 있습니다.');
      else lines.push('기본 한도 900만 원을 모두 채웠습니다. 더 넣으면 세액공제는 늘지 않고 과세이연만 됩니다.');
      if (r.year === 2026) lines.push('2026년 귀속은 <strong>12월 31일(목)</strong>까지 납입·처리 완료분만 인정됩니다.');
      $('resBox').innerHTML = lines.join('<br>');
    }

    // 경고
    var w = '';
    for (var wi = 0; wi < r.warnings.length; wi++) w += '<p>' + esc(r.warnings[wi]) + '</p>';
    if ($('warnings')) $('warnings').innerHTML = w;

    // ---------- 계산 상세 ----------
    var h = '';
    var baseLabel = (r.incomeType === 'business' ? '종합소득금액' : '총급여');
    h += '<tr class="section-row"><td colspan="2">1. 소득 기준과 공제율 (' + r.year + '년 귀속)</td></tr>';
    h += row(baseLabel + (r.incomeProvided ? '' : ' (미입력 → 0으로 가정)'), (r.incomeProvided ? fmtWon(r.incomeMan * 10000) : '미입력') + ' · 기준 ' + r.thresholdMan.toLocaleString('ko-KR') + '만 원 ' + (r.lowBracket ? '이하' : '초과'));
    h += row('적용 소득세 공제율', (r.lowBracket ? '15%' : '12%') + ' → 지방소득세 포함 ' + fmtRatePct(pctWithLocal(r.baseRatePct)) + (r.youthApplied ? ' (IRP·ISA 전환분은 청년 15% → 16.5%)' : ''));
    if (r.youthApplied) h += row('2027년 청년 퇴직연금 특례', '체크됨 — IRP·DC 납입분 15% 적용 가정 (시행령 미공포)');

    h += '<tr class="section-row"><td colspan="2">2. 공제 대상 납입액 (연금저축 600만 · 합산 900만 · ISA 전환 추가)</td></tr>';
    h += row('연금저축 납입액', fmtWon(r.paid.bank) + (lim.bankExcess > 0 ? ' (600만 원 초과 ' + fmtWon(lim.bankExcess) + ' 제외)' : ''));
    h += row('연금저축 인정액 (한도 600만 원)', fmtWon(lim.bankEligible) + ' × ' + r.rates.bankPct + '%');
    h += row('IRP 납입액', fmtWon(r.paid.irp) + (lim.combinedExcess > 0 ? ' (합산 한도 초과분 있음)' : ''));
    h += row('IRP 인정액 (합산 900만 원 − 연금저축 인정액)', fmtWon(lim.irpBasic) + ' × ' + r.rates.irpPct + '%');
    h += row('ISA 만기 전환액', fmtWon(r.paid.isa) + (lim.isaCapApplied ? ' (10% = ' + fmtWon(lim.isaRawAmt) + ', 상한 300만 원 적용)' : ''));
    h += row('ISA 전환 추가 한도 (전환액 10%, 최대 300만 원)', fmtWon(lim.isaAddCap) + (lim.isaEligible > 0 ? ' · 공제 대상 ' + fmtWon(lim.isaEligible) + ' × ' + r.rates.isaPct + '%' : ''));
    h += row('공제 대상 납입액 합계 (한도 ' + fmtWon(lim.totalCap) + ')', fmtWon(lim.eligibleTotal), 'total');

    h += '<tr class="section-row"><td colspan="2">3. 세액공제 계산 (소득세 + 지방소득세 10%)</td></tr>';
    h += row('연금저축 소득세 공제 (' + r.rates.bankPct + '%)', fmtWon(r.tax.bankIncome));
    h += row('IRP 소득세 공제 (' + r.rates.irpPct + '%)', fmtWon(r.tax.irpIncome));
    h += row('ISA 전환 소득세 공제 (' + r.rates.isaPct + '%)', fmtWon(r.tax.isaIncome));
    h += row('소득세 공제 계 (국세)', fmtWon(r.incomeTax));
    h += '<tr class="section-row"><td colspan="2">4. 결정세액 한도 적용 (' + (r.capMode === 'none' ? '한도 미적용 — 충분 가정' : (r.capMode === 'direct' ? '결정세액 직접 입력' : '총급여 간편 추정')) + ')</td></tr>';
    if (r.capMode === 'none') {
      h += row('한도 적용', '적용 안 함 — 결정세액이 공제액보다 충분하다고 가정');
    } else if (r.capInfo.cap === null) {
      h += row('한도 적용', r.capMode === 'direct' ? '결정세액 미입력 — 한도 적용 안 함' : '총급여 미입력 — 한도 적용 안 함');
    } else if (r.capMode === 'direct') {
      h += row('결정세액 (연금계좌 공제 전, 소득세)', fmtWon(r.capInfo.cap));
    } else if (r.capInfo.estimate) {
      var e = r.capInfo.estimate;
      h += row('총급여 (간편 추정)', fmtWon(e.gross));
      h += row('근로소득공제', '−' + fmtWon(e.earnedDed));
      h += row('4대보험료 공제 (국민연금·건강·장기요양·고용)', '−' + fmtWon(e.insurance.total));
      h += row('기본공제 (본인 1명)', '−' + fmtWon(e.basicDed));
      h += row('과세표준', fmtWon(e.taxBase));
      h += row('산출세액 (누진세율 6~45%)', fmtWon(e.tax));
      h += row('근로소득세액공제', '−' + fmtWon(e.workCredit));
      h += row('표준세액공제', '−' + fmtWon(e.standardCredit));
      h += row('추정 결정세액 (연금계좌 공제 전)', fmtWon(e.determined), 'total');
    }
    h += row('실제 적용 소득세 공제', fmtWon(r.appliedIncome) + (r.capped ? ' (한도 초과 ' + fmtWon(r.lost) + ' 공제 불가)' : ''), r.capped ? 'total' : '');
    h += row('개인지방소득세 공제 (소득세 공제액의 10%)', fmtWon(r.appliedLocal));
    h += row('세액공제 합계 (국세 + 지방소득세)', fmtWon(r.totalCredit), 'total');
    if ($('breakdownBody')) $('breakdownBody').innerHTML = h;

    // ---------- 공제 대상 납입액 산정표 ----------
    var lh = '';
    lh += '<tr' + (lim.bankExcess > 0 ? ' class="current"' : '') + '><td>연금저축</td><td>' + fmtWon(r.paid.bank) + '</td><td>600만 원</td><td class="save">' + fmtWon(lim.bankEligible) + '</td><td>' +
      (lim.bankExcess > 0 ? '한도 초과 ' + fmtWon(lim.bankExcess) + ' 공제 제외' : '600만 원 이내 전액 인정') + '</td></tr>';
    lh += '<tr' + (lim.combinedExcess > 0 ? ' class="current"' : '') + '><td>IRP (퇴직연금)</td><td>' + fmtWon(r.paid.irp) + '</td><td>합산 900만 원</td><td class="save">' + fmtWon(lim.irpBasic) + '</td><td>' +
      (lim.combinedExcess > 0 ? '합산 한도 초과 ' + fmtWon(lim.combinedExcess) + ' 공제 제외' : (lim.irpBasic === r.paid.irp ? '전액 인정' : '한도까지만')) + '</td></tr>';
    lh += '<tr' + (r.paid.isa > 0 ? ' class="current"' : '') + '><td>ISA 만기 전환</td><td>' + fmtWon(r.paid.isa) + '</td><td>10% · 최대 300만 원</td><td class="save">' + fmtWon(lim.isaEligible) + '</td><td>' +
      (r.paid.isa > 0 ? ('추가 한도 ' + fmtWon(lim.isaAddCap) + ' · 공제 대상 ' + fmtWon(lim.isaEligible)) : '—') + '</td></tr>';
    lh += '<tr class="current"><td><strong>합계</strong></td><td>' + fmtWon(r.paidTotal) + '</td><td>' + fmtWon(lim.totalCap) + '</td><td class="save">' + fmtWon(lim.eligibleTotal) + '</td><td>' +
      (r.paidTotal > lim.eligibleTotal ? '공제 제외 ' + fmtWon(r.paidTotal - lim.eligibleTotal) : '전액 공제 대상') + '</td></tr>';
    if ($('limitBody')) $('limitBody').innerHTML = lh;
    if ($('limitNote')) {
      $('limitNote').textContent = '음영 행은 한도에 걸리거나 입력한 금액이 있는 항목입니다. 연금저축은 단독으로 연 600만 원까지만 인정되고, 연금저축(600만 원 이내)과 IRP 납입액을 합해 연 900만 원까지 인정합니다. ISA 만기 전환금액은 연금계좌 납입액에 포함되어 기본 900만 원 한도를 먼저 채우고, 그 위에 전환금액의 10%(최대 300만 원)를 추가 한도로 인정합니다(연금저축계좌가 아니라 IRP로 납입한 것으로 가정).';
    }

    // ---------- 추가 납입 시뮬레이션 ----------
    var rb = '';
    if (rem.basicRemain > 0) {
      rb += '<p><strong>① 기본 한도까지 남은 금액: ' + fmtWon(rem.basicRemain) + '</strong> — 추가 납입하면 세액공제 <strong>+' + fmtWon(rem.extraRefund) + '</strong>(소득세 +' + fmtWon(rem.extraIncome) + ' + 지방소득세 +' + fmtWon(rem.extraLocal) + ', ' + fmtRatePct(pctWithLocal(r.youthApplied ? 15 : r.baseRatePct)) + ' 기준)</p>';
      rb += '<p>연금저축은 ' + fmtWon(rem.bankRemain) + ' 더 넣을 수 있고, IRP로는 합산 한도까지 ' + fmtWon(rem.basicRemain) + '을 채울 수 있습니다. IRP에만 넣어도 합산 한도 900만 원까지 똑같이 인정됩니다. ' +
        (r.year === 2026 ? '2026년 귀속은 <strong>12월 31일(목)</strong>까지 — 금융사 마감 시각(IRP 오후 4~5시)을 피해 30일(수)까지 넣으세요.' : '2027년 귀속은 2027년 12월 31일까지 납입하면 됩니다.') + '</p>';
    } else {
      rb += '<p><strong>① 기본 한도 900만 원을 모두 채웠습니다.</strong> 더 넣는 금액은 세액공제가 늘지 않고 과세이연만 됩니다(연금계좌 납입한도는 연 1,800만 원).</p>';
    }
    if (rem.isaCapRemain > 0) {
      rb += '<p><strong>② ISA 만기 전환 활용:</strong> 추가 한도 여력 <strong>' + fmtWon(rem.isaCapRemain) + '</strong> — ISA 만기 후 60일 이내에 <strong>' + fmtWon(rem.isaNeededTransfer) + '</strong>을 IRP로 옮기면 세액공제 <strong>+' + fmtWon(rem.isaPotentialRefund) + '</strong>(기본 한도와 별도, ' + fmtRatePct(pctWithLocal(r.youthApplied ? 15 : r.baseRatePct)) + ' 기준)을 더 받을 수 있습니다. 전환금액도 기본 900만 원 한도를 먼저 채웁니다.</p>';
    } else {
      rb += '<p><strong>② ISA 전환 추가 한도(최대 300만 원)는 모두 반영되었습니다.</strong> 2027년부터는 직전 2개 과세기간에 전환금액 공제를 받은 금액을 300만 원에서 차감합니다.</p>';
    }
    rb += '<p><strong>③ 순서 팁:</strong> 연금저축 600만 원 → IRP 300만 원 순으로 채우면 어떤 조합이든 900만 원을 다 인정받을 수 있습니다. 연금저축에만 900만 원을 넣으면 300만 원이 한도 밖으로 빠집니다.</p>';
    if ($('remainBox')) $('remainBox').innerHTML = rb;

    renderScenarioTable(r);
  }

  function renderScenarioTable(r) {
    var body = $('scenarioBody');
    if (!body) return;
    var sh = '';
    if (!r.has) {
      sh += '<tr><td colspan="7" style="text-align:center;color:var(--muted)">총급여와 납입액을 입력하면 주요 납입 시나리오를 비교합니다.</td></tr>';
    } else {
      for (var i = 0; i < r.scenarios.length; i++) {
        var s = r.scenarios[i];
        sh += '<tr' + (s.active ? ' class="current"' : '') + '>' +
          '<td>' + s.label + '</td>' +
          '<td>' + fmtWon(s.eligible) + '</td>' +
          '<td>' + s.rateLabel + '</td>' +
          '<td>' + fmtWon(s.incomeTax) + '</td>' +
          '<td>' + fmtWon(s.localTax) + '</td>' +
          '<td class="save">' + fmtWon(s.totalCredit) + '</td>' +
          '<td>' + (s.excess > 0 ? '한도 밖 ' + fmtWon(s.excess) : '전액 인정') + '</td>' +
          '</tr>';
      }
    }
    body.innerHTML = sh;
    if ($('scenarioNote')) {
      $('scenarioNote').textContent = (r.incomeProvided ? (r.incomeType === 'business' ? '종합소득금액 ' : '총급여 ') + r.incomeMan.toLocaleString('ko-KR') + '만 원(' + (r.lowBracket ? '15%' : '12%') + ' 구간)' : '소득 미입력(15% 구간 가정)') +
        (r.youthApplied ? ' · 청년 IRP 15% 가정' : '') + ' · 결정세액 한도 미적용(충분 가정) 기준입니다. 음영 행은 현재 입력한 납입액과 같은 조합입니다. ISA 전환금액은 IRP로 납입한 것으로 가정했습니다.' +
        (r.has && !r.scenarios.some(function (x) { return x.active; }) ? ' 현재 입력(' + fmtWon(r.paid.bank) + ' / IRP ' + fmtWon(r.paid.irp) + ' / ISA ' + fmtWon(r.paid.isa) + ')은 표의 7개 조합과 달라 음영 표시가 없습니다.' : '');
    }
  }

  // ---------- 탭2: 연금 수령·중도해지 ----------
  function readWithdrawState() {
    return {
      corpus: num('corpus'),
      age: state.wAge,
      life: state.wLife,
      wmode: state.wmode,
      years: rawNum('years'),
      annual: rawNum('annual')
    };
  }

  function syncWithdrawButtons() {
    document.querySelectorAll('.age-btn').forEach(function (b) {
      var on = b.getAttribute('data-age') === state.wAge;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.wmode-btn').forEach(function (b) {
      var on = b.getAttribute('data-wmode') === state.wmode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('yearsField')) $('yearsField').hidden = state.wmode !== 'years';
    if ($('annualField')) $('annualField').hidden = state.wmode !== 'annual';
    if ($('lifeChk')) $('lifeChk').checked = state.wLife;
  }

  function renderWithdraw() {
    var st = readWithdrawState();
    var r = computeWithdraw(st);
    if (!$('wResAmount')) return;

    if (!r.has) {
      $('wResAmount').textContent = '—';
      if ($('wResSub')) $('wResSub').textContent = '예상 적립금과 수령 기간(또는 연간 수령액)을 입력하면 연금소득세와 중도해지 기타소득세를 비교합니다.';
      if ($('wResBadge')) { $('wResBadge').style.display = 'none'; $('wResBadge').textContent = ''; }
      if ($('wResBadge2')) { $('wResBadge2').style.display = 'none'; $('wResBadge2').textContent = ''; }
      if ($('wResBox')) $('wResBox').style.display = 'none';
      ['wStatAnnual', 'wStatRate', 'wStatIncome', 'wStatLocal', 'wStatAfter', 'wStatTotalTax', 'wStatEff', 'wStatSurrender'].forEach(function (id) {
        if ($(id)) $(id).textContent = '—';
      });
      if ($('wWarnings')) $('wWarnings').innerHTML = '';
      if ($('wBreakdownBody')) $('wBreakdownBody').innerHTML = '<tr><td>예상 적립금과 수령 조건을 입력하면 세금 계산 단계가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
      if ($('wCompareBody')) $('wCompareBody').innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted)">적립금과 수령 조건을 입력하면 연금 수령·중도해지 세금을 비교합니다.</td></tr>';
      if ($('wCompareNote')) $('wCompareNote').textContent = '';
      if ($('wRateBody')) $('wRateBody').innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted)">적립금과 수령 조건을 입력하면 나이·종신별 연금소득세를 비교합니다.</td></tr>';
      return;
    }

    $('wResAmount').textContent = fmtWon(r.annualTax);
    if ($('wResBadge')) {
      var b1 = $('wResBadge');
      b1.style.display = 'inline-block';
      if (r.thresholdExceeded) { b1.className = 'res-badge floor'; b1.textContent = '연 1,500만 원 초과 — 종합과세 또는 16.5% 분리과세 대상'; }
      else { b1.className = 'res-badge cap'; b1.textContent = '연 1,500만 원 이하 — ' + fmtPct1(r.ratePct) + ' 분리과세 종결'; }
    }
    if ($('wResBadge2')) {
      var b2 = $('wResBadge2');
      b2.style.display = 'inline-block';
      b2.className = 'res-badge mid';
      b2.textContent = '수령 나이 ' + ageLabel(r.age) + (r.life ? ' · 종신계약 3.3%' : '') + ' · 연금 ' + fmtWon(r.annual) + ' × ' + (r.wmode === 'years' ? r.years + '년' : '연간 지정');
    }
    if ($('wResSub')) {
      $('wResSub').textContent = '연간 연금 ' + fmtWon(r.annual) + ' 중 소득세 ' + fmtWon(r.annualIncomeTax) + ' + 지방소득세 ' + fmtWon(r.annualLocalTax) + ' — 세후 연간 ' + fmtWon(r.annualAfter) +
        (r.wmode === 'years' ? ' · ' + r.years + '년 합계 세금 ' + fmtWon(r.totalTax) : ' · 적립금 소진까지 세금 ' + fmtWon(r.totalTax));
    }

    $('wStatAnnual').textContent = fmtWon(r.annual) + (r.wmode === 'annual' ? ' (약 ' + (Math.round(r.impliedYears * 10) / 10) + '년)' : ' (' + r.years + '년)');
    $('wStatRate').textContent = fmtPct1(r.ratePct) + ' (' + (r.incomeTaxPct) + '% + 지방세 ' + (Math.round(r.ratePct * 10) / 10 - r.incomeTaxPct).toFixed(1) + '%)' + (r.life ? ' · 종신계약' : '');
    $('wStatIncome').textContent = fmtWon(r.annualIncomeTax);
    $('wStatLocal').textContent = fmtWon(r.annualLocalTax);
    $('wStatAfter').textContent = fmtWon(r.annualAfter);
    $('wStatTotalTax').textContent = fmtWon(r.totalTax) + ' (적립금의 ' + fmtPct2(r.effectiveRatePct) + ')';
    $('wStatEff').textContent = fmtPct2(r.effectiveRatePct) + ' (연금소득세 ' + fmtPct1(r.ratePct) + ' 기준)';
    $('wStatSurrender').textContent = fmtWon(r.surrender.tax) + ' (적립금 ' + fmtWon(r.corpus) + ' × 16.5%)';

    if ($('wResBox')) {
      $('wResBox').style.display = 'block';
      var lines = [];
      lines.push('연금으로 받으면 <strong>연 ' + fmtWon(r.annual) + '</strong> × ' + fmtPct1(r.ratePct) + ' = <strong>연 ' + fmtWon(r.annualTax) + '</strong>, 세후 연 ' + fmtWon(r.annualAfter) + '입니다.');
      if (r.thresholdExceeded) lines.push('연 1,500만 원을 넘어 전액이 <strong>종합과세 또는 16.5% 분리과세</strong> 대상입니다 — 16.5%면 연 ' + fmtWon(r.separateOver.tax) + '.');
      lines.push('중도해지하면 <strong>' + fmtWon(r.surrender.tax) + '</strong>(16.5%)를 한 번에 떼고, 부득이한 사유가 아니면 연금소득세율을 못 받습니다.');
      lines.push('1년차 연금수령한도는 <strong>' + fmtWon(r.limit1) + '</strong>(적립금의 12%)입니다' + (r.limitExcess > 0 ? ' — 초과분 ' + fmtWon(r.limitExcess) + '은 16.5% 기타소득세.' : '.'));
      $('wResBox').innerHTML = lines.join('<br>');
    }

    var w = '';
    for (var wi = 0; wi < r.warnings.length; wi++) w += '<p>' + esc(r.warnings[wi]) + '</p>';
    if ($('wWarnings')) $('wWarnings').innerHTML = w;

    // 상세 내역
    var h = '';
    h += '<tr class="section-row"><td colspan="2">1. 수령 조건과 연금액</td></tr>';
    h += row('예상 적립금 (세액공제 받은 납입액 + 운용수익)', fmtWon(r.corpus));
    h += row('수령 시작 나이', ageLabel(r.age) + (r.life ? ' · 종신계약(나이 무관 3.3%)' : ''));
    if (r.wmode === 'years') {
      h += row('수령 기간', r.years + '년 → 연간 ' + fmtWon(r.annual) + ' (' + fmtWon(r.corpus) + ' ÷ ' + r.years + '년, 원 단위 반올림)');
    } else {
      h += row('연간 수령액', fmtWon(r.annual) + ' → 약 ' + (Math.round(r.impliedYears * 10) / 10) + '년 소진');
    }
    h += row('1년차 연금수령한도 (적립금 ÷ 10 × 120%)', fmtWon(r.limit1) + (r.limitExcess > 0 ? ' — 초과 ' + fmtWon(r.limitExcess) + ' (기타소득세 약 ' + fmtWon(r.limitExcessTax) + ')' : ' — 한도 이내'));
    h += '<tr class="section-row"><td colspan="2">2. 연금소득세 (지방소득세 포함 ' + fmtPct1(r.ratePct) + ')</td></tr>';
    h += row('연금소득세 (소득세 ' + r.incomeTaxPct + '%)', fmtWon(r.annualIncomeTax));
    h += row('개인지방소득세 (소득세의 10%)', fmtWon(r.annualLocalTax));
    h += row('연간 연금소득세 합계', fmtWon(r.annualTax) + ' (연간 연금의 ' + fmtPct2(r.annual > 0 ? r.annualTax / r.annual * 100 : 0) + ')', 'total');
    h += row('세후 연간 연금액', fmtWon(r.annualAfter));
    h += row((r.wmode === 'years' ? r.years + '년' : '적립금 소진까지') + ' 총 세금', fmtWon(r.totalTax) + ' (적립금의 ' + fmtPct2(r.effectiveRatePct) + ')');
    h += row('세후 총 수령액', fmtWon(r.totalAfter));
    h += '<tr class="section-row"><td colspan="2">3. 1,500만 원 초과 시 (전액 과세 방식 변경)</td></tr>';
    if (r.thresholdExceeded) {
      h += row('연간 연금액', fmtWon(r.annual) + ' > 1,500만 원');
      h += row('16.5% 분리과세 선택 (소득세 15% + 지방세 1.5%)', fmtWon(r.separateOver.tax) + ' — 연금소득공제 미적용');
      h += row('종합과세 선택', '다른 소득과 합산 — 연금소득공제(한도 900만 원) 후 기본세율 6~45%, 별도 계산 필요');
    } else {
      h += row('연간 연금액', fmtWon(r.annual) + ' ≤ 1,500만 원 → ' + fmtPct1(r.ratePct) + ' 원천징수로 분리과세 종결');
      h += row('1,500만 원까지 남은 여유', fmtWon(PRIVATE_PENSION_THRESHOLD - r.annual) + ' (연간 합계 기준 — 연금저축·IRP·퇴직연금 사적연금 모두 합산)');
    }
    if ($('wBreakdownBody')) $('wBreakdownBody').innerHTML = h;

    // 비교표
    var ch = '';
    for (var ci = 0; ci < r.compareRows.length; ci++) {
      var c = r.compareRows[ci];
      ch += '<tr' + (c.active ? ' class="current"' : '') + '>' +
        '<td>' + c.label + '</td>' +
        '<td>' + fmtWon(c.base) + '</td>' +
        '<td>' + c.rateText + '</td>' +
        '<td>' + (c.tax === null ? '별도 계산' : fmtWon(c.tax)) + '</td>' +
        '<td class="save">' + (c.after === null ? '—' : fmtWon(c.after)) + '</td>' +
        '<td>' + c.note + '</td>' +
        '</tr>';
    }
    if ($('wCompareBody')) $('wCompareBody').innerHTML = ch;
    if ($('wCompareNote')) {
      $('wCompareNote').textContent = '연금 수령 행의 금액은 연간 연금액 기준, 중도해지·부득이한 사유 인출 행은 적립금 전액 기준입니다. 적립금 전액이 세액공제 받은 납입액과 운용수익(과세대상)이라고 가정했으며, 과세제외 납입 원금·이연퇴직소득이 섞여 있으면 실제 세금은 이보다 적습니다. 음영 행은 현재 조건에 해당하는 방법입니다.';
    }

    // 나이·종신별 비교표
    var rh = '';
    for (var ri = 0; ri < r.rateTable.length; ri++) {
      var t = r.rateTable[ri];
      rh += '<tr' + (t.active ? ' class="current"' : '') + '>' +
        '<td>' + t.label + '</td>' +
        '<td>' + fmtPct1(t.ratePct) + ' (' + t.incomeTaxPct + '% + ' + (Math.round(t.ratePct * 10) / 10 - t.incomeTaxPct).toFixed(1) + '%)</td>' +
        '<td>' + fmtWon(t.annualTax) + '</td>' +
        '<td class="save">' + fmtWon(t.annualAfter) + '</td>' +
        '<td>' + fmtWon(t.totalTax) + '</td>' +
        '</tr>';
    }
    if ($('wRateBody')) $('wRateBody').innerHTML = rh;
  }

  // ---------- 예시·초기화 ----------
  var CREDIT_EXAMPLE = { incomeType: 'employee', income: 5000, pension: 400, irp: 300, isa: '', year: 2026, youth: false, capMode: 'none', decisionTax: '' };
  var CREDIT_RESET = { incomeType: 'employee', income: '', pension: '', irp: '', isa: '', year: 2026, youth: false, capMode: 'none', decisionTax: '' };
  var WITHDRAW_EXAMPLE = { corpus: 50000, age: '70s', life: false, wmode: 'years', years: 20, annual: '' };
  var WITHDRAW_RESET = { corpus: '', age: 'under70', life: false, wmode: 'years', years: '', annual: '' };

  function setVal(id, v) {
    if (!$(id)) return;
    $(id).value = (v === undefined || v === null) ? '' : v;
  }

  function applyCredit(v) {
    state.incomeType = v.incomeType === 'business' ? 'business' : 'employee';
    state.year = Number(v.year) === 2027 ? 2027 : 2026;
    state.youth = !!v.youth && state.year === 2027;
    state.capMode = (state.incomeType === 'business' && v.capMode === 'salary') ? 'none' : (v.capMode || 'none');
    setVal('income', v.income);
    setVal('pension', v.pension);
    setVal('irp', v.irp);
    setVal('isa', v.isa);
    setVal('decisionTax', v.decisionTax);
    syncCreditButtons();
    renderCredit();
  }

  function applyWithdraw(v) {
    state.wAge = normalizeAge(v.age);
    state.wLife = !!v.life;
    state.wmode = v.wmode === 'annual' ? 'annual' : 'years';
    setVal('corpus', v.corpus);
    setVal('years', v.years);
    setVal('annual', v.annual);
    syncWithdrawButtons();
    renderWithdraw();
  }

  // ---------- 탭 전환 ----------
  function activateTab(tab) {
    var credit = tab !== 'withdraw';
    var btnC = $('tabBtnCredit'), btnW = $('tabBtnWithdraw');
    var panC = $('panelCredit'), panW = $('panelWithdraw');
    if (btnC) { btnC.classList.toggle('active', credit); btnC.setAttribute('aria-selected', credit ? 'true' : 'false'); }
    if (btnW) { btnW.classList.toggle('active', !credit); btnW.setAttribute('aria-selected', credit ? 'false' : 'true'); }
    if (panC) panC.hidden = !credit;
    if (panW) panW.hidden = credit;
  }

  // ---------- 초기화 ----------
  function init() {
    var form = $('pensionForm');
    if (!form) return;

    form.addEventListener('input', function () { renderCredit(); });
    form.addEventListener('change', function () { renderCredit(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); renderCredit(); });
    var wform = $('withdrawForm');
    if (wform) {
      wform.addEventListener('input', function () { renderWithdraw(); });
      wform.addEventListener('change', function () { renderWithdraw(); });
      wform.addEventListener('submit', function (e) { e.preventDefault(); renderWithdraw(); });
    }

    document.querySelectorAll('.tool-tab').forEach(function (b) {
      b.addEventListener('click', function () { activateTab(b.getAttribute('data-tab')); });
    });

    document.querySelectorAll('.itype-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.incomeType = b.getAttribute('data-itype') === 'business' ? 'business' : 'employee';
        if (state.incomeType === 'business' && state.capMode === 'salary') state.capMode = 'none';
        syncCreditButtons(); renderCredit();
      });
    });
    document.querySelectorAll('.year-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.year = Number(b.getAttribute('data-year')) === 2027 ? 2027 : 2026;
        if (state.year === 2026) state.youth = false;
        syncCreditButtons(); renderCredit();
      });
    });
    document.querySelectorAll('.capmode-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.capMode = b.getAttribute('data-capmode') || 'none';
        syncCreditButtons(); renderCredit();
      });
    });
    if ($('youthChk')) $('youthChk').addEventListener('change', function () { state.youth = !!$('youthChk').checked; renderCredit(); });
    if ($('lifeChk')) $('lifeChk').addEventListener('change', function () { state.wLife = !!$('lifeChk').checked; renderWithdraw(); });

    document.querySelectorAll('.age-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.wAge = normalizeAge(b.getAttribute('data-age')); syncWithdrawButtons(); renderWithdraw(); });
    });
    document.querySelectorAll('.wmode-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.wmode = b.getAttribute('data-wmode') === 'annual' ? 'annual' : 'years'; syncWithdrawButtons(); renderWithdraw(); });
    });

    // 빠른 선택 버튼: data-target(입력 id) + data-val
    document.querySelectorAll('.preset-btn[data-target]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = $(b.getAttribute('data-target'));
        if (t) t.value = b.getAttribute('data-val');
        if (b.getAttribute('data-target') === 'income' || b.getAttribute('data-target') === 'pension' || b.getAttribute('data-target') === 'irp' || b.getAttribute('data-target') === 'isa' || b.getAttribute('data-target') === 'decisionTax') renderCredit();
        else renderWithdraw();
      });
    });

    if ($('creditExampleBtn')) $('creditExampleBtn').addEventListener('click', function () { applyCredit(CREDIT_EXAMPLE); });
    if ($('creditResetBtn')) $('creditResetBtn').addEventListener('click', function () { applyCredit(CREDIT_RESET); });
    if ($('withdrawExampleBtn')) $('withdrawExampleBtn').addEventListener('click', function () { applyWithdraw(WITHDRAW_EXAMPLE); });
    if ($('withdrawResetBtn')) $('withdrawResetBtn').addEventListener('click', function () { applyWithdraw(WITHDRAW_RESET); });

    syncCreditButtons();
    syncWithdrawButtons();
    activateTab('credit');
    renderCredit();
    renderWithdraw();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeCredit: computeCredit,
      computeWithdraw: computeWithdraw,
      coreCredit: coreCredit,
      buildScenarios: buildScenarios,
      estimateDeterminedTax: estimateDeterminedTax,
      calcEarnedIncomeDeduction: calcEarnedIncomeDeduction,
      calcTax: calcTax,
      estimateInsurance: estimateInsurance,
      PENSION_CAP: PENSION_CAP,
      COMBINED_CAP: COMBINED_CAP,
      ANNUAL_PAID_LIMIT: ANNUAL_PAID_LIMIT,
      ISA_ADD_CAP: ISA_ADD_CAP,
      THRESH_EMPLOYEE: THRESH_EMPLOYEE,
      THRESH_BUSINESS: THRESH_BUSINESS,
      PRIVATE_PENSION_THRESHOLD: PRIVATE_PENSION_THRESHOLD,
      SCENARIOS: SCENARIOS,
      AGE_RATES: AGE_RATES
    };
  }
})();
