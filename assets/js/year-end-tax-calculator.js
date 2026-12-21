/* 2026~2027 연말정산 환급액 & 카드 공제 계산기 (한국어 웹앱, 브라우저 전용)
 * 대상: 2026년 귀속(2027년 1~2월 연말정산)
 * 근거(2026-12-21 확인):
 *  - 소득세법 제47조(근로소득공제) · 제50조(기본공제 1명당 150만 원) · 제52조(특별소득공제) · 제55조(누진세율 6~45%)
 *      · 제59조(근로소득세액공제: 산출세액 130만 원 이하 55%·초과 30%, 총급여별 한도 74만·66만·50만·20만 원)
 *      · 제59조의2(자녀세액공제: 2026년 귀속 9세 이상, 1명 25만·2명 55만·3명 이상 55만+2명 초과 1명당 40만 원)
 *      · 제59조의3(연금계좌 세액공제: 연금저축 600만·퇴직연금 합산 900만 원, 총급여 5,500만 원 이하 15%·초과 12%)
 *      · 제59조의4(표준세액공제 13만 원, 특별소득·특별세액·월세액 세액공제를 신청하지 않은 경우)
 *  - 조세특례제한법 제95조의2(월세액 세액공제: 총급여 5,500만 원 이하 17%·5,500~8,000만 원 15%, 연 1,000만 원 한도)
 *      · 제87조(주택청약종합저축: 총급여 7,000만 원 이하 무주택 세대주, 연 300만 원의 40%)
 *      · 제126조의2(신용카드 등: 총급여 25% 초과분, 신용 15%·체크/현금 30%·전통시장/대중교통 40%·문화체육 30%(총급여 7,000만 원 이하),
 *          2026년 귀속 기본한도 300/350/400만 원(7,000만 원 이하)·250/275/300만 원(초과) [자녀 수 가산, 2025.12.23. 개정],
 *          추가한도 300만 원(7,000만 원 이하: 전통시장+대중교통+문화체육)·200만 원(초과: 전통시장+대중교통))
 *  - 4대보험료(2026년 근로자 부담): 국민연금 4.75%(기준소득월액 41만~659만 원) · 건강보험 3.595%(7.19%의 50%, 보수월액보험료 10,080~4,591,740원)
 *      · 장기요양 건강보험료 × 0.9448%/7.19%(13.14%) · 고용보험 실업급여 0.9%
 *  - 기납부소득세 미입력 시: 2026.3.1. 시행 근로소득 간이세액표(소득세법 시행령 별표 2, 2026.2.27. 개정) 100% 기준 월 원천징수세액 × 12
 *  - 국세청 보도참고자료 「연말정산 꼼꼼하게 챙겨서 혜택으로 돌려받으세요」(2026.12.16.)
 * 계산 가정:
 *  - 근로소득만 있는 거주자, 4대보험료는 총급여로 자동 추정(연간 급여 균등 지급 가정)
 *  - 지방소득세는 결정세액(소득세)의 10%(원 미만 절사)
 *  - 소득공제 종합한도(연 2,500만 원)는 신용카드 등 + 주택청약 합계에 적용
 *  - 추가공제(경로·장애인·부녀자·한부모), 의료비·교육비·기부금·보장성보험료, 출산·입양·혼인세액공제, ISA 전환 추가한도는 미반영
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // ---------- 공식 기준값 (2026년 귀속, 2026-12-21 확인) ----------
  var BASIC_DEDUCTION = 1500000;       // 기본공제 1명당 150만 원
  var EARNED_DED_CAP = 20000000;       // 근로소득공제 최대 2,000만 원
  var STANDARD_CREDIT = 130000;        // 표준세액공제 연 13만 원
  var PENSION_SOLO_CAP = 6000000;      // 연금저축 단독 600만 원
  var PENSION_TOTAL_CAP = 9000000;     // 연금저축 + IRP 합산 900만 원
  var RENT_ANNUAL_CAP = 10000000;      // 월세액 연 1,000만 원
  var CHEONGYAK_CAP = 3000000;         // 주택청약 연 300만 원
  var CHEONGYAK_RATE = 0.40;
  var CARD_THRESHOLD_RATE = 0.25;      // 총급여 25% 초과분부터
  var COMBINED_DED_CAP = 25000000;     // 소득공제 종합한도 2,500만 원
  var GROSS_70M = 70000000;            // 7,000만 원 기준
  var GROSS_55M = 55000000;            // 5,500만 원 기준
  var GROSS_80M = 80000000;            // 8,000만 원 기준

  // 4대보험료 (2026년 근로자 부담)
  var NP_RATE = 0.0475;                // 국민연금 4.75% (총 9.5%)
  var NP_LOW = 410000;                 // 기준소득월액 하한 (2026.7~2027.6)
  var NP_HIGH = 6590000;               // 기준소득월액 상한 (2026.7~2027.6)
  var HI_RATE = 0.03595;               // 건강보험 3.595% (총 7.19%의 50%)
  var HI_LOW = 10080;                  // 보수월액보험료 근로자 부담 하한 (월 총 20,160원)
  var HI_HIGH = 4591740;               // 보수월액보험료 근로자 부담 상한 (월 총 9,183,480원)
  var LTC_RATIO = 0.9448 / 7.19;       // 장기요양 = 건강보험료 × 13.14%
  var EI_RATE = 0.009;                 // 고용보험 실업급여 0.9% (총 1.8%)

  var WH = (typeof globalThis !== 'undefined' && globalThis.WithholdingTable2026)
    ? globalThis.WithholdingTable2026
    : ((typeof window !== 'undefined' && window.WithholdingTable2026) ? window.WithholdingTable2026 : null);

  // ---------- 유틸 ----------
  function roundWon(x) {
    if (!isFinite(x)) return 0;
    return Math.floor(x + 0.5 + 1e-7);
  }

  function floor10(x) {
    return Math.floor(x / 10 + 1e-6) * 10;
  }

  function floor1000(x) {
    return Math.floor(x / 1000 + 1e-9) * 1000;
  }

  function floorWon(x) {
    return Math.floor(x + 1e-6);
  }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtMan(n) {
    n = Math.round(n || 0);
    var sign = n < 0 ? '-' : '';
    n = Math.abs(n);
    if (n >= 100000000) return sign + (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억 원';
    if (n >= 10000) return sign + Math.round(n / 10000).toLocaleString('ko-KR') + '만 원';
    return sign + n.toLocaleString('ko-KR') + '원';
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
    if (el.max && v > parseFloat(el.max)) v = parseFloat(el.max);
    return v;
  }

  function numW(id) {
    return num(id) * W;
  }

  function cloneState(st) {
    return {
      gross: st.gross, family: st.family, children: st.children, prepaid: st.prepaid,
      card: st.card, check: st.check, market: st.market, transit: st.transit, culture: st.culture,
      rentMonthly: st.rentMonthly, rentEligible: st.rentEligible,
      pension: st.pension, irp: st.irp, cheongyak: st.cheongyak
    };
  }

  // ---------- 세법 계산 함수 ----------
  // 근로소득공제 (소득세법 제47조)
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

  // 종합소득 산출세액 (누진세율 6~45%, 2026년 귀속)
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

  // 근로소득세액공제 한도 (소득세법 제59조 제2항)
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

  // 4대보험료 근로자 부담 자동 추정 (2026년 요율, 월 절사 후 × 12)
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

  // 자녀세액공제 (2026년 귀속: 9세 이상 기본공제대상 자녀·손자녀)
  function calcChildCredit(children) {
    var n = Math.floor(children || 0);
    if (n <= 0) return 0;
    if (n === 1) return 250000;
    if (n === 2) return 550000;
    return 550000 + (n - 2) * 400000;
  }

  // 신용카드 등 사용금액 소득공제 (조세특례제한법 제126조의2, 2026년 귀속)
  function calcCard(st) {
    var gross = st.gross > 0 ? st.gross : 0;
    var under70 = gross <= GROSS_70M;
    var culture = Math.max(0, st.culture || 0);
    var cardBase = Math.max(0, st.card || 0) + (under70 ? 0 : culture);
    var check = Math.max(0, st.check || 0);
    var culture30 = under70 ? culture : 0;
    var market = Math.max(0, st.market || 0);
    var transit = Math.max(0, st.transit || 0);
    var total = cardBase + check + culture30 + market + transit;
    var threshold = gross * CARD_THRESHOLD_RATE;
    var kids = Math.floor(st.children || 0);
    var baseLimit;
    if (under70) baseLimit = kids >= 2 ? 4000000 : (kids === 1 ? 3500000 : 3000000);
    else baseLimit = kids >= 2 ? 3000000 : (kids === 1 ? 2750000 : 2500000);
    var extraCap = under70 ? 3000000 : 2000000;
    var extraEligibleRaw = market * 0.40 + transit * 0.40 + (under70 ? culture * 0.30 : 0);

    var res = {
      threshold: threshold, total: total, over: 0, shortage: Math.max(0, threshold - total),
      excluded: 0, pre: 0, baseLimit: baseLimit, extraCap: extraCap,
      extraEligible: roundWon(extraEligibleRaw), general: 0, extra: 0, deduction: 0,
      cardBase: cardBase, check: check, culture30: culture30, market: market, transit: transit,
      under70: under70, cultureAtCardRate: (!under70 && culture > 0), kids: kids,
      culture: culture
    };
    if (!(gross > 0) || total <= 0) return res;
    if (total <= threshold) { res.shortage = threshold - total; return res; }

    var excluded;
    if (threshold <= cardBase) excluded = threshold * 0.15;
    else if (threshold <= cardBase + check + culture30) excluded = cardBase * 0.15 + (threshold - cardBase) * 0.30;
    else excluded = cardBase * 0.15 + (check + culture30) * 0.30 + (threshold - cardBase - check - culture30) * 0.40;

    var raw = cardBase * 0.15 + check * 0.30 + culture30 * 0.30 + market * 0.40 + transit * 0.40 - excluded;
    var pre = Math.max(0, roundWon(raw));
    var general = Math.min(pre, baseLimit);
    var extraRaw = Math.max(0, Math.min(pre - baseLimit, extraEligibleRaw, extraCap));
    var extra = roundWon(extraRaw);

    res.over = total - threshold;
    res.shortage = 0;
    res.excluded = roundWon(excluded);
    res.pre = pre;
    res.general = general;
    res.extra = extra;
    res.deduction = general + extra;
    return res;
  }

  // 기납부소득세 간편 추정(간이세액표를 불러오지 못한 경우의 대체 계산)
  function fallbackMonthlyWithholding(monthlyGross, family, children) {
    if (!(monthlyGross > 0)) return 0;
    var gross = monthlyGross * 12;
    var earned = calcEarnedIncomeDeduction(gross);
    var npBase = Math.min(Math.max(floor1000(monthlyGross), NP_LOW), NP_HIGH);
    var npAnnual = floor10(npBase * NP_RATE) * 12;
    var basic = BASIC_DEDUCTION * Math.max(1, Math.floor(family));
    var taxBase = Math.max(0, gross - earned - npAnnual - basic - STANDARD_CREDIT);
    var tax = calcTax(taxBase);
    var credit = calcWorkTaxCredit(tax, gross);
    var annual = Math.max(0, tax - credit);
    var monthly = Math.floor(annual / 12 / 10) * 10;
    var n = Math.floor(children || 0);
    var childDed = n <= 0 ? 0 : (n === 1 ? 20830 : (n === 2 ? 45830 : 45830 + (n - 2) * 33330));
    return Math.max(0, monthly - childDed);
  }

  // 기납부세액 추정: 2026년 간이세액표(100% 기준) 월 원천징수세액 × 12 + 지방소득세
  function estimatePrepaid(gross, family, children) {
    var monthlyGross = gross / 12;
    var monthlyTax = 0;
    if (WH && WH.withholdingTax) monthlyTax = WH.withholdingTax(monthlyGross, family, children);
    else monthlyTax = fallbackMonthlyWithholding(monthlyGross, family, children);
    monthlyTax = Math.max(0, Math.round(monthlyTax));
    var income = monthlyTax * 12;
    var local = floor10(monthlyTax * 0.10) * 12;
    return { monthlyTax: monthlyTax, income: income, local: local, total: income + local };
  }

  // ---------- 전체 계산 ----------
  // opts(선택): 절세 기여액 계산용 - noBasic, noInsurance, noCard, noCheongyak, noPension, noRent, noChildCredit, noStandard
  function compute(st, opts) {
    opts = opts || {};
    var gross = st.gross > 0 ? st.gross : 0;
    var family = st.family >= 1 ? Math.floor(st.family) : 1;
    var children = Math.floor(st.children || 0);

    if (gross <= 0) {
      var zCard = calcCard({ gross: 0, children: children, card: 0, check: 0, market: 0, transit: 0, culture: 0 });
      return {
        gross: 0, family: family, children: children,
        earnedDed: 0, earnedIncome: 0, basicDed: 0,
        insurance: { np: 0, hi: 0, lt: 0, ei: 0, monthly: 0, total: 0 },
        cheongyakDed: 0, card: zCard, cardDeduction: 0, combinedCapApplied: 0,
        incomeDedTotal: 0, taxBase: 0, tax: 0, workCredit: 0,
        pensionEligible: 0, pensionRate: gross <= GROSS_55M ? 0.15 : 0.12, pensionCredit: 0,
        rentRate: gross <= GROSS_55M ? 0.17 : 0.15, rentAnnual: 0, rentEligibleOk: false,
        rentCredit: 0, rentCreditBeforeStandard: 0,
        childCredit: 0, standardCredit: 0,
        creditsIntended: 0, creditsApplied: 0, creditsWasted: 0,
        determinedIncomeTax: 0, localTax: 0, totalDetermined: 0,
        prepaidGiven: false, prepaidIncome: 0, prepaidLocal: 0, prepaidTotal: 0, prepaidMonthly: 0,
        diff: 0, warnings: []
      };
    }

    var warnings = [];
    var earnedDed = calcEarnedIncomeDeduction(gross);
    var earnedIncome = gross - earnedDed;
    var basicDed = opts.noBasic ? 0 : BASIC_DEDUCTION * family;

    var ins = opts.noInsurance ? { np: 0, hi: 0, lt: 0, ei: 0, monthly: 0, total: 0 } : estimateInsurance(gross);

    // 주택청약종합저축: 총급여 7,000만 원 이하 무주택 세대주, 연 300만 원의 40%
    var cheongyakDed = 0;
    if (!opts.noCheongyak && st.cheongyak > 0 && gross <= GROSS_70M) {
      cheongyakDed = roundWon(Math.min(st.cheongyak, CHEONGYAK_CAP) * CHEONGYAK_RATE);
    }
    if (!opts.noCheongyak && st.cheongyak > 0 && gross > GROSS_70M) {
      warnings.push('총급여 7,000만 원 초과로 주택청약종합저축 소득공제 대상에서 제외되었습니다(총급여 7,000만 원 이하 무주택 세대주 요건).');
    }

    // 신용카드 등 사용금액 소득공제
    var cardSt = opts.noCard
      ? { gross: gross, children: children, card: 0, check: 0, market: 0, transit: 0, culture: 0 }
      : { gross: gross, children: children, card: st.card || 0, check: st.check || 0, market: st.market || 0, transit: st.transit || 0, culture: st.culture || 0 };
    var card = calcCard(cardSt);
    if (!opts.noCard) {
      if (card.total > 0 && card.deduction === 0 && card.total <= card.threshold) {
        warnings.push('카드·현금 사용액 합계 ' + fmtWon(card.total) + '이 최저사용금액(총급여의 25%) ' + fmtWon(card.threshold) + ' 이하라 신용카드 등 소득공제가 0원입니다.');
      }
      if ((st.culture || 0) > 0 && gross > GROSS_70M) {
        warnings.push('총급여 7,000만 원 초과로 문화·체육 사용액은 30% 우대 대신 신용카드 결제분(15%)으로 반영했습니다.');
      }
    }

    // 소득공제 종합한도 2,500만 원 (신용카드 등 + 주택청약 합계)
    var cardDed = card.deduction;
    var cheongAdj = cheongyakDed;
    var combinedCapApplied = 0;
    var combined = cardDed + cheongAdj;
    if (!opts.noCard && !opts.noCheongyak && combined > COMBINED_DED_CAP) {
      combinedCapApplied = combined - COMBINED_DED_CAP;
      var overCap = combinedCapApplied;
      var cut = Math.min(cardDed, overCap);
      cardDed -= cut;
      if (overCap > cut) cheongAdj = Math.max(0, cheongAdj - (overCap - cut));
      warnings.push('소득공제 종합한도(연 2,500만 원)를 넘어 초과분 ' + fmtWon(combinedCapApplied) + '이 조정되었습니다.');
    }

    var incomeDedTotal = basicDed + ins.total + cheongAdj + cardDed;
    var taxBase = Math.max(0, earnedIncome - incomeDedTotal);
    var tax = calcTax(taxBase);
    var workCredit = calcWorkTaxCredit(tax, gross);

    // 연금계좌 세액공제: 연금저축 600만 원 + IRP(퇴직연금) 합산 900만 원
    var pensionRate = gross <= GROSS_55M ? 0.15 : 0.12;
    var pensionEligible = 0;
    var pensionCredit = 0;
    var pensionInput = Math.max(0, st.pension || 0) + Math.max(0, st.irp || 0);
    if (!opts.noPension && pensionInput > 0) {
      var ps = Math.min(Math.max(0, st.pension || 0), PENSION_SOLO_CAP);
      var irpPart = Math.min(Math.max(0, st.irp || 0), Math.max(0, PENSION_TOTAL_CAP - ps));
      pensionEligible = ps + irpPart;
      pensionCredit = roundWon(pensionEligible * pensionRate);
      if (pensionInput > pensionEligible) {
        if ((st.pension || 0) > PENSION_SOLO_CAP && !(st.irp > 0)) {
          warnings.push('연금저축 단독 납입은 연 600만 원까지만 세액공제됩니다. IRP(퇴직연금)에 추가 납입하면 합산 900만 원까지 공제됩니다.');
        } else {
          warnings.push('연금계좌 세액공제 한도(연금저축 600만 원·IRP 합산 900만 원)를 넘는 ' + fmtWon(pensionInput - pensionEligible) + '은 공제 대상에서 제외했습니다.');
        }
      }
    }

    // 월세액 세액공제
    var rentRate = gross <= GROSS_55M ? 0.17 : 0.15;
    var rentAnnual = Math.min(Math.max(0, st.rentMonthly || 0) * 12, RENT_ANNUAL_CAP);
    var rentEligibleOk = !!st.rentEligible && gross <= GROSS_80M && rentAnnual > 0;
    var rentCreditRaw = 0;
    if (rentAnnual > 0 && !opts.noRent) {
      if (!st.rentEligible) {
        warnings.push('월세 세액공제는 무주택 세대주 등 요건을 체크해야 반영됩니다.');
      } else if (gross > GROSS_80M) {
        warnings.push('총급여 8,000만 원 초과로 월세 세액공제 대상에서 제외되었습니다.');
      } else {
        rentCreditRaw = roundWon(rentAnnual * rentRate);
      }
    }

    // 자녀세액공제
    var childCredit = opts.noChildCredit ? 0 : calcChildCredit(children);

    // 표준세액공제 vs 월세 세액공제
    var rentCredit = rentCreditRaw;
    var standardCredit = 0;
    if (rentCreditRaw >= STANDARD_CREDIT) {
      standardCredit = 0;
    } else {
      rentCredit = 0;
      standardCredit = STANDARD_CREDIT;
      if (rentCreditRaw > 0 && !opts.noRent) {
        warnings.push('월세 세액공제 ' + fmtWon(rentCreditRaw) + '이 표준세액공제 13만 원보다 적어 표준세액공제 13만 원을 적용했습니다.');
      }
    }
    if (opts.noStandard) standardCredit = 0;

    var creditsIntended = workCredit + pensionCredit + rentCredit + childCredit + standardCredit;
    var creditsApplied = Math.min(creditsIntended, tax);
    var creditsWasted = creditsIntended - creditsApplied;
    if (creditsWasted > 0) {
      warnings.push('세액공제 합계가 산출세액을 넘어 ' + fmtWon(creditsWasted) + '은 반영되지 않았습니다(결정세액 0원).');
    }

    var determinedIncomeTax = Math.max(0, tax - creditsApplied);
    var localTax = floor10(determinedIncomeTax * 0.10);
    var totalDetermined = determinedIncomeTax + localTax;

    // 기납부세액: 입력값(국세) 우선, 없으면 2026 간이세액표 추정
    var prepaidGiven = st.prepaid > 0;
    var prepaidIncome, prepaidLocal, prepaidMonthly = 0;
    if (prepaidGiven) {
      prepaidIncome = st.prepaid;
      prepaidLocal = floor10(prepaidIncome * 0.10);
    } else {
      var est = estimatePrepaid(gross, family, children);
      prepaidIncome = est.income;
      prepaidLocal = est.local;
      prepaidMonthly = est.monthlyTax;
    }
    var prepaidTotal = prepaidIncome + prepaidLocal;

    if (family - 1 < children) {
      warnings.push('부양자녀 수(' + children + '명)가 부양가족 수(' + family + '명, 본인 포함)에서 본인을 뺀 인원보다 많습니다. 부양가족 수에 자녀를 포함해 입력했는지 확인하세요.');
    }

    return {
      gross: gross, family: family, children: children,
      earnedDed: earnedDed, earnedIncome: earnedIncome, basicDed: basicDed,
      insurance: ins, cheongyakDed: cheongAdj, card: card, cardDeduction: cardDed,
      combinedCapApplied: combinedCapApplied,
      incomeDedTotal: incomeDedTotal, taxBase: taxBase, tax: tax,
      workCredit: workCredit, workCreditLimit: workCreditLimit(gross),
      pensionEligible: pensionEligible, pensionRate: pensionRate, pensionCredit: pensionCredit,
      rentRate: rentRate, rentAnnual: rentAnnual, rentEligibleOk: rentEligibleOk,
      rentCredit: rentCredit, rentCreditBeforeStandard: rentCreditRaw,
      childCredit: childCredit, standardCredit: standardCredit,
      creditsIntended: creditsIntended, creditsApplied: creditsApplied, creditsWasted: creditsWasted,
      determinedIncomeTax: determinedIncomeTax, localTax: localTax, totalDetermined: totalDetermined,
      prepaidGiven: prepaidGiven, prepaidIncome: prepaidIncome, prepaidLocal: prepaidLocal,
      prepaidMonthly: prepaidMonthly, prepaidTotal: prepaidTotal,
      diff: prepaidTotal - totalDetermined,
      warnings: warnings
    };
  }

  // ---------- 상태 읽기 ----------
  function readState() {
    var family = Math.floor(num('family'));
    if (family < 1) family = 1;
    return {
      gross: numW('gross'),
      family: family,
      children: Math.floor(num('children')),
      prepaid: numW('prepaid'),
      card: numW('card'),
      check: numW('check'),
      market: numW('market'),
      transit: numW('transit'),
      culture: numW('culture'),
      rentMonthly: numW('rentMonthly'),
      rentEligible: $('rentEligible') ? $('rentEligible').checked : false,
      pension: numW('pension'),
      irp: numW('irp'),
      cheongyak: numW('cheongyak')
    };
  }

  function baselineOpts() {
    return { noCard: true, noCheongyak: true, noPension: true, noRent: true, noChildCredit: true };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls) {
    var zero = Math.round(value) === 0;
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' + (zero ? ' zero' : '') + '">' + fmtWon(value) + '</td></tr>';
  }

  function rowRaw(label, valueHtml, cls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num">' + valueHtml + '</td></tr>';
  }

  function renderThreshold(st, r) {
    var body = $('thresholdBody');
    var tips = $('thresholdTips');
    if (!body) return;
    var c = r.card;
    if (!(r.gross > 0)) {
      body.innerHTML = '';
      if (tips) tips.innerHTML = '<p>총급여를 입력하면 총급여의 25% 문턱과 카드 공제 예상액을 진단해 드립니다.</p>';
      return;
    }
    var h = '';
    h += row('최저사용금액 (총급여의 25%)', c.threshold, 'total');
    h += row('카드·현금 사용액 합계', c.total);
    h += row('&nbsp;&nbsp;신용카드' + (c.cultureAtCardRate ? ' + 문화·체육 (15%)' : ' (15%)'), c.cardBase);
    h += row('&nbsp;&nbsp;체크카드·현금영수증 (30%)', c.check);
    h += '<tr class="sub"><td>&nbsp;&nbsp;전통시장 (40%)</td><td class="num' + (c.market === 0 ? ' zero' : '') + '">' + fmtWon(c.market) + '</td></tr>';
    h += '<tr class="sub"><td>&nbsp;&nbsp;대중교통 (40%)</td><td class="num' + (c.transit === 0 ? ' zero' : '') + '">' + fmtWon(c.transit) + '</td></tr>';
    if (!c.cultureAtCardRate) {
      h += '<tr class="sub"><td>&nbsp;&nbsp;문화·체육 (30%)</td><td class="num' + (c.culture === 0 ? ' zero' : '') + '">' + fmtWon(c.culture) + '</td></tr>';
    }
    if (c.total <= c.threshold) {
      h += rowRaw('문턱 대비', '부족 ' + esc(fmtWon(c.threshold - c.total)), 'sub');
    } else {
      h += rowRaw('문턱 초과분', '초과 ' + esc(fmtWon(c.over)), 'sub');
    }
    h += row('문턱 차감액 (공제 제외)', c.excluded);
    h += row('한도 전 공제액', c.pre);
    h += row('기본공제한도 (자녀 ' + c.kids + '명 반영)', c.baseLimit);
    h += row('일반 공제 (기본한도 내)', c.general);
    h += rowRaw('추가공제 대상액 (전통시장·대중교통' + (c.under70 ? '·문화체육' : '') + ')', esc(fmtWon(c.extraEligible)) + ' <span style="font-weight:500;color:#5b6b7f">/ 한도 ' + esc(fmtMan(c.extraCap)) + '</span>', 'sub');
    h += row('추가공제 반영', c.extra, 'sub');
    h += row('최종 신용카드 등 소득공제', c.deduction, 'total');
    body.innerHTML = h;

    if (!tips) return;
    var list = [];
    var inputs = st.card + st.check + st.market + st.transit + st.culture;
    if (inputs <= 0) {
      list.push('카드·현금 사용액을 입력하면 문턱(총급여의 25% = ' + fmtWon(c.threshold) + ')을 넘는지와 결제수단별 공제액을 바로 진단합니다.');
    } else if (c.total <= c.threshold) {
      var shortfall = c.threshold - c.total;
      if (shortfall > 0) {
        list.push('사용액 합계가 최저사용금액보다 ' + fmtWon(shortfall) + ' 부족해 소득공제가 0원입니다. 체크카드·현금영수증(30%)이나 전통시장·대중교통(40%)으로 부족분을 넘겨 쓰면 초과분부터 바로 공제됩니다.');
      } else {
        list.push('사용액 합계가 최저사용금액(총급여의 25%)과 딱 같아 아직 소득공제가 0원입니다. 1원이라도 넘으면 초과분부터 공제됩니다.');
      }
      var alt = cloneState(st);
      alt.check = st.check + shortfall + 1000000;
      var r2 = compute(alt);
      var gainDed = r2.card.deduction;
      var gainTax = Math.max(0, r.totalDetermined - r2.totalDetermined);
      if (gainDed > 0) {
        list.push('예: ' + (shortfall > 0 ? '부족분을 채우고 ' : '') + '체크카드·현금영수증으로 100만 원을 더 쓰면 소득공제 ' + fmtWon(gainDed) + ', 세금 약 ' + fmtWon(gainTax) + ' 절감(지방소득세 포함, 한도 내).');
      }
    } else {
      if (c.cardBase > c.threshold) {
        var swap = Math.min(Math.max(0, st.card || 0), Math.floor(c.cardBase - c.threshold));
        if (swap > 0) {
          var s2 = cloneState(st);
          s2.card = (st.card || 0) - swap;
          s2.check = (st.check || 0) + swap;
          var r3 = compute(s2);
          var gain = r3.card.deduction - c.deduction;
          var gainTax2 = Math.max(0, r.totalDetermined - r3.totalDetermined);
          if (gain > 0) {
            list.push('최적화: 신용카드 사용액 중 문턱을 넘는 ' + fmtWon(swap) + '을 체크카드·현금영수증으로 옮기면 같은 지출로도 소득공제가 ' + fmtWon(gain) + ' 늘고, 세금은 약 ' + fmtWon(gainTax2) + ' 줄어듭니다(지방소득세 포함).');
          } else {
            list.push('신용카드 사용액 중 문턱을 넘는 ' + fmtWon(swap) + '을 체크카드·현금영수증으로 옮겨도 현재 한도 안에서는 소득공제가 늘지 않습니다(이미 기본한도를 채웠거나 추가한도 대상이 아닌 경우).');
          }
        }
      } else if ((st.check || 0) === 0 && (st.card || 0) > 0) {
        list.push('문턱 ' + fmtWon(c.threshold) + '을 신용카드(15%)가 모두 차지하고 있습니다. 문턱에 해당하는 지출을 체크카드·현금영수증(30%)으로 바꾸면 문턱 부분의 공제율이 2배가 됩니다.');
      }
      if (c.pre < c.baseLimit) {
        list.push('기본한도 ' + fmtWon(c.baseLimit) + '까지 ' + fmtWon(c.baseLimit - c.pre) + ' 여력이 있습니다. 체크카드·현금영수증(30%)이나 전통시장·대중교통(40%)으로 더 쓰면 이 한도 안에서 공제가 늘어납니다.');
      } else {
        var extraRemain = Math.max(0, Math.min(c.extraCap, c.extraEligible) - c.extra);
        if (extraRemain > 0) {
          list.push('기본한도 ' + fmtWon(c.baseLimit) + '을 채웠고 추가한도에서 ' + fmtWon(extraRemain) + '이 남아 있습니다. 전통시장·대중교통(40%)' + (c.under70 ? '·문화체육(30%)' : '') + ' 지출만 추가한도에 반영됩니다.');
        } else {
          list.push('기본한도와 추가한도를 모두 채워 더 써도 신용카드 등 소득공제는 늘지 않습니다.');
        }
      }
    }
    if (c.under70 && (st.culture || 0) > 0) {
      list.push('문화·체육 사용액(도서·공연·영화·수영장·헬스장 등)은 총급여 7,000만 원 이하라 30%로 반영했고, 추가한도(300만 원) 대상입니다.');
    }
    if (c.under70 && c.kids === 0) {
      list.push('2026년 귀속부터 기본공제 대상 자녀가 1명이면 기본한도 +50만 원(3,500만 원), 2명 이상이면 +100만 원(4,000만 원)으로 늘어납니다.');
    }
    list.push('전통시장·대중교통은 결제수단과 관계없이 40%이고, 문화체육은 총급여 7,000만 원 이하만 30%입니다. 2027년 사용분부터 대중교통 40% 우대는 폐지가 의결되었으니 2026년 결제분까지 챙기세요.');
    tips.innerHTML = '<ul>' + list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
  }

  function renderContrib(st, r) {
    var body = $('contribBody');
    if (!body) return;
    if (!(r.gross > 0)) { body.innerHTML = ''; return; }
    function delta(opts) {
      var x = compute(st, opts);
      return Math.max(0, x.totalDetermined - r.totalDetermined);
    }
    function tr(group, name, amount, saving, cls) {
      var amtTxt = amount == null ? '<span style="color:#5b6b7f;font-weight:500">자동</span>' : fmtWon(amount);
      var savTxt = saving == null ? '<span style="font-weight:500;color:#5b6b7f">자동 반영</span>' : fmtWon(saving);
      return '<tr class="' + (cls || '') + '"><td>' + name + '</td><td class="num" style="font-weight:600">' + amtTxt + '</td><td class="num">' + savTxt + '</td></tr>';
    }
    var h = '';
    h += '<tr class="section-row"><td colspan="3">소득공제 (과세표준을 낮춰 절세)</td></tr>';
    h += tr('소득공제', '근로소득공제', r.earnedDed, null);
    h += tr('소득공제', '인적공제 (본인 포함 ' + r.family + '명 × 150만 원)', r.basicDed, delta({ noBasic: true }));
    h += tr('소득공제', '4대보험료 공제 (국민연금·건강·장기요양·고용)', r.insurance.total, delta({ noInsurance: true }));
    h += tr('소득공제', '신용카드 등 사용금액 소득공제', r.cardDeduction, delta({ noCard: true }));
    h += tr('소득공제', '주택청약종합저축 소득공제', r.cheongyakDed, delta({ noCheongyak: true }));
    h += '<tr class="section-row"><td colspan="3">세액공제 (산출세액에서 직접 차감)</td></tr>';
    h += tr('세액공제', '근로소득세액공제', r.workCredit, null);
    h += tr('세액공제', '연금계좌 세액공제 (연금저축·IRP)', r.pensionCredit, delta({ noPension: true }));
    h += tr('세액공제', '월세 세액공제', r.rentCredit, delta({ noRent: true }));
    h += tr('세액공제', '자녀세액공제 (' + r.children + '명)', r.childCredit, delta({ noChildCredit: true }));
    h += tr('세액공제', '표준세액공제', r.standardCredit, delta({ noStandard: true }));
    body.innerHTML = h;
  }

  function render() {
    var st = readState();
    var r = compute(st);
    var base = compute(st, baselineOpts());
    var savings = Math.max(0, base.totalDetermined - r.totalDetermined);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var mainLabel = $('resLabel');
    var badge = $('resBadge');
    var detail = $('resDetail');

    if (r.gross <= 0) {
      if (mainLabel) mainLabel.textContent = '예상 연말정산 환급액 (지방소득세 포함)';
      mainAmount.textContent = '0원';
      mainSub.textContent = '총급여(연봉, 비과세 제외)를 입력하면 예상 환급액과 신용카드 25% 문턱 진단이 바로 계산됩니다.';
      if (badge) badge.style.display = 'none';
      if (detail) { detail.classList.remove('show'); detail.innerHTML = ''; }
    } else {
      var diff = r.diff;
      if (diff > 0) {
        if (mainLabel) mainLabel.textContent = '예상 연말정산 환급액 (지방소득세 포함)';
        mainAmount.textContent = fmtWon(diff);
        if (badge) { badge.className = 'res-badge cap'; badge.textContent = '환급 예상'; badge.style.display = 'inline-block'; }
      } else if (diff < 0) {
        if (mainLabel) mainLabel.textContent = '예상 연말정산 추가 납부액 (지방소득세 포함)';
        mainAmount.textContent = fmtWon(-diff);
        if (badge) { badge.className = 'res-badge floor'; badge.textContent = '추가 납부 예상'; badge.style.display = 'inline-block'; }
      } else {
        if (mainLabel) mainLabel.textContent = '예상 연말정산 환급액 (지방소득세 포함)';
        mainAmount.textContent = '0원';
        if (badge) { badge.className = 'res-badge mid'; badge.textContent = '차액 없음'; badge.style.display = 'inline-block'; }
      }
      mainSub.textContent = '결정세액 ' + fmtWon(r.totalDetermined) + ' vs 기납부세액 ' + fmtWon(r.prepaidTotal) +
        (r.prepaidGiven ? ' (직접 입력)' : ' (2026 간이세액표 추정)');
      if (detail) {
        detail.classList.add('show');
        detail.innerHTML =
          '<strong>' + (diff >= 0 ? '환급 ' : '추가 납부 ') + esc(fmtWon(Math.abs(diff))) + '</strong>' +
          '결정세액 ' + esc(fmtWon(r.totalDetermined)) + ' (소득세 ' + esc(fmtWon(r.determinedIncomeTax)) + ' + 지방소득세 ' + esc(fmtWon(r.localTax)) + ')<br>' +
          '기납부세액 ' + esc(fmtWon(r.prepaidTotal)) + ' (소득세 ' + esc(fmtWon(r.prepaidIncome)) + ' + 지방소득세 ' + esc(fmtWon(r.prepaidLocal)) + ')' +
          (r.prepaidGiven ? ' · 직접 입력' : ' · 간이세액표 월 ' + esc(fmtWon(r.prepaidMonthly)) + ' × 12 추정');
      }
      if (badge) badge.style.display = 'inline-block';
    }

    $('statTotalTax').textContent = fmtWon(r.totalDetermined);
    $('statPrepaid').textContent = fmtWon(r.prepaidTotal);
    $('statSavings').textContent = fmtWon(savings);

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');

    // 상세 내역
    var h = '';
    if (r.gross > 0) {
      h += '<tr class="section-row"><td colspan="2">소득공제</td></tr>';
      h += row('근로소득공제 (자동)', r.earnedDed);
      h += row('기본공제 (본인 포함 ' + r.family + '명 × 150만 원)', r.basicDed);
      h += row('4대보험료 공제 (자동 추정)', r.insurance.total);
      h += row('&nbsp;&nbsp;국민연금 4.75%', r.insurance.np, 'sub');
      h += row('&nbsp;&nbsp;건강보험 3.595%', r.insurance.hi, 'sub');
      h += row('&nbsp;&nbsp;장기요양 13.14%', r.insurance.lt, 'sub');
      h += row('&nbsp;&nbsp;고용보험 0.9%', r.insurance.ei, 'sub');
      h += row('주택청약종합저축 소득공제', r.cheongyakDed);
      h += row('신용카드 등 사용금액 소득공제', r.cardDeduction);
      if (r.combinedCapApplied > 0) h += row('&nbsp;&nbsp;(소득공제 종합한도 초과 조정)', r.combinedCapApplied, 'sub');
      h += row('소득공제 합계', r.incomeDedTotal, 'total');
      h += row('근로소득금액', r.earnedIncome);
      h += row('과세표준', r.taxBase, 'total');
      h += row('산출세액', r.tax, 'total');

      h += '<tr class="section-row"><td colspan="2">세액공제</td></tr>';
      h += row('근로소득세액공제 (자동, 한도 ' + fmtMan(r.workCreditLimit) + ')', r.workCredit);
      h += row('연금계좌 세액공제 (연금저축·IRP ' + Math.round(r.pensionRate * 100) + '%)', r.pensionCredit);
      h += row('월세 세액공제 (' + Math.round(r.rentRate * 100) + '%)', r.rentCredit);
      h += row('자녀세액공제 (' + r.children + '명)', r.childCredit);
      h += row('표준세액공제', r.standardCredit);
      if (r.creditsWasted > 0) h += row('&nbsp;&nbsp;(산출세액 초과로 반영되지 않은 세액공제)', r.creditsWasted, 'sub');
      h += row('세액공제 반영 합계', r.creditsApplied, 'total');

      h += '<tr class="section-row"><td colspan="2">결정세액 · 기납부 · 환급</td></tr>';
      h += row('결정세액 (소득세)', r.determinedIncomeTax, 'total');
      h += row('지방소득세 (소득세의 10%)', r.localTax);
      h += row('총 결정세액 (지방소득세 포함)', r.totalDetermined, 'total');
      h += row('기납부세액 (지방소득세 포함)' + (r.prepaidGiven ? ' · 입력' : ' · 간이세액표 추정'), r.prepaidTotal);
      h += rowRaw(r.diff >= 0 ? '예상 환급액' : '예상 추가 납부액', esc(fmtWon(Math.abs(r.diff))), 'total');
    } else {
      h += '<tr><td>총급여를 입력하면 계산 상세가 표시됩니다.</td><td class="num zero">0원</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    renderThreshold(st, r);
    renderContrib(st, r);
  }

  // ---------- 예시/초기화 ----------
  var EXAMPLE = {
    gross: 6000, family: 3, children: 2, prepaid: '',
    card: 1500, check: 600, market: 120, transit: 60, culture: 80,
    rentMonthly: 60, rentEligible: true,
    pension: 400, irp: 300, cheongyak: 240
  };

  function applyExample() {
    $('gross').value = EXAMPLE.gross;
    $('family').value = EXAMPLE.family;
    $('children').value = EXAMPLE.children;
    $('prepaid').value = EXAMPLE.prepaid;
    $('card').value = EXAMPLE.card;
    $('check').value = EXAMPLE.check;
    $('market').value = EXAMPLE.market;
    $('transit').value = EXAMPLE.transit;
    $('culture').value = EXAMPLE.culture;
    $('rentMonthly').value = EXAMPLE.rentMonthly;
    $('rentEligible').checked = EXAMPLE.rentEligible;
    $('pension').value = EXAMPLE.pension;
    $('irp').value = EXAMPLE.irp;
    $('cheongyak').value = EXAMPLE.cheongyak;
    render();
  }

  function resetAll() {
    ['gross', 'prepaid', 'card', 'check', 'market', 'transit', 'culture', 'rentMonthly', 'pension', 'irp', 'cheongyak'].forEach(function (id) {
      if ($(id)) $(id).value = '';
    });
    if ($('family')) $('family').value = 1;
    if ($('children')) $('children').value = 0;
    if ($('rentEligible')) $('rentEligible').checked = false;
    render();
  }

  // ---------- 이벤트 연결 ----------
  function init() {
    if (!$('calcForm')) return;
    var form = $('calcForm');
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    if ($('exampleBtn')) $('exampleBtn').addEventListener('click', applyExample);
    if ($('resetBtn')) $('resetBtn').addEventListener('click', resetAll);
    document.querySelectorAll('.tax-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-target');
        var el = $(t);
        if (el) { el.value = b.getAttribute('data-val'); render(); }
      });
    });
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      compute: compute,
      calcCard: calcCard,
      calcEarnedIncomeDeduction: calcEarnedIncomeDeduction,
      calcTax: calcTax,
      calcWorkTaxCredit: calcWorkTaxCredit,
      calcChildCredit: calcChildCredit,
      estimateInsurance: estimateInsurance,
      estimatePrepaid: estimatePrepaid,
      workCreditLimit: workCreditLimit,
      baselineOpts: baselineOpts,
      STANDARD_CREDIT: STANDARD_CREDIT,
      BASIC_DEDUCTION: BASIC_DEDUCTION
    };
  }
})();
