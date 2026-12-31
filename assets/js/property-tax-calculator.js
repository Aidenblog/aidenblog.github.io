/* 2026~2027 주택 재산세 & 종합부동산세(보유세) 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-31 확인):
 *  - 지방세법 [시행 2026.1.1. 법률 제21308호]
 *      · 제110조(과세표준), 제111조 제1항 제3호(표준세율 0.1~0.4%), 제111조의2(1세대 1주택 특례세율 0.05~0.35%,
 *        시가표준액 9억 원 이하, 법률 제17769호 부칙 제2조 — 2026.12.28.까지 성립한 납세의무에 한정)
 *      · 제112조(도시지역분: 과세표준 × 0.14%, 조례로 0.23%까지)
 *      · 제115조(주택분 재산세 1/2은 7.16~31, 1/2은 9.16~30, 주택분 재산세액 20만 원 이하이면 조례에 따라 7월 일괄)
 *      · 제151조 제1항 제6호(지방교육세: 재산세액[도시지역분 제외]의 20%)
 *  - 지방세법 시행령 [시행 2026.12.3. 대통령령 제36878호, 제109조 2026.5.29. 개정]
 *      · 제109조 제1항 제2호: 주택 60%. 2026년도에 납세의무가 성립하는 재산세의 1세대 1주택(시가표준액 9억 초과 포함)은
 *        시가표준액 3억 이하 43%, 3억 초과 6억 이하 44%, 6억 초과 45%
 *  - 종합부동산세법 [시행 2026.1.1. 법률 제21224호] (2026년 납세의무 성립분 = 2026.6.1. 과세기준일)
 *      · 제8조(과세표준): 공시가격 합산액 − 기본공제(1세대 1주택 12억, 그 외 9억) × 공정시장가액비율 60%(시행령 제2조의4)
 *      · 제9조 제1항(세율): 2주택 이하 0.5~2.7%, 3주택 이상 0.5~5.0%
 *      · 제9조 제3항·시행령 제4조의3(재산세 중복분 공제): 과세대상 재산세 본세 × (종부세 과세표준 × 재산세 공정시장가액비율 × 0.4%)
 *        ÷ (공시가격 합산액 × 재산세 공정시장가액비율에 표준세율을 적용한 재산세 상당액)
 *      · 제9조 제6항·제8항(1세대 1주택 세액공제): 연령 60/65/70세 20/30/40% + 보유 5/10/15년 20/40/50%, 합산 80% 한도(금액 한도 없음)
 *      · 제10조(세부담상한 150%), 제10조의2(공동명의 1주택 특례: 12억 공제 + 세액공제, 9.16~9.30 신청, 미신청 시 각각 9억 공제·세액공제 없음)
 *  - 종합부동산세법 [시행 2027.1.1. 법률 제22153호, 2026.12.22. 공포] (2027.1.1. 이후 납세의무 성립분 = 2027.6.1. 과세기준일부터)
 *      · 제7조 제1항(납세의무 기준): 1세대 1주택자 14억, 그 외 9억
 *      · 제8조 제1항: 공정시장가액비율 범위 70~100%(시행령 미제정 → 70% 가정). 기본공제: 1세대 1주택 거주 14억·비거주 12억,
 *        공동명의 1주택(각각 납세의무자) 거주 9억·비거주 6억, 그 외 개인 4억 + 5억 × (거주주택 가액 ÷ 주택 가액 합계)
 *      · 제9조 제1항: 2027년 2주택 이하 세율표(0.5/0.7/1.3/1.5/2.0/2.7/3.5%), 3주택 이상은 2028년 이후 단일 세율표(0.5/0.7/1.3/2.0/3.0/4.0/5.0%)
 *      · 제9조 제5항: 세액공제 공제율 합계 80% 한도 + 금액 한도 800만 원(2027년, 2028년 이후 600만 원)
 *      · 제9조 제8항·제9항: 거주기간별 20/40/50%, 2027년 한시 보유기간별 10/20/25% 중 큰 금액 + 연령별 20/30/40%
 *      · 제10조의2 제2항: 공동명의 1주택은 '부부 각각 합산'과 '1인 납세의무자' 계산 중 적은 금액으로 결정·부과
 *  - 농어촌특별세법 제5조 제1항 제8호: 종합부동산세액의 20%
 *  - 2027년 재산세: 특례세율 연장안(지방세법 개정안 의안 2224180)은 2026-12-31 기준 국회 본회의 미처리(필리버스터),
 *      2027년 공정시장가액비율 시행령도 미제정 → 2027년 선택 시 '연장 가정(2026년과 동일)' 또는 '현행법 그대로(60%·표준세율)' 가정
 *  - 절사: 각 단계 원 미만 절사. 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var MAN = 10000;
  var EOK = 100000000;
  var THRESHOLD_2027_1HH = 14 * EOK;
  var THRESHOLD_2027_ETC = 9 * EOK;
  var JB_RATIO_2026 = 60;
  var JB_RATIO_2027 = 70;
  var CREDIT_WON_CAP_2027 = 8000000;
  var PROP_LUMP_LIMIT = 200000;

  // 공시가격 프리셋 (만원): 3·6·9·12·15·20·30억
  var PRICE_PRESETS = [30000, 60000, 90000, 120000, 150000, 200000, 300000];

  // 재산세 표준세율 (지방세법 제111조 제1항 제3호) — 기본세액 + (과세표준 − 하한) × bp/10,000
  var PROP_STD = [
    { max: 60000000, base: 0, from: 0, bp: 10 },
    { max: 150000000, base: 60000, from: 60000000, bp: 15 },
    { max: 300000000, base: 195000, from: 150000000, bp: 25 },
    { max: Infinity, base: 570000, from: 300000000, bp: 40 }
  ];
  // 1세대 1주택 특례세율 (지방세법 제111조의2) — 표준세율보다 구간별 0.05%p 인하
  var PROP_SPECIAL = [
    { max: 60000000, base: 0, from: 0, bp: 5 },
    { max: 150000000, base: 30000, from: 60000000, bp: 10 },
    { max: 300000000, base: 120000, from: 150000000, bp: 20 },
    { max: Infinity, base: 420000, from: 300000000, bp: 35 }
  ];

  // 종합부동산세 주택분 세율표 (종합부동산세법 제9조 제1항) — 기본세액 + (과세표준 − 하한) × permil/1,000
  var JB_TABLES = {
    y2026low: [
      { max: 300000000, base: 0, from: 0, permil: 5 },
      { max: 600000000, base: 1500000, from: 300000000, permil: 7 },
      { max: 1200000000, base: 3600000, from: 600000000, permil: 10 },
      { max: 2500000000, base: 9600000, from: 1200000000, permil: 13 },
      { max: 5000000000, base: 26500000, from: 2500000000, permil: 15 },
      { max: 9400000000, base: 64000000, from: 5000000000, permil: 20 },
      { max: Infinity, base: 152000000, from: 9400000000, permil: 27 }
    ],
    y2026high: [
      { max: 300000000, base: 0, from: 0, permil: 5 },
      { max: 600000000, base: 1500000, from: 300000000, permil: 7 },
      { max: 1200000000, base: 3600000, from: 600000000, permil: 10 },
      { max: 2500000000, base: 9600000, from: 1200000000, permil: 20 },
      { max: 5000000000, base: 35600000, from: 2500000000, permil: 30 },
      { max: 9400000000, base: 110600000, from: 5000000000, permil: 40 },
      { max: Infinity, base: 286600000, from: 9400000000, permil: 50 }
    ],
    y2027low: [
      { max: 300000000, base: 0, from: 0, permil: 5 },
      { max: 600000000, base: 1500000, from: 300000000, permil: 7 },
      { max: 1200000000, base: 3600000, from: 600000000, permil: 13 },
      { max: 2500000000, base: 11400000, from: 1200000000, permil: 15 },
      { max: 5000000000, base: 30900000, from: 2500000000, permil: 20 },
      { max: 9400000000, base: 80900000, from: 5000000000, permil: 27 },
      { max: Infinity, base: 199700000, from: 9400000000, permil: 35 }
    ],
    y2028all: [
      { max: 300000000, base: 0, from: 0, permil: 5 },
      { max: 600000000, base: 1500000, from: 300000000, permil: 7 },
      { max: 1200000000, base: 3600000, from: 600000000, permil: 13 },
      { max: 2500000000, base: 11400000, from: 1200000000, permil: 20 },
      { max: 5000000000, base: 37400000, from: 2500000000, permil: 30 },
      { max: 9400000000, base: 112400000, from: 5000000000, permil: 40 },
      { max: Infinity, base: 288400000, from: 9400000000, permil: 50 }
    ]
  };

  var AGE_RATE = { none: 0, '60': 20, '65': 30, '70': 40 };
  var HOLD_2026 = { none: 0, '5': 20, '10': 40, '15': 50 };
  var HOLD_2027 = { none: 0, '5': 10, '10': 20, '15': 25 };
  var RES_2027 = { none: 0, '5': 20, '10': 40, '15': 50 };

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
  function fmtEok(man) {
    if (!(man > 0)) return '—';
    if (man % 10000 === 0) return (man / 10000) + '억 원';
    return fmtNum(man) + '만 원';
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
  // a × mul ÷ div — 원 미만 절사 (BigInt 정확 계산)
  function floorMulDiv(a, mul, div) {
    if (!(a > 0) || !(mul > 0)) return 0;
    return Number((BigInt(Math.round(a)) * BigInt(Math.round(mul))) / BigInt(Math.round(div)));
  }
  // num ÷ den × 100, 소수 둘째 자리 반올림 (%)
  function pct2HalfUp(nu, de) {
    if (!(de > 0)) return 0;
    var n = BigInt(Math.round(nu));
    var d = BigInt(Math.round(de));
    var q = (n * BigInt(10000) * BigInt(2) + d) / (d * BigInt(2));
    return Number(q) / 100;
  }
  function normYear(y) { return Number(y) === 2027 ? 2027 : 2026; }
  function normOwner(o) {
    if (o === 'joint' || o === 'two' || o === 'three') return o;
    return 'one';
  }
  function normProp2027(p) { return p === 'lapse' ? 'lapse' : 'ext'; }
  function rateOf(map, k) {
    return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : 0;
  }

  // ---------- 재산세 ----------
  function propRatioPct(priceWon, isOne, year, prop2027) {
    if (!isOne) return 60;
    var ext = (year === 2026) || (year === 2027 && prop2027 === 'ext');
    if (!ext) return 60;
    if (priceWon <= 3 * EOK) return 43;
    if (priceWon <= 6 * EOK) return 44;
    return 45;
  }
  function propSpecial(priceWon, isOne, year, prop2027) {
    if (!isOne) return false;
    var ext = (year === 2026) || (year === 2027 && prop2027 === 'ext');
    return ext && priceWon <= 9 * EOK;
  }
  function bracketTax(taxable, table) {
    if (!(taxable > 0)) return 0;
    for (var i = 0; i < table.length; i++) {
      if (taxable <= table[i].max) {
        return table[i].base + floorMulDiv(taxable - table[i].from, table[i].bp, 10000);
      }
    }
    return 0;
  }
  // 한 납세의무자(지분) 몫 재산세
  function propShare(shareWon, ratioPct, special, urban) {
    var taxable = floorMulDiv(shareWon, ratioPct, 100);
    var mainTax = bracketTax(taxable, special ? PROP_SPECIAL : PROP_STD);
    var urbanTax = urban ? floorMulDiv(taxable, 14, 10000) : 0;
    var eduTax = floorMulDiv(mainTax, 20, 100);
    return { taxable: taxable, mainTax: mainTax, urbanTax: urbanTax, eduTax: eduTax };
  }
  function propStdShare(shareWon, ratioPct) {
    var taxable = floorMulDiv(shareWon, ratioPct, 100);
    return { taxable: taxable, mainTax: bracketTax(taxable, PROP_STD) };
  }
  // 주택 전체 기준 재산세 (shares: 1 = 단독, 2 = 부부 공동명의 지분 1/2씩 각각 과세)
  function propForHouse(priceWon, isOne, year, prop2027, urban, shares) {
    var ratioPct = propRatioPct(priceWon, isOne, year, prop2027);
    var special = propSpecial(priceWon, isOne, year, prop2027);
    var n = shares === 2 ? 2 : 1;
    var shareWon = n === 2 ? Math.floor(priceWon / 2) : priceWon;
    var per = propShare(shareWon, ratioPct, special, urban);
    var taxable = per.taxable * n;
    var mainTax = per.mainTax * n;
    var urbanTax = per.urbanTax * n;
    var eduTax = per.eduTax * n;
    var total = mainTax + urbanTax + eduTax;
    // 20만 원 기준은 고지서 1장(납세의무자별)의 재산세 본세 + 도시지역분
    var lump = (per.mainTax + per.urbanTax) <= PROP_LUMP_LIMIT;
    var m7 = lump ? total : Math.floor(total / 2);
    var m9 = lump ? 0 : total - m7;
    return {
      ratioPct: ratioPct, special: special, shares: n, shareWon: shareWon,
      taxable: taxable, mainTax: mainTax, urbanTax: urbanTax, eduTax: eduTax,
      total: total, lump: lump, m7: m7, m9: m9,
      shareMainTax: per.mainTax, shareUrbanTax: per.urbanTax, shareEduTax: per.eduTax, shareTotal: per.mainTax + per.urbanTax + per.eduTax
    };
  }

  // ---------- 종합부동산세 (납세의무자 1인 기준) ----------
  // p: { sumWon, year, kind: 'one'|'jointSpecial'|'jointEach'|'multi2'|'multi3', reside,
  //      ageRate, holdKey, resKey, creditAllowed, propPaid, propStd, propRatioPct }
  function jbOne(p) {
    var year = p.year === 2027 ? 2027 : 2026;
    var kind = p.kind;
    var is1hh = (kind === 'one' || kind === 'jointSpecial');
    var high = (kind === 'multi3');
    var sumWon = p.sumWon > 0 ? Math.round(p.sumWon) : 0;

    var threshold = year === 2027 ? (is1hh ? THRESHOLD_2027_1HH : THRESHOLD_2027_ETC) : 0;
    var deduction;
    if (year === 2026) {
      deduction = is1hh ? 12 * EOK : 9 * EOK;
    } else if (is1hh) {
      deduction = p.reside ? 14 * EOK : 12 * EOK;
    } else if (kind === 'jointEach') {
      deduction = p.reside ? 9 * EOK : 6 * EOK;
    } else {
      deduction = 4 * EOK; // 다주택(그 외 개인): 4억 + 5억 × 거주주택 가액 비율 → 거주주택 없음(4억) 가정
    }

    var baseAmt = sumWon - deduction > 0 ? sumWon - deduction : 0;
    var liable = baseAmt > 0 && (year !== 2027 || sumWon > threshold);
    if (!liable) baseAmt = 0;

    var ratio = year === 2027 ? JB_RATIO_2027 : JB_RATIO_2026;
    var tableKey = year === 2027 ? (high ? 'y2028all' : 'y2027low') : (high ? 'y2026high' : 'y2026low');
    var taxable = floorMulDiv(baseAmt, ratio, 100);
    var gross = bracketTax2(taxable, JB_TABLES[tableKey]);

    // 재산세 중복분 공제 (제9조 제3항, 시행령 제4조의3)
    // 분자 = floor(과세표준 × 재산세 공정시장가액비율(%) × 0.4%) ; 분모 = 표준세율 재산세 상당액
    var num = floorMulDiv(taxable, p.propRatioPct * 40, 1000000);
    var propCredit = (p.propStd > 0 && gross > 0) ? floorMulDiv(p.propPaid, num, p.propStd) : num;
    if (propCredit > gross) propCredit = gross;
    var afterProp = gross - propCredit;

    var ageRate = p.ageRate || 0;
    var holdRate = 0;
    var resRate = 0;
    var rateSum = 0;
    var creditRate = 0;
    var credit = 0;
    var capApplied = false;
    var rateCap80 = false;
    if (p.creditAllowed && is1hh && afterProp > 0) {
      if (year === 2026) {
        holdRate = rateOf(HOLD_2026, p.holdKey);
        rateSum = ageRate + holdRate;
      } else {
        holdRate = rateOf(HOLD_2027, p.holdKey);
        resRate = p.reside ? rateOf(RES_2027, p.resKey) : 0;
        rateSum = ageRate + Math.max(holdRate, resRate);
      }
      rateCap80 = rateSum > 80;
      creditRate = Math.min(80, rateSum);
      credit = floorMulDiv(afterProp, creditRate, 100);
      if (year === 2027 && credit > CREDIT_WON_CAP_2027) {
        credit = CREDIT_WON_CAP_2027;
        capApplied = true;
      }
      if (credit > afterProp) credit = afterProp;
    }
    var jbTax = afterProp - credit;
    var farmTax = floorMulDiv(jbTax, 20, 100);
    var total = jbTax + farmTax;

    return {
      liable: liable, threshold: threshold, deduction: deduction, baseAmt: baseAmt,
      ratio: ratio, tableKey: tableKey, taxable: taxable, gross: gross,
      propCredit: propCredit, afterProp: afterProp,
      ageRate: ageRate, holdRate: holdRate, resRate: resRate, creditRate: creditRate,
      credit: credit, capApplied: capApplied, rateCap80: rateCap80,
      jbTax: jbTax, farmTax: farmTax, total: total
    };
  }
  function bracketTax2(taxable, table) {
    if (!(taxable > 0)) return 0;
    for (var i = 0; i < table.length; i++) {
      if (taxable <= table[i].max) {
        return table[i].base + floorMulDiv(taxable - table[i].from, table[i].permil, 1000);
      }
    }
    return 0;
  }
  function scale2(r) {
    var o = {};
    for (var k in r) { if (Object.prototype.hasOwnProperty.call(r, k)) o[k] = r[k]; }
    ['taxable', 'gross', 'propCredit', 'afterProp', 'credit', 'jbTax', 'farmTax', 'total'].forEach(function (k) { o[k] = r[k] * 2; });
    o.perEach = r;
    return o;
  }

  // ---------- 한 시나리오 평가 ----------
  function evaluate(priceWon, s) {
    var isOneHousehold = (s.owner === 'one' || s.owner === 'joint');
    var shares = s.owner === 'joint' ? 2 : 1;
    var prop = propForHouse(priceWon, isOneHousehold, s.year, s.prop2027, s.urban, shares);
    var jb, jointChoice = null, sp = null, ea = null;
    var baseForPre = propShare(priceWon, prop.ratioPct, prop.special, s.urban);
    var stdWhole = propStdShare(priceWon, prop.ratioPct).mainTax;
    var shareWon = Math.floor(priceWon / 2);
    var baseShare = propShare(shareWon, prop.ratioPct, prop.special, s.urban);
    var stdShare = propStdShare(shareWon, prop.ratioPct).mainTax;

    if (s.owner === 'one') {
      jb = jbOne({
        sumWon: priceWon, year: s.year, kind: 'one', reside: s.reside,
        ageRate: s.ageRate, holdKey: s.holdKey, resKey: s.resKey, creditAllowed: true,
        propPaid: prop.mainTax, propStd: stdWhole, propRatioPct: prop.ratioPct
      });
    } else if (s.owner === 'joint') {
      sp = jbOne({
        sumWon: priceWon, year: s.year, kind: 'jointSpecial', reside: s.reside,
        ageRate: s.ageRate, holdKey: s.holdKey, resKey: s.resKey, creditAllowed: true,
        propPaid: baseForPre.mainTax, propStd: stdWhole, propRatioPct: prop.ratioPct
      });
      ea = scale2(jbOne({
        sumWon: shareWon, year: s.year, kind: 'jointEach', reside: s.reside,
        ageRate: 0, holdKey: 'none', resKey: 'none', creditAllowed: false,
        propPaid: baseShare.mainTax, propStd: stdShare, propRatioPct: prop.ratioPct
      }));
      jointChoice = sp.total <= ea.total ? 'special' : 'each';
      jb = jointChoice === 'special' ? sp : ea;
    } else {
      jb = jbOne({
        sumWon: priceWon, year: s.year, kind: s.owner === 'three' ? 'multi3' : 'multi2', reside: true,
        ageRate: 0, holdKey: 'none', resKey: 'none', creditAllowed: false,
        propPaid: prop.mainTax, propStd: stdWhole, propRatioPct: prop.ratioPct
      });
    }
    var total = prop.total + jb.total;
    return {
      priceWon: priceWon, prop: prop, jb: jb, jointChoice: jointChoice,
      jointSpecial: sp, jointEach: ea, total: total, effRate: pct2HalfUp(total, priceWon)
    };
  }

  // ---------- 전체 계산 (비교표 포함) ----------
  function compute(st) {
    st = st || {};
    var out = { has: false, warnings: [], priceRows: [], jointRows: [] };
    var priceMan = toNum(st.price);
    if (!(priceMan > 0)) return out;
    var priceWon = Math.round(priceMan * MAN);

    var s = {
      year: normYear(st.year),
      owner: normOwner(st.owner),
      reside: st.reside !== false,
      ageKey: st.age,
      holdKey: st.hold,
      resKey: st.resYear,
      prop2027: normProp2027(st.prop2027),
      urban: st.urban !== false
    };
    s.ageRate = rateOf(AGE_RATE, s.ageKey);
    s.prop2027 = s.prop2027;

    var cur = evaluate(priceWon, s);
    var jb = cur.jb, prop = cur.prop;

    // 공시가격 구간별 비교표
    var list = PRICE_PRESETS.slice();
    var pMan = Math.round(priceMan);
    var isPreset = list.indexOf(pMan) >= 0;
    if (!isPreset) {
      list.push(pMan);
      list.sort(function (a, b) { return a - b; });
    }
    var priceRows = [];
    list.forEach(function (pm) {
      var r = evaluate(Math.round(pm * MAN), s);
      priceRows.push({
        key: 'p' + pm, priceMan: pm, label: fmtEok(pm), current: pm === pMan,
        propTotal: r.prop.total, jbTotal: r.jb.total, total: r.total, effRate: r.effRate,
        jbLiable: r.jb.liable
      });
    });

    // 1주택 단독 vs 부부 공동명의 비교표 (현재 공시가격 기준)
    var r1 = evaluate(priceWon, { year: s.year, owner: 'one', reside: s.reside, ageRate: s.ageRate, holdKey: s.holdKey, resKey: s.resKey, prop2027: s.prop2027, urban: s.urban });
    var rj = evaluate(priceWon, { year: s.year, owner: 'joint', reside: s.reside, ageRate: s.ageRate, holdKey: s.holdKey, resKey: s.resKey, prop2027: s.prop2027, urban: s.urban });
    var chosenKey = s.owner === 'one' ? 'single' : (s.owner === 'joint' ? (cur.jointChoice === 'special' ? 'special' : 'each') : null);
    var jointRows = [
      {
        key: 'single', label: '단독명의 (1세대 1주택)', current: chosenKey === 'single',
        dedText: s.year === 2027 ? (s.reside ? '14억 원 (거주)' : '12억 원 (비거주)') : '12억 원',
        propTotal: r1.prop.total, jbTax: r1.jb.jbTax, farmTax: r1.jb.farmTax, jbTotal: r1.jb.total,
        total: r1.total, diff: 0, note: '세액공제 가능'
      },
      {
        key: 'special', label: '부부 공동명의 — 1인 납세의무자 특례', current: chosenKey === 'special',
        dedText: s.year === 2027 ? (s.reside ? '14억 원 (거주, 1세대 1주택자로 봄)' : '12억 원 (비거주, 1세대 1주택자로 봄)') : '12억 원 (1세대 1주택자로 봄)',
        propTotal: rj.prop.total, jbTax: rj.jointSpecial.jbTax, farmTax: rj.jointSpecial.farmTax, jbTotal: rj.jointSpecial.total,
        total: rj.prop.total + rj.jointSpecial.total, diff: rj.prop.total + rj.jointSpecial.total - r1.total, note: '세액공제 가능 · 9.16~9.30 신청'
      },
      {
        key: 'each', label: '부부 공동명의 — 부부 각각 납부', current: chosenKey === 'each',
        dedText: s.year === 2027 ? (s.reside ? '각 9억 원 (거주)' : '각 6억 원 (비거주)') : '각 9억 원',
        propTotal: rj.prop.total, jbTax: rj.jointEach.jbTax, farmTax: rj.jointEach.farmTax, jbTotal: rj.jointEach.total,
        total: rj.prop.total + rj.jointEach.total, diff: rj.prop.total + rj.jointEach.total - r1.total, note: '세액공제 없음'
      }
    ];
    // 참고: 2주택 입력 시에는 단독/공동명의 비교표를 '1주택 가정' 참고용으로만 보여줌
    if (s.owner === 'two' || s.owner === 'three') {
      jointRows.forEach(function (x) { x.current = false; });
    }
    out.has = true;
    out.priceWon = priceWon;
    out.priceMan = pMan;
    out.year = s.year;
    out.owner = s.owner;
    out.reside = s.reside;
    out.prop2027 = s.prop2027;
    out.urban = s.urban;
    out.ageKey = s.ageKey || 'none';
    out.holdKey = s.holdKey || 'none';
    out.resKey = s.resKey || 'none';
    out.ageRate = s.ageRate;
    out.prop = prop;
    out.jb = jb;
    out.jointChoice = cur.jointChoice;
    out.jointSpecial = cur.jointSpecial;
    out.jointEach = cur.jointEach;
    out.total = cur.total;
    out.effRate = cur.effRate;
    out.priceRows = priceRows;
    out.jointRows = jointRows;

    // ---------- 경고 ----------
    var W = [];
    function add(code, text) { W.push({ code: code, text: text }); }
    if (s.year === 2027) {
      add('W01', '2027년 종합부동산세 공정시장가액비율은 시행령으로 정하는데 2026-12-31 기준 아직 제정되지 않았습니다. 법률 제22153호의 하한 70%를 가정했습니다(정부안도 2027년 70%, 3주택 이상·조정대상지역 주택 보유자는 2028년부터 80%).');
      if (s.owner === 'one' || s.owner === 'joint') {
        add('W02', '2027년 1세대 1주택 "거주" 판정과 부득이한 사유(취학·질병·근무 등, 최대 4년 거주 인정) 시행령이 아직 없습니다. 이 계산기는 과세기준일 현재 실제 거주 여부만 반영했습니다.');
        if (s.prop2027 === 'ext') {
          add('W03', '2027년 재산세는 2026년과 같다(1세대 1주택 공정시장가액비율 43~45%·공시 9억 원 이하 특례세율 0.05~0.35%)고 가정했습니다. 특례세율 연장 지방세법 개정안(의안 2224180)은 2026-12-31 기준 국회 본회의에서 처리되지 않았고(필리버스터), 2027년 공정시장가액비율 시행령도 아직 없습니다.');
        } else {
          add('W04', '2027년 재산세를 현행법 그대로 가정했습니다 — 특례세율은 2026.12.28.까지 성립한 납세의무에만 유효해 일몰되고, 2027년 시행령도 아직 없어 공정시장가액비율 60%·표준세율 0.1~0.4%를 적용했습니다. 특례가 연장되면 금액이 줄어듭니다.');
        }
      }
      if (s.owner === 'two' || s.owner === 'three') {
        add('W05', '2027년 다주택자 기본공제는 4억 원 + 5억 원 × (거주주택 공시가격 ÷ 주택 공시가격 합계)입니다. 거주주택이 없다고 보고 4억 원만 공제했습니다(거주주택이 있으면 최대 9억 원까지 공제).');
      }
      if (s.owner === 'three') {
        add('W08', '2027년 3주택 이상 보유자의 종합부동산세는 2028년 이후 단일 세율표(과세표준 12억 원 초과 2.0%~5.0%)를 적용합니다.');
      }
      if ((s.owner === 'one' || s.owner === 'joint') && !s.reside) {
        add('W09', '2027년부터 1세대 1주택 기본공제는 거주 14억 원·비거주 12억 원으로 나뉩니다(납세의무 기준은 거주와 무관하게 14억 원 초과). 비거주로 선택해 공제 12억 원을 적용했습니다.');
      }
      if (s.owner === 'joint') {
        add('W07', '2027년 부부 공동명의 1주택은 관할 세무서장이 "부부 각각 납세의무자 합산"과 "1인 납세의무자 특례" 중 적은 금액으로 결정·부과합니다(법률 제22153호 제10조의2 제2항). 9월 16~30일 신청이 필요합니다.');
      }
    }
    if (s.owner === 'joint') {
      add('W19', '부부 공동명의는 지분 1/2씩 균등 소유로 가정했고, 재산세는 지분별 과세(각 1/2)로 계산했습니다.');
      if (s.year === 2026) {
        add('W11', '2026년 부부 공동명의 1주택 특례(12억 원 공제 + 세액공제)는 9월 16~30일 관할 세무서 신청이 필요합니다. 신청하지 않으면 부부가 각각 9억 원씩 공제받고 세액공제는 받지 못합니다.');
      }
    }
    if (s.owner === 'two' || s.owner === 'three') {
      if (s.ageRate > 0 || rateOf(HOLD_2026, s.holdKey) > 0 || rateOf(RES_2027, s.resKey) > 0) {
        add('W18', '주택을 2채 이상 보유하면 1세대 1주택 세액공제(연령·보유·거주)를 받을 수 없습니다.');
      }
    }
    if (jb.rateCap80) {
      add('W20', '연령 공제율과 기간 공제율의 합이 80%를 넘어 공제율 합계 한도 80%를 적용했습니다(종합부동산세법 제9조 제5항).');
    }
    if (jb.capApplied) {
      add('W06', '2027년 1세대 1주택 세액공제는 금액 한도 800만 원이 새로 적용되었습니다(2028년부터 600만 원, 2026년은 한도 없음).');
    }
    if (s.owner === 'joint' && s.year === 2027) {
      if (jb.liable && cur.jointChoice === 'special' && cur.jointSpecial.total < cur.jointEach.total) {
        add('W13', '이 공시가격에서는 1인 납세의무자 특례(1세대 1주택자로 보아 14억/12억 원 공제 + 세액공제) 계산이 더 적어 세무서장이 이 금액으로 결정합니다.');
      } else if (jb.liable && cur.jointChoice === 'each' && cur.jointEach.total < cur.jointSpecial.total) {
        add('W12', '이 공시가격에서는 부부 각각 납세의무자로 계산한 합산액(각 9억/6억 원 공제, 세액공제 없음)이 더 적어 세무서장이 이 금액으로 결정합니다.');
      }
    } else if (s.owner === 'joint' && s.year === 2026) {
      if (cur.jointChoice === 'each' && cur.jointEach.total < cur.jointSpecial.total) {
        add('W12', '이 공시가격에서는 부부가 각각 납세의무자로 9억 원씩 공제받는 쪽(특례 미신청)이 유리합니다 — 특례를 신청하면 오히려 세액이 커집니다.');
      } else if (cur.jointChoice === 'special' && cur.jointSpecial.total < cur.jointEach.total) {
        add('W13', '이 공시가격에서는 공동명의 1주택자 특례(1인 납세의무자, 12억 원 공제 + 세액공제)가 유리합니다 — 9월 16~30일 신청하세요.');
      }
    }
    if (!jb.liable) {
      add('W10', '종합부동산세 납세의무가 없습니다(과세표준 0원). 재산세는 그대로 부과됩니다.');
    }
    if (prop.lump) {
      add('W14', '재산세 본세와 도시지역분의 합이 20만 원 이하로, 지방자치단체 조례에 따라 7월에 한꺼번에 부과·징수될 수 있습니다(지방세법 제115조).');
    }
    if (!s.urban) {
      add('W17', '도시지역분을 적용하지 않았습니다. 도시지역(대부분의 아파트·주택가)이라면 과세표준의 0.14%가 더해집니다(지방세법 제112조).');
    }
    add('W15', '재산세 과세표준상한(지방세법 제110조 제3항)과 세부담상한은 전년도 공시가격·세액이 있어야 계산할 수 있어 반영하지 않았습니다. 공시가격이 급등한 해에는 실제 고지액이 더 낮을 수 있습니다.');
    if (jb.liable && jb.jbTax > 0) {
      add('W16', '종합부동산세 세부담상한 150%(종합부동산세법 제10조)는 직전 연도에 부과된 재산세·종부세 합계의 150%를 넘는 부분을 없애는 제도로, 직전 연도 세액이 있어야 판단할 수 있어 반영하지 않았습니다.');
    }
    out.warnings = W;
    return out;
  }

  // ---------- 표시 ----------
  function row(label, value, cls, valueCls) {
    var v = valueCls ? '<span class="' + valueCls + '">' + value + '</span>' : String(value);
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(label) + '</td><td>' + v + '</td></tr>';
  }
  function ownerLabel(o) {
    return o === 'one' ? '1세대 1주택 (단독명의)' : o === 'joint' ? '부부 공동명의 1주택' : o === 'two' ? '2주택 (다주택)' : '3주택 이상';
  }
  function jbTableLabel(key) {
    if (key === 'y2026low') return '2026년 2주택 이하 (0.5~2.7%)';
    if (key === 'y2026high') return '2026년 3주택 이상 (0.5~5.0%)';
    if (key === 'y2027low') return '2027년 2주택 이하 (0.5~3.5%)';
    return '2027년 3주택 이상 · 2028년 이후 단일 (0.5~5.0%)';
  }
  function dedText(r, s) {
    if (s.year === 2027 && (s.owner === 'one' || s.owner === 'joint')) {
      return (s.reside ? '14억 원 (거주)' : '12억 원 (비거주)');
    }
    if (s.owner === 'joint') return '각 9억 원 (1/2 지분, 세액공제 없음)';
    if (s.owner === 'two' || s.owner === 'three') return s.year === 2027 ? '4억 원 (거주주택 없음 가정)' : '9억 원';
    return '12억 원';
  }

  function readState() {
    return {
      price: num('price'),
      year: state.year, owner: state.owner, reside: state.reside,
      age: state.age, hold: state.hold, resYear: state.resYear,
      prop2027: state.prop2027, urban: state.urban
    };
  }

  var state = { year: 2026, owner: 'one', reside: true, age: 'none', hold: 'none', resYear: 'none', prop2027: 'ext', urban: true };

  function setGroup(sel, show) {
    document.querySelectorAll(sel).forEach(function (el) { el.style.display = show ? '' : 'none'; });
  }
  function syncButtons() {
    document.querySelectorAll('.year-btn').forEach(function (b) {
      var on = Number(b.getAttribute('data-year')) === state.year;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.owner-btn').forEach(function (b) {
      var on = b.getAttribute('data-owner') === state.owner;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.reside-btn').forEach(function (b) {
      var on = (b.getAttribute('data-reside') === '1') === state.reside;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.age-btn').forEach(function (b) {
      var on = b.getAttribute('data-age') === state.age;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.hold-btn').forEach(function (b) {
      var on = b.getAttribute('data-hold') === state.hold;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.resy-btn').forEach(function (b) {
      var on = b.getAttribute('data-resy') === state.resYear;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.p2027-btn').forEach(function (b) {
      var on = b.getAttribute('data-p2027') === state.prop2027;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.urban-btn').forEach(function (b) {
      var on = (b.getAttribute('data-urban') === '1') === state.urban;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var isOneHH = state.owner === 'one' || state.owner === 'joint';
    setGroup('.only-onehh', isOneHH);
    setGroup('.only-2027', state.year === 2027);
    setGroup('.only-2027-onehh', state.year === 2027 && isOneHH);
    setGroup('.hide-2027', state.year !== 2027);
  }

  function render() {
    if (!$('resAmount')) return;
    var st = readState();
    var r = compute(st);
    var b1 = $('resBadge'), b2 = $('resBadge2');
    var statIds = ['statPropTotal', 'statPropMain', 'statPropUrban', 'statPropEdu', 'statPropM7', 'statPropM9',
      'statJbTaxable', 'statJbGross', 'statJbPropCredit', 'statJbCredit', 'statJbTax', 'statJbFarm', 'statEff', 'statJbTotal'];
    if (!r.has) {
      $('resAmount').textContent = '—';
      b1.style.display = 'none'; b2.style.display = 'none';
      $('resSub').textContent = '공시가격을 입력하면 2026~2027년 재산세·종합부동산세·농어촌특별세와 실효 세율을 바로 계산합니다.';
      if ($('resBox')) { $('resBox').style.display = 'none'; $('resBox').innerHTML = ''; }
      statIds.forEach(function (id) { if ($(id)) $(id).textContent = '—'; });
      $('warnings').innerHTML = '';
      $('propBody').innerHTML = '';
      $('jbBody').innerHTML = '';
      $('priceBody').innerHTML = '<tr><td colspan="5">공시가격을 입력하면 공시가격 구간별 비교표가 표시됩니다.</td></tr>';
      $('jointBody').innerHTML = '<tr><td colspan="6">공시가격을 입력하면 단독명의·부부 공동명의 비교표가 표시됩니다.</td></tr>';
      if ($('priceNote')) $('priceNote').textContent = '';
      if ($('jointNote')) $('jointNote').textContent = '';
      return;
    }
    var p = r.prop, jb = r.jb;

    $('resAmount').textContent = fmtWon(r.total);
    b1.className = 'res-badge cap';
    b2.className = 'res-badge mid';
    b1.textContent = r.year + '년 · ' + ownerLabel(r.owner);
    b1.style.display = '';
    if (r.owner === 'joint') {
      b2.textContent = r.jointChoice === 'special' ? '특례(1인 납세의무자) 적용' : '부부 각각 납부 적용';
    } else if (!jb.liable) {
      b2.textContent = '종부세 없음';
    } else {
      b2.textContent = '종부세 과표 ' + fmtWon(jb.taxable);
    }
    b2.style.display = '';

    var sub = '재산세 ' + fmtWon(p.total) + ' + 종합부동산세 ' + fmtWon(jb.jbTax) + ' + 농어촌특별세 ' + fmtWon(jb.farmTax) + ' · ';
    sub += '공시가격 ' + fmtEok(r.priceMan) + ' 대비 실효세율 ' + fmtPct(r.effRate);
    $('resSub').textContent = sub;

    if ($('resBox')) {
      $('resBox').style.display = 'block';
      var info = '<strong>재산세 과세표준</strong> ' + fmtWon(p.taxable) + ' = ' + fmtEok(r.priceMan) + ' × ' + p.ratioPct + '%'
        + (p.special ? ' (1세대 1주택 특례세율 0.05~0.35% 적용)' : ' (표준세율 0.1~0.4% 적용)');
      if (r.owner === 'joint') info += ' <span style="color:#64748b">· 공동명의 각 1/2 지분 합산</span>';
      if (jb.liable) {
        if (r.owner === 'joint' && r.jointChoice === 'each') {
          info += '<br><strong>종부세 과세표준</strong> 부부 각각 (' + fmtEok(Math.round(r.priceMan / 2)) + ' − ' + fmtEok(Math.round(jb.deduction / MAN)) + ') × ' + jb.ratio + '% × 2명 = ' + fmtWon(jb.taxable);
        } else {
          info += '<br><strong>종부세 과세표준</strong> (' + fmtEok(r.priceMan) + ' − ' + fmtEok(jb.deduction / MAN) + ') × ' + jb.ratio + '% = ' + fmtWon(jb.taxable);
        }
        if (r.year === 2027 && r.owner === 'one' && r.reside === false) info += ' · 비거주 공제 12억 원';
        if (r.year === 2027 && r.owner === 'joint') info += ' · 2027년 공동명의는 각각 합산·1인 특례 중 적은 금액';
      } else {
        info += '<br><strong>종부세</strong> 납세의무 없음 (과세표준 0원)';
      }
      info += '<br><strong>'
        + (jb.jbTax > 0
          ? ((r.year === 2027 && r.owner === 'one' || r.year === 2027 && r.owner === 'joint')
            ? (r.reside ? '세액공제 거주 ' : '세액공제 거주 0%·보유 ') : '세액공제 보유 ')
          : '세액공제 ')
        + (jb.creditRate > 0 ? (jb.creditRate + '% (' + fmtWon(jb.credit) + ')' + (jb.capApplied ? ' · 800만 원 한도' : '')) : '없음')
        + '</strong> · 연령 ' + jb.ageRate + '% + 기간 ' + (r.year === 2027 ? Math.max(jb.holdRate, jb.resRate) : jb.holdRate) + '%'
        + (r.year === 2027 && (r.owner === 'one' || r.owner === 'joint') && r.reside ? ' (거주 ' + jb.resRate + '% · 보유 ' + jb.holdRate + '% 중 큰 값)' : '');
      $('resBox').innerHTML = info;
    }

    // 통계
    $('statPropTotal').textContent = fmtWon(p.total);
    $('statPropMain').textContent = fmtWon(p.mainTax);
    $('statPropUrban').textContent = fmtWon(p.urbanTax);
    $('statPropEdu').textContent = fmtWon(p.eduTax);
    $('statPropM7').textContent = fmtWon(p.m7) + (p.lump ? ' (일괄)' : '');
    $('statPropM9').textContent = fmtWon(p.m9);
    $('statJbTaxable').textContent = jb.liable ? fmtWon(jb.taxable) : '0원 (면제)';
    $('statJbGross').textContent = fmtWon(jb.gross);
    $('statJbPropCredit').textContent = fmtWon(jb.propCredit);
    $('statJbCredit').textContent = jb.creditRate > 0 ? (jb.creditRate + '% · ' + fmtWon(jb.credit)) : '0원';
    $('statJbTax').textContent = fmtWon(jb.jbTax);
    $('statJbFarm').textContent = fmtWon(jb.farmTax);
    $('statJbTotal').textContent = fmtWon(jb.total);
    $('statEff').textContent = fmtPct(r.effRate);

    // 경고
    $('warnings').innerHTML = r.warnings.map(function (w) {
      return '<div class="warning-item" data-code="' + w.code + '">' + esc(w.text) + '</div>';
    }).join('');

    // 재산세 상세
    var hp = '';
    hp += row('과세 기준일', '매년 6월 1일 (2026년 ' + (r.year === 2027 ? '→ 2027년 6월 1일' : '6월 1일') + ' 과세기준일)');
    hp += row('공시가격(시가표준액)', fmtWon(r.priceWon));
    hp += row('재산세 공정시장가액비율', p.ratioPct + '%' + (p.shares === 2 ? ' (주택 전체 시가표준액 구간, 지분 1/2 과세)' : '') + (r.year === 2027 && (r.owner === 'one' || r.owner === 'joint') ? (r.prop2027 === 'ext' ? ' — 연장 가정' : ' — 현행법(60%) 가정') : ''));
    hp += row('과세표준 (공시가격 × ' + p.ratioPct + '%)', fmtWon(p.taxable));
    hp += row('적용 세율', p.special ? '1세대 1주택 특례세율 0.05~0.35% (시가표준액 9억 원 이하)' : '표준세율 0.1~0.4%');
    hp += row('재산세 본세', fmtWon(p.mainTax));
    hp += row('재산세 도시지역분 (과세표준 × 0.14%)', r.urban ? fmtWon(p.urbanTax) : '0원 (미적용)');
    hp += row('지방교육세 (본세 × 20%)', fmtWon(p.eduTax));
    hp += row('재산세 합계', '<strong>' + fmtWon(p.total) + '</strong>');
    hp += row('7월 납부액 (7.16~31)', fmtWon(p.m7) + (p.lump ? ' — 20만 원 이하 일괄(조례)' : ' (1/2)'));
    hp += row('9월 납부액 (9.16~30)', fmtWon(p.m9) + (p.lump ? ' — 7월 일괄 시 없음' : ' (1/2)'));
    $('propBody').innerHTML = hp;

    // 종부세 상세
    var hj = '';
    hj += row('적용 세율표', jbTableLabel(jb.tableKey));
    hj += row('납세의무 기준 (2027년)', r.year === 2027 ? (jb.threshold > 0 ? '공시가격 합산 ' + fmtEok(jb.threshold / MAN) + ' 초과' : '—') : '— (기본공제 초과 시 과세)');
    hj += row('기본공제', (r.owner === 'joint' && r.jointChoice === 'each' ? '각 ' + fmtEok(jb.deduction / MAN) + ' × 2명' : fmtEok(jb.deduction / MAN)));
    hj += row('과세표준 = (공시가격 합산 − 공제) × ' + jb.ratio + '%', fmtWon(jb.taxable));
    hj += row('종합부동산세 산출세액', fmtWon(jb.gross));
    hj += row('재산세 중복분 공제 (과세표준 × 재산세 비율 × 0.4% 비례)', '− ' + fmtWon(jb.propCredit));
    hj += row('공제 후 세액', fmtWon(jb.afterProp));
    hj += row('1세대 1주택 세액공제', (jb.creditRate > 0 ? '− ' + fmtWon(jb.credit) + ' (' + jb.creditRate + '%: 연령 ' + jb.ageRate + '% + ' + (r.year === 2027 ? '거주 ' + jb.resRate + '%·보유 ' + jb.holdRate + '% 중 큰 값' : '보유 ' + jb.holdRate + '%') + (jb.capApplied ? ', 800만 원 한도' : '') + ')' : '0원' + (r.owner === 'two' || r.owner === 'three' ? ' (다주택)' : '')));
    hj += row('종합부동산세 (결정세액)', '<strong>' + fmtWon(jb.jbTax) + '</strong>');
    hj += row('농어촌특별세 (종부세 × 20%)', fmtWon(jb.farmTax));
    hj += row('종부세 + 농특세 합계', '<strong>' + fmtWon(jb.total) + '</strong>');
    hj += row('납부 기간', '12월 1일 ~ 12월 15일 (250만 원 초과 시 6개월 내 분납 가능)');
    $('jbBody').innerHTML = hj;

    // 공시가격 구간별 비교표
    var ph = '';
    r.priceRows.forEach(function (x) {
      ph += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + esc(x.label + (x.current ? ' (현재)' : '')) + '</td>' +
        '<td class="num">' + fmtNum(x.propTotal) + '</td>' +
        '<td class="num">' + (x.jbLiable ? fmtNum(x.jbTotal) : '0') + '</td>' +
        '<td class="num save">' + fmtNum(x.total) + '</td>' +
        '<td class="num">' + fmtPct(x.effRate) + '</td>' +
        '</tr>';
    });
    $('priceBody').innerHTML = ph;
    $('priceNote').textContent = '현재 선택한 조건(' + r.year + '년 · ' + ownerLabel(r.owner) + (r.owner === 'joint' ? (r.jointChoice === 'special' ? ' · 특례' : ' · 각각 납부') : '') + ' · 세액공제 ' + (jb.creditRate) + '%) 그대로 공시가격만 바꾼 비교입니다. 3억 원 경계(공정시장가액비율 43→44%), 6억 원 경계(44→45%), 9억 원 경계(1세대 1주택 특례세율 종료), 2026년 1세대 1주택 12억 원·2027년 거주 14억 원 경계(종부세 납세의무)에서 세금이 달라집니다.';

    // 단독 vs 공동명의 비교표
    var jh = '';
    r.jointRows.forEach(function (x) {
      var diff = x.key === 'single' ? '—' : (x.diff > 0 ? '+' + fmtNum(x.diff) + '원' : (x.diff < 0 ? '−' + fmtNum(-x.diff) + '원' : '0원'));
      jh += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + esc(x.label + (x.current ? ' ★' : '')) + '</td>' +
        '<td>' + esc(x.dedText) + '</td>' +
        '<td class="num">' + fmtNum(x.propTotal) + '</td>' +
        '<td class="num">' + fmtNum(x.jbTotal) + '</td>' +
        '<td class="num save">' + fmtNum(x.total) + '</td>' +
        '<td class="num">' + diff + '</td>' +
        '</tr>';
    });
    $('jointBody').innerHTML = jh;
    var jn = '같은 공시가격·연도·세액공제 조건에서 명의 형태만 바꾼 비교입니다(부부 지분 1/2 가정, 재산세는 지분별 과세 합산). ';
    if (r.year === 2026) {
      jn += '2026년은 특례 신청(9.16~9.30) 시 1인 납세의무자로 12억 원 공제 + 세액공제, 신청하지 않으면 부부 각각 9억 원 공제(세액공제 없음)입니다. ';
    } else {
      jn += '2027년은 관할 세무서장이 부부 각각 합산과 1인 특례 중 적은 금액으로 결정합니다(법 제10조의2 제2항). ';
    }
    jn += r.owner === 'two' || r.owner === 'three' ? '현재 입력은 다주택이므로 이 표는 1세대 1주택을 보유했다고 가정한 참고용입니다.' : '★ 표시가 현재 입력 조건의 결과입니다.';
    $('jointNote').textContent = jn;
  }

  // ---------- 초기화·예시 ----------
  var EXAMPLE = {
    price: 150000, year: 2026, owner: 'one', reside: true,
    age: '70', hold: '10', resYear: '10', prop2027: 'ext', urban: true
  };
  var RESET = {
    price: '', year: 2026, owner: 'one', reside: true,
    age: 'none', hold: 'none', resYear: 'none', prop2027: 'ext', urban: true
  };

  function apply(v) {
    $('price').value = v.price;
    state.year = normYear(v.year); state.owner = normOwner(v.owner); state.reside = v.reside !== false;
    state.age = v.age || 'none'; state.hold = v.hold || 'none'; state.resYear = v.resYear || 'none';
    state.prop2027 = normProp2027(v.prop2027); state.urban = v.urban !== false;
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
    document.querySelectorAll('.year-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.year = normYear(b.getAttribute('data-year')); syncButtons(); render(); });
    });
    document.querySelectorAll('.owner-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.owner = normOwner(b.getAttribute('data-owner')); syncButtons(); render(); });
    });
    document.querySelectorAll('.reside-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.reside = b.getAttribute('data-reside') === '1'; syncButtons(); render(); });
    });
    document.querySelectorAll('.age-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.age = b.getAttribute('data-age'); syncButtons(); render(); });
    });
    document.querySelectorAll('.hold-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.hold = b.getAttribute('data-hold'); syncButtons(); render(); });
    });
    document.querySelectorAll('.resy-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.resYear = b.getAttribute('data-resy'); syncButtons(); render(); });
    });
    document.querySelectorAll('.p2027-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.prop2027 = normProp2027(b.getAttribute('data-p2027')); syncButtons(); render(); });
    });
    document.querySelectorAll('.urban-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.urban = b.getAttribute('data-urban') === '1'; syncButtons(); render(); });
    });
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
      evaluate: evaluate,
      propForHouse: propForHouse,
      propShare: propShare,
      propStdShare: propStdShare,
      jbOne: jbOne,
      bracketTax: bracketTax,
      bracketTax2: bracketTax2,
      floorMulDiv: floorMulDiv,
      pct2HalfUp: pct2HalfUp,
      JB_TABLES: JB_TABLES,
      PROP_STD: PROP_STD,
      PROP_SPECIAL: PROP_SPECIAL,
      PRICE_PRESETS: PRICE_PRESETS,
      AGE_RATE: AGE_RATE,
      HOLD_2026: HOLD_2026,
      HOLD_2027: HOLD_2027,
      RES_2027: RES_2027,
      EXAMPLE: EXAMPLE,
      RESET: RESET
    };
  }
})();
