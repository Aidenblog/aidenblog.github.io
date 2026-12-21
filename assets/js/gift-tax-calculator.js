/* 2026~2027 증여세 & 혼인·출산 공제 계산기 (한국어 웹앱, 브라우저 전용)
 * 공식 기준 (2026-12-21, 상속세 및 증여세법·시행령·국세청 안내):
 *  - 증여재산공제(제53조, 증여 전 10년 누계 한도): 배우자 6억 원 / 직계존속→성년 자녀 5,000만 원,
 *    직계존속→미성년 자녀 2,000만 원 / 직계비속 5,000만 원 / 기타 친족(4촌 이내 혈족·3촌 이내 인척) 1,000만 원 / 타인 0원
 *      ※ 기타 친족 범위는 2025.3.14. 시행 법률 제20777호로 종전 6촌 이내 혈족·4촌 이내 인척에서 축소됨
 *  - 혼인·출산 증여재산공제(제53조의2, 2024.1.1. 이후 증여분): 직계존속으로부터 혼인신고일 전후 2년 이내
 *    또는 자녀 출생일·입양신고일부터 2년 이내 증여 시 기본 공제와 별도로 혼인·출산 통합 1억 원 한도
 *  - 과세표준 = (이번 증여재산가액 + 10년 내 동일인 사전증여 가산액 [1,000만 원 이상]) − 증여재산공제
 *      ※ 동일인은 증여자가 직계존속인 경우 그 배우자 포함(제47조 제2항)
 *      ※ 공제는 시기가 다른 증여의 최초 증여부터 순차 적용(시행령 제46조 제1항)
 *  - 과세최저한(제55조 제2항): 과세표준 50만 원 미만이면 증여세 미부과
 *  - 세율(제56조·제26조): 1억 이하 10% / 1억 초과~5억 이하 20%(누진공제 1,000만) /
 *    5억 초과~10억 이하 30%(6,000만) / 10억 초과~30억 이하 40%(1억 6,000만) / 30억 초과 50%(4억 6,000만)
 *  - 세대생략 할증(제57조·시행령 제46조의3): 수증자가 증여자의 자녀가 아닌 직계비속(성년 손자녀 등) 30%,
 *    미성년자이고 증여재산가액(10년 합산 포함) 20억 원 초과 시 40%. 할증 = 산출세액 × 30/40% − 종전 할증과세액
 *  - 납부세액공제(제58조): min(종전 증여 산출세액, 이번 산출세액 × 종전 증여 과세표준 ÷ 합산 과세표준)
 *  - 신고세액공제(제69조 제2항): 기한 내 신고 시 (산출세액 + 세대생략 할증 − 납부세액공제) × 3%
 *  - 신고기한(제68조): 증여일이 속하는 달의 말일부터 3개월 이내(공휴일·토요일이면 다음 날)
 *  - 실제 세액은 재산 평가·채무 인수·감정평가수수료·비과세·신고 이력에 따라 달라질 수 있는 참고용 추정치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  var DEDUCTION = {
    spouse: 600000000,     // 배우자 6억 원
    asc_adult: 50000000,   // 직계존속 -> 성년 자녀 5,000만 원
    asc_minor: 20000000,   // 직계존속 -> 미성년 자녀 2,000만 원
    desc: 50000000,        // 직계비속 5,000만 원
    kin: 10000000,         // 기타 친족(4촌 이내 혈족·3촌 이내 인척) 1,000만 원
    other: 0               // 타인 0원
  };
  var REL_LABEL = {
    spouse: '배우자',
    asc_adult: '직계존속 → 성년 자녀',
    asc_minor: '직계존속 → 미성년 자녀',
    desc: '직계비속 → 부모',
    kin: '기타 친족(4촌 이내 혈족·3촌 이내 인척)',
    other: '타인'
  };
  var MARRIAGE_DEDUCTION = 100000000; // 혼인·출산 통합 한도 1억 원
  var AGG_MIN = 10000000;             // 10년 내 사전증여 합산 기준 1,000만 원
  var MIN_TAXABLE = 500000;           // 과세최저한 50만 원
  var GEN_SKIP_LIMIT = 2000000000;    // 세대생략 40% 기준 20억 원
  var FILING_CREDIT_PCT = 3;          // 기한 내 신고세액공제 3%

  var BRACKETS = [
    { max: 100000000, rate: 10, prog: 0, label: '1억 원 이하', rateText: '10%', progText: '없음' },
    { max: 500000000, rate: 20, prog: 10000000, label: '1억 초과~5억 이하', rateText: '20%', progText: '1,000만 원' },
    { max: 1000000000, rate: 30, prog: 60000000, label: '5억 초과~10억 이하', rateText: '30%', progText: '6,000만 원' },
    { max: 3000000000, rate: 40, prog: 160000000, label: '10억 초과~30억 이하', rateText: '40%', progText: '1억 6,000만 원' },
    { max: Infinity, rate: 50, prog: 460000000, label: '30억 초과', rateText: '50%', progText: '4억 6,000만 원' }
  ];

  var SCENARIO_AMOUNTS = [
    50000000, 100000000, 300000000, 500000000, 1000000000, 2000000000
  ]; // 5,000만 · 1억 · 3억 · 5억 · 10억 · 20억

  // ---------- 유틸 ----------
  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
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

  function isAsc(rel) {
    return rel === 'asc_adult' || rel === 'asc_minor';
  }

  function bracketFor(taxable) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxable <= BRACKETS[i].max) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  // 증여세 산출세액(제56조): 과세표준 50만 원 미만은 미부과(제55조 제2항), 원 미만 절사
  function rawTax(taxable) {
    if (!(taxable >= MIN_TAXABLE)) return 0;
    var b = bracketFor(taxable);
    return Math.max(0, Math.floor(taxable * b.rate / 100) - b.prog);
  }

  // ---------- 핵심 계산 ----------
  // o: { relation, giftWon, priorWon, useMarriage, generationSkip, voluntaryFile, noDeduction }
  function core(o) {
    o = o || {};
    var rel = Object.prototype.hasOwnProperty.call(DEDUCTION, o.relation) ? o.relation : 'asc_adult';
    var gift = Math.max(0, Math.round(Number(o.giftWon) || 0));
    var priorRaw = Math.max(0, Math.round(Number(o.priorWon) || 0));
    var asc = isAsc(rel);
    var noDed = !!o.noDeduction;
    var marriageApplied = !!o.useMarriage && asc && !noDed;
    var genSkipApplied = !!o.generationSkip && asc;
    var voluntary = !!o.voluntaryFile;
    var has = gift > 0;

    // 10년 내 동일인 사전증여 합산(1,000만 원 이상)
    var prior = priorRaw >= AGG_MIN ? priorRaw : 0;
    var total = gift + prior;

    // 증여재산공제 (기본 + 혼인·출산)
    var baseLimit = noDed ? 0 : DEDUCTION[rel];
    var marriageLimit = marriageApplied ? MARRIAGE_DEDUCTION : 0;
    var deductionLimit = baseLimit + marriageLimit;
    var deduction = Math.min(deductionLimit, total);
    // 표시용 구분: 과세가액에서 기본 공제를 먼저 채우고 남는 부분을 혼인·출산 공제로 배분
    var deductionBasic = Math.min(baseLimit, total);
    var deductionMarriage = Math.max(0, deduction - deductionBasic);

    var taxable = Math.max(0, total - deduction);
    var belowMin = has && taxable > 0 && taxable < MIN_TAXABLE;
    var bracket = bracketFor(taxable);
    var taxBeforeSurcharge = has ? rawTax(taxable) : 0;

    // 종전(사전) 증여분 과세표준·산출세액 — 공제는 최초 증여부터 순차 적용(시행령 제46조 제1항)
    var priorTaxable = prior > 0 ? Math.max(0, prior - deductionLimit) : 0;
    var priorTaxBeforeSurcharge = prior > 0 ? rawTax(priorTaxable) : 0;

    // 납부세액공제(제58조): min(종전 산출세액, 이번 산출세액 × 종전 과세표준 ÷ 합산 과세표준)
    var priorCreditCap = 0;
    if (prior > 0 && taxable > 0 && taxBeforeSurcharge > 0) {
      priorCreditCap = Math.floor(taxBeforeSurcharge * priorTaxable / taxable);
    }
    var priorPaidCredit = Math.min(priorTaxBeforeSurcharge, priorCreditCap);

    // 세대생략 할증(제57조·시행령 제46조의3): 20억 원 기준은 10년 합산 증여재산가액
    var genSkipRate = 0;
    var priorGenSkipRate = 0;
    var totalSurcharge = 0;
    var priorSurcharge = 0;
    var surcharge = 0;
    if (genSkipApplied && taxBeforeSurcharge > 0) {
      genSkipRate = (rel === 'asc_minor' && total > GEN_SKIP_LIMIT) ? 40 : 30;
      totalSurcharge = Math.floor(taxBeforeSurcharge * genSkipRate / 100);
      if (priorTaxBeforeSurcharge > 0) {
        priorGenSkipRate = (rel === 'asc_minor' && prior > GEN_SKIP_LIMIT) ? 40 : 30;
        priorSurcharge = Math.floor(priorTaxBeforeSurcharge * priorGenSkipRate / 100);
      }
      surcharge = Math.max(0, totalSurcharge - priorSurcharge);
    }

    var taxWithSurcharge = taxBeforeSurcharge + surcharge;
    var taxAfterPriorCredit = Math.max(0, taxWithSurcharge - priorPaidCredit);
    var voluntaryCredit = (voluntary && has) ? Math.floor(taxAfterPriorCredit * FILING_CREDIT_PCT / 100) : 0;
    var finalTax = has ? Math.max(0, taxAfterPriorCredit - voluntaryCredit) : 0;
    var netReceived = has ? gift - finalTax : 0;
    var effectiveRate = has ? (finalTax * 100 / gift) : 0;

    return {
      relation: rel,
      relationLabel: REL_LABEL[rel],
      isAscendant: asc,
      has: has,
      gift: gift,
      priorRaw: priorRaw,
      prior: prior,
      total: total,
      noDeduction: noDed,
      marriageApplied: marriageApplied,
      baseLimit: baseLimit,
      marriageLimit: marriageLimit,
      deductionLimit: deductionLimit,
      deduction: deduction,
      deductionBasic: deductionBasic,
      deductionMarriage: deductionMarriage,
      taxable: taxable,
      belowMin: belowMin,
      bracketLabel: bracket.label,
      bracketRate: bracket.rate,
      bracketRateText: bracket.rateText,
      bracketProg: bracket.prog,
      bracketProgText: bracket.progText,
      taxBeforeSurcharge: taxBeforeSurcharge,
      priorTaxable: priorTaxable,
      priorTaxBeforeSurcharge: priorTaxBeforeSurcharge,
      priorCreditCap: priorCreditCap,
      priorPaidCredit: priorPaidCredit,
      generationSkipApplied: genSkipApplied,
      genSkipRate: genSkipRate,
      priorGenSkipRate: priorGenSkipRate,
      totalSurcharge: totalSurcharge,
      priorSurcharge: priorSurcharge,
      surcharge: surcharge,
      taxWithSurcharge: taxWithSurcharge,
      taxAfterPriorCredit: taxAfterPriorCredit,
      voluntaryFile: voluntary,
      voluntaryCredit: voluntaryCredit,
      finalTax: finalTax,
      netReceived: netReceived,
      effectiveRate: effectiveRate
    };
  }

  function compute(st) {
    st = st || {};
    var r = core(st);
    var noDed = core({
      relation: st.relation,
      giftWon: st.giftWon,
      priorWon: st.priorWon,
      useMarriage: st.useMarriage,
      generationSkip: st.generationSkip,
      voluntaryFile: st.voluntaryFile,
      noDeduction: true
    });
    r.noDedTaxWithSurcharge = noDed.taxWithSurcharge;
    r.noDedVoluntaryCredit = noDed.voluntaryCredit;
    r.noDedFinalTax = noDed.finalTax;
    r.noDedEffectiveRate = noDed.effectiveRate;
    r.savedByDeduction = Math.max(0, noDed.finalTax - r.finalTax);

    // 경고·안내
    var warnings = [];
    var codes = [];
    function warn(code, text) {
      codes.push(code);
      warnings.push(text);
    }

    if (r.has) {
      if (r.priorRaw > 0 && r.priorRaw < AGG_MIN) {
        warn('prior_under_1000', '10년 내 동일인 사전증여 합계가 1,000만 원 미만이면 합산하지 않습니다(상증세법 제47조 제2항). 이번 증여만으로 계산했습니다.');
      }
      if (r.prior > 0) {
        warn('prior_applied', '10년 내 동일인 사전증여 ' + fmtWon(r.prior) + '을 합산했습니다. 종전 산출세액 ' + fmtWon(r.priorTaxBeforeSurcharge) + ' 중 ' + fmtWon(r.priorPaidCredit) + '을 기납부세액으로 공제했습니다. 종전 증여에는 같은 공제가 먼저 적용된 것으로 보았으며(시행령 제46조 제1항), 실제 낸 세액이 다르면 결과가 달라집니다.');
      }
      if (r.belowMin) {
        warn('below_min', '과세표준이 50만 원 미만이라 증여세를 부과하지 않습니다(상증세법 제55조 제2항).');
      } else if (r.taxable === 0) {
        warn('within_deduction', '증여재산공제 한도 이내여서 낼 증여세가 없습니다. 다만 이 증여로 10년 합산 공제 한도를 쓰게 되므로 다음 증여 때 공제 여력이 줄어듭니다(낼 세액이 없으면 신고·납부 의무는 없습니다).');
      }
      if (r.generationSkipApplied) {
        if (r.genSkipRate === 40) {
          warn('gen_skip_40', '미성년 수증자이고 합산 증여재산가액(' + fmtWon(r.total) + ')이 20억 원을 초과해 세대생략 할증 40%가 적용됩니다(상증세법 제57조).');
        } else {
          warn('gen_skip_30', '세대생략 증여는 조부모→손자녀처럼 증여자가 수증자의 부모가 아닌 직계존속일 때 산출세액의 30%를 가산합니다. 증여자의 최근친 직계비속이 사망해 그 자녀가 증여받은 경우 등은 할증 대상이 아닙니다.');
        }
      }
      if (r.priorRaw > 0 && r.prior > 0) {
        // 이미 prior_applied 안내에 포함
      }
    }

    // 금액 구간별 비교표 (사전증여 없이 이번 증여만 기준)
    var scenarios = [];
    if (r.has) {
      for (var i = 0; i < SCENARIO_AMOUNTS.length; i++) {
        var amt = SCENARIO_AMOUNTS[i];
        var s = core({
          relation: r.relation,
          giftWon: amt,
          priorWon: 0,
          useMarriage: r.marriageApplied,
          generationSkip: r.generationSkipApplied,
          voluntaryFile: r.voluntaryFile
        });
        scenarios.push({
          amount: amt,
          deduction: s.deduction,
          taxable: s.taxable,
          taxWithSurcharge: s.taxWithSurcharge,
          finalTax: s.finalTax,
          netReceived: s.netReceived,
          effectiveRate: s.effectiveRate,
          active: (r.prior === 0 && r.gift === amt)
        });
      }
    }

    r.scenarios = scenarios;
    r.warnings = warnings;
    r.warningCodes = codes;
    return r;
  }

  // ---------- 상태 ----------
  function readState() {
    return {
      relation: $('relation') ? $('relation').value : 'asc_adult',
      giftWon: num('giftAmount') * W,
      priorWon: num('priorAmount') * W,
      useMarriage: !!($('useMarriage') && $('useMarriage').checked),
      generationSkip: !!($('generationSkip') && $('generationSkip').checked),
      voluntaryFile: !!($('voluntaryFile') && $('voluntaryFile').checked)
    };
  }

  function applyRelationUI() {
    var rel = $('relation') ? $('relation').value : 'asc_adult';
    var asc = isAsc(rel);
    ['useMarriage', 'generationSkip'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      var label = el.closest ? el.closest('.check-row') : null;
      if (!asc) {
        el.checked = false;
        el.disabled = true;
        if (label) label.classList.add('is-disabled');
      } else {
        el.disabled = false;
        if (label) label.classList.remove('is-disabled');
      }
    });
    var hint = $('relationHint');
    if (hint) {
      var limit = DEDUCTION[rel] || 0;
      var txt = '<strong>' + esc(REL_LABEL[rel]) + ' → 증여재산공제 ' + esc(fmtMan(limit)) + '</strong> (증여 전 10년 합계 한도). ';
      if (rel === 'asc_adult') txt += '성년 자녀가 부모·조부모에게 받을 때이며, 혼인·출산 공제 1억 원과 세대생략 할증을 함께 적용할 수 있습니다.';
      else if (rel === 'asc_minor') txt += '미성년 자녀가 부모·조부모에게 받을 때이며, 혼인·출산 공제 1억 원과 세대생략 할증을 함께 적용할 수 있습니다.';
      else if (rel === 'spouse') txt += '혼인신고를 마친 법률상 배우자만 해당합니다(사실혼 제외). 혼인·출산 공제와 세대생략 할증은 적용되지 않습니다.';
      else if (rel === 'desc') txt += '자녀·손자녀가 부모·조부모에게 증여할 때이며, 혼인·출산 공제와 세대생략 할증은 적용되지 않습니다.';
      else if (rel === 'kin') txt += '부모·자녀·배우자를 뺀 4촌 이내 혈족·3촌 이내 인척(사위·며느리, 형제자매, 시부모·장인장모 등)입니다. 2025.3.14.부터 6촌 혈족·4촌 인척에서 축소되었습니다.';
      else txt += '친족이 아닌 사람에게 받는 경우는 공제가 없습니다.';
      hint.innerHTML = txt;
    }
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls, valueCls) {
    var plain = String(value).replace(/<[^>]+>/g, '');
    var longVal = plain.length > 14;
    var style = longVal ? ' style="white-space:normal;font-weight:600;line-height:1.45"' : '';
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '"' + style + '>' + value + '</td></tr>';
  }

  function render() {
    applyRelationUI();
    var st = readState();
    var r = compute(st);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');
    var badge2 = $('resBadge2');
    var box = $('refundBox');

    if (!r.has) {
      mainAmount.textContent = '—';
      mainSub.textContent = '관계와 증여 금액(만원)을 입력하면 최종 납부할 증여세와 세후 실수령액을 바로 계산합니다.';
      if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
      if (badge2) { badge2.style.display = 'none'; badge2.textContent = ''; }
      if (box) box.style.display = 'none';
      $('statDeduction').textContent = '—';
      $('statTaxable').textContent = '—';
      $('statRate').textContent = '—';
      $('statTax').textContent = '—';
      $('statSurcharge').textContent = '—';
      $('statPriorCredit').textContent = '—';
      $('statCredit').textContent = '—';
      $('statNet').textContent = '—';
      $('statEffective').textContent = '—';
    } else {
      mainAmount.textContent = fmtWon(r.finalTax);

      if (badge) {
        badge.style.display = 'inline-block';
        if (r.belowMin) {
          badge.className = 'res-badge floor';
          badge.textContent = '과세표준 50만 원 미만 — 증여세 미부과';
        } else if (r.taxable === 0) {
          badge.className = 'res-badge cap';
          badge.textContent = '증여재산공제 한도 이내 — 낼 증여세 0원';
        } else {
          badge.className = 'res-badge mid';
          badge.textContent = r.bracketLabel + ' · ' + r.bracketRateText + ' (누진공제 ' + r.bracketProgText + ')';
        }
      }
      if (badge2) {
        if (r.generationSkipApplied && r.genSkipRate > 0) {
          badge2.style.display = 'inline-block';
          badge2.className = 'res-badge floor';
          badge2.textContent = '세대생략 할증 ' + r.genSkipRate + '% (+' + fmtWon(r.surcharge) + ')';
        } else {
          badge2.style.display = 'none';
          badge2.textContent = '';
        }
      }

      var subParts = [];
      subParts.push('증여재산공제 ' + fmtWon(r.deduction) + ' 적용');
      subParts.push('과세표준 ' + fmtWon(r.taxable));
      subParts.push('산출세액 ' + fmtWon(r.taxWithSurcharge) + (r.generationSkipApplied ? ' (할증 포함)' : ''));
      if (r.priorPaidCredit > 0) subParts.push('기납부세액 공제 −' + fmtWon(r.priorPaidCredit));
      if (r.voluntaryCredit > 0) subParts.push('자진신고 세액공제 −' + fmtWon(r.voluntaryCredit));
      mainSub.textContent = subParts.join(' · ');

      $('statDeduction').textContent = fmtWon(r.deduction);
      $('statTaxable').textContent = fmtWon(r.taxable);
      $('statRate').textContent = (r.taxable === 0 || r.belowMin) ? '—' : (r.bracketRateText + ' 구간');
      $('statTax').textContent = fmtWon(r.taxWithSurcharge);
      $('statSurcharge').textContent = fmtWon(r.surcharge);
      $('statPriorCredit').textContent = fmtWon(r.priorPaidCredit);
      $('statCredit').textContent = fmtWon(r.voluntaryCredit);
      $('statNet').textContent = fmtWon(r.netReceived);
      $('statEffective').textContent = fmtPct(r.effectiveRate);

      if (box) {
        box.style.display = 'block';
        var lines = [];
        lines.push('세후 실수령 증여액 <strong>' + fmtWon(r.netReceived) + '</strong> — 이번 증여 ' + fmtWon(r.gift) + ' − 증여세 ' + fmtWon(r.finalTax));
        lines.push('실효세율 <strong>' + fmtPct(r.effectiveRate) + '</strong> (최종 납부세액 ÷ 이번 증여액)' +
          (r.prior > 0 ? ' · 합산 증여재산가액 ' + fmtWon(r.total) : ''));
        box.innerHTML = lines.join('<br>');
      }
    }

    // ---------- 상세 내역 ----------
    var h = '';
    if (!r.has) {
      h += '<tr><td>관계·증여 금액을 입력하면 단계별 증여세 계산 내역이 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    } else {
      h += '<tr class="section-row"><td colspan="2">1. 증여재산가액과 공제</td></tr>';
      h += row('증여자와의 관계', r.relationLabel);
      h += row('이번 증여재산가액', fmtWon(r.gift));
      if (r.prior > 0) {
        h += row('10년 내 동일인 사전증여 가산액', fmtWon(r.prior) + ' (합산 기준 1,000만 원 이상)');
      } else if (r.priorRaw > 0) {
        h += row('10년 내 동일인 사전증여', fmtWon(r.priorRaw) + ' — 1,000만 원 미만이라 합산하지 않음', '', 'zero');
      }
      h += row('증여세 과세가액 (합산)', fmtWon(r.total), 'total');
      h += row('증여재산공제 한도 (10년 합계)', fmtMan(r.baseLimit) + (r.marriageApplied ? ' + 혼인·출산 ' + fmtMan(MARRIAGE_DEDUCTION) : ''));
      h += row('적용된 증여재산공제 합계', fmtWon(r.deduction) + (r.deduction < r.deductionLimit ? ' (한도 ' + fmtWon(r.deductionLimit) + ' 중 과세가액 한도 적용)' : ''));
      if (r.marriageApplied) {
        h += row('— 기본 증여재산공제', fmtWon(r.deductionBasic));
        h += row('— 혼인·출산 증여재산공제', fmtWon(r.deductionMarriage) + ' (혼인·출산 통합 1억 원 한도)', '', '');
      }
      h += row('증여세 과세표준', fmtWon(r.taxable), 'total');

      h += '<tr class="section-row"><td colspan="2">2. 산출세액과 세대생략 할증</td></tr>';
      h += row('적용 세율 구간', r.bracketLabel + ' · ' + r.bracketRateText + (r.bracketProg > 0 ? ' (누진공제 ' + r.bracketProgText + ')' : ' (누진공제 없음)'));
      if (r.belowMin) {
        h += row('산출세액', '0원 — 과세표준 50만 원 미만(과세최저한)으로 미부과');
      } else {
        h += row('산출세액', fmtWon(r.taxBeforeSurcharge) + (r.taxable > 0 ? ' (' + fmtWon(r.taxable) + ' × ' + r.bracketRateText + (r.bracketProg > 0 ? ' − ' + fmtWon(r.bracketProg) : '') + ')' : ''));
      }
      if (r.generationSkipApplied) {
        h += row('세대생략 할증률', r.genSkipRate + '%' + (r.genSkipRate === 40 ? ' — 미성년 · 합산 증여재산가액 20억 원 초과' : ' — 자녀가 아닌 직계비속'));
        h += row('세대생략 할증세액', fmtWon(r.surcharge) + (r.priorSurcharge > 0 ? ' (총 ' + fmtWon(r.totalSurcharge) + ' − 종전 할증 ' + fmtWon(r.priorSurcharge) + ')' : ''));
      }
      h += row('산출세액 (세대생략 할증 포함)', fmtWon(r.taxWithSurcharge), 'total');

      h += '<tr class="section-row"><td colspan="2">3. 세액공제와 최종 납부세액</td></tr>';
      if (r.prior > 0) {
        h += row('종전 증여 산출세액', fmtWon(r.priorTaxBeforeSurcharge) + ' (종전 과세표준 ' + fmtWon(r.priorTaxable) + ')');
        h += row('납부세액공제 한도', fmtWon(r.priorCreditCap) + ' (이번 산출세액 × 종전 과세표준 ÷ 합산 과세표준)');
        h += row('기납부세액 공제', r.priorPaidCredit > 0 ? '−' + fmtWon(r.priorPaidCredit) : '0원');
      }
      h += row('자진신고 세액공제 (3%)', r.voluntaryFile ? (r.voluntaryCredit > 0 ? '−' + fmtWon(r.voluntaryCredit) : '0원') : '미적용 (기한 내 신고 결정 전)');
      h += row('최종 납부할 증여세', fmtWon(r.finalTax), 'total');
      h += row('세후 실수령 증여액', fmtWon(r.netReceived) + ' (이번 증여 ' + fmtWon(r.gift) + ' − 증여세 ' + fmtWon(r.finalTax) + ')');
      h += row('실효세율', fmtPct(r.effectiveRate) + ' (최종 납부세액 ÷ 이번 증여액)');

      h += '<tr class="section-row"><td colspan="2">4. 공제 적용 전·후 비교</td></tr>';
      h += row('공제 미적용 시 납부세액', fmtWon(r.noDedFinalTax) + ' (과세표준 ' + fmtWon(r.total) + ')');
      h += row('공제 적용 시 납부세액', fmtWon(r.finalTax) + ' (과세표준 ' + fmtWon(r.taxable) + ')');
      h += row('증여재산공제로 줄어든 세금', fmtWon(r.savedByDeduction) + (r.savedByDeduction > 0 ? '' : ''), 'total');
    }
    $('breakdownBody').innerHTML = h;

    // 경고
    var w = '';
    for (var i = 0; i < r.warnings.length; i++) {
      w += '<p>' + esc(r.warnings[i]) + '</p>';
    }
    $('warnings').innerHTML = w;

    // 금액 구간별 비교표
    var sh = '';
    if (!r.has) {
      sh += '<tr><td colspan="6" style="text-align:center;color:var(--muted)">관계와 증여 금액을 입력하면 5,000만·1억·3억·5억·10억·20억 원 구간별 납부세액 비교표가 표시됩니다.</td></tr>';
    } else {
      for (var j = 0; j < r.scenarios.length; j++) {
        var sc = r.scenarios[j];
        sh += '<tr' + (sc.active ? ' class="current"' : '') + '>' +
          '<td>' + fmtMan(sc.amount) + '</td>' +
          '<td>' + fmtMan(sc.deduction) + '</td>' +
          '<td>' + (sc.taxable > 0 ? fmtMan(sc.taxable) : '0원') + '</td>' +
          '<td>' + fmtMan(sc.taxWithSurcharge) + '</td>' +
          '<td class="save">' + fmtMan(sc.finalTax) + '</td>' +
          '<td>' + fmtPct(sc.effectiveRate) + '</td>' +
          '</tr>';
      }
    }
    $('scenarioBody').innerHTML = sh;
    var noteEl = $('scenarioNote');
    if (noteEl) {
      noteEl.textContent = '사전증여 합산 없이 이번 증여만 받는다고 가정하고, 왼쪽에서 고른 관계·혼인·출산 공제·세대생략 할증·자진신고 3% 공제를 그대로 적용한 비교입니다. ' +
        (r.has && r.prior === 0 && !r.scenarios.some(function (x) { return x.active; }) ? '현재 입력한 증여 금액은 위 6개 구간에 없어 음영 표시가 없습니다. ' : '') +
        '음영 행은 현재 입력한 금액과 같은 행입니다.';
    }
  }

  // ---------- 예시 / 초기화 ----------
  // 예시: 부모 → 성년 자녀 2억 원 + 6년 전 동일인(부모) 사전증여 1억 원 → 합산 3억 원
  var EXAMPLE = {
    relation: 'asc_adult',
    giftAmount: 20000,
    priorAmount: 10000,
    useMarriage: false,
    generationSkip: false,
    voluntaryFile: true
  };

  function applyValues(v) {
    $('relation').value = v.relation;
    applyRelationUI();
    $('giftAmount').value = v.giftAmount;
    $('priorAmount').value = v.priorAmount === 0 ? '' : v.priorAmount;
    $('useMarriage').checked = !!v.useMarriage;
    $('generationSkip').checked = !!v.generationSkip;
    $('voluntaryFile').checked = !!v.voluntaryFile;
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    var relEl = $('relation');
    if (relEl) relEl.addEventListener('change', function () { applyRelationUI(); render(); });

    document.querySelectorAll('.gift-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('giftAmount').value = b.getAttribute('data-gift');
        render();
      });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      $('relation').value = 'asc_adult';
      applyRelationUI();
      $('giftAmount').value = '';
      $('priorAmount').value = '';
      $('useMarriage').checked = false;
      $('generationSkip').checked = false;
      $('voluntaryFile').checked = true;
      render();
    });

    applyRelationUI();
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
      DEDUCTION: DEDUCTION,
      MARRIAGE_DEDUCTION: MARRIAGE_DEDUCTION,
      SCENARIO_AMOUNTS: SCENARIO_AMOUNTS
    };
  }
})();
