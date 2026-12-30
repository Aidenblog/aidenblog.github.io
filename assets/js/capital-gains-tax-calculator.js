/* 2026~2027 주택 양도소득세 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-30 확인):
 *  - 소득세법 [시행 2027.1.1. 법률 제22151호, 2026.12.22. 공포 / 2027.1.1. 이전 양도분은 법률 제21221호 2026.7.1. 시행]
 *  - 제89조 제1항 제3호·시행령 제154조: 1세대 1주택 비과세 — 양도 당시 실지거래가액 12억 원 이하(초과 시 고가주택),
 *      보유 2년 이상, 취득 당시 조정대상지역이면 보유기간 중 거주 2년 이상.
 *  - 제95조 제3항·시행령 제160조: 고가주택 양도차익·장기보유특별공제액 × (양도가액 − 12억 원) ÷ 양도가액 안분.
 *  - 제95조 제2항·시행령 제159조의4: 장기보유특별공제(보유 3년 이상)
 *      · 표1(일반): 연 2%, 15년 이상 30%
 *      · 표2(1세대 1주택, 거주 2년 이상): 보유 연 4% 최대 40% + 거주 연 4% 최대 40% = 최대 80%
 *      · 제104조 제7항 각 호(다주택 중과) 자산은 배제(2027년 한시 완화 대상도 제7항 각 호 → 배제).
 *  - 제103조 제1항: 양도소득 기본공제 연 250만 원.
 *      2027.1.1. 이후 양도분부터 거주 10년 이상·양도가액 30억 원 이하 1세대 1주택(장기거주주택)은 연 2,500만 원.
 *  - 제104조 제1항: 기본세율 6~45% 8단계(제55조), 주택 1년 미만 70%·1년 이상 2년 미만 60% 단일세율.
 *  - 제104조 제7항: 조정대상지역 다주택 중과 — 1세대 2주택 +20%p, 3주택 이상 +30%p. 2026.5.10. 유예 종료 후 재개.
 *  - 제104조 제8항(신설 2026.12.22.): 2027년 양도 +5%p(2주택)·+10%p(3주택 이상), 2028년 +10%p·+15%p 한시 완화.
 *      대상은 "보유기간 등을 고려하여 대통령령으로 정하는 주택" — 2026-12-30 기준 시행령 미제정(정부안 보유 2년 이상 가정).
 *  - 제104조 제9항: 중과 주택 보유 2년 미만이면 중과세율 산출세액과 단기세율 산출세액 중 큰 금액.
 *  - 시행령 제167조의10 등: 2026.5.9.까지 양도(2년 이상 보유) 또는 2026.5.9.까지 매매계약 체결·계약금 지급 후
 *      4개월(강남·서초·송파·용산)/6개월(그 외 조정대상지역) 내 양도 시 중과 배제.
 *  - 부칙 제14조 제2항: 2026.5.10.~12.31. 양도분도 2027.1.1. 이후 예정·확정신고 시 완화세율(+5%p·+10%p) 적용 가능.
 *  - 지방소득세: 양도소득세 산출세액의 10%(개인지방소득세), 10원 미만 절사.
 *  - 절사: 양도차익·장기보유특별공제액·양도소득금액은 원 미만 절사, 산출세액은 원 미만 절사.
 *  - 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var WON_PER_MAN = 10000;
  var EXEMPT_CAP = 1200000000;        // 1세대 1주택 비과세 기준 12억 원
  var LONG_RES_CAP = 3000000000;      // 2027년 장기거주주택 기본공제 양도가액 30억 원
  var BASE_DEDUCTION = 2500000;       // 양도소득 기본공제 250만 원
  var LONG_RES_DEDUCTION = 25000000;  // 장기거주주택 기본공제 2,500만 원 (2027년)
  var LTC_HOLD_MIN_MONTHS = 36;       // 장기보유특별공제 보유 3년 이상
  var RESIDE_MIN_MONTHS = 24;         // 거주 2년(표2·조정대상지역 비과세 거주요건)
  var LONG_RES_MONTHS = 120;          // 거주 10년(2027년 장기거주주택)
  var HOLD_TWO_YEARS = 24;

  // 기본세율(소득세법 제55조 제1항, 양도소득세 기본세율) — 1% = 1
  var BRACKETS = [
    { max: 14000000, rate: 6, prog: 0, label: '1,400만 원 이하', rateText: '6%', progText: '없음' },
    { max: 50000000, rate: 15, prog: 1260000, label: '1,400만 원 초과~5,000만 원 이하', rateText: '15%', progText: '126만 원' },
    { max: 88000000, rate: 24, prog: 5760000, label: '5,000만 원 초과~8,800만 원 이하', rateText: '24%', progText: '576만 원' },
    { max: 150000000, rate: 35, prog: 15440000, label: '8,800만 원 초과~1억 5,000만 원 이하', rateText: '35%', progText: '1,544만 원' },
    { max: 300000000, rate: 38, prog: 19940000, label: '1억 5,000만 원 초과~3억 원 이하', rateText: '38%', progText: '1,994만 원' },
    { max: 500000000, rate: 40, prog: 25940000, label: '3억 원 초과~5억 원 이하', rateText: '40%', progText: '2,594만 원' },
    { max: 1000000000, rate: 42, prog: 35940000, label: '5억 원 초과~10억 원 이하', rateText: '42%', progText: '3,594만 원' },
    { max: Infinity, rate: 45, prog: 65940000, label: '10억 원 초과', rateText: '45%', progText: '6,594만 원' }
  ];

  // 보유·거주기간별 비교표 프리셋 (개월)
  var PERIOD_PRESETS = [
    { key: 'p6m', label: '보유 6개월 · 거주 6개월', holdM: 6, resideM: 6 },
    { key: 'p18m', label: '보유 1년 6개월 · 거주 1년 6개월', holdM: 18, resideM: 18 },
    { key: 'p2y2y', label: '보유 2년 · 거주 2년', holdM: 24, resideM: 24 },
    { key: 'p3y2y', label: '보유 3년 · 거주 2년', holdM: 36, resideM: 24 },
    { key: 'p5y2y', label: '보유 5년 · 거주 2년', holdM: 60, resideM: 24 },
    { key: 'p5y5y', label: '보유 5년 · 거주 5년', holdM: 60, resideM: 60 },
    { key: 'p10y2y', label: '보유 10년 · 거주 2년', holdM: 120, resideM: 24 },
    { key: 'p10y10y', label: '보유 10년 · 거주 10년', holdM: 120, resideM: 120 }
  ];

  // 주택 수·조정대상지역별 비교표
  var HOME_ROWS = [
    { key: 'h1n', label: '1주택 · 비조정 (1세대 1주택)', homes: 1, region: 'non' },
    { key: 'h1a', label: '1주택 · 조정 (1세대 1주택)', homes: 1, region: 'adj' },
    { key: 'h2n', label: '2주택 · 비조정', homes: 2, region: 'non' },
    { key: 'h2a', label: '2주택 · 조정', homes: 2, region: 'adj' },
    { key: 'h3n', label: '3주택 이상 · 비조정', homes: 3, region: 'non' },
    { key: 'h3a', label: '3주택 이상 · 조정', homes: 3, region: 'adj' }
  ];

  // 양도 시점(제도)별 비교표
  var MODE_ROWS = [
    { key: 'm2026h1', label: '2026.5.9.까지 양도 (중과 유예)', mode: '2026h1' },
    { key: 'm2026h2', label: '2026.5.10.~12.31. 양도 (중과 재개)', mode: '2026h2' },
    { key: 'm2027', label: '2027년 양도 (한시 완화)', mode: '2027' }
  ];

  // ---------- 유틸 ----------
  function fmtWon(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }
  function fmtNum(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function fmtPct(v) {
    var x = Math.round((v || 0) * 100) / 100;
    if (Math.abs(x - Math.round(x)) < 1e-9) return Math.round(x) + '%';
    return x.toFixed(2) + '%';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toNum(v) {
    if (typeof v === 'number') return isFinite(v) && v > 0 ? v : 0;
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/,/g, ''));
    return isFinite(n) && n > 0 ? n : 0;
  }
  function num(id) {
    var el = $(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    return isFinite(v) && v > 0 ? v : 0;
  }
  // 금액(원) × 퍼센트(정수) → 원 미만 절사
  function floorPctWon(amount, pct) {
    var a = BigInt(Math.round(amount));
    var p = BigInt(Math.round(pct));
    return Number(a * p / BigInt(100));
  }
  // 비율 반올림(%) — 소수 둘째 자리 half-up: floor(num × 10000 ÷ den + 0.5) ÷ 100
  function pct2HalfUp(num, den) {
    if (!(den > 0)) return 0;
    var n = BigInt(Math.round(num));
    var d = BigInt(Math.round(den));
    var q = (n * BigInt(10000) * BigInt(2) + d) / (d * BigInt(2));
    return Number(q) / 100;
  }
  function fmtMonths(m) {
    var y = Math.floor((m || 0) / 12);
    var mo = (m || 0) % 12;
    if (y > 0 && mo > 0) return y + '년 ' + mo + '개월';
    if (y > 0) return y + '년';
    return mo + '개월';
  }
  function normMode(m) { return (m === '2026h1' || m === '2027') ? m : '2026h2'; }
  function normHomes(h) {
    var v = parseInt(h, 10);
    return v >= 3 ? 3 : (v === 2 ? 2 : 1);
  }

  // ---------- 세율·공제율 ----------
  function bracketFor(taxable) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxable <= BRACKETS[i].max) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }
  function basicTax(taxable) {
    if (!(taxable > 0)) return 0;
    var b = bracketFor(taxable);
    return Math.max(0, floorPctWon(taxable, b.rate) - b.prog);
  }
  // 표1(일반): 3년 이상 4년 미만 6% … 15년 이상 30% (연 2%)
  function ltcTable1Rate(holdYears) {
    if (holdYears < 3) return 0;
    if (holdYears >= 15) return 30;
    return (holdYears - 2) * 2 + 4;
  }
  // 표2(1세대 1주택): 보유 연 4% 최대 40%, 거주 연 4% 최대 40%
  function ltcTable2HoldRate(holdYears) {
    if (holdYears < 3) return 0;
    return Math.min(40, holdYears * 4);
  }
  function ltcTable2ResideRate(resideMonths) {
    if (resideMonths < RESIDE_MIN_MONTHS) return 0;
    var ry = Math.floor(resideMonths / 12);
    return Math.min(40, ry * 4);
  }

  // ---------- 핵심 계산 1건 ----------
  // st = { transfer(만원), acquire(만원), expense(만원), holdY, holdM, resideY, resideM,
  //        homes:1|2|3, region:'non'|'adj', mode:'2026h1'|'2026h2'|'2027', basic:bool }
  function calcOne(st) {
    st = st || {};
    var out = { has: false, warnings: [], warningCodes: [] };
    var T = Math.round(toNum(st.transfer) * WON_PER_MAN);
    var A = Math.round(toNum(st.acquire) * WON_PER_MAN);
    var E = Math.round(toNum(st.expense) * WON_PER_MAN);
    if (!(T > 0) || !(A > 0)) return out;

    var holdMonthsRaw = Math.max(0, Math.floor(toNum(st.holdY))) * 12 + Math.max(0, Math.floor(toNum(st.holdM)));
    var resideMonthsRaw = Math.max(0, Math.floor(toNum(st.resideY))) * 12 + Math.max(0, Math.floor(toNum(st.resideM)));
    var holdMonths = holdMonthsRaw;
    var resideMonths = Math.min(resideMonthsRaw, holdMonths);
    var holdYears = Math.floor(holdMonths / 12);
    var resideYears = Math.floor(resideMonths / 12);
    var homes = normHomes(st.homes);
    var region = st.region === 'adj' ? 'adj' : 'non';
    var mode = normMode(st.mode);
    var useBasic = !(st.basic === false || st.basic === 'off' || st.basic === 0 || st.basic === '0');

    var gainRaw = T - A - E;
    var gain = Math.max(0, gainRaw);

    var warnings = [];
    var codes = [];
    function add(code, text) { if (codes.indexOf(code) < 0) { codes.push(code); warnings.push(text); } }

    if (gainRaw <= 0) add('no_gain', '양도차익이 0 이하(양도가액 ≤ 취득가액 + 필요경비)라 과세할 양도차익이 없습니다.');
    if (resideMonthsRaw > holdMonthsRaw) add('reside_gt_hold', '거주기간이 보유기간보다 길 수 없어 보유기간(' + fmtMonths(holdMonths) + ')에 맞춰 계산했습니다.');

    // 1세대 1주택 비과세 (제89조 제1항 제3호, 시행령 제154조)
    var sbHold = holdMonths >= HOLD_TWO_YEARS;
    var sbReside = region !== 'adj' || resideMonths >= RESIDE_MIN_MONTHS;
    var sbMet = homes === 1 && sbHold && sbReside;
    var exempt = sbMet && T <= EXEMPT_CAP;
    var highPrice = sbMet && T > EXEMPT_CAP;

    // 다주택 중과 (제104조 제7항·제8항, 시행령 제167조의10 유예)
    var heavy = false;
    var surcharge = 0;
    var mitigated = false;
    var baseAdd = homes === 2 ? 20 : 30;
    if (homes >= 2 && region === 'adj') {
      if (mode === '2026h1') {
        if (holdMonths >= HOLD_TWO_YEARS) { heavy = false; }
        else { heavy = true; surcharge = baseAdd; }
      } else if (mode === '2026h2') {
        heavy = true; surcharge = baseAdd;
      } else { // 2027
        if (holdMonths >= HOLD_TWO_YEARS) { heavy = true; surcharge = homes === 2 ? 5 : 10; mitigated = true; }
        else { heavy = true; surcharge = baseAdd; }
      }
    }

    // 장기보유특별공제 (제95조 제2항)
    var ltcTable = 'none';
    var ltcHoldRate = 0;
    var ltcResideRate = 0;
    var ltcRate = 0;
    if (!exempt && !heavy && holdMonths >= LTC_HOLD_MIN_MONTHS && gain > 0) {
      if (homes === 1 && resideMonths >= RESIDE_MIN_MONTHS) {
        ltcTable = '표2';
        ltcHoldRate = ltcTable2HoldRate(holdYears);
        ltcResideRate = ltcTable2ResideRate(resideMonths);
        ltcRate = Math.min(80, ltcHoldRate + ltcResideRate);
      } else {
        ltcTable = '표1';
        ltcHoldRate = ltcTable1Rate(holdYears);
        ltcRate = ltcHoldRate;
      }
    }

    // 고가주택 안분 (제95조 제3항, 시행령 제160조)
    var ratioNum = T;
    var ratioDen = T;
    if (highPrice) ratioNum = T - EXEMPT_CAP;
    var taxableGain = exempt ? 0 : Number(BigInt(gain) * BigInt(ratioNum) / BigInt(ratioDen));
    var ltcAmt = (exempt || ltcRate === 0) ? 0 : Number(BigInt(gain) * BigInt(ltcRate) * BigInt(ratioNum) / (BigInt(100) * BigInt(ratioDen)));
    var income = exempt ? 0 : Math.max(0, taxableGain - ltcAmt);

    // 양도소득 기본공제 (제103조)
    var baseDed = 0;
    var longResidence = false;
    if (!exempt && income > 0 && useBasic) {
      if (mode === '2027' && homes === 1 && resideMonths >= LONG_RES_MONTHS && T <= LONG_RES_CAP) {
        baseDed = LONG_RES_DEDUCTION; longResidence = true;
      } else {
        baseDed = BASE_DEDUCTION;
      }
    }
    var taxable = Math.max(0, income - baseDed);

    // 세율 (제104조)
    var shortRate = 0;
    if (holdMonths < 12) shortRate = 70;
    else if (holdMonths < 24) shortRate = 60;
    var bracket = bracketFor(taxable);
    var taxBasic = 0, taxHeavy = 0, taxShort = 0, tax = 0;
    var appliedRate = 0, appliedRateText = '', taxBasis = 'none';
    if (taxable > 0) {
      taxBasic = basicTax(taxable);
      if (heavy) {
        var heavyRate = bracket.rate + surcharge;
        taxHeavy = Math.max(0, floorPctWon(taxable, heavyRate) - bracket.prog);
        if (shortRate > 0) {
          taxShort = floorPctWon(taxable, shortRate);
          if (taxShort > taxHeavy) { tax = taxShort; appliedRate = shortRate; taxBasis = 'short'; }
          else { tax = taxHeavy; appliedRate = heavyRate; taxBasis = 'heavy'; }
        } else {
          tax = taxHeavy; appliedRate = heavyRate; taxBasis = 'heavy';
        }
        appliedRateText = '기본세율 ' + bracket.rateText + ' + 가산 ' + surcharge + '%p = ' + appliedRate + '%';
      } else if (shortRate > 0) {
        taxShort = floorPctWon(taxable, shortRate);
        tax = taxShort; appliedRate = shortRate; taxBasis = 'short';
        appliedRateText = '단기보유 ' + shortRate + '%';
      } else {
        tax = taxBasic; appliedRate = bracket.rate; taxBasis = 'basic';
        appliedRateText = '기본세율 ' + bracket.rateText + (bracket.prog > 0 ? ' (누진공제 ' + bracket.progText + ')' : ' (누진공제 없음)');
      }
    }

    // 지방소득세: 산출세액 × 10%, 10원 미만 절사
    var localTax = tax > 0 ? Math.floor(tax / 100) * 10 : 0;
    var total = tax + localTax;
    var effRate = taxableGain > 0 ? pct2HalfUp(total, taxableGain) : 0;
    var transferRate = T > 0 ? pct2HalfUp(total, T) : 0;

    // ---------- 경고 ----------
    if (exempt) {
      add('exempt', '1세대 1주택 비과세 대상입니다. 양도가액이 12억 원 이하라 양도소득세·지방소득세가 0원입니다(소득세법 제89조 제1항 제3호). 비과세 대상이어도 취득가액 등 신고 의무가 있는지 홈택스에서 확인하세요.');
    } else if (highPrice) {
      add('high_price_ratio', '양도가액이 12억 원을 초과하는 고가주택입니다. 양도차익과 장기보유특별공제액에 (양도가액 − 12억 원) ÷ 양도가액 비율을 곱한 초과분만 과세했습니다(소득세법 제95조 제3항, 시행령 제160조).');
    }
    if (homes === 1 && !sbMet) {
      if (!sbHold) add('sb_hold', '1세대 1주택이지만 보유기간이 2년 미만이라 비과세를 받지 못합니다(시행령 제154조). 양도차익 전부가 과세됩니다.');
      if (region === 'adj' && resideMonths < RESIDE_MIN_MONTHS) add('sb_reside', '1세대 1주택이지만 취득 당시 조정대상지역 주택이라 보유기간 중 거주 2년 요건을 충족하지 못해 비과세를 받지 못합니다(시행령 제154조). 양도차익 전부가 과세됩니다.');
    }
    if (homes >= 2 && region === 'non') {
      add('multi_nonadj', '비조정대상지역 주택은 다주택이어도 양도소득세 중과 대상이 아닙니다. 장기보유특별공제는 일반 공제(표1, 연 2%·최대 30%)를 적용합니다.');
    }
    if (gain > 0 && !exempt) {
      if (heavy) {
        add('ltc_excluded_heavy', '다주택 중과 대상(소득세법 제104조 제7항 각 호)이라 장기보유특별공제가 배제됩니다(제95조 제2항). 2027년 한시 완화 세율이 적용되는 경우에도 공제는 배제됩니다.');
      } else if (holdMonths < LTC_HOLD_MIN_MONTHS) {
        add('ltc_none_3y', '보유기간이 3년 미만이라 장기보유특별공제가 없습니다(소득세법 제95조 제2항).');
      } else if (homes === 1 && resideMonths < RESIDE_MIN_MONTHS) {
        add('ltc_table1_reside', '거주기간이 2년 미만이라 1세대 1주택 우대 공제(표2, 보유·거주 각 연 4%·최대 80%) 대신 일반 공제(표1, 연 2%·최대 30%)를 적용했습니다(시행령 제159조의4).');
      }
    }
    if (shortRate > 0 && !exempt) {
      if (shortRate === 70) add('short_1y', '보유기간 1년 미만 단기 양도로 70% 단일세율을 적용했습니다(소득세법 제104조 제1항 제3호). 지방소득세를 더하면 77%입니다.');
      else add('short_2y', '보유기간 1년 이상 2년 미만 단기 양도로 60% 단일세율을 적용했습니다(소득세법 제104조 제1항 제2호). 지방소득세를 더하면 66%입니다.');
    }
    if (heavy) {
      if (mode === '2026h2') add('heavy_2026', '다주택 중과 — 조정대상지역 주택이라 기본세율에 +20%p(2주택)·+30%p(3주택 이상)를 더했습니다(제104조 제7항, 2026.5.10. 중과 유예 종료).');
      if (mode === '2027' && !mitigated) add('heavy_2027', '2027년 양도분이지만 보유기간 2년 미만이라 한시 완화(+5%p·+10%p) 대상에서 제외되고 현행 중과(+20%p·+30%p)를 적용했습니다(제104조 제7항·제8항, 제9항).');
      if (shortRate > 0) add('heavy_short_compare', '보유기간이 2년 미만이라 중과세율 산출세액과 단기세율(70%·60%) 산출세액 중 큰 금액을 적용했습니다(소득세법 제104조 제9항, 2026년 양도분은 제7항 후단).');
    }
    if (mode === '2026h1') {
      if (homes >= 2 && region === 'adj') {
        if (holdMonths >= HOLD_TWO_YEARS) add('yude_2026h1', '2026.5.9.까지 양도(또는 2026.5.9.까지 매매계약을 체결하고 계약금을 지급한 뒤 4개월[강남·서초·송파·용산]/6개월[그 외 조정대상지역] 내 양도)하고 2년 이상 보유한 주택은 다주택 중과가 배제됩니다(시행령 제167조의10). 장기보유특별공제도 적용됩니다.');
        else add('yude_under2y', '중과 유예는 2년 이상 보유한 주택이 대상이라(시행령 제167조의10), 보유기간 2년 미만인 이 주택은 다주택 중과가 적용됩니다.');
      }
    }
    if (mode === '2026h2' && homes >= 2 && region === 'adj' && holdMonths >= HOLD_TWO_YEARS) {
      add('retro_2026h2', '2026.5.10.~12.31. 양도분도 2027.1.1. 이후 예정·확정신고하면 한시 완화 세율(+5%p·+10%p)을 적용받을 수 있습니다(법률 제22151호 부칙 제14조 제2항, 대상 주택은 시행령 요건 충족 시). 이 계산은 2026년 신고 기준입니다.');
    }
    if (mode === '2027') {
      add('year_2027', '2027.1.1. 시행 소득세법 개정(법률 제22151호, 2026.12.22. 공포) 기준입니다. 다주택 중과 한시 완화(+5%p·+10%p)는 "보유기간 등을 고려하여 대통령령으로 정하는 주택"에만 적용되며, 2026-12-30 기준 시행령이 아직 없어 정부안(보유기간 2년 이상)을 가정했습니다.');
      if (mitigated) add('mitigated_2027', '2027년 한시 완화 — 소득세법 제104조 제8항에 따라 중과 가산세율을 +5%p(2주택)·+10%p(3주택 이상)로 낮춰 계산했습니다. 완화 기간에도 장기보유특별공제는 배제되며, 2028년 +10%p·+15%p, 2029년부터 다시 +20%p·+30%p로 돌아갑니다.');
      if (longResidence) add('long_residence_2027', '2027.1.1. 이후 양도분부터 거주기간 10년 이상·양도가액 30억 원 이하인 1세대 1주택은 양도소득 기본공제가 연 2,500만 원으로 확대됩니다(제103조 제1항 단서, 특수관계인 양도 제외). 적용했습니다.');
      else if (homes === 1 && T <= LONG_RES_CAP && resideMonths < LONG_RES_MONTHS) add('long_residence_hint_2027', '2027년에는 거주기간 10년 이상·양도가액 30억 원 이하인 1세대 1주택이면 양도소득 기본공제가 연 2,500만 원으로 늘어납니다(제103조 제1항 단서).');
    }
    if (income > 0 && income <= baseDed) add('zero_taxable', '양도소득금액이 양도소득 기본공제(연 250만 원) 이하라 과세표준이 0원입니다.');

    out = {
      has: true,
      mode: mode, homes: homes, region: region,
      transferWon: T, acquireWon: A, expenseWon: E,
      gainRaw: gainRaw, gain: gain,
      holdMonths: holdMonths, resideMonths: resideMonths,
      holdYears: holdYears, resideYears: resideYears,
      holdY: Math.floor(holdMonths / 12), holdM: holdMonths % 12,
      resideY: Math.floor(resideMonths / 12), resideM: resideMonths % 12,
      sbHold: sbHold, sbReside: sbReside, sbMet: sbMet,
      exempt: exempt, highPrice: highPrice,
      ratioNum: ratioNum, ratioDen: ratioDen,
      ratioPct: highPrice ? pct2HalfUp(ratioNum * 100, ratioDen) : (exempt ? 0 : 100),
      taxableGain: taxableGain,
      ltcTable: ltcTable, ltcHoldRate: ltcHoldRate, ltcResideRate: ltcResideRate, ltcRate: ltcRate, ltcAmt: ltcAmt,
      income: income, baseDed: baseDed, longResidence: longResidence, useBasic: useBasic,
      taxable: taxable,
      bracketLabel: bracket.label, bracketRate: bracket.rate, bracketProg: bracket.prog,
      shortRate: shortRate, heavy: heavy, surcharge: surcharge, mitigated: mitigated,
      taxBasic: taxBasic, taxHeavy: taxHeavy, taxShort: taxShort,
      taxBasis: taxBasis, appliedRate: appliedRate, appliedRateText: appliedRateText,
      tax: tax, localTax: localTax, total: total,
      effRate: effRate, transferRate: transferRate,
      warnings: warnings, warningCodes: codes
    };
    return out;
  }

  function rowOf(r, key, label, current) {
    return {
      key: key, label: label, current: !!current,
      holdMonths: r.holdMonths, resideMonths: r.resideMonths,
      homes: r.homes, region: r.region, mode: r.mode,
      exempt: r.exempt, highPrice: r.highPrice, sbMet: r.sbMet,
      heavy: r.heavy, surcharge: r.surcharge, mitigated: r.mitigated,
      ltcTable: r.ltcTable, ltcRate: r.ltcRate, ltcAmt: r.ltcAmt,
      taxableGain: r.taxableGain, income: r.income, taxable: r.taxable,
      tax: r.tax, localTax: r.localTax, total: r.total, effRate: r.effRate
    };
  }

  // ---------- 전체 계산 (비교표 포함) ----------
  function compute(st) {
    st = st || {};
    var out = calcOne(st);
    if (!out.has) {
      out.periodRows = []; out.homeRows = []; out.modeRows = [];
      return out;
    }
    var cur = out;
    var periodRows = [];
    var curRow = rowOf(cur, 'cur', '현재 입력', true);
    curRow.label = '현재 입력 (보유 ' + fmtMonths(cur.holdMonths) + ' · 거주 ' + fmtMonths(cur.resideMonths) + ')';
    periodRows.push(curRow);
    PERIOD_PRESETS.forEach(function (p) {
      var s2 = {};
      for (var k in st) { if (Object.prototype.hasOwnProperty.call(st, k)) s2[k] = st[k]; }
      s2.holdY = Math.floor(p.holdM / 12); s2.holdM = p.holdM % 12;
      s2.resideY = Math.floor(p.resideM / 12); s2.resideM = p.resideM % 12;
      var r = calcOne(s2);
      if (r.has) periodRows.push(rowOf(r, p.key, p.label, false));
    });
    out.periodRows = periodRows;

    var homeRows = [];
    HOME_ROWS.forEach(function (h) {
      var s2 = {};
      for (var k in st) { if (Object.prototype.hasOwnProperty.call(st, k)) s2[k] = st[k]; }
      s2.homes = h.homes; s2.region = h.region;
      var r = calcOne(s2);
      if (r.has) homeRows.push(rowOf(r, h.key, h.label, h.homes === cur.homes && h.region === cur.region));
    });
    out.homeRows = homeRows;

    var modeRows = [];
    MODE_ROWS.forEach(function (m) {
      var s2 = {};
      for (var k in st) { if (Object.prototype.hasOwnProperty.call(st, k)) s2[k] = st[k]; }
      s2.mode = m.mode;
      var r = calcOne(s2);
      if (r.has) {
        var row = rowOf(r, m.key, m.label, m.mode === cur.mode);
        row.diff = r.total - cur.total;
        modeRows.push(row);
      }
    });
    out.modeRows = modeRows;
    return out;
  }

  // ---------- 표시 ----------
  function surchargeText(r) {
    if (r.exempt) return '비과세';
    if (!r.heavy) return r.homes >= 2 && r.region === 'non' ? '중과 없음' : '—';
    var who = r.surcharge >= 20 ? (r.homes === 2 ? '2주택' : '3주택↑') : (r.homes === 2 ? '2주택' : '3주택↑');
    if (r.mitigated) return '2027 완화 +' + r.surcharge + '%p (' + who + ')';
    return '+' + r.surcharge + '%p (' + who + ')';
  }
  function ltcLabel(r) {
    if (r.exempt) return '— (비과세)';
    if (r.heavy) return '배제 (중과)';
    if (r.ltcTable === '표2') return '표2 ' + r.ltcRate + '% (보유 ' + r.ltcHoldRate + '% + 거주 ' + r.ltcResideRate + '%)';
    if (r.ltcTable === '표1') return '표1 ' + r.ltcRate + '%';
    return '—';
  }

  function row(label, value, cls, valueCls) {
    var v = valueCls ? '<span class="' + valueCls + '">' + value + '</span>' : String(value);
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(label) + '</td><td>' + v + '</td></tr>';
  }

  function readState() {
    return {
      transfer: num('transfer'), acquire: num('acquire'), expense: num('expense'),
      holdY: num('holdY'), holdM: num('holdM'), resideY: num('resideY'), resideM: num('resideM'),
      homes: state.homes, region: state.region, mode: state.mode, basic: state.basic
    };
  }

  var state = { homes: 1, region: 'non', mode: '2026h2', basic: true };

  function syncButtons() {
    document.querySelectorAll('.homes-btn').forEach(function (b) {
      var on = parseInt(b.getAttribute('data-homes'), 10) === state.homes;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.region-btn').forEach(function (b) {
      var on = b.getAttribute('data-region') === state.region;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.mode;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function render() {
    if (!$('resAmount')) return;
    var st = readState();
    var r = compute(st);
    var b1 = $('resBadge'), b2 = $('resBadge2');
    if (!r.has) {
      $('resAmount').textContent = '—';
      b1.style.display = 'none'; b2.style.display = 'none';
      $('resSub').textContent = '양도가액과 취득가액을 입력하면 양도소득세·지방소득세와 실효 세율을 바로 계산합니다.';
      if ($('resBox')) { $('resBox').style.display = 'none'; $('resBox').innerHTML = ''; }
      ['statGain', 'statTaxableGain', 'statLtcRate', 'statLtc', 'statIncome', 'statBase', 'statTaxable', 'statRate', 'statTax', 'statLocal', 'statEff'].forEach(function (id) {
        if ($(id)) $(id).textContent = '—';
      });
      $('warnings').innerHTML = '';
      $('breakdownBody').innerHTML = '';
      if ($('periodBody')) $('periodBody').innerHTML = '<tr><td colspan="6">양도가액과 취득가액을 입력하면 보유·거주기간별 비교표가 표시됩니다.</td></tr>';
      if ($('homeBody')) $('homeBody').innerHTML = '<tr><td colspan="6">양도가액과 취득가액을 입력하면 주택 수·조정대상지역별 비교표가 표시됩니다.</td></tr>';
      if ($('modeBody')) $('modeBody').innerHTML = '<tr><td colspan="5">양도가액과 취득가액을 입력하면 양도 시점별 비교표가 표시됩니다.</td></tr>';
      if ($('periodNote')) $('periodNote').textContent = '';
      if ($('homeNote')) $('homeNote').textContent = '';
      if ($('modeNote')) $('modeNote').textContent = '';
      return;
    }

    $('resAmount').textContent = fmtWon(r.total);

    // 배지
    if (r.exempt) {
      b1.className = 'res-badge cap'; b1.textContent = '1세대 1주택 비과세 (12억 이하)'; b1.style.display = '';
      b2.className = 'res-badge mid'; b2.textContent = '양도소득세 0원'; b2.style.display = '';
    } else if (r.highPrice) {
      b1.className = 'res-badge cap'; b1.textContent = '고가주택 12억 초과 안분'; b1.style.display = '';
      b2.className = 'res-badge mid';
      b2.textContent = r.heavy ? ('중과 +' + r.surcharge + '%p') : (r.ltcTable === '표2' ? '표2 장특 ' + r.ltcRate + '%' : (r.ltcTable === '표1' ? '표1 장특 ' + r.ltcRate + '%' : '장특 없음'));
      b2.style.display = '';
    } else if (r.mitigated) {
      b1.className = 'res-badge cap'; b1.textContent = '2027 한시 완화 +' + r.surcharge + '%p'; b1.style.display = '';
      b2.className = 'res-badge mid'; b2.textContent = r.taxBasis === 'short' ? ('단기 ' + r.shortRate + '% 적용') : '중과 (장특 배제)'; b2.style.display = '';
    } else if (r.heavy) {
      b1.className = 'res-badge cap'; b1.textContent = '다주택 중과 +' + r.surcharge + '%p'; b1.style.display = '';
      b2.className = 'res-badge mid'; b2.textContent = r.taxBasis === 'short' ? ('단기 ' + r.shortRate + '% 적용') : '장특 배제'; b2.style.display = '';
    } else if (r.taxBasis === 'short') {
      b1.className = 'res-badge cap'; b1.textContent = '단기 양도 ' + r.shortRate + '%'; b1.style.display = '';
      b2.className = 'res-badge mid'; b2.textContent = r.shortRate === 70 ? '보유 1년 미만' : '보유 1~2년 미만'; b2.style.display = '';
    } else {
      b1.className = 'res-badge cap'; b1.textContent = r.ltcTable === '표2' ? ('1세대 1주택 표2 ' + r.ltcRate + '%') : (r.ltcTable === '표1' ? ('일반 표1 ' + r.ltcRate + '%') : '장기보유특별공제 없음'); b1.style.display = '';
      b2.className = 'res-badge mid'; b2.textContent = r.region === 'adj' && r.homes === 1 ? '조정대상지역' : (r.homes === 1 ? '기본세율' : '비조정 다주택'); b2.style.display = '';
    }

    var sub = '양도소득세 ' + fmtWon(r.tax) + ' + 지방소득세 ' + fmtWon(r.localTax) + ' · ';
    if (r.exempt) sub += '양도가액 ' + fmtWon(r.transferWon) + ' ≤ 12억 원으로 비과세';
    else if (r.highPrice) sub += '과세대상 양도차익 ' + fmtWon(r.taxableGain) + ' (12억 초과 비율 ' + fmtPct(r.ratioPct) + ') · 과세표준 ' + fmtWon(r.taxable);
    else sub += '양도차익 ' + fmtWon(r.gain) + ' · 과세표준 ' + fmtWon(r.taxable);
    $('resSub').textContent = sub;

    if ($('resBox')) {
      if (r.exempt) {
        $('resBox').style.display = 'block';
        $('resBox').innerHTML = '<strong>비과세 안내</strong><br>1세대 1주택(보유 ' + fmtMonths(r.holdMonths) + '·거주 ' + fmtMonths(r.resideMonths) + ') · 양도가액 12억 원 이하. 양도소득세·지방소득세 0원.';
      } else {
        $('resBox').style.display = 'block';
        var basis = r.taxBasis === 'heavy' ? ('중과세율 ' + r.appliedRate + '%') : (r.taxBasis === 'short' ? ('단기세율 ' + r.shortRate + '%') : ('기본세율 ' + r.bracketRate + '%'));
        $('resBox').innerHTML = '<strong>적용 세율</strong> ' + esc(basis) + (r.taxBasis === 'heavy' ? (' = 기본세율 ' + r.bracketRate + '% + 가산 ' + r.surcharge + '%p') : '') + '<br>과세표준 ' + fmtWon(r.taxable) + ' × ' + (r.taxBasis === 'short' ? r.shortRate + '%' : (r.bracketRate + (r.surcharge && r.taxBasis === 'heavy' ? '+' + r.surcharge : '') + '%' + (r.bracketProg > 0 ? ' − ' + fmtWon(r.bracketProg) : ''))) + ' = ' + fmtWon(r.tax);
      }
    }

    // 통계
    $('statGain').textContent = fmtWon(r.gain);
    $('statTaxableGain').textContent = r.exempt ? '0원 (비과세)' : fmtWon(r.taxableGain);
    $('statLtcRate').textContent = r.exempt ? '— (비과세)' : (r.ltcTable === '표2' ? ('표2 ' + r.ltcRate + '% (보유 ' + r.ltcHoldRate + '% + 거주 ' + r.ltcResideRate + '%)') : (r.ltcTable === '표1' ? ('표1 ' + r.ltcRate + '%') : (r.heavy ? '배제 (중과)' : '—')));
    $('statLtc').textContent = fmtWon(r.ltcAmt);
    $('statIncome').textContent = fmtWon(r.income);
    $('statBase').textContent = r.longResidence ? ('2,500만 원 (장기거주)') : fmtWon(r.baseDed);
    $('statTaxable').textContent = fmtWon(r.taxable);
    $('statRate').textContent = r.exempt ? '— (비과세)' : (r.taxable > 0 ? (r.taxBasis === 'heavy' ? (r.bracketRate + '% + ' + r.surcharge + '%p = ' + r.appliedRate + '%') : r.appliedRateText) : '—');
    $('statTax').textContent = fmtWon(r.tax);
    $('statLocal').textContent = fmtWon(r.localTax);
    $('statEff').textContent = r.exempt ? '0%' : fmtPct(r.effRate);

    // 경고
    $('warnings').innerHTML = r.warnings.map(function (w) {
      return '<div class="warning-item">' + esc(w) + '</div>';
    }).join('');

    // 상세 내역
    var h = '';
    h += row('양도가액', fmtWon(r.transferWon));
    h += row('취득가액', fmtWon(r.acquireWon));
    h += row('필요경비', fmtWon(r.expenseWon));
    h += row('양도차익 (양도가액 − 취득가액 − 필요경비)', fmtWon(r.gain) + (r.gainRaw < 0 ? ' (0으로 처리)' : ''));
    var sbText;
    if (r.homes !== 1) sbText = '해당 없음 — 1세대 ' + (r.homes === 2 ? '2주택' : '3주택 이상') + ' (중과 ' + (r.heavy ? '적용' : '비대상') + ')';
    else if (r.exempt) sbText = '충족 — 12억 원 이하 전액 비과세';
    else if (r.highPrice) sbText = '충족 — 고가주택(12억 원 초과) 초과분 안분 과세';
    else sbText = '미충족' + (!r.sbHold ? ' (보유 2년 미만)' : '') + (!r.sbReside ? ' (취득 당시 조정대상지역·거주 2년 미만)' : '');
    h += row('1세대 1주택 비과세 판정', sbText);
    if (r.highPrice) h += row('12억 원 초과 안분 비율', fmtPct(r.ratioPct) + ' = (양도가액 ' + fmtWon(r.transferWon) + ' − 12억 원) ÷ 양도가액');
    h += row('과세대상 양도차익', fmtWon(r.taxableGain));
    h += row('장기보유특별공제', ltcLabel(r));
    h += row('장기보유특별공제액', fmtWon(r.ltcAmt));
    h += row('양도소득금액 (과세대상 양도차익 − 장기보유특별공제액)', fmtWon(r.income));
    h += row('양도소득 기본공제' + (r.longResidence ? ' (2027년 장기거주주택 2,500만 원)' : ''), fmtWon(r.baseDed));
    h += row('과세표준 (양도소득금액 − 기본공제)', fmtWon(r.taxable));
    var rateRow;
    if (r.exempt) rateRow = '— (비과세)';
    else if (r.taxable === 0) rateRow = '— (과세표준 0원)';
    else if (r.taxBasis === 'heavy') rateRow = '기본세율 ' + r.bracketRate + '%(' + r.bracketLabel + ') + 가산 ' + r.surcharge + '%p = ' + r.appliedRate + '%' + (r.bracketProg > 0 ? ' − 누진공제 ' + fmtWon(r.bracketProg) : '');
    else if (r.taxBasis === 'short') rateRow = '단기보유 ' + r.shortRate + '% 단일세율' + (r.heavy ? ' (중과 ' + r.bracketRate + '%' + '+' + r.surcharge + '%p = ' + (r.bracketRate + r.surcharge) + '% 산출세액보다 큼)' : '');
    else rateRow = '기본세율 ' + r.bracketRate + '% (' + r.bracketLabel + ')' + (r.bracketProg > 0 ? ' − 누진공제 ' + fmtWon(r.bracketProg) : '');
    h += row('적용 세율', rateRow);
    h += row('산출세액 (양도소득세)', fmtWon(r.tax) + (r.taxable > 0 ? ' (' + fmtWon(r.taxable) + ' × ' + (r.taxBasis === 'short' ? r.shortRate : r.appliedRate) + '%' + (r.taxBasis !== 'short' && r.bracketProg > 0 ? ' − ' + fmtWon(r.bracketProg) : '') + ', 원 미만 절사)' : ''));
    h += row('지방소득세 (산출세액 × 10%, 10원 미만 절사)', fmtWon(r.localTax));
    h += row('총 납부 세액 (양도소득세 + 지방소득세)', '<strong>' + fmtWon(r.total) + '</strong>');
    h += row('실효세율 (총 납부 세액 ÷ 과세대상 양도차익)', r.exempt ? '0%' : fmtPct(r.effRate) + (r.transferRate > 0 ? ' · 양도가액 대비 ' + fmtPct(r.transferRate) : ''));
    $('breakdownBody').innerHTML = h;

    // 보유·거주기간별 비교표
    var ph = '';
    r.periodRows.forEach(function (x) {
      ph += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + esc(x.label) + '</td>' +
        '<td>' + esc(x.exempt ? '비과세' : (x.heavy ? '배제' : (x.ltcTable === '표2' ? '표2 ' + x.ltcRate + '%' : (x.ltcTable === '표1' ? '표1 ' + x.ltcRate + '%' : '—')))) + '</td>' +
        '<td class="num">' + fmtNum(x.ltcAmt) + '</td>' +
        '<td class="num">' + fmtNum(x.taxable) + '</td>' +
        '<td class="num save">' + fmtNum(x.total) + '</td>' +
        '<td class="num">' + (x.exempt ? '0%' : fmtPct(x.effRate)) + '</td>' +
        '</tr>';
    });
    $('periodBody').innerHTML = ph;
    $('periodNote').textContent = '현재 양도가액·취득가액·필요경비·주택 수·조정대상지역·양도 시점 그대로 보유기간과 거주기간만 바꾼 비교입니다. 1세대 1주택(거주 2년 이상)은 표2(보유·거주 각 연 4%, 최대 80%), 그 외는 표1(연 2%, 최대 30%)이 적용되며, 중과 대상은 장기보유특별공제가 배제됩니다.';

    // 주택 수·조정대상지역별 비교표
    var hh = '';
    r.homeRows.forEach(function (x) {
      hh += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + esc(x.label) + '</td>' +
        '<td>' + esc(surchargeText(x)) + '</td>' +
        '<td>' + esc(x.exempt ? '비과세' : (x.heavy ? '배제' : (x.ltcTable === '표2' ? '표2 ' + x.ltcRate + '%' : (x.ltcTable === '표1' ? '표1 ' + x.ltcRate + '%' : '—')))) + '</td>' +
        '<td class="num">' + fmtNum(x.taxable) + '</td>' +
        '<td class="num save">' + fmtNum(x.total) + '</td>' +
        '<td class="num">' + (x.exempt ? '0%' : fmtPct(x.effRate)) + '</td>' +
        '</tr>';
    });
    $('homeBody').innerHTML = hh;
    $('homeNote').textContent = '현재 보유·거주기간과 양도 시점(' + (r.mode === '2026h1' ? '2026.5.9.까지 유예' : (r.mode === '2026h2' ? '2026.5.10.~12.31. 중과 재개' : '2027년 한시 완화')) + ') 그대로 주택 수와 조정대상지역만 바꾼 비교입니다. 1주택은 취득 당시 조정대상지역이면 거주 2년 요건이 붙고, 다주택은 양도 당시 조정대상지역 주택만 중과 대상입니다.';

    // 양도 시점별 비교표
    var mh = '';
    r.modeRows.forEach(function (x) {
      var diff;
      if (x.current) diff = '— (현재)';
      else if (x.diff > 0) diff = '+' + fmtNum(x.diff) + '원';
      else if (x.diff < 0) diff = '−' + fmtNum(-x.diff) + '원';
      else diff = '0원';
      mh += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + esc(x.label) + '</td>' +
        '<td>' + esc(surchargeText(x)) + '</td>' +
        '<td>' + esc(x.exempt ? '비과세' : (x.heavy ? '배제' : (x.ltcTable === '표2' ? '표2 ' + x.ltcRate + '%' : (x.ltcTable === '표1' ? '표1 ' + x.ltcRate + '%' : '—')))) + '</td>' +
        '<td class="num save">' + fmtNum(x.total) + '</td>' +
        '<td class="num">' + diff + '</td>' +
        '</tr>';
    });
    $('modeBody').innerHTML = mh;
    $('modeNote').textContent = '같은 양도가액·취득가액·보유·거주기간·주택 수 그대로 양도 시점(제도)만 바꾼 비교입니다. 2026.5.9.까지는 2년 이상 보유 다주택의 중과가 유예됐고, 2026.5.10.부터 중과가 재개됐으며, 2027년에는 소득세법 제104조 제8항(법률 제22151호)에 따라 한시 완화(+5%p·+10%p)가 적용됩니다. 2027년 완화 대상은 시행령으로 정하며 2026-12-30 기준 미제정(정부안 보유 2년 이상)입니다.';
  }

  // ---------- 초기화·예시 ----------
  var EXAMPLE = {
    transfer: 160000, acquire: 80000, expense: 0,
    holdY: 10, holdM: 0, resideY: 10, resideM: 0,
    homes: 1, region: 'non', mode: '2026h2', basic: true
  };
  var RESET = {
    transfer: '', acquire: '', expense: '',
    holdY: '', holdM: '', resideY: '', resideM: '',
    homes: 1, region: 'non', mode: '2026h2', basic: true
  };

  function apply(v) {
    $('transfer').value = v.transfer;
    $('acquire').value = v.acquire;
    $('expense').value = v.expense;
    $('holdY').value = v.holdY;
    $('holdM').value = v.holdM;
    $('resideY').value = v.resideY;
    $('resideM').value = v.resideM;
    state.homes = v.homes; state.region = v.region; state.mode = v.mode; state.basic = !!v.basic;
    $('basicChk').checked = !!v.basic;
    syncButtons();
    render();
  }

  function init() {
    var form = $('calcForm');
    if (form) {
      form.addEventListener('input', function () { render(); });
      form.addEventListener('change', function () { render(); });
      form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    }
    document.querySelectorAll('.homes-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.homes = normHomes(b.getAttribute('data-homes')); syncButtons(); render(); });
    });
    document.querySelectorAll('.region-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.region = b.getAttribute('data-region'); syncButtons(); render(); });
    });
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.mode = b.getAttribute('data-mode'); syncButtons(); render(); });
    });
    if ($('basicChk')) $('basicChk').addEventListener('change', function () { state.basic = !!$('basicChk').checked; render(); });
    document.querySelectorAll('.preset-btn[data-target]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = $(b.getAttribute('data-target'));
        if (t) t.value = b.getAttribute('data-val');
        render();
      });
    });
    if ($('exampleBtn')) $('exampleBtn').addEventListener('click', function () { apply(EXAMPLE); });
    if ($('resetBtn')) $('resetBtn').addEventListener('click', function () { apply(RESET); });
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
      compute: compute,
      calcOne: calcOne,
      basicTax: basicTax,
      bracketFor: bracketFor,
      ltcTable1Rate: ltcTable1Rate,
      ltcTable2HoldRate: ltcTable2HoldRate,
      ltcTable2ResideRate: ltcTable2ResideRate,
      floorPctWon: floorPctWon,
      pct2HalfUp: pct2HalfUp,
      fmtMonths: fmtMonths,
      BRACKETS: BRACKETS,
      PERIOD_PRESETS: PERIOD_PRESETS,
      HOME_ROWS: HOME_ROWS,
      MODE_ROWS: MODE_ROWS,
      EXAMPLE: EXAMPLE
    };
  }
})();
