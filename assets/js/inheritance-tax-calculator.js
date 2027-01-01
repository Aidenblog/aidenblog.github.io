/* 2026~2027 상속세 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2027-01-01 확인, 상속세 및 증여세법 [시행 2027.1.1. 법률 제22150호, 2026.12.22. 일부개정]):
 *  - 제13조(상속세 과세가액): 상속재산 − 제14조(공과금·장례비·채무) + 상속개시일 전 10년 이내 상속인 증여 +
 *    5년 이내 상속인이 아닌 자 증여. 제14조 금액이 상속재산을 초과하면 초과액은 없는 것으로 봄.
 *  - 제14조·시행령 제9조(장례비용): 직접 소요 금액은 최소 500만 원 ~ 최대 1,000만 원(봉안시설은 별도 500만 원 한도, 미반영)
 *  - 제18조(기초공제): 2억 원
 *  - 제20조(그 밖의 인적공제): 자녀 1명당 5,000만 원(미성년자·65세 이상·장애인 공제는 미반영)
 *  - 제21조(일괄공제): 기초공제 + 인적공제 합계와 5억 원 중 큰 금액. 배우자가 단독으로 상속받는 경우에는 일괄공제 불가
 *  - 제19조(배우자 상속공제): min(실제 상속받은 금액, 법정상속지분 한도, 30억 원), 실제 상속액이 5억 원 미만이거나 없으면 5억 원.
 *      한도금액 = (A − B + C) × D − E
 *        A = 상속으로 얻은 자산총액 − 비과세·공익법인 출연·공익신탁 불산입 − 공과금·장례비·채무(시행령 제17조)
 *        B = 상속인이 아닌 수유자가 유증 등을 받은 재산(0 가정), C = 10년 이내 상속인 증여재산가액,
 *        D = 민법 제1009조 배우자 법정상속분(자녀 1명당 1.5:1:1), E = 배우자 사전증여 과세표준(0 가정)
 *      한도금액이 5억 원 미만이어도 최소 5억 원 공제(국세청 해석, 재산상속46014-508)
 *      배우자상속재산분할기한: 상속세 신고기한 다음 날부터 9개월(부득이한 사유 시 6개월 연장)
 *  - 제22조(금융재산 상속공제): 순금융재산 2,000만 원 이하 전액, 2,000만 원 초과 시 max(순금융재산 × 20%, 2,000만 원),
 *      한도 2억 원
 *  - 제23조의2(동거주택 상속공제): 상속주택가액 100%, 한도 6억 원(10년 이상 동거·1세대 1주택·무주택 상속인 등 요건)
 *  - 제24조(공제 적용의 한도): 상속세 과세가액(5억 원 초과 시 상속세 과세가액에 가산한 증여재산가액 중
 *      증여재산공제를 뺀 금액은 차감)을 한도로 상속공제 합계 제한
 *  - 제25조(과세표준·과세최저한): 과세표준 50만 원 미만이면 상속세 미부과
 *  - 제26조(세율): 1억 이하 10% / 1억 초과~5억 이하 20%(누진공제 1,000만 원) / 5억 초과~10억 이하 30%(6,000만 원) /
 *      10억 초과~30억 이하 40%(1억 6,000만 원) / 30억 초과 50%(4억 6,000만 원)
 *  - 제27조(세대를 건너뛴 상속에 대한 할증과세): 피상속인의 자녀가 아닌 직계비속이면 산출세액 × (그 상속인 받은 재산 ÷
 *      상속재산[가산 증여 중 상속인 수증분 포함]) × 30%, 미성년이면서 받은 상속재산 20억 원 초과 시 40%. 대습상속 제외
 *  - 제28조(증여세액 공제): min(가산한 증여재산의 증여 당시 산출세액, 상속세 산출세액 × 증여재산 과세표준 ÷ 상속세 과세표준).
 *      상속세 과세가액 5억 원 이하이면 공제 배제
 *  - 제67조(신고기한): 상속개시일이 속하는 달의 말일부터 6개월(외국 주소 9개월)
 *  - 제69조(신고세액공제): (산출세액 + 세대생략 할증 − 세액공제) × 3%
 *  - 제70조 제2항·제71조: 납부세액 1천만 원 초과 시 2개월 이내 분납(50% 이하), 2천만 원 초과 시 연부연납(일반 10년)
 *  - 2026.12.22. 공포 법률 제22150호: 세율·기초공제·일괄공제·자녀공제·배우자공제·금융재산·동거주택 공제 변경 없음.
 *      가업상속공제 개편은 2027.7.1., 주가 누르기 평가는 2028.1.1. 시행. 유산취득세·자녀공제 5억·일괄공제 상향은 미통과(계류)
 *  - 실제 세액은 재산 평가·유증·상속포기·미성년·장애인 공제·감정평가수수료·가업상속공제 등에 따라 달라질 수 있는 참고용 추정치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var BASIC_DED = 200000000;        // 기초공제 2억 원 (제18조)
  var CHILD_DED = 50000000;         // 자녀 1명당 5,000만 원 (제20조 제1항 제1호)
  var LUMP_DED = 500000000;         // 일괄공제 5억 원 (제21조)
  var SPOUSE_MIN = 500000000;       // 배우자 상속공제 최소 5억 원 (제19조 제4항)
  var SPOUSE_CAP = 3000000000;      // 배우자 상속공제 최대 30억 원 (제19조 제1항 제2호)
  var FIN_THRESHOLD = 20000000;     // 금융재산 상속공제 기준 2,000만 원 (제22조)
  var FIN_RATE = 20;                // 순금융재산 20%
  var FIN_CAP = 200000000;          // 금융재산 상속공제 한도 2억 원
  var COHABIT_CAP = 600000000;      // 동거주택 상속공제 한도 6억 원 (제23조의2)
  var MIN_TAXABLE = 500000;         // 과세최저한 50만 원 (제25조 제2항)
  var GEN_SKIP_RATE = 30;           // 세대생략 할증 30% (제27조)
  var GEN_SKIP_RATE_MINOR = 40;     // 미성년·20억 초과 40%
  var GEN_SKIP_LIMIT = 2000000000;  // 20억 원
  var FILING_CREDIT_PCT = 3;        // 신고세액공제 3% (제69조)
  var FUNERAL_MIN = 5000000;        // 장례비 최소 500만 원 (시행령 제9조 제2항)
  var FUNERAL_MAX = 10000000;       // 장례비 최대 1,000만 원
  var DED_CAP_ESTATE = 500000000;   // 제24조 제3호 적용 기준 5억 원
  var PREGIFT_BASIC_DED = 50000000; // 사전증여 증여재산공제 간이 추정(직계비속 5,000만 원, 제53조)

  // 상속세 세율표 (제26조) — 산출세액 = 과세표준 × 세율 − 누진공제
  var BRACKETS = [
    { max: 100000000, rate: 10, prog: 0, label: '1억 원 이하', rateText: '10%', progText: '없음' },
    { max: 500000000, rate: 20, prog: 10000000, label: '1억 초과~5억 이하', rateText: '20%', progText: '1,000만 원' },
    { max: 1000000000, rate: 30, prog: 60000000, label: '5억 초과~10억 이하', rateText: '30%', progText: '6,000만 원' },
    { max: 3000000000, rate: 40, prog: 160000000, label: '10억 초과~30억 이하', rateText: '40%', progText: '1억 6,000만 원' },
    { max: Infinity, rate: 50, prog: 460000000, label: '30억 초과', rateText: '50%', progText: '4억 6,000만 원' }
  ];

  // 재산 구간별 비교표 프리셋 (만원): 3·5·10·20·30·50억
  var ESTATE_PRESETS = [30000, 50000, 100000, 200000, 300000, 500000];

  // ---------- 유틸 ----------
  function toWon(v) {
    var n = Number(v);
    if (!isFinite(n) || n < 0) n = 0;
    return Math.round(n * 10000); // 만원 -> 원
  }
  function fmtWon(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }
  function fmtMan(n) {
    n = Math.round(n || 0);
    if (n === 0) return '0원';
    if (n >= 100000000) {
      var eok = Math.floor(n / 100000000);
      var man = Math.round((n % 100000000) / 10000);
      if (man === 10000) { eok += 1; man = 0; }
      return man > 0 ? (eok + '억 ' + man.toLocaleString('ko-KR') + '만 원') : (eok + '억 원');
    }
    if (n >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만 원';
    return n.toLocaleString('ko-KR') + '원';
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
  function num(id) {
    var el = $(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    if (!isFinite(v) || v < 0) v = 0;
    return v;
  }
  function pct2(num_, den) {
    if (!(den > 0)) return 0;
    return Math.floor((num_ * 10000) / den + 0.5) / 100;
  }
  function sharePctText(num_, den) {
    if (!(den > 0)) return '0%';
    return (Math.floor((num_ * 1000) / den + 0.5) / 10) + '%';
  }
  function bracketFor(taxable) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxable <= BRACKETS[i].max) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }
  // 상속세 산출세액(제26조): 과세표준 50만 원 미만은 미부과(제25조 제2항), 원 미만 절사
  function rawTax(taxable) {
    if (!(taxable >= MIN_TAXABLE)) return 0;
    var b = bracketFor(taxable);
    return Math.max(0, Math.floor((taxable * b.rate) / 100) - b.prog);
  }

  // ---------- 핵심 계산 (입력: 만원 단위, 출력: 원 단위) ----------
  function core(o) {
    o = o || {};
    var estate = toWon(o.estate);
    var debt = toWon(o.debt);
    var utility = toWon(o.utility);
    var funeralRaw = toWon(o.funeral);
    var has = estate > 0;

    // 1) 장례비용 인정액 (시행령 제9조 제2항): 500만 원 ~ 1,000만 원
    var funeralDed = 0;
    if (funeralRaw > 0) {
      funeralDed = funeralRaw;
      if (funeralDed < FUNERAL_MIN) funeralDed = FUNERAL_MIN;
      if (funeralDed > FUNERAL_MAX) funeralDed = FUNERAL_MAX;
    }
    var funeralAdjusted = funeralRaw > 0 && funeralDed !== funeralRaw;
    var reductions = debt + utility + funeralDed;
    var debtOver = reductions > estate;
    var netInheritance = Math.max(0, estate - reductions);

    // 2) 사전증여 가산 (제13조) — 상속인 10년 / 상속인 외 5년
    var preGift = toWon(o.preGift);
    var preGiftHeir = o.preGiftHeir !== false;
    var taxableEstate = netInheritance + preGift;

    // 3) 기초·인적·일괄공제 (제18조·제20조·제21조)
    var children = Math.round(Number(o.children) || 0);
    if (children < 0) children = 0;
    if (children > 20) children = 20;
    var spouse = !!o.spouse;
    var parentsAlive = !!o.parentsAlive;
    var childDed = CHILD_DED * children;
    var basicDed = BASIC_DED;
    var itemized = basicDed + childDed;
    var spouseAlone = spouse && children === 0 && !parentsAlive;
    var lumpAvailable = !spouseAlone;
    var lumpSelected = lumpAvailable && LUMP_DED > itemized;
    var baseDed = lumpAvailable ? Math.max(itemized, LUMP_DED) : itemized;

    // 4) 배우자 상속공제 (제19조)
    var shareNum = 0, shareDen = 1;
    if (children >= 1) { shareNum = 3; shareDen = 3 + 2 * children; }
    else if (spouse) { if (parentsAlive) { shareNum = 2; shareDen = 3; } else { shareNum = 1; shareDen = 1; } }
    var spouseLimitShare = spouse ? Math.floor(((netInheritance + (preGiftHeir ? preGift : 0)) * shareNum) / shareDen) : 0;
    var spouseLimit = spouse ? Math.min(spouseLimitShare, SPOUSE_CAP) : 0;
    var spouseMode = o.spouseMode === 'manual' ? 'manual' : 'auto';
    var spouseAuto = spouse && spouseMode === 'auto';
    var spouseActual = 0;
    var spouseActualAdjusted = false;
    if (spouse) {
      if (spouseMode === 'manual') {
        spouseActual = toWon(o.spouseActual);
        if (spouseActual > netInheritance) { spouseActual = netInheritance; spouseActualAdjusted = true; }
      } else {
        spouseActual = Math.floor((netInheritance * shareNum) / shareDen);
      }
    }
    var spouseDed = 0;
    var spouseMinApplied = false, spouseShareLimitApplied = false, spouseCap30Applied = false;
    if (spouse) {
      var capped = Math.min(spouseActual, spouseLimit); // spouseLimit already ≤ 30억
      if (capped < SPOUSE_MIN) {
        spouseDed = SPOUSE_MIN;
        spouseMinApplied = true;
      } else {
        spouseDed = capped;
      }
      if (spouseDed === SPOUSE_CAP && spouseLimitShare > SPOUSE_CAP) spouseCap30Applied = true;
      if (spouseDed === spouseLimitShare && spouseActual > spouseLimitShare && spouseLimitShare <= SPOUSE_CAP) spouseShareLimitApplied = true;
    }

    // 5) 금융재산 상속공제 (제22조)
    var financial = toWon(o.financial);
    var finOverEstate = financial > estate;
    var finRaw = 0;
    if (financial > 0) {
      if (financial <= FIN_THRESHOLD) finRaw = financial;
      else finRaw = Math.max(FIN_THRESHOLD, Math.floor((financial * FIN_RATE) / 100));
    }
    var finCapApplied = finRaw > FIN_CAP;
    var finDed = Math.min(finRaw, FIN_CAP);

    // 6) 동거주택 상속공제 (제23조의2)
    var cohabit = !!o.cohabit;
    var cohabitHouse = toWon(o.cohabitHouse);
    var cohabitOverEstate = cohabit && cohabitHouse > estate;
    var cohabitCapApplied = cohabit && cohabitHouse > COHABIT_CAP;
    var cohabitDed = cohabit ? Math.min(cohabitHouse, COHABIT_CAP) : 0;

    // 7) 공제 합계와 제24조 공제 한도
    var dedSum = baseDed + spouseDed + finDed + cohabitDed;
    var preGiftDedUsed = preGift > 0 ? Math.min(preGift, preGiftHeir ? PREGIFT_BASIC_DED : 0) : 0;
    var dedCap = taxableEstate;
    if (taxableEstate > DED_CAP_ESTATE) {
      dedCap = Math.max(0, taxableEstate - (preGift - preGiftDedUsed));
    }
    var dedCapApplied = dedSum > dedCap;
    var appliedDed = Math.min(dedSum, dedCap);

    // 8) 과세표준 · 산출세액
    var taxable = Math.max(0, taxableEstate - appliedDed);
    var belowMin = has && taxable > 0 && taxable < MIN_TAXABLE;
    var bracket = bracketFor(taxable);
    var taxBase = has ? rawTax(taxable) : 0;

    // 9) 세대생략 할증 (제27조)
    var genSkip = !!o.genSkip;
    var genSkipReceived = toWon(o.genSkipReceived);
    var genSkipBase = estate + (preGiftHeir ? preGift : 0);
    var genSkipOver = false;
    var genSkipNoBase = genSkip && genSkipReceived <= 0;
    var surchargeRate = 0;
    var surcharge = 0;
    if (genSkip && taxBase > 0 && genSkipReceived > 0 && genSkipBase > 0) {
      var received = genSkipReceived;
      if (received > genSkipBase) { received = genSkipBase; genSkipOver = true; }
      surchargeRate = (o.genSkipMinor && received > GEN_SKIP_LIMIT) ? GEN_SKIP_RATE_MINOR : GEN_SKIP_RATE;
      var step = Math.floor((taxBase * received) / genSkipBase);
      surcharge = Math.floor((step * surchargeRate) / 100);
    }
    var taxWithSurcharge = taxBase + surcharge;

    // 10) 증여세액 공제 (제28조)
    var preGiftTaxPaid = toWon(o.preGiftTaxPaid);
    var preGiftTaxBaseIn = toWon(o.preGiftTaxBase);
    var preGiftTaxBaseAuto = preGift > 0 ? Math.max(0, preGift - (preGiftHeir ? PREGIFT_BASIC_DED : 0)) : 0;
    var preGiftTaxBaseUsed = 0;
    var giftCreditCap = 0;
    var giftCredit = 0;
    var giftCreditCapApplied = false;
    var giftCreditExcluded = false;
    if (preGift > 0 && preGiftTaxPaid > 0) {
      if (taxableEstate <= DED_CAP_ESTATE) {
        giftCreditExcluded = true;
      } else if (taxable > 0 && taxBase > 0) {
        preGiftTaxBaseUsed = preGiftTaxBaseIn > 0 ? Math.min(preGiftTaxBaseIn, preGift) : preGiftTaxBaseAuto;
        giftCreditCap = Math.min(taxBase, Math.floor((taxBase * preGiftTaxBaseUsed) / taxable));
        giftCredit = Math.min(preGiftTaxPaid, giftCreditCap);
        giftCreditCapApplied = preGiftTaxPaid > giftCreditCap;
      }
    }

    // 11) 신고세액공제 3% (제69조) · 최종 납부세액
    var filingCredit = o.filingCredit !== false;
    var afterGiftCredit = Math.max(0, taxWithSurcharge - giftCredit);
    var filingCreditAmt = (filingCredit && has) ? Math.floor((afterGiftCredit * FILING_CREDIT_PCT) / 100) : 0;
    var finalTax = has ? Math.max(0, afterGiftCredit - filingCreditAmt) : 0;
    var effRate = (has && taxableEstate > 0) ? pct2(finalTax, taxableEstate) : 0;

    return {
      has: has,
      estate: estate,
      debt: debt,
      utility: utility,
      funeralRaw: funeralRaw,
      funeralDed: funeralDed,
      funeralAdjusted: funeralAdjusted,
      reductions: reductions,
      debtOver: debtOver,
      netInheritance: netInheritance,
      preGift: preGift,
      preGiftHeir: preGiftHeir,
      taxableEstate: taxableEstate,
      children: children,
      childDed: childDed,
      basicDed: basicDed,
      itemized: itemized,
      spouse: spouse,
      parentsAlive: parentsAlive,
      spouseAlone: spouseAlone,
      lumpAvailable: lumpAvailable,
      lumpSelected: lumpSelected,
      baseDed: baseDed,
      shareNum: shareNum,
      shareDen: shareDen,
      sharePctText: sharePctText(shareNum, shareDen),
      spouseLimitShare: spouseLimitShare,
      spouseLimit: spouseLimit,
      spouseMode: spouseMode,
      spouseAuto: spouseAuto,
      spouseActual: spouseActual,
      spouseActualAdjusted: spouseActualAdjusted,
      spouseDed: spouseDed,
      spouseMinApplied: spouseMinApplied,
      spouseShareLimitApplied: spouseShareLimitApplied,
      spouseCap30Applied: spouseCap30Applied,
      financial: financial,
      finOverEstate: finOverEstate,
      finRaw: finRaw,
      finDed: finDed,
      finCapApplied: finCapApplied,
      cohabit: cohabit,
      cohabitHouse: cohabitHouse,
      cohabitOverEstate: cohabitOverEstate,
      cohabitCapApplied: cohabitCapApplied,
      cohabitDed: cohabitDed,
      dedSum: dedSum,
      preGiftDedUsed: preGiftDedUsed,
      dedCap: dedCap,
      dedCapApplied: dedCapApplied,
      appliedDed: appliedDed,
      taxable: taxable,
      belowMin: belowMin,
      bracketLabel: bracket.label,
      bracketRate: bracket.rate,
      bracketRateText: bracket.rateText,
      bracketProg: bracket.prog,
      bracketProgText: bracket.progText,
      taxBase: taxBase,
      genSkip: genSkip,
      genSkipReceived: genSkipReceived,
      genSkipBase: genSkipBase,
      genSkipOver: genSkipOver,
      genSkipNoBase: genSkipNoBase,
      surchargeRate: surchargeRate,
      surcharge: surcharge,
      taxWithSurcharge: taxWithSurcharge,
      preGiftTaxPaid: preGiftTaxPaid,
      preGiftTaxBaseIn: preGiftTaxBaseIn,
      preGiftTaxBaseAuto: preGiftTaxBaseAuto,
      preGiftTaxBaseUsed: preGiftTaxBaseUsed,
      giftCreditCap: giftCreditCap,
      giftCredit: giftCredit,
      giftCreditCapApplied: giftCreditCapApplied,
      giftCreditExcluded: giftCreditExcluded,
      filingCredit: filingCredit,
      filingCreditAmt: filingCreditAmt,
      finalTax: finalTax,
      effRate: effRate
    };
  }

  function normState(st) {
    st = st || {};
    return {
      estate: st.estate,
      debt: st.debt,
      utility: st.utility,
      funeral: st.funeral,
      spouse: st.spouse !== false && st.spouse !== 0 && st.spouse !== '0' ? true : false,
      children: st.children,
      parentsAlive: !!st.parentsAlive,
      spouseMode: st.spouseMode === 'manual' ? 'manual' : 'auto',
      spouseActual: st.spouseActual,
      financial: st.financial,
      preGift: st.preGift,
      preGiftHeir: st.preGiftHeir !== false,
      preGiftTaxBase: st.preGiftTaxBase,
      preGiftTaxPaid: st.preGiftTaxPaid,
      filingCredit: st.filingCredit !== false,
      cohabit: !!st.cohabit,
      cohabitHouse: st.cohabitHouse,
      genSkip: !!st.genSkip,
      genSkipReceived: st.genSkipReceived,
      genSkipMinor: !!st.genSkipMinor
    };
  }

  // ---------- 전체 계산 (경고·비교표 포함) ----------
  function compute(st) {
    var s = normState(st);
    var r = core(s);

    // ---------- 경고 (순서 고정) ----------
    var W = [];
    var codes = [];
    function add(code, text) { codes.push(code); W.push({ code: code, text: text }); }

    if (r.has) {
      if (r.debtOver) {
        add('W01', '공과금·장례비·채무 합계(' + fmtWon(r.reductions) + ')가 상속재산(' + fmtWon(r.estate) + ')을 넘어 초과분은 없는 것으로 보고 상속세 과세가액을 0원(사전증여 제외)으로 계산했습니다(상증세법 제13조).');
      }
      if (r.funeralAdjusted) {
        add('W02', '장례비용은 실제 지출액이 500만 원 미만이면 500만 원, 1,000만 원을 넘으면 1,000만 원으로 인정됩니다(시행령 제9조 제2항). 입력 ' + fmtWon(r.funeralRaw) + '을 ' + fmtWon(r.funeralDed) + '(으)로 반영했습니다. 봉안시설·자연장지 사용료(최대 500만 원 추가)는 반영하지 않았습니다.');
      }
      if (r.lumpSelected) {
        add('W10', '기초공제 2억 원 + 자녀공제 ' + fmtWon(r.childDed) + ' = ' + fmtWon(r.itemized) + '보다 일괄공제 5억 원이 커서 일괄공제 5억 원을 적용했습니다(상증세법 제21조).');
      }
      if (r.lumpAvailable && !r.lumpSelected) {
        add('W11', '기초공제 2억 원 + 자녀공제 ' + fmtWon(r.childDed) + ' = ' + fmtWon(r.itemized) + '이(가) 일괄공제 5억 원보다 크거나 같아 항목별 공제를 적용했습니다(상증세법 제18조·제20조).');
      }
      if (r.spouseAlone) {
        add('W07', '배우자가 단독으로 상속받는 경우에는 일괄공제 5억 원을 적용할 수 없어 기초공제 2억 원과 인적공제(' + fmtWon(r.itemized) + ')만 공제했습니다(상증세법 제21조 제2항).');
      }
      if (r.spouseAuto) {
        add('W08', '배우자가 실제로 상속받는 금액을 순상속재산의 법정상속분(' + r.sharePctText + ')대로 나눈다고 가정했습니다. 실제 분배 금액이 다르면 "배우자 실제 상속액 직접 입력"으로 바꿔 계산하세요.');
      }
      if (r.spouse && r.children === 0) {
        if (r.parentsAlive) {
          add('W09', '자녀가 없고 피상속인의 직계존속(부모)이 생존해 배우자 법정상속분을 2/3(배우자 1.5 : 직계존속 각 1, 한 분이면 3/5)으로 보았습니다. 직계존속 수에 따라 지분이 달라지므로 실제 상속액을 직접 입력하는 편이 정확합니다.');
        } else {
          add('W09', '자녀가 없고 직계존속도 없다고 보아 배우자를 단독상속인(법정상속분 100%)으로 계산했습니다. 직계존속(부모)이 생존해 있으면 지분이 달라지므로 위 선택을 "직계존속 있음"으로 바꾸세요.');
        }
      }
      if (r.spouseActualAdjusted) {
        add('W06', '배우자가 실제 상속받은 금액은 순상속재산(' + fmtWon(r.netInheritance) + ')을 넘을 수 없어 입력값을 순상속재산으로 맞췄습니다(상증세법 제19조 제1항).');
      }
      if (r.spouse && r.spouseMinApplied) {
        add('W03', '배우자가 실제 상속받은 금액(또는 한도금액)이 5억 원 미만이어서 최소 5억 원을 배우자 상속공제로 적용했습니다(상증세법 제19조 제4항·국세청 해석).');
      }
      if (r.spouse && r.spouseShareLimitApplied) {
        add('W04', '배우자 상속공제가 실제 상속받은 금액(' + fmtWon(r.spouseActual) + ')보다 법정상속지분 한도금액(' + fmtWon(r.spouseLimitShare) + ')에서 막혀 ' + fmtWon(r.spouseDed) + '을 공제했습니다(상증세법 제19조 제1항 제1호).');
      }
      if (r.spouse && r.spouseCap30Applied) {
        add('W05', '배우자 상속공제는 최대 30억 원까지만 공제됩니다(상증세법 제19조 제1항 제2호). 법정상속지분 한도(' + fmtWon(r.spouseLimitShare) + ')가 30억 원을 넘어 30억 원을 적용했습니다.');
      }
      if (r.spouse && r.spouseDed > SPOUSE_MIN) {
        add('W27', '배우자 상속공제 중 5억 원을 넘는 ' + fmtWon(r.spouseDed - SPOUSE_MIN) + '은 상속세 신고기한 다음 날부터 9개월이 되는 날(배우자상속재산분할기한)까지 배우자 명의로 분할(등기·명의개서 포함)하고 세무서에 신고해야 적용됩니다(상증세법 제19조 제2항). 부득이한 사유가 있으면 6개월 연장될 수 있습니다.');
      }
      if (r.finCapApplied) {
        add('W12', '금융재산 상속공제는 순금융재산의 20%(또는 2,000만 원)와 2억 원 중 적은 금액까지만 공제됩니다(상증세법 제22조). 2억 원 한도를 적용했습니다.');
      }
      if (r.finOverEstate) {
        add('W13', '순금융재산(' + fmtWon(r.financial) + ')이 총 상속재산(' + fmtWon(r.estate) + ')보다 커서 입력값을 확인해 주세요. 금융재산은 총 상속재산에 포함된 금액입니다.');
      }
      if (r.cohabitCapApplied) {
        add('W14', '동거주택 상속공제는 상속주택가액(담보된 피상속인 채무 차감)의 100%이되 6억 원이 한도입니다(상증세법 제23조의2). 6억 원을 적용했습니다.');
      }
      if (r.cohabitOverEstate) {
        add('W15', '동거주택 가액(' + fmtWon(r.cohabitHouse) + ')이 총 상속재산(' + fmtWon(r.estate) + ')보다 커서 입력값을 확인해 주세요. 동거주택은 상속재산에 포함된 주택입니다.');
      }
      if (r.dedCapApplied) {
        add('W16', '상속공제 합계(' + fmtWon(r.dedSum) + ')가 상속공제 적용 한도(' + fmtWon(r.dedCap) + ')를 넘어 한도까지만 공제했습니다(상증세법 제24조). 상속세 과세가액이 5억 원을 넘으면 가산한 증여재산가액(증여재산공제 차감)이 공제 한도에서 빠집니다.');
      }
      if (r.preGift > 0) {
        add('W19', '상속개시일 전 ' + (r.preGiftHeir ? '10년 이내 상속인' : '5년 이내 상속인이 아닌 자') + '에게 증여한 재산 ' + fmtWon(r.preGift) + '을 상속세 과세가액에 가산했습니다(상증세법 제13조). 배우자 상속공제 한도 계산에는 상속인에게 증여한 재산만 더합니다.');
      }
      if (r.giftCreditExcluded) {
        add('W21', '상속세 과세가액(' + fmtWon(r.taxableEstate) + ')이 5억 원 이하이면 가산한 증여재산의 증여세액은 공제하지 않습니다(상증세법 제28조 제1항 단서).');
      }
      if (r.preGift > 0 && r.preGiftTaxPaid > 0 && r.taxableEstate > DED_CAP_ESTATE && r.taxable > 0 && r.taxBase > 0 && r.preGiftTaxBaseIn <= 0) {
        add('W22', '증여 당시 증여세 과세표준을 입력하지 않아 사전증여재산 ' + fmtWon(r.preGift) + '에서 직계비속 증여재산공제 5,000만 원을 뺀 ' + fmtWon(r.preGiftTaxBaseUsed) + '을 증여세 과세표준으로 추정했습니다(상증세법 제53조). 실제 과세표준을 알면 직접 입력하세요.');
      }
      if (r.giftCreditCapApplied) {
        add('W20', '기납부 증여세액 ' + fmtWon(r.preGiftTaxPaid) + ' 중 증여세액 공제 한도(' + fmtWon(r.giftCreditCap) + ' = 상속세 산출세액 × 증여재산 과세표준 ÷ 상속세 과세표준)까지만 공제했습니다(상증세법 제28조 제2항).');
      }
      if (r.genSkipNoBase) {
        add('W25', '세대생략 할증을 체크했지만 손자녀가 받은 재산가액이 입력되지 않아 할증을 계산하지 않았습니다.');
      }
      if (r.genSkip && r.genSkipOver) {
        add('W26', '손자녀가 받은 재산가액이 상속재산(가산한 상속인 증여재산 포함, ' + fmtWon(r.genSkipBase) + ')을 넘어 상속재산 한도로 비율을 계산했습니다.');
      }
      if (r.surchargeRate === 30) {
        add('W23', '세대를 건너뛴 상속(손자녀 등 피상속인의 자녀가 아닌 직계비속)은 산출세액 × (그 상속인이 받은 재산 ÷ 상속재산) × 30%를 할증합니다(상증세법 제27조). 대습상속은 할증 대상이 아닙니다.');
      }
      if (r.surchargeRate === 40) {
        add('W24', '미성년 손자녀가 받은 상속재산이 20억 원을 초과해 세대생략 할증 40%를 적용했습니다(상증세법 제27조).');
      }
      if (r.belowMin) {
        add('W17', '과세표준이 50만 원 미만이어서 상속세를 부과하지 않습니다(상증세법 제25조 제2항).');
      } else if (r.taxable === 0) {
        add('W18', '상속공제 합계가 상속세 과세가액을 넘어 과세표준이 0원입니다. 낼 상속세가 없습니다.');
      }
    }

    // ---------- 재산 구간별 비교표 ----------
    var estateRows = [];
    if (r.has) {
      var curMan = Math.round(r.estate / 10000);
      var list = ESTATE_PRESETS.slice();
      if (list.indexOf(curMan) < 0) { list.push(curMan); list.sort(function (a, b) { return a - b; }); }
      for (var i = 0; i < list.length; i++) {
        var pm = list[i];
        var sc = core({
          estate: pm, debt: s.debt, utility: s.utility, funeral: s.funeral,
          spouse: s.spouse, children: s.children, parentsAlive: s.parentsAlive,
          spouseMode: s.spouseMode, spouseActual: s.spouseActual, financial: s.financial,
          preGift: s.preGift, preGiftHeir: s.preGiftHeir, preGiftTaxBase: s.preGiftTaxBase,
          preGiftTaxPaid: s.preGiftTaxPaid, filingCredit: s.filingCredit,
          cohabit: s.cohabit, cohabitHouse: s.cohabitHouse,
          genSkip: s.genSkip, genSkipReceived: s.genSkipReceived, genSkipMinor: s.genSkipMinor
        });
        estateRows.push({
          amountMan: pm,
          current: pm === curMan,
          taxable: sc.taxable,
          appliedDed: sc.appliedDed,
          taxWithSurcharge: sc.taxWithSurcharge,
          finalTax: sc.finalTax,
          effRate: sc.effRate
        });
      }
    }

    // ---------- 배우자 유무별 비교표 ----------
    var spouseRows = [];
    if (r.has) {
      var stNone = {};
      var stYes = {};
      var k;
      for (k in s) { if (Object.prototype.hasOwnProperty.call(s, k)) { stNone[k] = s[k]; stYes[k] = s[k]; } }
      stNone.spouse = false;
      stYes.spouse = true;
      if (!s.spouse) { stYes.spouseMode = 'auto'; stYes.parentsAlive = false; }
      var rNone = core(stNone);
      var rYes = core(stYes);
      var diffYes = Math.max(0, rNone.finalTax - rYes.finalTax);
      spouseRows.push({
        key: 'none', current: !s.spouse,
        spouseDed: 0, appliedDed: rNone.appliedDed, taxable: rNone.taxable,
        taxWithSurcharge: rNone.taxWithSurcharge, finalTax: rNone.finalTax, diff: 0
      });
      spouseRows.push({
        key: 'yes', current: s.spouse,
        spouseDed: rYes.spouseDed, appliedDed: rYes.appliedDed, taxable: rYes.taxable,
        taxWithSurcharge: rYes.taxWithSurcharge, finalTax: rYes.finalTax,
        diff: diffYes
      });
    }

    r.warnings = W;
    r.warningCodes = codes;
    r.estateRows = estateRows;
    r.spouseRows = spouseRows;
    return r;
  }

  // ---------- 상태 · UI ----------
  var state = { spouse: true, parentsAlive: false, spouseMode: 'auto' };

  function readState() {
    return {
      estate: num('estate'),
      debt: num('debt'),
      utility: num('utility'),
      funeral: num('funeral'),
      spouse: state.spouse,
      children: num('children'),
      parentsAlive: state.parentsAlive,
      spouseMode: state.spouseMode,
      spouseActual: num('spouseActual'),
      financial: num('financial'),
      preGift: num('preGift'),
      preGiftHeir: $('preGiftHeir') ? ($('preGiftHeir').value !== 'nonheir') : true,
      preGiftTaxBase: num('preGiftTaxBase'),
      preGiftTaxPaid: num('preGiftTaxPaid'),
      filingCredit: $('filingCredit') ? $('filingCredit').checked : true,
      cohabit: $('cohabit') ? $('cohabit').checked : false,
      cohabitHouse: num('cohabitHouse'),
      genSkip: $('genSkip') ? $('genSkip').checked : false,
      genSkipReceived: num('genSkipReceived'),
      genSkipMinor: $('genSkipMinor') ? $('genSkipMinor').checked : false
    };
  }

  function setGroup(sel, show) {
    document.querySelectorAll(sel).forEach(function (el) { el.style.display = show ? '' : 'none'; });
  }
  function syncButtons() {
    document.querySelectorAll('.spouse-btn').forEach(function (b) {
      var on = (b.getAttribute('data-spouse') === '1') === state.spouse;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.parent-btn').forEach(function (b) {
      var on = (b.getAttribute('data-parent') === '1') === state.parentsAlive;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.spmode-btn').forEach(function (b) {
      var on = b.getAttribute('data-spmode') === state.spouseMode;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function applyVisibility() {
    var children = Math.round(num('children'));
    setGroup('.only-spouse', state.spouse);
    setGroup('.only-nochildren-spouse', state.spouse && children === 0);
    setGroup('.only-manual-spouse', state.spouse && state.spouseMode === 'manual');
    setGroup('.only-auto-spouse', state.spouse && state.spouseMode === 'auto');
    var cohabit = $('cohabit') ? $('cohabit').checked : false;
    setGroup('.only-cohabit', cohabit);
    var genSkip = $('genSkip') ? $('genSkip').checked : false;
    setGroup('.only-genskip', genSkip);
  }

  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    var longVal = plain.length > 16;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function render() {
    if (!$('resAmount')) return;
    applyVisibility();
    var st = readState();
    var r = compute(st);
    var b1 = $('resBadge'), b2 = $('resBadge2');
    var statIds = ['statEstate', 'statDed', 'statSpouse', 'statFin', 'statTaxable', 'statRate',
      'statTax', 'statSurcharge', 'statGiftCredit', 'statFiling', 'statEff', 'statNet'];

    if (!r.has) {
      $('resAmount').textContent = '—';
      if (b1) { b1.style.display = 'none'; b1.textContent = ''; }
      if (b2) { b2.style.display = 'none'; b2.textContent = ''; }
      $('resSub').textContent = '총 상속재산(만원)을 입력하면 상속세 과세가액·공제·과세표준·최종 납부세액을 바로 계산합니다.';
      if ($('resBox')) { $('resBox').style.display = 'none'; $('resBox').innerHTML = ''; }
      statIds.forEach(function (id) { if ($(id)) $(id).textContent = '—'; });
      $('warnings').innerHTML = '';
      $('breakdownBody').innerHTML = '<tr><td>총 상속재산(만원)을 입력하면 단계별 상속세 계산 내역이 여기에 표시됩니다.</td><td class="num">—</td></tr>';
      $('estateBody').innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">총 상속재산을 입력하면 3억·5억·10억·20억·30억·50억 원 구간별 납부세액 비교표가 표시됩니다.</td></tr>';
      $('spouseBody').innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">총 상속재산을 입력하면 배우자 유무별 비교표가 표시됩니다.</td></tr>';
      if ($('estateNote')) $('estateNote').textContent = '';
      if ($('spouseNote')) $('spouseNote').textContent = '';
      return;
    }

    $('resAmount').textContent = fmtWon(r.finalTax);

    if (b1) {
      b1.style.display = 'inline-block';
      if (r.belowMin) {
        b1.className = 'res-badge floor';
        b1.textContent = '과세표준 50만 원 미만 — 상속세 미부과';
      } else if (r.taxable === 0) {
        b1.className = 'res-badge cap';
        b1.textContent = '상속공제 한도 이내 — 낼 상속세 0원';
      } else {
        b1.className = 'res-badge mid';
        b1.textContent = r.bracketLabel + ' · ' + r.bracketRateText + ' (누진공제 ' + r.bracketProgText + ')';
      }
    }
    if (b2) {
      var b2parts = [];
      if (r.surcharge > 0) b2parts.push('세대생략 할증 ' + r.surchargeRate + '% (+' + fmtWon(r.surcharge) + ')');
      if (r.giftCredit > 0) b2parts.push('증여세액 공제 −' + fmtWon(r.giftCredit));
      if (r.spouse && r.spouseDed > 0) b2parts.push('배우자 상속공제 ' + fmtWon(r.spouseDed));
      if (b2parts.length) {
        b2.style.display = 'inline-block';
        b2.className = 'res-badge floor';
        b2.textContent = b2parts.join(' · ');
      } else {
        b2.style.display = 'none';
        b2.textContent = '';
      }
    }

    var subParts = [];
    subParts.push('상속세 과세가액 ' + fmtWon(r.taxableEstate));
    subParts.push('상속공제 ' + fmtWon(r.appliedDed));
    subParts.push('과세표준 ' + fmtWon(r.taxable));
    subParts.push('산출세액 ' + fmtWon(r.taxWithSurcharge));
    if (r.giftCredit > 0) subParts.push('증여세액 공제 −' + fmtWon(r.giftCredit));
    if (r.filingCreditAmt > 0) subParts.push('신고세액공제 −' + fmtWon(r.filingCreditAmt));
    $('resSub').textContent = subParts.join(' · ');

    if ($('resBox')) {
      $('resBox').style.display = 'block';
      var lines = [];
      lines.push('상속세 과세가액 ' + fmtWon(r.taxableEstate) + ' 대비 <strong>실효세율 ' + fmtPct(r.effRate) + '</strong>' +
        (r.taxable > 0 && !r.belowMin ? ' (' + r.bracketLabel + ' ' + r.bracketRateText + ')' : ''));
      lines.push('순상속재산 ' + fmtWon(r.netInheritance) + (r.preGift > 0 ? ' + 사전증여 ' + fmtWon(r.preGift) : '') + ' = 상속세 과세가액 ' + fmtWon(r.taxableEstate));
      var dl = [];
      dl.push('기초·인적(일괄) ' + fmtWon(r.baseDed));
      if (r.spouse) dl.push('배우자 ' + fmtWon(r.spouseDed));
      if (r.finDed > 0) dl.push('금융재산 ' + fmtWon(r.finDed));
      if (r.cohabitDed > 0) dl.push('동거주택 ' + fmtWon(r.cohabitDed));
      lines.push('공제: ' + dl.join(' + ') + ' = ' + fmtWon(r.appliedDed) + (r.dedCapApplied ? ' (제24조 한도 ' + fmtWon(r.dedCap) + ' 적용)' : ''));
      $('resBox').innerHTML = lines.join('<br>');
    }

    $('statEstate').textContent = fmtWon(r.taxableEstate);
    $('statDed').textContent = fmtWon(r.appliedDed) + (r.dedCapApplied ? ' (한도 적용)' : '');
    $('statSpouse').textContent = r.spouse ? fmtWon(r.spouseDed) : '0원 (배우자 없음)';
    $('statFin').textContent = fmtWon(r.finDed) + (r.finCapApplied ? ' (2억 한도)' : '');
    $('statTaxable').textContent = fmtWon(r.taxable);
    $('statRate').textContent = (r.taxable === 0 || r.belowMin) ? '—' : (r.bracketRateText + ' 구간');
    $('statTax').textContent = fmtWon(r.taxWithSurcharge);
    $('statSurcharge').textContent = fmtWon(r.surcharge) + (r.surcharge > 0 ? ' (' + r.surchargeRate + '%)' : '');
    $('statGiftCredit').textContent = fmtWon(r.giftCredit);
    $('statFiling').textContent = r.filingCredit ? fmtWon(r.filingCreditAmt) : '미적용';
    $('statEff').textContent = fmtPct(r.effRate);
    $('statNet').textContent = fmtWon(r.netInheritance);

    // ---------- 상세 내역 ----------
    var h = '';
    h += '<tr class="section-row"><td colspan="2">1. 상속재산과 상속세 과세가액</td></tr>';
    h += row('총 상속재산가액 (시가 평가)', fmtWon(r.estate));
    h += row('− 채무', r.debt > 0 ? '−' + fmtWon(r.debt) : '0원');
    h += row('− 공과금', r.utility > 0 ? '−' + fmtWon(r.utility) : '0원');
    h += row('− 장례비용 (인정액)', (r.funeralRaw > 0 ? '−' + fmtWon(r.funeralDed) : '0원') +
      (r.funeralAdjusted ? ' (입력 ' + fmtWon(r.funeralRaw) + ' → 500만~1,000만 원 보정)' : ''));
    if (r.debtOver) h += row('초과분 처리', '공과금·장례비·채무가 상속재산을 초과 → 초과액 0원(제13조)', '', 'zero');
    h += row('= 순상속재산', fmtWon(r.netInheritance), 'total');
    if (r.preGift > 0) {
      h += row('+ 사전증여재산 가산 (' + (r.preGiftHeir ? '상속인 · 10년 이내' : '상속인 외 · 5년 이내') + ')', fmtWon(r.preGift));
      h += row('= 상속세 과세가액', fmtWon(r.taxableEstate), 'total');
    } else {
      h += row('= 상속세 과세가액', fmtWon(r.taxableEstate) + ' (사전증여 가산 없음)', 'total');
    }

    h += '<tr class="section-row"><td colspan="2">2. 상속공제 (기초·인적·일괄 → 배우자 → 금융재산 → 동거주택)</td></tr>';
    h += row('기초공제', fmtWon(r.basicDed));
    h += row('그 밖의 인적공제 (자녀 ' + r.children + '명 × 5,000만 원)', fmtWon(r.childDed));
    h += row('기초 + 인적공제 합계', fmtWon(r.itemized));
    h += row('일괄공제', r.spouseAlone ? '적용 불가 (배우자 단독 상속, 제21조 제2항)' : fmtWon(LUMP_DED));
    h += row('선택된 공제', r.lumpSelected ? '일괄공제 5억 원 적용 (기초+인적 ' + fmtWon(r.itemized) + '보다 큼)'
      : (r.spouseAlone ? '기초 + 인적공제만 적용' : '기초 + 인적공제 적용 (일괄공제 5억 원 이상)'), 'total');
    if (r.spouse) {
      h += row('배우자 법정상속지분 (민법 제1009조)', r.shareNum + '/' + r.shareDen + ' (' + r.sharePctText + ')' +
        (r.children === 0 ? (r.parentsAlive ? ' — 직계존속과 공동상속 가정' : ' — 배우자 단독상속 가정') : ' — 배우자 1.5 : 자녀 각 1'));
      h += row('배우자가 실제 상속받은 금액', fmtWon(r.spouseActual) + (r.spouseAuto ? ' (순상속재산 × ' + r.sharePctText + ', 자동)' : ' (직접 입력)'));
      h += row('배우자 상속공제 한도금액', fmtWon(r.spouseLimitShare) + ' ((순상속재산' + (r.preGiftHeir && r.preGift > 0 ? ' + 상속인 사전증여 ' + fmtWon(r.preGift) : '') + ') × ' + r.sharePctText + ', 최대 30억 원 → ' + fmtWon(r.spouseLimit) + ')');
      h += row('배우자 상속공제 적용액', fmtWon(r.spouseDed) + (r.spouseMinApplied ? ' (최소 5억 원 적용)' : (r.spouseCap30Applied ? ' (30억 원 한도)' : (r.spouseShareLimitApplied ? ' (법정상속지분 한도)' : ''))), 'total');
    } else {
      h += row('배우자 상속공제', '0원 (배우자 없음)');
    }
    h += row('순금융재산 (금융재산 − 금융채무)', fmtWon(r.financial));
    h += row('금융재산 상속공제', r.finDed > 0 ? (fmtWon(r.finDed) + ' (' + (r.financial <= FIN_THRESHOLD ? '순금융재산 2,000만 원 이하 전액' : 'max(순금융재산 × 20%, 2,000만 원)') + (r.finCapApplied ? ', 2억 원 한도' : '') + ')') : '0원');
    if (r.cohabit) {
      h += row('동거주택 상속공제', fmtWon(r.cohabitDed) + ' (주택가액 ' + fmtWon(r.cohabitHouse) + (r.cohabitCapApplied ? ', 6억 원 한도' : '') + ')');
    }
    h += row('상속공제 합계 (한도 전)', fmtWon(r.dedSum));
    h += row('공제 적용 한도 (제24조)', fmtWon(r.dedCap) + (r.taxableEstate > DED_CAP_ESTATE ? ' (상속세 과세가액' + (r.preGift > 0 ? ' − 가산 증여재산 ' + fmtWon(r.preGift - r.preGiftDedUsed) : '') + ')' : ' (과세가액 5억 원 이하 → 한도 제한 없음)'));
    h += row('적용 상속공제 합계', r.dedCapApplied ? fmtWon(r.appliedDed) + ' (한도로 ' + fmtWon(r.dedSum - r.appliedDed) + ' 잘림)' : fmtWon(r.appliedDed), 'total');
    h += row('상속세 과세표준', fmtWon(r.taxable), 'total');

    h += '<tr class="section-row"><td colspan="2">3. 세율 · 세대생략 할증 · 세액공제</td></tr>';
    h += row('적용 세율 구간', r.taxable > 0 && !r.belowMin ? (r.bracketLabel + ' · ' + r.bracketRateText + ' (누진공제 ' + r.bracketProgText + ')') : '—');
    if (r.belowMin) {
      h += row('산출세액', '0원 — 과세표준 50만 원 미만(과세최저한, 제25조 제2항)');
    } else if (r.taxable === 0) {
      h += row('산출세액', '0원');
    } else {
      h += row('산출세액', fmtWon(r.taxBase) + ' (' + fmtWon(r.taxable) + ' × ' + r.bracketRateText + (r.bracketProg > 0 ? ' − ' + fmtWon(r.bracketProg) : '') + ')');
    }
    if (r.surcharge > 0) {
      h += row('세대생략 할증률', r.surchargeRate + '%' + (r.surchargeRate === 40 ? ' — 미성년 · 받은 재산 20억 원 초과' : ' — 피상속인의 자녀가 아닌 직계비속'));
      h += row('세대생략 할증세액', fmtWon(r.surcharge) + ' (산출세액 × ' + fmtWon(Math.min(r.genSkipReceived, r.genSkipBase)) + ' ÷ ' + fmtWon(r.genSkipBase) + ' × ' + r.surchargeRate + '%)');
    }
    h += row('산출세액 합계 (할증 포함)', fmtWon(r.taxWithSurcharge), 'total');
    if (r.preGiftTaxPaid > 0) {
      h += row('기납부 증여세액 (산출세액)', fmtWon(r.preGiftTaxPaid));
      if (r.giftCreditExcluded) {
        h += row('증여세액 공제', '0원 — 상속세 과세가액 5억 원 이하(제28조 제1항 단서)');
      } else if (r.giftCredit > 0 || r.giftCreditCap > 0) {
        h += row('증여세 과세표준', fmtWon(r.preGiftTaxBaseUsed) + (r.preGiftTaxBaseIn <= 0 ? ' (직계비속 공제 5,000만 원 반영 간이 추정)' : ' (직접 입력)'));
        h += row('증여세액 공제 한도', fmtWon(r.giftCreditCap) + ' (상속세 산출세액 × 증여재산 과세표준 ÷ 상속세 과세표준)');
        h += row('증여세액 공제', '−' + fmtWon(r.giftCredit) + (r.giftCreditCapApplied ? ' (한도 적용)' : ''));
      }
    }
    h += row('신고세액공제 (3%)', r.filingCredit ? (r.filingCreditAmt > 0 ? '−' + fmtWon(r.filingCreditAmt) : '0원') : '미적용 (기한 내 신고 전)');
    h += row('최종 납부할 상속세', fmtWon(r.finalTax), 'total');
    h += row('실효세율', fmtPct(r.effRate) + ' (최종 납부세액 ÷ 상속세 과세가액)');
    if (r.spouseRows && r.spouseRows.length === 2) {
      var noneRow = r.spouseRows[0], yesRow = r.spouseRows[1];
      h += '<tr class="section-row"><td colspan="2">4. 참고 — 배우자 유무별 비교</td></tr>';
      h += row('배우자 없음 최종 납부세액', fmtWon(noneRow.finalTax));
      h += row('배우자 있음 최종 납부세액', fmtWon(yesRow.finalTax));
      h += row('배우자 상속공제로 줄어든 세금', yesRow.diff > 0 ? fmtWon(yesRow.diff) : '0원', 'total');
    }
    $('breakdownBody').innerHTML = h;

    // 경고
    $('warnings').innerHTML = r.warnings.map(function (w) {
      return '<div class="warning-item" data-code="' + w.code + '">' + esc(w.text) + '</div>';
    }).join('');

    // 재산 구간별 비교표
    var eh = '';
    r.estateRows.forEach(function (x) {
      eh += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + fmtMan(x.amountMan * 10000) + (x.current ? ' (현재)' : '') + '</td>' +
        '<td class="num">' + fmtMan(x.appliedDed) + '</td>' +
        '<td class="num">' + fmtMan(x.taxable) + '</td>' +
        '<td class="num">' + fmtMan(x.taxWithSurcharge) + '</td>' +
        '<td class="num save">' + fmtMan(x.finalTax) + '</td>' +
        '<td class="num">' + fmtPct(x.effRate) + '</td>' +
        '</tr>';
    });
    $('estateBody').innerHTML = eh;
    if ($('estateNote')) {
      $('estateNote').textContent = '채무·공과금·장례비, 배우자·자녀 수, 순금융재산, 사전증여, 동거주택, 세대생략, 신고세액공제 등 현재 입력한 조건은 그대로 두고 총 상속재산만 바꾼 비교입니다. 음영 행이 현재 입력한 재산 규모입니다. 10억~30억 구간에서 배우자·자녀 공제가 실효세율을 크게 낮추는 것을 볼 수 있습니다.';
    }

    // 배우자 유무별 비교표
    var sh = '';
    r.spouseRows.forEach(function (x) {
      var diffTxt = x.key === 'none' ? '—' : (x.diff > 0 ? '−' + fmtMan(x.diff) : '0원');
      sh += '<tr' + (x.current ? ' class="current"' : '') + '>' +
        '<td>' + (x.key === 'none' ? '배우자 없음' : '배우자 있음' + (x.current ? ' (현재 조건)' : ' — 법정상속분 자동')) + '</td>' +
        '<td class="num">' + fmtMan(x.spouseDed) + '</td>' +
        '<td class="num">' + fmtMan(x.appliedDed) + '</td>' +
        '<td class="num">' + fmtMan(x.taxable) + '</td>' +
        '<td class="num save">' + fmtMan(x.finalTax) + '</td>' +
        '<td class="num">' + diffTxt + '</td>' +
        '</tr>';
    });
    $('spouseBody').innerHTML = sh;
    if ($('spouseNote')) {
      $('spouseNote').textContent = '같은 상속재산·채무·자녀 수 조건에서 배우자 유무만 바꾼 비교입니다. 배우자가 있으면 최소 5억 원, 법정상속지분 한도 내에서 최대 30억 원까지 배우자 상속공제가 더해집니다(상증세법 제19조). 음영 행이 현재 입력 조건입니다.';
    }
  }

  // ---------- 예시 / 초기화 ----------
  var EXAMPLE = {
    estate: 200000, debt: 0, utility: 0, funeral: 500, spouse: true, children: 2, parentsAlive: false,
    spouseMode: 'auto', spouseActual: 0, financial: 20000, preGift: 0, preGiftHeir: true,
    preGiftTaxBase: 0, preGiftTaxPaid: 0, filingCredit: true, cohabit: false, cohabitHouse: 0,
    genSkip: false, genSkipReceived: 0, genSkipMinor: false
  };
  var RESET = {
    estate: '', debt: '', utility: '', funeral: '', spouse: true, children: 2, parentsAlive: false,
    spouseMode: 'auto', spouseActual: '', financial: '', preGift: '', preGiftHeir: true,
    preGiftTaxBase: '', preGiftTaxPaid: '', filingCredit: true, cohabit: false, cohabitHouse: '',
    genSkip: false, genSkipReceived: 0, genSkipMinor: false
  };

  function apply(v) {
    if ($('estate')) $('estate').value = v.estate === 0 ? '' : v.estate;
    if ($('debt')) $('debt').value = v.debt === 0 ? '' : v.debt;
    if ($('utility')) $('utility').value = v.utility === 0 ? '' : v.utility;
    if ($('funeral')) $('funeral').value = v.funeral === 0 ? '' : v.funeral;
    state.spouse = v.spouse !== false;
    if ($('children')) $('children').value = v.children;
    state.parentsAlive = !!v.parentsAlive;
    state.spouseMode = v.spouseMode === 'manual' ? 'manual' : 'auto';
    if ($('spouseActual')) $('spouseActual').value = v.spouseActual === 0 ? '' : v.spouseActual;
    if ($('financial')) $('financial').value = v.financial === 0 ? '' : v.financial;
    if ($('preGift')) $('preGift').value = v.preGift === 0 ? '' : v.preGift;
    if ($('preGiftHeir')) $('preGiftHeir').value = v.preGiftHeir === false ? 'nonheir' : 'heir';
    if ($('preGiftTaxBase')) $('preGiftTaxBase').value = v.preGiftTaxBase === 0 ? '' : v.preGiftTaxBase;
    if ($('preGiftTaxPaid')) $('preGiftTaxPaid').value = v.preGiftTaxPaid === 0 ? '' : v.preGiftTaxPaid;
    if ($('filingCredit')) $('filingCredit').checked = v.filingCredit !== false;
    if ($('cohabit')) $('cohabit').checked = !!v.cohabit;
    if ($('cohabitHouse')) $('cohabitHouse').value = v.cohabitHouse === 0 ? '' : v.cohabitHouse;
    if ($('genSkip')) $('genSkip').checked = !!v.genSkip;
    if ($('genSkipReceived')) $('genSkipReceived').value = v.genSkipReceived === 0 ? '' : v.genSkipReceived;
    if ($('genSkipMinor')) $('genSkipMinor').checked = !!v.genSkipMinor;
    syncButtons();
    render();
  }

  function init() {
    var form = $('calcForm');
    if (!form) return;
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.spouse-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.spouse = b.getAttribute('data-spouse') === '1'; syncButtons(); render(); });
    });
    document.querySelectorAll('.parent-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.parentsAlive = b.getAttribute('data-parent') === '1'; syncButtons(); render(); });
    });
    document.querySelectorAll('.spmode-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.spouseMode = b.getAttribute('data-spmode') === 'manual' ? 'manual' : 'auto'; syncButtons(); render(); });
    });
    document.querySelectorAll('.estate-preset').forEach(function (b) {
      b.addEventListener('click', function () { $('estate').value = b.getAttribute('data-estate'); render(); });
    });
    document.querySelectorAll('.child-preset').forEach(function (b) {
      b.addEventListener('click', function () { $('children').value = b.getAttribute('data-child'); render(); });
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
      core: core,
      bracketFor: bracketFor,
      rawTax: rawTax,
      fmtWon: fmtWon,
      fmtMan: fmtMan,
      fmtPct: fmtPct,
      BRACKETS: BRACKETS,
      ESTATE_PRESETS: ESTATE_PRESETS,
      EXAMPLE: EXAMPLE,
      RESET: RESET,
      CONST: {
        BASIC_DED: BASIC_DED, CHILD_DED: CHILD_DED, LUMP_DED: LUMP_DED, SPOUSE_MIN: SPOUSE_MIN,
        SPOUSE_CAP: SPOUSE_CAP, FIN_THRESHOLD: FIN_THRESHOLD, FIN_RATE: FIN_RATE, FIN_CAP: FIN_CAP,
        COHABIT_CAP: COHABIT_CAP, MIN_TAXABLE: MIN_TAXABLE, GEN_SKIP_RATE: GEN_SKIP_RATE,
        GEN_SKIP_RATE_MINOR: GEN_SKIP_RATE_MINOR, GEN_SKIP_LIMIT: GEN_SKIP_LIMIT,
        FILING_CREDIT_PCT: FILING_CREDIT_PCT, FUNERAL_MIN: FUNERAL_MIN, FUNERAL_MAX: FUNERAL_MAX,
        DED_CAP_ESTATE: DED_CAP_ESTATE, PREGIFT_BASIC_DED: PREGIFT_BASIC_DED
      }
    };
  }
})();
