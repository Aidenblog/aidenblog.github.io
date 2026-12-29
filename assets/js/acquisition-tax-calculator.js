/* 2026~2027 주택 취득세 & 중개보수(복비) 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-29 확인):
 *  [탭1 취득세]
 *  - 지방세법 제11조 제1항 제8호(주택 유상취득, 시행 2026.7.1. 법률 제21308호)
 *      · 6억 원 이하 1%, 6억 초과 9억 이하 (취득가액 × 2 ÷ 3억 원 − 3)% (소수점 다섯째 자리 반올림 → 넷째 자리),
 *        9억 원 초과 3%. 지분 취득은 전체 주택 가액으로 세율 산정.
 *  - 지방세법 제13조의2 제1항(다주택 중과): 조정대상지역 2주택 8%, 비조정 3주택 8%,
 *      조정대상지역 3주택 이상 12%, 비조정 4주택 이상 12%, 법인 12%.
 *      · 일시적 2주택(시행령 제28조의5, 2026.10.1. 개정): 1주택 보유 세대가 신규 주택 취득 후
 *        3년(종전·신규 모두 조정대상지역이면 2년) 이내 종전 주택 처분 시 중과 제외.
 *      · 조정대상지역(2025.10.26. 확대, 국토교통부 고시 제2025-1223호): 서울 전역 + 경기 12개 지역.
 *  - 지방세법 제151조 제1항 제1호(지방교육세)
 *      · 일반(1~3%): 취득세율 × 50% × 20% = 취득세율의 10% (1%→0.1%, 2%→0.2%, 3%→0.3%)
 *      · 중과(제13조의2): (4% − 중과기준세율 2%) × 20% = 0.4% 고정
 *  - 농어촌특별세법 제4조 제9호·제11호, 제5조 제1항 제1호·제6호
 *      · 전용 85㎡ 이하(국민주택 규모) 비과세, 85㎡ 초과: 표준세율 2% 기준 취득세액의 10%
 *        → 일반 0.2%, 8% 중과 0.6%, 12% 중과 1.0%
 *      · 취득세 감면 시 감면세액의 20% 추가(생애최초, 85㎡ 초과)
 *  - 지방세특례제한법 제36조의3(생애최초 주택 구입 취득세 감면, 시행 2026.6.2. 법률 제21738호)
 *      · 본인·배우자 주택 소유 사실 없음, 본인 거주 목적, 취득당시가액 12억 원 이하, 유상거래, 미성년자 제외,
 *        2028.12.31.까지. 소득 요건 없음.
 *      · 한도 300만 원: 전용 60㎡ 이하 & 3억(수도권 6억) 이하 공동주택(아파트 제외)·도시형 생활주택·
 *        다가구주택(60㎡ 이하 호수), 인구감소지역 주택. 그 외 200만 원.
 *      · 산출세액 ≤ 한도 → 취득세 면제(지방교육세도 면제로 봄), 초과 → 한도 공제(지방교육세는 감면 전 기준).
 *      · 2026.12.29. 국회 본회의 통과 개정안(의안 2224184, 찬성 231): 오피스텔 포함("주택등"),
 *        40세 미만인 자가 취득하는 주택등 300만 원 한도(마목 신설). 공포 후 2027.1.1. 시행 예정.
 *  - 절사: 취득세·지방교육세·농어촌특별세 모두 10원 미만 절사(지방세기본법 제59조, 국고금관리법 제47조)
 *  - 2027년에도 취득세율 구간(6억·9억)·중과세율은 그대로(구간 상향 개정안은 2026-12-29 기준 국회 계류).
 *  [탭2 중개보수]
 *  - 공인중개사법 시행규칙 제20조·별표 1(주택, 2021.10.19. 신설)·별표 2(오피스텔), 시행 2026.8.28.(국토교통부령 제1611호)
 *      · 주택 매매·교환: 5천만 미만 0.6%(한도 25만), 5천만~2억 0.5%(한도 80만), 2억~9억 0.4%,
 *        9억~12억 0.5%, 12억~15억 0.6%, 15억 이상 0.7%
 *      · 주택 임대차 등: 5천만 미만 0.5%(한도 20만), 5천만~1억 0.4%(한도 30만), 1억~6억 0.3%,
 *        6억~12억 0.4%, 12억~15억 0.5%, 15억 이상 0.6%
 *      · 오피스텔(전용 85㎡ 이하 + 입식 부엌·전용 수세식 화장실·목욕시설): 매매·교환 0.5%, 임대차 0.4%
 *      · 주택 외: 0.9% 이내 협의
 *      · 월세 거래금액 = 보증금 + 월차임 × 100, 합산액이 5천만 원 미만이면 보증금 + 월차임 × 70 (제20조 제5항)
 *      · 상한요율은 법정 상한 — 시·도 조례 요율 한도 안에서 협의 결정. 부가세 별도(일반과세자 10%).
 *  - 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // ---------- 공식 기준값 ----------
  var WON_PER_MAN = 10000;
  var LIMIT_FIRST_TIME = 2000000;     // 생애최초 기본 한도 200만 원
  var LIMIT_FIRST_TIME_SMALL = 3000000; // 소형·저가·인구감소지역(2027년 40세 미만 포함) 300만 원
  var FIRST_TIME_PRICE_CAP = 1200000000; // 취득당시가액 12억 원
  var HEAVY_2HOUSE = 80000;           // 8% (rateUnits: 1% = 10000)
  var HEAVY_3HOUSE = 120000;          // 12%
  var EDU_HEAVY_UNITS = 4000;         // 중과 지방교육세 0.4% 고정
  var FARM_BASE_UNITS = 2000;         // 농특세 일반 0.2%
  var FARM_HEAVY8_UNITS = 6000;       // 8% 중과 농특세 0.6%
  var FARM_HEAVY12_UNITS = 10000;     // 12% 중과 농특세 1.0%
  var NO_TAX_PRICE = 500000;          // 취득가액 50만 원 이하 취득세 비과세(지방세법 제17조 제1항)

  // 주택 중개보수 상한요율(공인중개사법 시행규칙 별표 1) — 단위: rateUnits(1% = 10000), cap 원
  var HOUSE_SALE_BANDS = [
    { max: 50000000, units: 6000, cap: 250000, label: '5천만 원 미만' },
    { max: 200000000, units: 5000, cap: 800000, label: '5천만 ~ 2억 원 미만' },
    { max: 900000000, units: 4000, cap: 0, label: '2억 ~ 9억 원 미만' },
    { max: 1200000000, units: 5000, cap: 0, label: '9억 ~ 12억 원 미만' },
    { max: 1500000000, units: 6000, cap: 0, label: '12억 ~ 15억 원 미만' },
    { max: Infinity, units: 7000, cap: 0, label: '15억 원 이상' }
  ];
  var HOUSE_LEASE_BANDS = [
    { max: 50000000, units: 5000, cap: 200000, label: '5천만 원 미만' },
    { max: 100000000, units: 4000, cap: 300000, label: '5천만 ~ 1억 원 미만' },
    { max: 600000000, units: 3000, cap: 0, label: '1억 ~ 6억 원 미만' },
    { max: 1200000000, units: 4000, cap: 0, label: '6억 ~ 12억 원 미만' },
    { max: 1500000000, units: 5000, cap: 0, label: '12억 ~ 15억 원 미만' },
    { max: Infinity, units: 6000, cap: 0, label: '15억 원 이상' }
  ];
  var OFFICETEL_SALE_UNITS = 5000;   // 별표 2: 매매·교환 0.5%
  var OFFICETEL_LEASE_UNITS = 4000;  // 별표 2: 임대차 등 0.4%
  var OTHER_UNITS = 9000;            // 주택 외 0.9%
  var MONTHLY_X100 = 100;
  var MONTHLY_X70 = 70;
  var MONTHLY_SPECIAL_LIMIT = 50000000; // 5천만 원 미만이면 ×70
  var VAT_PCT = 10;

  // ---------- 유틸 ----------
  function fmtWon(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }
  function fmtNum(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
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
    return isFinite(v) && v > 0 ? v : 0;
  }
  function toNum(v) {
    if (typeof v === 'number') return isFinite(v) && v > 0 ? v : 0;
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/,/g, ''));
    return isFinite(n) && n > 0 ? n : 0;
  }
  // rateUnits(1% = 10000) → 표시용 퍼센트 문자열 (예: 1.6667%, 8%, 12%)
  function fmtRatePct(units) {
    var pct = units / 10000;
    if (Math.abs(pct - Math.round(pct)) < 1e-9) return Math.round(pct) + '%';
    return pct.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + '%';
  }

  // BigInt 정확 정수 연산: floor(priceWon × units ÷ div ÷ 10) × 10  (10원 미만 절사)
  function floor10Mul(priceWon, units, div) {
    var p = BigInt(Math.round(priceWon)) * BigInt(Math.round(units));
    var d = BigInt(div) * BigInt(10);
    return Number(p / d) * 10;
  }

  // ---------- 취득세 세율 ----------
  // 지방세법 제11조 제1항 제8호: 1~3% 누진 (rateUnits)
  function bracketUnits(priceWon) {
    if (priceWon <= 600000000) return 10000;
    if (priceWon <= 900000000) {
      // (가액 × 2 ÷ 3억 − 3)% 를 소수점 다섯째 자리에서 반올림 → 넷째 자리까지
      // pct×10000 = priceWon/15000 − 30000 → half-up
      var pct4 = Math.floor((priceWon + 7500) / 15000) - 30000;
      if (pct4 < 10000) pct4 = 10000;
      if (pct4 > 30000) pct4 = 30000;
      return pct4;
    }
    return 30000;
  }

  // 핵심 취득세 계산 (원 단위 가액 입력)
  // o = { area:'under85'|'over85', homes:0..3, region:'non'|'adj', temporary:bool,
  //       firstTime:bool, small:bool, youth:bool, year:2026|2027 }
  function coreAcq(priceWon, o) {
    o = o || {};
    var homes = o.homes >= 3 ? 3 : (o.homes === 2 ? 2 : (o.homes === 1 ? 1 : 0));
    var region = o.region === 'adj' ? 'adj' : 'non';
    var over85 = o.area === 'over85';
    var temporary = !!o.temporary;
    var firstTime = !!o.firstTime;
    var small = !!o.small;
    var year = o.year === 2027 ? 2027 : 2026;
    var youth = year === 2027 && !!o.youth;

    var baseUnits = bracketUnits(priceWon);
    var units = baseUnits;
    var heavy = 0;
    if (homes === 1) {
      if (region === 'adj' && !temporary) { units = HEAVY_2HOUSE; heavy = 8; }
    } else if (homes === 2) {
      if (region === 'adj') { units = HEAVY_3HOUSE; heavy = 12; }
      else { units = HEAVY_2HOUSE; heavy = 8; }
    } else if (homes >= 3) {
      units = HEAVY_3HOUSE; heavy = 12;
    }

    var exemptSmall = priceWon <= NO_TAX_PRICE;
    var assessedTax = exemptSmall ? 0 : floor10Mul(priceWon, units, 1000000);
    var eduNormal = exemptSmall ? 0 : floor10Mul(priceWon, units, 10000000); // 취득세율 × 50% × 20%
    var eduHeavy = exemptSmall ? 0 : floor10Mul(priceWon, EDU_HEAVY_UNITS, 1000000); // 0.4%
    var edu = heavy > 0 ? eduHeavy : eduNormal;

    var farmBase = 0;
    if (over85 && !exemptSmall) {
      if (heavy === 12) farmBase = floor10Mul(priceWon, FARM_HEAVY12_UNITS, 1000000);
      else if (heavy === 8) farmBase = floor10Mul(priceWon, FARM_HEAVY8_UNITS, 1000000);
      else farmBase = floor10Mul(priceWon, FARM_BASE_UNITS, 1000000);
    }
    var farmGrant = 0;

    var ftEligible = firstTime && homes === 0 && priceWon <= FIRST_TIME_PRICE_CAP && !exemptSmall;
    var ftLimit = 0;
    var grant = 0;
    var ftExempt = false;
    if (ftEligible) {
      ftLimit = (small || youth) ? LIMIT_FIRST_TIME_SMALL : LIMIT_FIRST_TIME;
      if (assessedTax <= ftLimit) { grant = assessedTax; ftExempt = true; }
      else { grant = ftLimit; }
      if (ftExempt) edu = 0; // 취득세 전액 면제 → 감면율 100%로 보아 지방교육세도 면제
      if (over85) farmGrant = Math.floor(grant / 50) * 10; // 감면세액의 20% (10원 미만 절사)
    }

    var acqTax = assessedTax - grant;
    var farm = farmBase + farmGrant;
    var total = acqTax + edu + farm;
    var effPct = 0;
    if (priceWon > 0) {
      effPct = Math.floor(total * 10000 / priceWon + 0.5) / 100; // 소수 둘째 자리 half-up
    }

    return {
      priceWon: priceWon,
      baseUnits: baseUnits, basePct: baseUnits / 10000,
      units: units, ratePct: units / 10000, heavy: heavy,
      exemptSmall: exemptSmall,
      assessedTax: assessedTax, edu: edu, eduNormal: eduNormal, eduHeavy: eduHeavy,
      farmBase: farmBase, farmGrant: farmGrant, farm: farm,
      ftEligible: ftEligible, ftLimit: ftLimit, grant: grant, ftExempt: ftExempt,
      acqTax: acqTax, total: total, effPct: effPct,
      over85: over85, homes: homes, region: region, temporary: temporary,
      small: small, youth: youth, year: year
    };
  }

  // 보유 주택 수·조정대상지역 비교표 행 정의
  var HOLD_ROWS = [
    { key: 'h0', label: '무주택 (취득 후 1주택)', homes: 0, region: 'non', temporary: false },
    { key: 'h1n', label: '1주택 · 비조정 (취득 후 2주택)', homes: 1, region: 'non', temporary: false },
    { key: 'h1a', label: '1주택 · 조정 (취득 후 2주택)', homes: 1, region: 'adj', temporary: false },
    { key: 'h1t', label: '일시적 2주택 (1주택 + 조정, 기간 내 처분)', homes: 1, region: 'adj', temporary: true },
    { key: 'h2n', label: '2주택 · 비조정 (취득 후 3주택)', homes: 2, region: 'non', temporary: false },
    { key: 'h2a', label: '2주택 · 조정 (취득 후 3주택)', homes: 2, region: 'adj', temporary: false },
    { key: 'h3n', label: '3주택 이상 · 비조정 (취득 후 4주택 이상)', homes: 3, region: 'non', temporary: false },
    { key: 'h3a', label: '3주택 이상 · 조정 (취득 후 3주택 이상)', homes: 3, region: 'adj', temporary: false }
  ];
  var PRICE_ROWS = [60000, 75000, 90000, 120000]; // 6억·7.5억·9억·12억 (만원)

  // 탭1 전체 계산 (비교표·경고 포함)
  function computeAcqTax(st) {
    st = st || {};
    var out = { has: false, warnings: [], warningCodes: [], priceRows: [], holdRows: [], holdCurrent: '' };
    var priceMan = toNum(st.price);
    if (!(priceMan > 0)) return out;
    var priceWon = Math.round(priceMan * WON_PER_MAN);
    if (!(priceWon > 0)) return out;

    var opts = {
      area: st.area === 'over85' ? 'over85' : 'under85',
      homes: st.homes === 1 ? 1 : (st.homes === 2 ? 2 : (st.homes >= 3 ? 3 : 0)),
      region: st.region === 'adj' ? 'adj' : 'non',
      temporary: !!st.temporary,
      firstTime: !!st.firstTime,
      small: !!st.small,
      youth: !!st.youth,
      year: st.year === 2027 ? 2027 : 2026
    };
    var r = coreAcq(priceWon, opts);

    var warnings = [];
    var codes = [];
    function add(code, text) { codes.push(code); warnings.push(text); }

    if (r.exemptSmall) {
      add('exempt_50man', '취득가액이 50만 원 이하인 주택은 취득세를 부과하지 않습니다(지방세법 제17조 제1항).');
    }
    if (opts.firstTime && r.homes > 0) {
      add('firsttime_homes', '생애최초 감면은 취득일 현재 본인과 배우자가 주택을 소유한 사실이 없어야 받을 수 있습니다(지방세특례제한법 제36조의3). 보유 주택이 있어 감면을 적용하지 않았습니다.');
    }
    if (opts.firstTime && r.homes === 0 && priceWon > FIRST_TIME_PRICE_CAP) {
      add('firsttime_over12', '생애최초 감면은 취득당시가액 12억 원 이하 주택만 대상입니다(제36조의3 제1항). 12억 원을 넘어 감면을 적용하지 않았습니다.');
    }
    if (r.ftEligible && r.ftExempt) {
      add('firsttime_exempt', '산출 취득세가 한도(' + fmtWon(r.ftLimit) + ') 이하라 취득세가 전액 면제되고, 지방교육세도 함께 면제로 보았습니다(지방세특례제한법 제177조의2·지방세법 제151조 제1항 제1호 다목).');
    }
    if (r.ftEligible && r.over85) {
      add('firsttime_over85', '전용 85㎡ 초과 — 생애최초 감면분의 20%가 농어촌특별세로 추가됩니다(농어촌특별세법 제5조 제1항 제1호). 지자체·위택스 고지액과 차이가 날 수 있어 신고 전 관할 시·군·구에서 확인하세요.');
    }
    if (opts.firstTime && opts.year === 2026 && opts.youth) {
      add('firsttime_2026_youth', '만 40세 미만 300만 원 한도는 2027년 1월 1일 시행 개정 사항입니다. 2026년에는 기본 한도(200만 원, 소형·인구감소지역 300만 원)가 적용됩니다.');
    }
    if (r.ftEligible && r.year === 2027 && r.youth) {
      add('firsttime_2027_youth', '2027년 1월 1일 시행 개정 — 40세 미만 300만 원 한도는 2026-12-29 국회 본회의를 통과(찬성 231)한 지방세특례제한법 개정안으로, 공포·시행 후 취득분부터 적용됩니다(2026-12-29 17시 기준 공포 전).');
    }
    if (r.ftEligible && r.year === 2027 && !r.youth && !r.small) {
      add('youth_hint', '2027년 개정으로 만 40세 미만이면 면적·가격 조건 없이 300만 원 한도가 적용됩니다(공포 후 시행). 해당하면 ‘만 40세 미만’을 체크하세요.');
    }
    if (opts.small && !(opts.firstTime && r.homes === 0 && !r.exemptSmall && priceWon <= FIRST_TIME_PRICE_CAP)) {
      add('small_ignored', '‘소형·저가 주택·인구감소지역 300만 원 한도’는 생애최초 감면을 체크하고 무주택·12억 원 이하일 때만 적용됩니다.');
    }
    if (opts.temporary && r.homes === 1 && r.region === 'adj') {
      add('temporary_adj', '일시적 2주택 — 종전·신규 주택이 모두 조정대상지역이면 2년, 그 외에는 3년 이내에 종전 주택을 처분해야 8% 중과를 피할 수 있습니다(지방세법 시행령 제28조의5, 2026.10.1. 개정). 기한 안에 처분하지 않으면 8% 중과세율과의 차액을 추징합니다.');
    }
    if (opts.temporary && r.homes === 1 && r.region === 'non') {
      add('temporary_non', '비조정대상지역 주택 취득은 일시적 2주택 여부와 관계없이 1~3%입니다. 일시적 2주택 특례는 조정대상지역 2주택(8%)을 피할 때 의미가 있습니다.');
    }
    if (opts.temporary && r.homes !== 1) {
      add('temporary_other', '일시적 2주택은 1주택을 보유한 세대가 조정대상지역에 신규 주택을 취득할 때 적용됩니다(현재 조건에는 적용되지 않음).');
    }
    if (r.heavy > 0) {
      add('heavy_' + r.heavy, '다주택 중과세율 ' + r.heavy + '% 적용 — 조정대상지역 2주택·비조정 3주택 8%, 조정대상지역 3주택 이상·비조정 4주택 이상 12%(지방세법 제13조의2). 지방교육세는 0.4% 고정, 농어촌특별세는 ' + (r.heavy === 12 ? '1.0%' : '0.6%') + '입니다. 조정대상지역은 2025.10.26. 확대 지정(서울 전역, 경기 12개 지역)입니다.');
    }
    if (opts.year === 2027) {
      add('year_2027', '2027년에도 주택 취득세율 구간(6억·9억)과 중과세율(8%·12%)은 그대로입니다. 구간을 9억·12억으로 올리는 지방세법 개정안은 2026-12-29 기준 국회 계류 중입니다.');
    }

    // 매매가 구간별 비교표 (6억/7.5억/9억/12억)
    var priceRows = [];
    for (var i = 0; i < PRICE_ROWS.length; i++) {
      var pm = PRICE_ROWS[i];
      var pw = Math.round(pm * WON_PER_MAN);
      var rr = coreAcq(pw, {
        area: opts.area, homes: opts.homes, region: opts.region, temporary: opts.temporary,
        firstTime: opts.firstTime, small: opts.small, youth: opts.youth, year: opts.year
      });
      priceRows.push({
        priceMan: pm, priceWon: pw,
        rateLabel: fmtRatePct(rr.units), heavy: rr.heavy,
        grant: rr.grant, acqTax: rr.acqTax, edu: rr.edu, farm: rr.farm,
        total: rr.total, effPct: rr.effPct,
        current: pw === priceWon
      });
    }

    // 보유 주택 수·조정대상지역 비교표 (생애최초 감면 없이 비교)
    var holdRows = [];
    for (var j = 0; j < HOLD_ROWS.length; j++) {
      var hr = HOLD_ROWS[j];
      var rc = coreAcq(priceWon, {
        area: opts.area, homes: hr.homes, region: hr.region, temporary: hr.temporary,
        firstTime: false, small: false, youth: false, year: opts.year
      });
      holdRows.push({
        key: hr.key, label: hr.label,
        rateLabel: fmtRatePct(rc.units), heavy: rc.heavy,
        acqTax: rc.acqTax, edu: rc.edu, farm: rc.farm, total: rc.total,
        current: false
      });
    }
    var curKey;
    if (r.homes === 0) curKey = 'h0';
    else if (r.homes === 1) curKey = r.region === 'non' ? 'h1n' : (r.temporary ? 'h1t' : 'h1a');
    else if (r.homes === 2) curKey = r.region === 'non' ? 'h2n' : 'h2a';
    else curKey = r.region === 'non' ? 'h3n' : 'h3a';
    for (var k = 0; k < holdRows.length; k++) {
      if (holdRows[k].key === curKey) holdRows[k].current = true;
    }

    return {
      has: true,
      priceMan: priceMan, priceWon: priceWon,
      area: opts.area, homes: opts.homes, region: opts.region, temporary: opts.temporary,
      firstTime: opts.firstTime, small: opts.small, youth: opts.youth, year: opts.year,
      baseUnits: r.baseUnits, baseRateLabel: fmtRatePct(r.baseUnits),
      units: r.units, rateLabel: fmtRatePct(r.units), ratePct: r.ratePct, heavy: r.heavy,
      assessedTax: r.assessedTax, grant: r.grant, ftEligible: r.ftEligible, ftLimit: r.ftLimit, ftExempt: r.ftExempt,
      acqTax: r.acqTax, edu: r.edu, farm: r.farm, farmBase: r.farmBase, farmGrant: r.farmGrant,
      total: r.total, effPct: r.effPct,
      beforeTotal: r.assessedTax + (r.heavy > 0 ? r.eduHeavy : r.eduNormal) + r.farmBase,
      saved: (r.assessedTax + (r.heavy > 0 ? r.eduHeavy : r.eduNormal) + r.farmBase) - r.total,
      over85: r.over85,
      warnings: warnings, warningCodes: codes,
      priceRows: priceRows, holdRows: holdRows, holdCurrent: curKey
    };
  }

  // ---------- 중개보수 계산 ----------
  function bandOf(bands, dealWon) {
    for (var i = 0; i < bands.length; i++) {
      if (dealWon < bands[i].max) return i;
    }
    return bands.length - 1;
  }

  // st = { type:'sale'|'lease'|'monthly', property:'house'|'officetel'|'other',
  //        amount(만원, 매매·임대차), deposit(만원), rent(만원) }
  function computeBrokerFee(st) {
    st = st || {};
    var type = st.type === 'monthly' ? 'monthly' : (st.type === 'lease' ? 'lease' : 'sale');
    var property = st.property === 'officetel' ? 'officetel' : (st.property === 'other' ? 'other' : 'house');
    var isLease = type !== 'sale';
    var out = { has: false, warnings: [], warningCodes: [], rateRows: [] };

    var depositWon = Math.round(toNum(st.deposit) * WON_PER_MAN);
    var rentWon = Math.round(toNum(st.rent) * WON_PER_MAN);
    var amountWon = Math.round(toNum(st.amount) * WON_PER_MAN);

    var dealWon = 0, raw100 = 0, special70 = false;
    if (type === 'monthly') {
      if (!(depositWon > 0 || rentWon > 0)) return out;
      raw100 = depositWon + rentWon * MONTHLY_X100;
      special70 = rentWon > 0 && raw100 < MONTHLY_SPECIAL_LIMIT;
      dealWon = special70 ? (depositWon + rentWon * MONTHLY_X70) : raw100;
    } else {
      if (!(amountWon > 0)) return out;
      dealWon = amountWon;
      raw100 = amountWon;
    }
    if (!(dealWon > 0)) return out;

    var units = 0, cap = 0, bandIndex = -1, bandLabel = '', rateRows = [];
    if (property === 'house') {
      var bands = isLease ? HOUSE_LEASE_BANDS : HOUSE_SALE_BANDS;
      bandIndex = bandOf(bands, dealWon);
      units = bands[bandIndex].units;
      cap = bands[bandIndex].cap;
      bandLabel = bands[bandIndex].label;
      for (var i = 0; i < bands.length; i++) {
        rateRows.push({
          group: isLease ? '임대차 등' : '매매·교환',
          label: bands[i].label, rateLabel: fmtRatePct(bands[i].units),
          capLabel: bands[i].cap ? fmtWon(bands[i].cap) : '—',
          current: i === bandIndex
        });
      }
    } else if (property === 'officetel') {
      units = isLease ? OFFICETEL_LEASE_UNITS : OFFICETEL_SALE_UNITS;
      cap = 0;
      bandLabel = isLease ? '오피스텔 임대차 등 (별표 2)' : '오피스텔 매매·교환 (별표 2)';
      rateRows.push({ group: '오피스텔 매매·교환', label: '전용 85㎡ 이하·시설 요건 충족', rateLabel: '0.5%', capLabel: '—', current: !isLease });
      rateRows.push({ group: '오피스텔 임대차 등', label: '전용 85㎡ 이하·시설 요건 충족', rateLabel: '0.4%', capLabel: '—', current: isLease });
      rateRows.push({ group: '오피스텔 요건 미충족', label: '전용 85㎡ 초과 또는 시설 미비', rateLabel: '0.9%', capLabel: '—', current: false });
    } else {
      units = OTHER_UNITS;
      cap = 0;
      bandLabel = '주택 외 (거래금액의 0.9% 이내 협의)';
      rateRows.push({ group: '주택 외', label: '상가·토지·공장 등 (매매·임대차 공통)', rateLabel: '0.9%', capLabel: '—', current: true });
    }

    // 상한요율 계산액: 원 미만 절사
    var rawFee = Number((BigInt(dealWon) * BigInt(units)) / BigInt(1000000));
    var capped = cap > 0 && rawFee > cap;
    var fee = capped ? cap : rawFee;
    var vat = Math.floor(fee * VAT_PCT / 100);
    var feeVat = fee + vat;
    var bothFee = fee * 2;
    var bothFeeVat = feeVat * 2;
    var effRatePct = dealWon > 0 ? Math.floor(fee * 1000000 / dealWon + 0.5) / 10000 : 0; // 실제 적용 % (소수 넷째 자리)

    var warnings = [];
    var codes = [];
    function add(code, text) { codes.push(code); warnings.push(text); }

    if (type === 'monthly') {
      if (special70) {
        add('monthly_70', '환산보증금(보증금 + 월세×100 = ' + fmtWon(raw100) + ')이 5,000만 원 미만이라, 월세×70으로 계산한 금액(' + fmtWon(dealWon) + ')을 거래금액으로 적용했습니다(공인중개사법 시행규칙 제20조 제5항).');
      } else {
        add('monthly_100', '월세는 보증금 + 월차임×100을 거래금액(환산보증금)으로 봅니다. 환산보증금이 5,000만 원 이상이라 ×100을 적용했습니다(제20조 제5항).');
      }
    }
    if (capped) {
      add('cap_applied', '한도액 ' + fmtWon(cap) + '이 적용되어 상한요율 계산액 ' + fmtWon(rawFee) + ' 대신 한도액이 법정 상한입니다(공인중개사법 시행규칙 별표 1).');
    }
    if (property === 'officetel') {
      add('officetel', '오피스텔은 전용 85㎡ 이하 + 입식 부엌·전용 수세식 화장실·목욕시설 요건을 갖추면 별표 2(매매·교환 0.5%, 임대차 등 0.4%)가 적용되고, 요건을 못 갖추면 주택 외 0.9%가 적용됩니다(시행규칙 제20조 제4항). 업무용으로 쓰는 오피스텔도 요건을 갖추면 별표 2가 적용됩니다(법제처 2026.10.1. 법령해석).');
    }
    if (property === 'other') {
      add('other', '주택 외(상가·토지·공장 등)는 거래금액의 0.9% 이내에서 중개의뢰인과 개업공인중개사가 협의해 정합니다(시행규칙 제20조 제4항 제2호).');
    }
    add('negotiation', '상한요율은 법정 최대치입니다. 실제 중개보수는 시·도 조례 요율 한도 안에서 개업공인중개사와 협의해 정하며, 상한을 넘겨 받으면 공인중개사법 제32조 위반입니다. 중개의뢰인 쌍방(매도·매수, 임대·임차)에게 각각 같은 상한이 적용됩니다.');
    add('vat', '부가세 별도 금액입니다. 공인중개사가 일반과세자이면 10% 부가세가 더해지고, 간이과세자·면세사업자는 별도 기준입니다. 실비(확인·설명서 등)는 별도입니다.');

    return {
      has: true, type: type, property: property, isLease: isLease,
      depositWon: depositWon, rentWon: rentWon, amountWon: amountWon,
      raw100: raw100, special70: special70, dealWon: dealWon,
      units: units, rateLabel: fmtRatePct(units), ratePct: units / 10000,
      cap: cap, capped: capped, bandLabel: bandLabel, bandIndex: bandIndex,
      rawFee: rawFee, fee: fee, vat: vat, feeVat: feeVat,
      bothFee: bothFee, bothFeeVat: bothFeeVat, effRatePct: effRatePct,
      rateRows: rateRows, warnings: warnings, warningCodes: codes
    };
  }

  // ---------- 화면(DOM) ----------
  var state = { area: 'under85', year: 2026, homes: 0, region: 'non', temporary: false, firstTime: false, small: false, youth: false };
  var bstate = { type: 'sale', property: 'house' };

  var ACQ_EXAMPLE = { price: 50000, area: 'under85', year: 2026, homes: 0, region: 'non', temporary: false, firstTime: true, small: false, youth: false };
  var ACQ_RESET = { price: '', area: 'under85', year: 2026, homes: 0, region: 'non', temporary: false, firstTime: false, small: false, youth: false };
  var BROKER_EXAMPLE = { type: 'sale', property: 'house', amount: 50000, deposit: 0, rent: 0 };
  var BROKER_RESET = { type: 'sale', property: 'house', amount: '', deposit: '', rent: '' };

  function row(label, value, cls, valueCls) {
    var v = valueCls ? '<span class="' + valueCls + '">' + value + '</span>' : value;
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td>' + v + '</td></tr>';
  }

  function readAcqState() {
    return {
      price: num('price'),
      area: state.area, year: state.year, homes: state.homes, region: state.region,
      temporary: !!state.temporary, firstTime: !!state.firstTime, small: !!state.small, youth: !!state.youth
    };
  }

  function syncAcqButtons() {
    document.querySelectorAll('.area-btn').forEach(function (b) {
      var on = b.getAttribute('data-area') === state.area;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.year-btn').forEach(function (b) {
      var on = parseInt(b.getAttribute('data-year'), 10) === state.year;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.homes-btn').forEach(function (b) {
      var on = parseInt(b.getAttribute('data-homes'), 10) === state.homes;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.region-btn').forEach(function (b) {
      var on = b.getAttribute('data-region') === state.region;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('tempChk')) $('tempChk').checked = !!state.temporary;
    if ($('firstChk')) $('firstChk').checked = !!state.firstTime;
    if ($('smallChk')) $('smallChk').checked = !!state.small;
    if ($('youthChk')) $('youthChk').checked = !!state.youth;
    if ($('tempField')) $('tempField').hidden = state.homes !== 1;
    if ($('regionNote')) {
      $('regionNote').textContent = state.homes === 0
        ? '무주택으로 취득하면 조정대상지역 여부와 관계없이 1~3%가 적용됩니다(선택은 1주택 이상 보유 시 반영).'
        : '조정대상지역은 서울 전역과 경기 12개 지역(과천·광명·성남 분당·수정·중원·수원 영통·장안·팔달·안양 동안·용인 수지·의왕·하남)입니다(2025.10.26. 확대).';
    }
    if ($('ftOptions')) $('ftOptions').hidden = !state.firstTime;
    if ($('youthField')) $('youthField').hidden = !(state.firstTime && state.year === 2027);
    if ($('smallLabel')) {
      $('smallLabel').textContent = state.year === 2027
        ? '소형·저가 주택 또는 인구감소지역·소형 오피스텔 — 한도 300만 원'
        : '소형·저가 주택 또는 인구감소지역 — 한도 300만 원';
    }
  }

  function renderAcq() {
    var r = computeAcqTax(readAcqState());
    var empty = ['statRate', 'statAssessed', 'statGrant', 'statAcq', 'statEdu', 'statFarm', 'statEff', 'statExtra'];
    function set(id, v) { if ($(id)) $(id).textContent = v; }
    if (!r.has) {
      set('resAmount', '—');
      if ($('resBadge')) { $('resBadge').style.display = 'none'; $('resBadge').textContent = ''; }
      if ($('resBadge2')) { $('resBadge2').style.display = 'none'; $('resBadge2').textContent = ''; }
      if ($('resSub')) $('resSub').textContent = '취득가액(매매가)을 입력하면 취득세·지방교육세·농어촌특별세와 실효 세율을 바로 계산합니다.';
      if ($('resBox')) { $('resBox').style.display = 'none'; $('resBox').innerHTML = ''; }
      empty.forEach(function (id) { set(id, '—'); });
      if ($('warnings')) $('warnings').innerHTML = '';
      if ($('breakdownBody')) $('breakdownBody').innerHTML = '';
      if ($('priceBody')) $('priceBody').innerHTML = '<tr><td colspan="7">취득가액을 입력하면 6억·7.5억·9억·12억 원 비교표가 표시됩니다.</td></tr>';
      if ($('holdBody')) $('holdBody').innerHTML = '<tr><td colspan="7">취득가액을 입력하면 보유 주택 수별 비교표가 표시됩니다.</td></tr>';
      if ($('priceNote')) $('priceNote').textContent = '';
      if ($('holdNote')) $('holdNote').textContent = '';
      return;
    }

    // 메인 금액
    set('resAmount', fmtWon(r.total));
    var b1 = $('resBadge'), b2 = $('resBadge2');
    if (b1) {
      b1.style.display = '';
      if (r.heavy > 0) { b1.className = 'res-badge floor'; b1.textContent = '중과세율 ' + r.rateLabel; }
      else { b1.className = 'res-badge cap'; b1.textContent = '취득세율 ' + r.rateLabel; }
      if (r.ftEligible) b1.textContent += ' · 생애최초 감면 ' + fmtWon(r.grant);
    }
    if (b2) {
      b2.style.display = '';
      b2.className = 'res-badge mid';
      b2.textContent = '실효 세율 ' + r.effPct + '% · 부대세액 ' + fmtWon(r.edu + r.farm);
    }
    if ($('resSub')) {
      $('resSub').textContent = r.ftEligible
        ? '생애최초 감면 적용 — 감면 전 총액 ' + fmtWon(r.beforeTotal) + '에서 ' + fmtWon(r.saved) + ' 절감했습니다.'
        : '취득세 ' + fmtWon(r.acqTax) + ' + 지방교육세 ' + fmtWon(r.edu) + ' + 농어촌특별세 ' + fmtWon(r.farm) + ' = ' + fmtWon(r.total);
    }
    if ($('resBox')) {
      $('resBox').style.display = 'block';
      $('resBox').innerHTML = '<b>감면 전 총액 ' + fmtWon(r.beforeTotal) + ' → 최종 납부 ' + fmtWon(r.total) + '</b>'
        + (r.ftEligible ? ' (생애최초 감면 ' + fmtWon(r.grant) + ')'
          : (r.heavy > 0 ? ' (중과 ' + r.rateLabel + ' 적용)' : ' (1~3% 누진세율)'));
    }

    // 통계
    set('statRate', r.rateLabel + (r.heavy > 0 ? ' (중과)' : ' (표준)'));
    set('statAssessed', fmtWon(r.assessedTax));
    set('statGrant', r.ftEligible ? '−' + fmtWon(r.grant) : '—');
    set('statAcq', fmtWon(r.acqTax));
    set('statEdu', fmtWon(r.edu));
    set('statFarm', fmtWon(r.farm));
    set('statEff', r.effPct + '%');
    set('statExtra', fmtWon(r.edu + r.farm));

    // 경고
    if ($('warnings')) {
      var w = '';
      for (var wi = 0; wi < r.warnings.length; wi++) w += '<p>' + esc(r.warnings[wi]) + '</p>';
      $('warnings').innerHTML = w;
    }

    // 상세 내역
    if ($('breakdownBody')) {
      var h = '';
      h += row('과세표준 (취득가액)', fmtWon(r.priceWon), '', '');
      h += row('적용 취득세율', r.heavy > 0
        ? r.rateLabel + ' <span style="color:#6b7280;font-weight:500">(중과 — 지방세법 제13조의2)</span>'
        : r.rateLabel + ' <span style="color:#6b7280;font-weight:500">(' + (r.priceWon <= 600000000 ? '6억 이하 1%' : (r.priceWon <= 900000000 ? '6억 초과 9억 이하 누진식 (가액×2÷3억−3)%' : '9억 초과 3%')) + ')</span>', '', '');
      h += row('산출 취득세 (감면 전)', fmtWon(r.assessedTax), '', '');
      if (r.ftEligible) {
        h += row('생애최초 취득세 감면', (r.ftExempt ? '전액 면제 (한도 ' : '−') + fmtWon(r.grant) + (r.ftExempt ? ')' : ' 공제 (한도 ' + fmtWon(r.ftLimit) + ')'), '', '');
      }
      h += row('납부할 취득세', fmtWon(r.acqTax), 'total-row', '');
      h += row('지방교육세', fmtWon(r.edu) + ' <span style="color:#6b7280;font-weight:500">(' + (r.heavy > 0 ? '중과 0.4% 고정' : (r.ftEligible && r.ftExempt ? '취득세 전액 면제로 함께 면제' : '취득세율의 10% — ' + r.rateLabel + ' × 50% × 20%')) + ')</span>', '', '');
      if (r.over85) {
        var fl = [];
        if (r.farmBase > 0) fl.push((r.heavy === 12 ? '1.0%' : (r.heavy === 8 ? '0.6%' : '0.2%')) + ' 본세분 ' + fmtWon(r.farmBase));
        if (r.farmGrant > 0) fl.push('감면세액 20% ' + fmtWon(r.farmGrant));
        h += row('농어촌특별세 (전용 85㎡ 초과)', fmtWon(r.farm) + ' <span style="color:#6b7280;font-weight:500">(' + (fl.length ? fl.join(' + ') : '—') + ')</span>', '', '');
      } else {
        h += row('농어촌특별세 (전용 85㎡ 이하)', '0원 <span style="color:#6b7280;font-weight:500">(국민주택 규모 — 비과세)</span>', '', '');
      }
      h += row('총 납부 세액 (취득세+지방교육세+농어촌특별세)', '<strong>' + fmtWon(r.total) + '</strong>', 'total-row', '');
      h += row('실효 세율 (총 납부 세액 ÷ 취득가액)', r.effPct + '%', '', '');
      $('breakdownBody').innerHTML = h;
    }

    // 매매가 구간별 비교표
    if ($('priceBody')) {
      var ph = '';
      for (var pi = 0; pi < r.priceRows.length; pi++) {
        var pr = r.priceRows[pi];
        ph += '<tr' + (pr.current ? ' class="current"' : '') + '>'
          + '<td>' + fmtManLabel(pr.priceMan) + '</td>'
          + '<td>' + (pr.heavy > 0 ? '중과 ' : '') + pr.rateLabel + '</td>'
          + '<td>' + (pr.grant > 0 ? '−' + fmtNum(pr.grant) : '—') + '</td>'
          + '<td>' + fmtNum(pr.acqTax) + '</td>'
          + '<td>' + fmtNum(pr.edu) + '</td>'
          + '<td>' + fmtNum(pr.farm) + '</td>'
          + '<td class="save">' + fmtNum(pr.total) + '</td></tr>';
      }
      $('priceBody').innerHTML = ph;
      if ($('priceNote')) {
        $('priceNote').textContent = '현재 입력한 조건(전용면적 ' + (r.over85 ? '85㎡ 초과' : '85㎡ 이하') + ' · ' + homesLabel(r.homes) + (r.homes > 0 ? ' · ' + (r.region === 'adj' ? '조정대상지역' : '비조정대상지역') : '') + (r.temporary ? ' · 일시적 2주택' : '') + (r.ftEligible ? ' · 생애최초 감면' : '') + (r.year === 2027 ? ' · 2027년' : '') + ')을 그대로 두고 취득가액만 바꾼 값입니다(원).';
      }
    }

    // 보유 주택 수별 비교표
    if ($('holdBody')) {
      var hh = '';
      for (var hi = 0; hi < r.holdRows.length; hi++) {
        var hr = r.holdRows[hi];
        hh += '<tr' + (hr.current ? ' class="current"' : '') + '>'
          + '<td>' + esc(hr.label) + '</td>'
          + '<td>' + (hr.heavy > 0 ? '중과 ' : '') + hr.rateLabel + '</td>'
          + '<td>' + fmtNum(hr.acqTax) + '</td>'
          + '<td>' + fmtNum(hr.edu) + '</td>'
          + '<td>' + fmtNum(hr.farm) + '</td>'
          + '<td class="save">' + fmtNum(hr.total) + '</td>'
          + '<td>' + hr.total + '</td></tr>';
      }
      // 마지막 열(실효%) 대신 계산해 넣기
      hh = '';
      for (var hi2 = 0; hi2 < r.holdRows.length; hi2++) {
        var hr2 = r.holdRows[hi2];
        var eff = r.priceWon > 0 ? Math.floor(hr2.total * 10000 / r.priceWon + 0.5) / 100 : 0;
        hh += '<tr' + (hr2.current ? ' class="current"' : '') + '>'
          + '<td>' + esc(hr2.label) + '</td>'
          + '<td>' + (hr2.heavy > 0 ? '중과 ' : '') + hr2.rateLabel + '</td>'
          + '<td>' + fmtNum(hr2.acqTax) + '</td>'
          + '<td>' + fmtNum(hr2.edu) + '</td>'
          + '<td>' + fmtNum(hr2.farm) + '</td>'
          + '<td class="save">' + fmtNum(hr2.total) + '</td>'
          + '<td>' + eff + '%</td></tr>';
      }
      $('holdBody').innerHTML = hh;
      if ($('holdNote')) {
        $('holdNote').textContent = '현재 취득가액 ' + fmtManLabel(r.priceMan) + ' · 전용면적 ' + (r.over85 ? '85㎡ 초과' : '85㎡ 이하') + ' 기준, 생애최초 감면은 빼고 비교했습니다(생애최초는 무주택 취득에만 적용). 일시적 2주택은 종전 주택을 2년(둘 다 조정대상지역) 또는 3년 이내 처분하는 조건입니다.';
      }
    }
  }

  function fmtManLabel(man) {
    // 만원 → "6억 원", "7억 5,000만 원" 등
    var eok = Math.floor(man / 10000);
    var rest = man % 10000;
    if (eok > 0 && rest === 0) return eok + '억 원';
    if (eok > 0) return eok + '억 ' + fmtNum(rest) + '만 원';
    return fmtNum(man) + '만 원';
  }
  function homesLabel(h) {
    if (h === 0) return '무주택';
    if (h === 1) return '1주택 보유';
    if (h === 2) return '2주택 보유';
    return '3주택 이상 보유';
  }

  function setVal(id, v) { if ($(id)) $(id).value = (v === undefined || v === null) ? '' : v; }

  function applyAcq(v) {
    setVal('price', v.price);
    state.area = v.area === 'over85' ? 'over85' : 'under85';
    state.year = v.year === 2027 ? 2027 : 2026;
    state.homes = v.homes >= 3 ? 3 : (v.homes === 2 ? 2 : (v.homes === 1 ? 1 : 0));
    state.region = v.region === 'adj' ? 'adj' : 'non';
    state.temporary = !!v.temporary;
    state.firstTime = !!v.firstTime;
    state.small = !!v.small;
    state.youth = !!v.youth;
    syncAcqButtons();
    renderAcq();
  }

  // ---------- 탭2 화면 ----------
  function syncBrokerButtons() {
    document.querySelectorAll('.ttype-btn').forEach(function (b) {
      var on = b.getAttribute('data-type') === bstate.type;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.ptype-btn').forEach(function (b) {
      var on = b.getAttribute('data-property') === bstate.property;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('amountField')) $('amountField').hidden = bstate.type === 'monthly';
    if ($('monthlyFields')) $('monthlyFields').hidden = bstate.type !== 'monthly';
    if ($('amountLabel')) {
      $('amountLabel').textContent = bstate.type === 'lease' ? '전세보증금 (거래금액)'
        : (bstate.property === 'house' ? '매매가 (거래금액 — 교환은 큰 쪽 가액)' : '거래금액');
    }
  }

  function readBrokerState() {
    return {
      type: bstate.type, property: bstate.property,
      amount: num('dealAmount'), deposit: num('deposit'), rent: num('rent')
    };
  }

  function renderBroker() {
    var r = computeBrokerFee(readBrokerState());
    function set(id, v) { if ($(id)) $(id).textContent = v; }
    if (!r.has) {
      set('bResAmount', '—');
      if ($('bResBadge')) { $('bResBadge').style.display = 'none'; $('bResBadge').textContent = ''; }
      if ($('bResBadge2')) { $('bResBadge2').style.display = 'none'; $('bResBadge2').textContent = ''; }
      if ($('bResSub')) $('bResSub').textContent = '거래 유형과 금액을 입력하면 법정 중개보수 상한액(부가세 별도·포함)을 바로 계산합니다.';
      if ($('bResBox')) { $('bResBox').style.display = 'none'; $('bResBox').innerHTML = ''; }
      ['bStatDeal', 'bStatRate', 'bStatRawFee', 'bStatCap', 'bStatFee', 'bStatVat', 'bStatFeeVat', 'bStatBoth'].forEach(function (id) { set(id, '—'); });
      if ($('bWarnings')) $('bWarnings').innerHTML = '';
      if ($('bBreakdownBody')) $('bBreakdownBody').innerHTML = '';
      if ($('rateTableBody')) $('rateTableBody').innerHTML = '<tr><td colspan="4">거래금액을 입력하면 적용 요율표의 현재 구간이 강조됩니다.</td></tr>';
      if ($('rateNote')) $('rateNote').textContent = '';
      return;
    }

    set('bResAmount', fmtWon(r.fee));
    var b1 = $('bResBadge'), b2 = $('bResBadge2');
    if (b1) {
      b1.style.display = '';
      if (r.capped) { b1.className = 'res-badge floor'; b1.textContent = '한도액 ' + fmtWon(r.cap) + ' 적용'; }
      else { b1.className = 'res-badge cap'; b1.textContent = '적용 상한요율 ' + r.rateLabel + (r.cap > 0 ? ' · 한도액 ' + fmtWon(r.cap) + ' 이내' : ' · 한도액 없음'); }
    }
    if (b2) {
      b2.style.display = '';
      b2.className = 'res-badge mid';
      b2.textContent = '부가세 10% 포함 ' + fmtWon(r.feeVat) + ' · 양측 각각 상한';
    }
    if ($('bResSub')) {
      $('bResSub').textContent = '거래금액 ' + fmtWon(r.dealWon) + ' × 상한요율 ' + r.rateLabel + ' = ' + fmtWon(r.rawFee)
        + (r.capped ? ' → 한도액 적용 ' + fmtWon(r.fee) : '') + ' (부가세 별도)';
    }
    if ($('bResBox')) {
      $('bResBox').style.display = 'block';
      $('bResBox').innerHTML = '<b>법정 상한 ' + fmtWon(r.fee) + ' (부가세 별도) · 부가세 포함 ' + fmtWon(r.feeVat) + '</b> — 매도·매수(임대·임차)인 각각 이 금액까지, 양측 합계 참고 ' + fmtWon(r.bothFee) + '(부가세 별도)';
    }

    set('bStatDeal', fmtWon(r.dealWon));
    set('bStatRate', r.rateLabel + ' — ' + r.bandLabel);
    set('bStatRawFee', fmtWon(r.rawFee));
    set('bStatCap', r.cap > 0 ? fmtWon(r.cap) + (r.capped ? ' (적용)' : ' (이내)') : '한도액 없음');
    set('bStatFee', fmtWon(r.fee));
    set('bStatVat', fmtWon(r.vat));
    set('bStatFeeVat', fmtWon(r.feeVat));
    set('bStatBoth', fmtWon(r.bothFee));

    if ($('bWarnings')) {
      var w = '';
      for (var wi = 0; wi < r.warnings.length; wi++) w += '<p>' + esc(r.warnings[wi]) + '</p>';
      $('bWarnings').innerHTML = w;
    }

    if ($('bBreakdownBody')) {
      var h = '';
      if (r.type === 'monthly') {
        h += row('보증금', fmtWon(r.depositWon), '', '');
        h += row('월차임', fmtWon(r.rentWon), '', '');
        h += row('환산보증금 (보증금 + 월세×100)', fmtWon(r.raw100), '', '');
        h += row('적용 거래금액', fmtWon(r.dealWon) + (r.special70 ? ' <span style="color:#6b7280;font-weight:500">(5,000만 원 미만 → 월세×70 적용)</span>' : ''), '', '');
      } else {
        h += row('거래금액', fmtWon(r.dealWon), '', '');
      }
      h += row('적용 상한요율', r.rateLabel + ' <span style="color:#6b7280;font-weight:500">(' + esc(r.bandLabel) + ')</span>', '', '');
      h += row('상한요율 계산액 (거래금액 × 상한요율)', fmtWon(r.rawFee), '', '');
      h += row('한도액', r.cap > 0 ? fmtWon(r.cap) : '한도액 없음', '', '');
      h += row('법정 중개보수 상한액 (부가세 별도)', '<strong>' + fmtWon(r.fee) + '</strong>', 'total-row', '');
      h += row('부가세 10% (일반과세자)', fmtWon(r.vat), '', '');
      h += row('부가세 포함 상한액', fmtWon(r.feeVat), '', '');
      h += row('양측(매도·매수 각각) 합계 참고 — 부가세 별도', fmtWon(r.bothFee), '', '');
      $('bBreakdownBody').innerHTML = h;
    }

    if ($('rateTableBody')) {
      var th = '';
      for (var i = 0; i < r.rateRows.length; i++) {
        var b = r.rateRows[i];
        th += '<tr' + (b.current ? ' class="current"' : '') + '>'
          + '<td>' + esc(b.group) + '</td>'
          + '<td>' + esc(b.label) + '</td>'
          + '<td>' + esc(b.rateLabel) + '</td>'
          + '<td>' + esc(b.capLabel) + '</td></tr>';
      }
      $('rateTableBody').innerHTML = th;
      if ($('rateNote')) {
        $('rateNote').textContent = '현재 거래금액 ' + fmtWon(r.dealWon) + ' 기준 — 현재 구간을 강조했습니다. 상한요율·한도액은 공인중개사법 시행규칙 별표 1(주택)·별표 2(오피스텔) 기준이며, 시·도 조례와 협의에 따라 이보다 낮게 정해질 수 있습니다.';
      }
    }
  }

  function applyBroker(v) {
    bstate.type = v.type === 'monthly' ? 'monthly' : (v.type === 'lease' ? 'lease' : 'sale');
    bstate.property = v.property === 'officetel' ? 'officetel' : (v.property === 'other' ? 'other' : 'house');
    setVal('dealAmount', v.amount);
    setVal('deposit', v.deposit);
    setVal('rent', v.rent);
    syncBrokerButtons();
    renderBroker();
  }

  function activateTab(tab) {
    var isAcq = tab !== 'broker';
    document.querySelectorAll('.tool-tab').forEach(function (b) {
      var on = (b.getAttribute('data-tab') === 'acq') === isAcq;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var pa = $('panelAcq'), pb = $('panelBroker');
    if (pa) pa.hidden = !isAcq;
    if (pb) pb.hidden = isAcq;
  }

  function init() {
    var form = $('acqForm');
    if (form) {
      form.addEventListener('input', function () { renderAcq(); });
      form.addEventListener('change', function () { renderAcq(); });
      form.addEventListener('submit', function (e) { e.preventDefault(); renderAcq(); });
    }
    var bform = $('brokerForm');
    if (bform) {
      bform.addEventListener('input', function () { renderBroker(); });
      bform.addEventListener('change', function () { renderBroker(); });
      bform.addEventListener('submit', function (e) { e.preventDefault(); renderBroker(); });
    }
    document.querySelectorAll('.tool-tab').forEach(function (b) {
      b.addEventListener('click', function () { activateTab(b.getAttribute('data-tab')); });
    });
    document.querySelectorAll('.area-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.area = b.getAttribute('data-area') === 'over85' ? 'over85' : 'under85'; syncAcqButtons(); renderAcq(); });
    });
    document.querySelectorAll('.year-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.year = parseInt(b.getAttribute('data-year'), 10) === 2027 ? 2027 : 2026;
        if (state.year === 2026) state.youth = false;
        syncAcqButtons(); renderAcq();
      });
    });
    document.querySelectorAll('.homes-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var h = parseInt(b.getAttribute('data-homes'), 10);
        state.homes = h >= 3 ? 3 : (h === 2 ? 2 : (h === 1 ? 1 : 0));
        if (state.homes !== 1) state.temporary = false;
        syncAcqButtons(); renderAcq();
      });
    });
    document.querySelectorAll('.region-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.region = b.getAttribute('data-region') === 'adj' ? 'adj' : 'non';
        syncAcqButtons(); renderAcq();
      });
    });
    document.querySelectorAll('.ttype-btn').forEach(function (b) {
      b.addEventListener('click', function () { bstate.type = b.getAttribute('data-type'); syncBrokerButtons(); renderBroker(); });
    });
    document.querySelectorAll('.ptype-btn').forEach(function (b) {
      b.addEventListener('click', function () { bstate.property = b.getAttribute('data-property'); syncBrokerButtons(); renderBroker(); });
    });
    if ($('tempChk')) $('tempChk').addEventListener('change', function () { state.temporary = !!$('tempChk').checked; renderAcq(); });
    if ($('firstChk')) $('firstChk').addEventListener('change', function () {
      state.firstTime = !!$('firstChk').checked;
      if (!state.firstTime) { state.small = false; state.youth = false; }
      syncAcqButtons(); renderAcq();
    });
    if ($('smallChk')) $('smallChk').addEventListener('change', function () { state.small = !!$('smallChk').checked; renderAcq(); });
    if ($('youthChk')) $('youthChk').addEventListener('change', function () { state.youth = !!$('youthChk').checked; renderAcq(); });

    // 빠른 선택 버튼: data-target(입력 id) + data-val
    document.querySelectorAll('.preset-btn[data-target]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = $(b.getAttribute('data-target'));
        if (t) t.value = b.getAttribute('data-val');
        var target = b.getAttribute('data-target');
        if (target === 'dealAmount' || target === 'deposit' || target === 'rent') renderBroker();
        else renderAcq();
      });
    });

    if ($('acqExampleBtn')) $('acqExampleBtn').addEventListener('click', function () { applyAcq(ACQ_EXAMPLE); });
    if ($('acqResetBtn')) $('acqResetBtn').addEventListener('click', function () { applyAcq(ACQ_RESET); });
    if ($('brokerExampleBtn')) $('brokerExampleBtn').addEventListener('click', function () { applyBroker(BROKER_EXAMPLE); });
    if ($('brokerResetBtn')) $('brokerResetBtn').addEventListener('click', function () { applyBroker(BROKER_RESET); });

    syncAcqButtons();
    syncBrokerButtons();
    activateTab('acq');
    renderAcq();
    renderBroker();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeAcqTax: computeAcqTax,
      computeBrokerFee: computeBrokerFee,
      coreAcq: coreAcq,
      bracketUnits: bracketUnits,
      floor10Mul: floor10Mul,
      fmtRatePct: fmtRatePct,
      HOUSE_SALE_BANDS: HOUSE_SALE_BANDS,
      HOUSE_LEASE_BANDS: HOUSE_LEASE_BANDS,
      HOLD_ROWS: HOLD_ROWS,
      PRICE_ROWS: PRICE_ROWS,
      LIMIT_FIRST_TIME: LIMIT_FIRST_TIME,
      LIMIT_FIRST_TIME_SMALL: LIMIT_FIRST_TIME_SMALL,
      FIRST_TIME_PRICE_CAP: FIRST_TIME_PRICE_CAP
    };
  }
})();
