/* 2026 예·적금 이자 & 세후 실수령액 계산기 (한국어 웹앱, 브라우저 전용)
 * 근거:
 *  - 소득세법 제129조(이자소득 원천징수세율 14%) · 지방세법 제103조의3(개인지방소득세 = 소득세의 10%)
 *    → 일반과세 15.4% (소득세 14% + 지방소득세 1.4%)
 *  - 조세특례제한법 제89조의3(조합등예탁금에 대한 저율과세 등, 2025.12.23. 전문개정, 2026.1.1. 시행)
 *    · 2025.12.31.까지 가입분: 소득세 비과세(농어촌특별세 1.4%)
 *    · 2026.1.1.~12.31. 가입분: 소득기준 충족(직전 과세기간 총급여 7,000만원 이하 또는 종합소득금액 6,000만원 이하,
 *      농어민 조합원 등) 시 소득세 비과세(농특세 1.4%), 소득기준 초과 시 소득세 5% 분리과세 + 농특세 0.9% = 5.9%
 *    · 2027.1.1. 이후 가입분: 소득세 9% + 농특세 0.5% = 9.5% (참고)
 *    · 1인당 합산 3,000만원 이하 예탁금, 가입 당시 19세 이상 거주자, 금융소득종합과세 대상자 제외
 *  - 조세특례제한법 제88조의2(비과세종합저축: 1인당 5,000만원, 이자·배당소득 비과세)
 *  - 농어촌특별세법 제5조(감면받은 소득세의 10% → 비과세 1.4%·5% 과세분 0.9%)
 * 이자 계산(약정 기준, 우대금리·중도해지 이자율 미반영):
 *  - 정기예금 단리:   원금 × 연이율 × (개월 ÷ 12)
 *  - 정기예금 월복리: 원금 × ((1 + 연이율/12)^개월 − 1)
 *  - 정기적금 단리:   월납입액 × (연이율/12) × (개월 × (개월 + 1) ÷ 2)
 *  - 정기적금 월복리: 월납입액 × (((1 + 연이율/12)^개월 − 1) ÷ (연이율/12)) × (1 + 연이율/12) − 총납입원금
 * 세액 절사: 세전 이자는 원 미만 절사, 각 세목은 (세전 이자 × 세율) 원 미만 절사.
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원
  var EPS = 1e-6;

  // ---------- 과세 구분 (2026년 기준) ----------
  var TAX_TYPES = {
    general: {
      key: 'general', label: '일반과세', short: '일반과세 15.4%',
      rate: 0.154, income: 0.14, local: 0.014, farm: 0,
      detail: '소득세 14% + 지방소득세 1.4%'
    },
    mutualPreferential: {
      key: 'mutualPreferential', label: '상호금융 세금우대', short: '상호금융 세금우대 1.4%',
      rate: 0.014, income: 0, local: 0, farm: 0.014,
      detail: '소득세 0%(비과세) + 농어촌특별세 1.4%'
    },
    mutualLow: {
      key: 'mutualLow', label: '상호금융 저율과세(2026년 가입)', short: '상호금융 저율과세 5.9%',
      rate: 0.059, income: 0.05, local: 0, farm: 0.009,
      detail: '소득세 5% + 농어촌특별세 0.9%'
    },
    taxFree: {
      key: 'taxFree', label: '비과세종합저축', short: '비과세종합저축 0%',
      rate: 0, income: 0, local: 0, farm: 0,
      detail: '이자소득세 0%(비과세)'
    }
  };
  var TAX_ORDER = ['general', 'mutualPreferential', 'mutualLow', 'taxFree'];

  // ---------- 유틸 ----------
  function floorWon(n) {
    return Math.floor(n + EPS);
  }

  function fmtWon(n) {
    n = Math.round(n || 0);
    return n.toLocaleString('ko-KR') + '원';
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

  // ---------- 이자 계산 (세전, 원) ----------
  // product: 'deposit' | 'installment'
  // method:  'simple' | 'compound'
  // amountWon: 예금이면 원금, 적금이면 월 납입액 (원)
  // annualRate: 연이율 (소수, 예: 0.035)
  // months: 가입 개월 수 (정수)
  function calcInterest(product, method, amountWon, annualRate, months) {
    var amount = Math.max(0, amountWon || 0);
    var rate = Math.max(0, annualRate || 0);
    var n = Math.max(0, Math.floor(months || 0));
    var monthlyRate = rate / 12;
    var totalPrincipal = product === 'installment' ? amount * n : amount;
    var raw = 0;

    if (n > 0 && amount > 0) {
      if (product === 'deposit') {
        if (method === 'compound') {
          // 정기예금 월복리: 원금 × ((1 + 연이율/12)^개월 − 1)
          raw = amount * (Math.pow(1 + monthlyRate, n) - 1);
        } else {
          // 정기예금 단리: 원금 × 연이율 × (개월 ÷ 12)
          raw = amount * rate * (n / 12);
        }
      } else {
        if (method === 'compound') {
          // 정기적금 월복리: 월납입액 × (((1+r)^n − 1) ÷ r) × (1+r) − 총납입원금
          if (monthlyRate === 0) {
            raw = 0;
          } else {
            var fv = amount * ((Math.pow(1 + monthlyRate, n) - 1) / monthlyRate) * (1 + monthlyRate);
            raw = fv - totalPrincipal;
          }
        } else {
          // 정기적금 단리: 월납입액 × (연이율/12) × (개월 × (개월 + 1) ÷ 2)
          raw = amount * monthlyRate * (n * (n + 1) / 2);
        }
      }
    }
    if (!isFinite(raw) || raw < 0) raw = 0;
    var interest = floorWon(raw);
    return {
      product: product,
      method: method,
      amount: amount,
      annualRate: rate,
      months: n,
      totalPrincipal: totalPrincipal,
      interestRaw: raw,
      preTaxInterest: interest
    };
  }

  // ---------- 세금 계산 ----------
  // preTaxInterest: 세전 이자 (원, 정수)
  function calcTax(preTaxInterest, taxTypeKey) {
    var t = TAX_TYPES[taxTypeKey] || TAX_TYPES.general;
    var interest = Math.max(0, preTaxInterest || 0);
    var incomeTax = floorWon(interest * t.income);
    var localTax = floorWon(interest * t.local);
    var farmTax = floorWon(interest * t.farm);
    var totalTax = incomeTax + localTax + farmTax;
    if (totalTax > interest) totalTax = interest;
    return {
      type: t,
      incomeTax: incomeTax,
      localTax: localTax,
      farmTax: farmTax,
      totalTax: totalTax,
      netInterest: interest - totalTax
    };
  }

  // ---------- 통합 계산 ----------
  // st: { product, method, taxType, amountWon, annualRate, months }
  function compute(st) {
    var product = st.product === 'installment' ? 'installment' : 'deposit';
    var method = st.method === 'compound' ? 'compound' : 'simple';
    var taxKey = TAX_TYPES[st.taxType] ? st.taxType : 'general';
    var warnings = [];

    var base = calcInterest(product, method, st.amountWon, st.annualRate, st.months);
    var n = base.months;
    var totalPrincipal = base.totalPrincipal;
    var preTax = base.preTaxInterest;

    var tax = calcTax(preTax, taxKey);
    var netInterest = tax.netInterest;
    var maturityNet = totalPrincipal + netInterest;
    var yieldRate = (n > 0 && totalPrincipal > 0) ? (netInterest / totalPrincipal) * 12 / n : 0;

    // 과세 구분 4종 비교 (같은 세전 이자 기준)
    var comparison = TAX_ORDER.map(function (key) {
      var tx = calcTax(preTax, key);
      var ty = (n > 0 && totalPrincipal > 0) ? (tx.netInterest / totalPrincipal) * 12 / n : 0;
      return {
        key: key,
        type: TAX_TYPES[key],
        totalTax: tx.totalTax,
        netInterest: tx.netInterest,
        maturityNet: totalPrincipal + tx.netInterest,
        yieldRate: ty
      };
    });
    var general = comparison[0];
    comparison.forEach(function (row) {
      row.saving = general.totalTax - row.totalTax; // 일반과세 15.4% 대비 절세액
    });

    var has = n > 0 && base.amount > 0 && (product === 'installment' ? true : base.amount > 0);

    if (has && n > 120) {
      warnings.push('가입기간이 120개월(10년)을 넘습니다. 입력한 개월 수가 맞는지 확인해 주세요.');
    }
    if (has && (taxKey === 'mutualPreferential' || taxKey === 'mutualLow') && totalPrincipal > 30000000) {
      warnings.push('상호금융 조합등예탁금 세제혜택은 1인당 합산 3,000만 원까지 적용됩니다. 초과분은 일반과세(15.4%)가 적용될 수 있습니다.');
    }
    if (has && taxKey === 'mutualLow') {
      warnings.push('상호금융 저율과세 5.9%는 2026년 1월 1일~12월 31일 가입분(소득기준 초과·일반 가입자) 기준입니다. 2027년 이후 가입분은 소득세 9% + 농특세 0.5% = 9.5%로 올라갑니다.');
    }
    if (has && taxKey === 'mutualPreferential') {
      warnings.push('상호금융 세금우대(1.4%)는 2026~2028년 가입분 중 직전 과세기간 총급여 7,000만 원 이하(종합소득금액 6,000만 원 이하)이거나 농어민 조합원인 경우에 적용됩니다. 소득확인증명서 제출이 필요합니다.');
    }
    if (has && taxKey === 'taxFree') {
      warnings.push('비과세종합저축은 만 65세 이상, 장애인, 기초생활수급자 등 가입 대상자에 한하며 전 금융기관 합산 1인당 5,000만 원 한도입니다.');
    }
    return {
      has: has,
      product: product,
      method: method,
      taxType: taxKey,
      months: n,
      annualRate: base.annualRate,
      amount: base.amount,
      totalPrincipal: totalPrincipal,
      interestRaw: base.interestRaw,
      preTaxInterest: preTax,
      tax: tax,
      netInterest: netInterest,
      maturityNet: maturityNet,
      yieldRate: yieldRate,
      comparison: comparison,
      warnings: warnings
    };
  }

  // ---------- 상태 읽기 ----------
  var productMode = 'deposit';
  var methodMode = 'simple';

  function readState() {
    return {
      product: productMode,
      method: methodMode,
      taxType: $('taxType') ? $('taxType').value : 'general',
      amountWon: num('amount') * W,
      annualRate: num('annualRate') / 100,
      months: num('months')
    };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls, valueCls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '">' + value + '</td></tr>';
  }

  function pct(v, digits) {
    return (v * 100).toFixed(digits === undefined ? 2 : digits) + '%';
  }

  function rateText(r) {
    return r === 0 ? '0%' : (r * 100).toFixed(1) + '%';
  }

  function fmtMonths(n) {
    if (n >= 12 && n % 12 === 0) return n + '개월 (' + (n / 12) + '년)';
    return n + '개월';
  }

  function render() {
    var st = readState();
    var r = compute(st);

    var mainAmount = $('resAmount');
    var mainSub = $('resSub');
    var badge = $('resBadge');
    var refund = $('refundBox');

    if (!r.has) {
      mainAmount.textContent = '0원';
      mainSub.textContent = (r.product === 'installment'
        ? '월 납입액·연이율·가입기간을 입력하면 세후 만기 수령액이 바로 계산됩니다.'
        : '원금·연이율·가입기간을 입력하면 세후 만기 수령액이 바로 계산됩니다.');
      if (badge) badge.style.display = 'none';
      if (refund) refund.style.display = 'none';
      $('statPrincipal').textContent = '0원';
      $('statInterest').textContent = '0원';
      $('statTax').textContent = '0원';
    } else {
      mainAmount.textContent = fmtWon(r.maturityNet);
      if (badge) {
        badge.style.display = 'inline-block';
        badge.className = 'res-badge ' + (r.taxType === 'taxFree' ? 'cap' : (r.taxType === 'general' ? 'mid' : 'cap'));
        badge.textContent = r.tax.type.short + ' · ' + (r.method === 'compound' ? '월복리' : '단리');
      }
      mainSub.innerHTML = esc('세전 이자 ' + fmtWon(r.preTaxInterest) + ' − 세금 ' + fmtWon(r.tax.totalTax) + ' = 세후 이자 ' + fmtWon(r.netInterest)) +
        '<br>' + esc('납입 원금 ' + fmtWon(r.totalPrincipal) + ' · 세후 연환산 수익률 ' + pct(r.yieldRate));

      $('statPrincipal').textContent = fmtWon(r.totalPrincipal);
      $('statInterest').textContent = fmtWon(r.preTaxInterest);
      $('statTax').textContent = fmtWon(r.tax.totalTax);

      if (refund) {
        refund.style.display = 'block';
        if (r.taxType === 'general') {
          var best = r.comparison[1]; // 상호금융 세금우대 1.4%
          var zero = r.comparison[3]; // 비과세 0%
          refund.innerHTML = '상호금융 세금우대(1.4%)라면 <b>' + esc(fmtWon(best.saving)) + ' 절세</b> · 비과세종합저축(0%)이라면 <b>' + esc(fmtWon(zero.saving)) + ' 절세</b>';
        } else if (r.taxType === 'mutualPreferential') {
          refund.innerHTML = '일반과세(15.4%) 대비 <b>' + esc(fmtWon(r.comparison[1].saving)) + ' 절세</b> · 세후 이자 ' + esc(fmtWon(r.netInterest));
        } else if (r.taxType === 'mutualLow') {
          refund.innerHTML = '일반과세(15.4%) 대비 <b>' + esc(fmtWon(r.comparison[2].saving)) + ' 절세</b> · 2027년 가입분(9.5%)은 세율이 올라갑니다';
        } else {
          refund.innerHTML = '일반과세(15.4%) 대비 <b>' + esc(fmtWon(r.comparison[3].saving)) + ' 절세</b> · 이자소득세 0원';
        }
      }
    }

    var h = '';
    if (r.has) {
      var t = r.tax.type;
      h += '<tr class="section-row"><td colspan="2">1. 세전 이자 계산 (' + (r.product === 'installment' ? '정기적금 · 정액적립식' : '정기예금 · 거치식') + ' · ' + (r.method === 'compound' ? '월복리' : '단리') + ')</td></tr>';
      h += row('연이율', (r.annualRate * 100).toFixed(2) + '%');
      h += row('가입기간', esc(fmtMonths(r.months)));
      if (r.product === 'deposit') {
        h += row('납입 원금 (거치식)', fmtWon(r.totalPrincipal));
        h += row('계산식', r.method === 'compound'
          ? esc('원금 × ((1 + 연이율/12)^' + r.months + ' − 1)')
          : esc('원금 × 연이율 × (' + r.months + '개월 ÷ 12)'));
      } else {
        h += row('월 납입액', fmtWon(r.amount));
        h += row('납입 원금 (월 납입액 × ' + r.months + '개월)', fmtWon(r.totalPrincipal));
        h += row('계산식', r.method === 'compound'
          ? esc('월납입액 × (((1 + 연이율/12)^' + r.months + ' − 1) ÷ (연이율/12)) × (1 + 연이율/12) − 총납입원금')
          : esc('월납입액 × (연이율/12) × (' + r.months + ' × ' + (r.months + 1) + ' ÷ 2)'));
      }
      h += row('세전 이자', fmtWon(r.preTaxInterest), 'total');

      h += '<tr class="section-row"><td colspan="2">2. 이자소득세 (' + esc(t.label) + ' ' + rateText(t.rate) + ')</td></tr>';
      h += row('과세 구분', esc(t.label));
      h += row('세율', esc(rateText(t.rate) + ' (' + t.detail + ')'));
      if (t.income > 0) h += row('소득세 (' + (t.income * 100).toFixed(1) + '%)', fmtWon(r.tax.incomeTax));
      if (t.local > 0) h += row('지방소득세 (' + (t.local * 100).toFixed(1) + '%)', fmtWon(r.tax.localTax));
      if (t.farm > 0) h += row('농어촌특별세 (' + (t.farm * 100).toFixed(1) + '%)', fmtWon(r.tax.farmTax));
      if (t.rate === 0) h += row('이자소득세', '0원 (비과세)');
      h += row('이자소득세 합계', fmtWon(r.tax.totalTax), 'total');

      h += '<tr class="section-row"><td colspan="2">3. 세후 수령액 · 수익률</td></tr>';
      h += row('세전 이자', fmtWon(r.preTaxInterest));
      h += row('− 이자소득세', fmtWon(r.tax.totalTax));
      h += row('세후 이자', fmtWon(r.netInterest));
      h += row('+ 납입 원금', fmtWon(r.totalPrincipal));
      h += row('세후 만기 수령액', fmtWon(r.maturityNet), 'total');
      h += row('세후 연환산 수익률', esc(pct(r.yieldRate)) + ' <span style="font-weight:500;color:#5b6b7f">(세후 이자 ÷ 납입 원금 × 12 ÷ ' + r.months + '개월)</span>');
    } else {
      h += '<tr><td colspan="2" class="zero">상품 유형·금액·연이율·가입기간을 입력하면 상세 내역이 표시됩니다.</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    // 과세 구분 비교표
    var ch = '';
    if (r.has) {
      r.comparison.forEach(function (c) {
        var cur = c.key === r.taxType ? ' class="current"' : '';
        ch += '<tr' + cur + '>' +
          '<td>' + esc(c.type.label) + '</td>' +
          '<td>' + esc(rateText(c.type.rate)) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.totalTax)) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.netInterest)) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.maturityNet)) + '</td>' +
          '<td class="num save">' + (c.saving > 0 ? '−' + esc(fmtWon(c.saving)) : '—') + '</td>' +
          '</tr>';
      });
      $('compareNote').textContent = '같은 세전 이자(' + fmtWon(r.preTaxInterest) + ') 기준 · 절세액은 일반과세 15.4% 대비 차액입니다.';
    } else {
      ch = '<tr><td colspan="6" class="zero">금액과 기간을 입력하면 과세 구분별 세후 수령액을 비교해 드립니다.</td></tr>';
      $('compareNote').textContent = '';
    }
    $('compareBody').innerHTML = ch;

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 입력 방식 (상품 유형 / 이자 방식) ----------
  function setProduct(newMode) {
    if (newMode !== 'deposit' && newMode !== 'installment') return;
    productMode = newMode;
    document.querySelectorAll('.product-btn').forEach(function (b) {
      var on = b.getAttribute('data-product') === productMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var depLabel = $('amountLabel');
    var depHint = $('amountHint');
    if (depLabel) depLabel.textContent = productMode === 'installment' ? '월 납입액 (세전)' : '납입 원금 (세전)';
    if (depHint) depHint.textContent = productMode === 'installment'
      ? '매달 넣는 금액입니다. 예: 월 50만 원이면 50을 입력하세요. (× 개월 수)'
      : '한 번에 맡기는 금액입니다. 예: 1,000만 원이면 1000을 입력하세요.';
    render();
  }

  function setMethod(newMethod) {
    if (newMethod !== 'simple' && newMethod !== 'compound') return;
    methodMode = newMethod;
    document.querySelectorAll('.method-btn').forEach(function (b) {
      var on = b.getAttribute('data-method') === methodMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    render();
  }

  // ---------- 초기화 / 예시 ----------
  var EXAMPLE = {
    product: 'deposit', method: 'simple', taxType: 'general',
    amount: 1000, annualRate: 3.5, months: 12
  };

  function applyValues(v) {
    setProduct(v.product);
    setMethod(v.method);
    $('taxType').value = v.taxType;
    $('amount').value = v.amount;
    $('annualRate').value = v.annualRate;
    $('months').value = v.months;
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.product-btn').forEach(function (b) {
      b.addEventListener('click', function () { setProduct(b.getAttribute('data-product')); });
    });
    document.querySelectorAll('.method-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMethod(b.getAttribute('data-method')); });
    });
    document.querySelectorAll('.preset-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        $('months').value = b.getAttribute('data-months');
        render();
      });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      $('taxType').value = 'general';
      $('amount').value = '';
      $('annualRate').value = '';
      $('months').value = '';
      setProduct('deposit');
      setMethod('simple');
      render();
    });

    setProduct('deposit');
    setMethod('simple');
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      compute: compute,
      calcInterest: calcInterest,
      calcTax: calcTax,
      TAX_TYPES: TAX_TYPES,
      TAX_ORDER: TAX_ORDER
    };
  }
})();
