/* 2026 귀속 연말정산 세액·소득공제 예상 환급 계산기 (한국어 웹앱)
 * 근거: 소득세법 제47조·제50조·제51조의3·제52조·제55조·제59조·제59조의2·제59조의3·제59조의4,
 *       조세특례제한법 제58조(고향사랑기부금)·제87조(주택청약)·제95조의2(월세)·제126조의2(신용카드 등)
 * 2026년 귀속(2027년 1~2월 연말정산) 기준의 간이 추정치입니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // ---------- 숫자/표시 도우미 ----------
  function num(id) {
    var el = $(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    if (!isFinite(v) || v < 0) v = 0;
    if (el.max && v > parseFloat(el.max)) v = parseFloat(el.max);
    return v;
  }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtMan(n) {
    n = Math.round(n || 0);
    if (n >= 100000000) return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억 원';
    if (n >= 1000000) return (n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 0 }) + '만 원';
    return n.toLocaleString('ko-KR') + '원';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- 세법 계산 함수 ----------
  function calcEarnedIncomeDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.7;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.4;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.max(0, Math.min(d, 20000000, gross));
  }

  function calcTax(taxBase) {
    if (taxBase <= 0) return 0;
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
        return Math.max(0, taxBase * brackets[i][1] - brackets[i][2]);
      }
    }
    return 0;
  }

  function calcWorkTaxCredit(tax, gross) {
    if (tax <= 0) return 0;
    var raw = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var limit;
    if (gross <= 33000000) limit = 740000;
    else if (gross <= 70000000) limit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    else if (gross <= 120000000) limit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    else limit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
    return Math.min(raw, limit);
  }

  function calcCardDeduction(st) {
    var gross = st.gross;
    var under70 = gross <= 70000000;
    // 총급여 7,000만 원 초과 시 문화체육 사용분은 별도 30% 구분 없이 일반 결제(신용카드 15%)로 계산
    var cardBucket = st.card + (under70 ? 0 : st.culture);
    var cashBucket = st.cash + (under70 ? st.culture : 0);
    var marketBucket = st.market;
    var total = cardBucket + cashBucket + marketBucket;
    var threshold = gross * 0.25;
    var empty = {
      deduction: 0, pre: 0, baseLimit: 0, extra: 0, threshold: threshold,
      total: total, overThreshold: 0, eligibleCulture: under70 ? st.culture : 0
    };
    if (gross <= 0 || total <= 0) return empty;
    if (total <= threshold) return empty;

    var excluded;
    if (threshold <= cardBucket) {
      excluded = threshold * 0.15;
    } else if (threshold <= cardBucket + cashBucket) {
      excluded = cardBucket * 0.15 + (threshold - cardBucket) * 0.30;
    } else {
      excluded = cardBucket * 0.15 + cashBucket * 0.30 + (threshold - cardBucket - cashBucket) * 0.40;
    }
    var pre = Math.max(0, cardBucket * 0.15 + cashBucket * 0.30 + marketBucket * 0.40 - excluded);

    var kids = st.children;
    var baseLimit;
    if (under70) baseLimit = kids >= 2 ? 4000000 : kids === 1 ? 3500000 : 3000000;
    else baseLimit = kids >= 2 ? 3000000 : kids === 1 ? 2750000 : 2500000;

    if (pre <= baseLimit) {
      return {
        deduction: pre, pre: pre, baseLimit: baseLimit, extra: 0, threshold: threshold,
        total: total, overThreshold: total - threshold, eligibleCulture: under70 ? st.culture : 0
      };
    }
    var extraCap = under70 ? 3000000 : 2000000;
    var extraEligible = under70
      ? st.market * 0.40 + st.culture * 0.30
      : st.market * 0.40;
    var extra = Math.max(0, Math.min(pre - baseLimit, extraEligible, extraCap));
    return {
      deduction: baseLimit + extra, pre: pre, baseLimit: baseLimit, extra: extra,
      threshold: threshold, total: total, overThreshold: total - threshold,
      eligibleCulture: under70 ? st.culture : 0
    };
  }

  function calcChildCredit(n) {
    if (n <= 0) return 0;
    if (n === 1) return 250000;
    if (n === 2) return 550000;
    return 550000 + (n - 2) * 400000;
  }

  function calcGohyangCredit(amount) {
    var x = Math.min(Math.max(0, amount), 20000000);
    var c = Math.min(x, 100000) * (100 / 110);
    if (x > 100000) c += Math.min(x - 100000, 100000) * 0.40;
    if (x > 200000) c += (x - 200000) * 0.15;
    return c;
  }

  function compute(st) {
    var gross = st.gross;
    if (gross <= 0) {
      return {
        gross: 0, earnedDed: 0, earnedIncome: 0, basicDed: 0, insuranceDed: 0,
        cheongyakDed: 0, card: { deduction: 0, pre: 0, baseLimit: 0, extra: 0, threshold: 0, total: 0, overThreshold: 0, eligibleCulture: 0 },
        incomeDedTotal: 0, taxBase: 0, tax: 0,
        workCredit: 0, pensionCredit: 0, rentCredit: 0, medCredit: 0, gohyangCredit: 0,
        childCredit: 0, standardCredit: 0, specialClaimed: 0,
        creditsIntended: 0, creditsApplied: 0, creditsWasted: 0,
        determinedTax: 0, localTax: 0, totalTax: 0, pensionEligible: 0,
        warnings: []
      };
    }

    var warnings = [];
    var earnedDed = calcEarnedIncomeDeduction(gross);
    var earnedIncome = gross - earnedDed;
    var basicDed = 1500000 * (1 + st.dependents);
    var insuranceDed = st.insurance;

    // 주택청약종합저축: 총급여 7,000만 원 이하 무주택 세대주, 연 300만 원의 40%
    var cheongyakDed = 0;
    if (st.cheongyak > 0) {
      if (gross <= 70000000) {
        cheongyakDed = Math.min(st.cheongyak, 3000000) * 0.40;
      } else {
        warnings.push('총급여 7,000만 원 초과로 주택청약종합저축 소득공제 대상에서 제외되었습니다.');
      }
    }

    var card = calcCardDeduction(st);
    if (st.culture > 0 && gross > 70000000) {
      warnings.push('총급여 7,000만 원 초과로 문화·체육 사용액은 문화체육 30% 공제 대신 일반 결제(신용카드 15% 기준)로 계산했습니다.');
    }
    if (st.card + st.cash + st.culture + st.market > 0 && card.deduction === 0) {
      warnings.push('카드·현금영수증 사용액이 총급여의 25%(' + fmtWon(gross * 0.25) + ') 이하라 신용카드 등 소득공제가 0원입니다.');
    }

    // 소득공제 종합한도 2,500만 원 (주택청약 + 신용카드 등)
    var combined = card.deduction + cheongyakDed;
    if (combined > 25000000) {
      var over = combined - 25000000;
      var cardCut = Math.min(card.deduction, over);
      card = Object.assign({}, card, { deduction: card.deduction - cardCut });
      if (over > cardCut) cheongyakDed = Math.max(0, cheongyakDed - (over - cardCut));
      warnings.push('소득공제 종합한도(2,500만 원)를 넘어 초과분이 조정되었습니다.');
    }

    var incomeDedTotal = basicDed + insuranceDed + cheongyakDed + card.deduction;
    var taxBase = Math.max(0, earnedIncome - incomeDedTotal);
    var tax = calcTax(taxBase);

    // ----- 세액공제 -----
    var workCredit = calcWorkTaxCredit(tax, gross);

    // 연금계좌: 연금저축 600만 + IRP 합산 900만
    var pensionEligible = Math.min(st.pension, 6000000) +
      Math.min(st.irp, Math.max(0, 9000000 - Math.min(st.pension, 6000000)));
    var pensionRate = gross <= 55000000 ? 0.15 : 0.12;
    var pensionCredit = pensionEligible * pensionRate;
    if (st.pension > 6000000 && st.irp <= 0) {
      warnings.push('연금저축 단독 납입은 연 600만 원까지만 세액공제됩니다. IRP를 함께 넣으면 합산 900만 원까지 공제됩니다.');
    }

    // 월세액: 총급여 8,000만 원 이하 무주택 세대주, 연 1,000만 원 한도, 17%/15%
    var rentCredit = 0;
    if (st.rentMonthly > 0) {
      if (!st.rentEligible) {
        warnings.push('월세 세액공제는 무주택 세대주 등 요건을 체크해야 반영됩니다.');
      } else if (gross > 80000000) {
        warnings.push('총급여 8,000만 원 초과로 월세 세액공제 대상에서 제외되었습니다.');
      } else {
        var annualRent = Math.min(st.rentMonthly * 12, 10000000);
        rentCredit = annualRent * (gross <= 55000000 ? 0.17 : 0.15);
      }
    }

    // 고향사랑기부금: 10만 원까지 100/110, 10만~20만 원 40%, 20만~2,000만 원 15%
    var gohyangCredit = calcGohyangCredit(st.gohyang);
    if (st.gohyang > 20000000) {
      warnings.push('고향사랑기부금 세액공제는 연 2,000만 원까지 적용됩니다.');
    }

    // 의료비: 총급여 3% 초과분, 15%, 일반 한도 700만 원
    var medCredit = 0;
    if (st.medical > 0) {
      var medExcess = Math.max(0, st.medical - gross * 0.03);
      if (medExcess <= 0) {
        warnings.push('의료비는 총급여의 3%(' + fmtWon(gross * 0.03) + ')를 넘는 금액부터 세액공제됩니다.');
      }
      medCredit = Math.min(medExcess, 7000000) * 0.15;
    }

    var childCredit = calcChildCredit(st.children);

    // 표준세액공제 13만 원: 특별세액공제(의료비·기부금 등)·월세 세액공제를 신청하지 않을 때
    var specialClaimed = rentCredit + medCredit;
    var standardCredit = 0;
    var rentApplied = rentCredit;
    var medApplied = medCredit;
    if (specialClaimed >= 130000) {
      standardCredit = 0;
    } else {
      rentApplied = 0;
      medApplied = 0;
      standardCredit = 130000;
      if (specialClaimed > 0) {
        warnings.push('의료비·월세 세액공제 합계가 표준세액공제(13만 원)보다 적어 표준세액공제를 적용했습니다.');
      }
    }

    var creditsIntended = workCredit + pensionCredit + rentApplied + medApplied + gohyangCredit + childCredit + standardCredit;
    var creditsApplied = Math.min(creditsIntended, tax);
    var creditsWasted = creditsIntended - creditsApplied;
    if (creditsWasted > 1) {
      warnings.push('세액공제 합계가 산출세액을 넘어 ' + fmtWon(creditsWasted) + '은 반영되지 않았습니다(결정세액 0원).');
    }

    var determinedTax = Math.max(0, tax - creditsApplied);
    var localTax = determinedTax * 0.10;
    var totalTax = determinedTax + localTax;

    return {
      gross: gross,
      earnedDed: earnedDed,
      earnedIncome: earnedIncome,
      basicDed: basicDed,
      insuranceDed: insuranceDed,
      cheongyakDed: cheongyakDed,
      card: card,
      incomeDedTotal: incomeDedTotal,
      taxBase: taxBase,
      tax: tax,
      workCredit: workCredit,
      pensionEligible: pensionEligible,
      pensionRate: pensionRate,
      pensionCredit: pensionCredit,
      rentCredit: rentApplied,
      medCredit: medApplied,
      gohyangCredit: gohyangCredit,
      childCredit: childCredit,
      standardCredit: standardCredit,
      specialClaimed: specialClaimed,
      creditsIntended: creditsIntended,
      creditsApplied: creditsApplied,
      creditsWasted: creditsWasted,
      determinedTax: determinedTax,
      localTax: localTax,
      totalTax: totalTax,
      warnings: warnings
    };
  }

  // ---------- 4대보험료 자동 추정 (2026년 근로자 부담) ----------
  function estimateInsurance(grossAnnual) {
    if (grossAnnual <= 0) return 0;
    var m = grossAnnual / 12;
    var floor10 = function (x) { return Math.floor(x / 10 + 1e-6) * 10; };
    // 국민연금 4.75% (기준소득월액 상한 6,590,000원, 2026.7~2027.6)
    var npBase = Math.min(m, 6590000);
    var np = floor10(npBase * 0.0475);
    // 건강보험 3.595% (월 보험료 상한 4,591,740원 근로자 부담)
    var hi = Math.min(floor10(m * 0.03595), 4591740);
    // 장기요양: 근로자 건강보험료 × (0.9448 / 7.19)
    var lt = floor10(hi * (0.9448 / 7.19));
    // 고용보험(실업급여) 0.9%
    var ei = floor10(m * 0.009);
    return (np + hi + lt + ei) * 12;
  }

  // ---------- 상태 읽기 ----------
  function readState() {
    return {
      gross: num('gross') * W,
      dependents: Math.floor(num('dependents')),
      children: Math.floor(num('children')),
      insurance: num('insurance') * W,
      cheongyak: num('cheongyak') * W,
      card: num('card') * W,
      cash: num('cash') * W,
      culture: num('culture') * W,
      market: num('market') * W,
      rentMonthly: num('rentMonthly') * W,
      rentEligible: $('rentEligible').checked,
      pension: num('pension') * W,
      irp: num('irp') * W,
      gohyang: num('gohyang') * W,
      medical: num('medical') * W,
      prepaid: num('prepaid') * W
    };
  }

  function baselineState(st) {
    return Object.assign({}, st, {
      cheongyak: 0,
      card: 0,
      cash: 0,
      culture: 0,
      market: 0,
      rentMonthly: 0,
      rentEligible: false,
      pension: 0,
      irp: 0,
      gohyang: 0,
      medical: 0,
      children: 0
    });
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls) {
    var zero = Math.round(value) === 0;
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' + (zero ? ' zero' : '') + '">' + fmtWon(value) + '</td></tr>';
  }

  function render() {
    var st = readState();
    var r = compute(st);
    var base = compute(baselineState(st));
    var savings = Math.max(0, base.totalTax - r.totalTax);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    if (st.gross <= 0) {
      mainAmount.textContent = '0원';
      mainSub.textContent = '총급여(연봉)를 입력하면 예상 절세·환급액이 바로 계산됩니다.';
    } else {
      mainAmount.textContent = fmtWon(savings);
      mainSub.textContent = '기본공제·4대보험료만 반영했을 때보다 줄어드는 세금입니다 (지방소득세 포함).';
    }

    // 기납부세액 기준 예상 환급/추가납부
    var refundBox = $('resRefund');
    if (st.prepaid > 0 && st.gross > 0) {
      var paidTotal = st.prepaid * 1.1;
      var diff = paidTotal - r.totalTax;
      refundBox.classList.add('show');
      if (diff >= 0) {
        refundBox.innerHTML = '기납부세액 기준 <strong>예상 환급액 ' + esc(fmtWon(diff)) + '</strong>' +
          '기납부 ' + esc(fmtWon(paidTotal)) + ' − 결정세액 ' + esc(fmtWon(r.totalTax)) + ' (지방소득세 포함)';
      } else {
        refundBox.innerHTML = '기납부세액 기준 <strong>예상 추가 납부 ' + esc(fmtWon(-diff)) + '</strong>' +
          '결정세액 ' + esc(fmtWon(r.totalTax)) + ' − 기납부 ' + esc(fmtWon(paidTotal)) + ' (지방소득세 포함)';
      }
    } else {
      refundBox.classList.remove('show');
      refundBox.innerHTML = '';
    }

    $('statIncomeDed').textContent = fmtWon(r.incomeDedTotal);
    $('statTaxCredit').textContent = fmtWon(r.creditsApplied);
    $('statTotalTax').textContent = fmtWon(r.totalTax);

    // 상세 내역
    var h = '';
    h += '<tr class="section-row"><td colspan="2">소득공제</td></tr>';
    h += row('근로소득공제 (자동)', r.earnedDed);
    h += row('기본공제 (본인 + 부양가족 ' + st.dependents + '명)', r.basicDed);
    h += row('4대보험료 (국민연금·건강·고용·장기요양)', r.insuranceDed);
    h += row('주택청약종합저축 소득공제', r.cheongyakDed);
    h += row('신용카드 등 사용금액 소득공제', r.card.deduction);
    h += row('소득공제 합계', r.incomeDedTotal, 'total');
    h += row('과세표준', r.taxBase, 'total');
    h += row('산출세액', r.tax, 'total');

    h += '<tr class="section-row"><td colspan="2">세액공제</td></tr>';
    h += row('근로소득세액공제 (자동)', r.workCredit);
    h += row('연금계좌 세액공제 (연금저축·IRP)', r.pensionCredit);
    h += row('월세 세액공제', r.rentCredit);
    h += row('고향사랑기부금 세액공제', r.gohyangCredit);
    h += row('의료비 세액공제', r.medCredit);
    h += row('자녀세액공제', r.childCredit);
    h += row('표준세액공제', r.standardCredit);
    h += row('세액공제 반영 합계', r.creditsApplied, 'total');

    h += '<tr class="section-row"><td colspan="2">결정세액 · 절세 효과</td></tr>';
    h += row('결정세액 (소득세)', r.determinedTax, 'total');
    h += row('지방소득세 (소득세의 10%)', r.localTax);
    h += row('총 결정세액 (지방소득세 포함)', r.totalTax, 'total');
    h += row('공제 항목 미적용 시 총 세액 (기본공제·4대보험만)', base.totalTax, 'sub');
    h += row('절세 효과 (지방소득세 포함)', savings, 'total');
    if (st.prepaid > 0) {
      var d = st.prepaid * 1.1 - r.totalTax;
      h += row('기납부세액 (지방소득세 포함)', st.prepaid * 1.1);
      h += row(d >= 0 ? '예상 환급액' : '예상 추가 납부액', Math.abs(d), 'total');
    }
    $('breakdownBody').innerHTML = h;

    // 카드 공제 상세 한 줄 요약
    var cardInfo = $('cardInfo');
    if (st.card + st.cash + st.culture + st.market > 0 && r.gross > 0) {
      if (r.card.deduction > 0) {
        cardInfo.textContent = '계산: 사용액 ' + fmtMan(r.card.total) + ' 중 문턱(총급여 25%) ' + fmtMan(r.card.threshold) +
          ' 초과 → 기본한도 ' + fmtMan(r.card.baseLimit) + (r.card.extra > 0 ? ' + 추가한도 ' + fmtMan(r.card.extra) : '') +
          ' 적용, 소득공제 ' + fmtWon(r.card.deduction) + '.';
      } else {
        cardInfo.textContent = '사용액 ' + fmtMan(r.card.total) + '이 문턱 ' + fmtMan(r.card.threshold) + ' 이하라 공제 0원입니다.';
      }
    } else {
      cardInfo.textContent = '';
    }

    // 주의/안내
    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 보험료 자동 동기화 ----------
  var insuranceManual = false;

  function syncInsurance(force) {
    if (insuranceManual && !force) return;
    var gross = num('gross') * W;
    var est = estimateInsurance(gross);
    $('insurance').value = est > 0 ? Math.round(est / W) : '';
    var note = $('insuranceAutoNote');
    if (note) {
      note.textContent = est > 0
        ? '자동 추정 ' + fmtWon(est) + ' (2026년 요율: 국민연금 4.75%, 건강 3.595%, 장기요양 포함, 고용 0.9%)'
        : '총급여를 입력하면 자동으로 추정됩니다.';
    }
    if (force) insuranceManual = false;
  }

  // ---------- 초기화/예시 ----------
  var EXAMPLE = {
    gross: 6000, dependents: 1, children: 1,
    cheongyak: 120, card: 1200, cash: 600, culture: 60, market: 120,
    rentMonthly: 60, rentEligible: true,
    pension: 300, irp: 300, gohyang: 20, medical: 300, prepaid: ''
  };
  var EMPTY = {
    gross: '', dependents: 0, children: 0, cheongyak: '', card: '', cash: '', culture: '', market: '',
    rentMonthly: '', rentEligible: false, pension: '', irp: '', gohyang: '', medical: '', prepaid: ''
  };

  function applyValues(v) {
    Object.keys(v).forEach(function (k) {
      var el = $(k);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!v[k];
      else el.value = v[k];
    });
    insuranceManual = false;
    syncInsurance(true);
    render();
  }

  // ---------- 이벤트 연결 ----------
  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'insurance') insuranceManual = true;
      if (e.target && e.target.id === 'gross' && !insuranceManual) syncInsurance(false);
      render();
    });
    form.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'insurance') insuranceManual = true;
      if (e.target && e.target.id === 'gross' && !insuranceManual) syncInsurance(false);
      render();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    var autoBtn = $('insuranceAutoBtn');
    if (autoBtn) autoBtn.addEventListener('click', function () { syncInsurance(true); render(); });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      document.querySelectorAll('input[type="number"]').forEach(function (el) { el.value = ''; });
      document.querySelectorAll('input[type="checkbox"]').forEach(function (el) { el.checked = false; });
      $('dependents').value = 0;
      $('children').value = 0;
      insuranceManual = false;
      syncInsurance(true);
      render();
    });

    syncInsurance(true);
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
      baselineState: baselineState,
      calcEarnedIncomeDeduction: calcEarnedIncomeDeduction,
      calcTax: calcTax,
      calcWorkTaxCredit: calcWorkTaxCredit,
      calcCardDeduction: calcCardDeduction,
      calcGohyangCredit: calcGohyangCredit,
      estimateInsurance: estimateInsurance
    };
  }
})();
