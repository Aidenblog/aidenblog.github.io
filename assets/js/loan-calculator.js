/* 2026 대출 이자 & 월 상환액 계산기 (한국어 웹앱, 브라우저 전용)
 * 계산 가정:
 *  - 월 이율 r = (연이율 / 100) / 12
 *  - 거치기간 g개월: 매월 이자 (원금 × r)만 납부, 원금은 감소하지 않음
 *  - 본상환 기간 m = 총개월 - g
 *  - 원리금균등상환: 월 상환액 A = 원금 × r × (1+r)^m / ((1+r)^m − 1)  (r = 0이면 원금 ÷ m)
 *      매월 이자 = 잔액 × r, 매월 원금 = A − 이자, 마지막 회차는 남은 원금을 모두 상환
 *  - 원금균등상환: 매월 원금 = 원금 ÷ m, 매월 이자 = 잔액 × r, 마지막 회차는 남은 원금 상환
 *  - 만기일시상환: 매월 이자 = 원금 × r만 납부, 만기 회차에 원금 전액 일시 상환
 *  - 원 단위 정책: 매월 이자·상환액은 원 미만 반올림(사사오입), 잔액은 마지막 회차에서 원 단위로 정리
 *  - 실제 금융기관의 일수 계산(일일 이자)·요율·우대조건·수수료는 반영하지 않은 참고용 예상치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // ---------- 상환 방식 ----------
  var METHODS = {
    equal: { key: 'equal', label: '원리금균등상환', short: '원리금균등', desc: '매월 같은 금액(원금+이자)을 납부' },
    principal: { key: 'principal', label: '원금균등상환', short: '원금균등', desc: '매월 같은 원금 + 남은 잔액의 이자' },
    bullet: { key: 'bullet', label: '만기일시상환', short: '만기일시', desc: '매월 이자만 납부, 만기에 원금 전액 상환' }
  };
  var METHOD_ORDER = ['equal', 'principal', 'bullet'];

  // ---------- 유틸 ----------
  // 원 단위 반올림 (사사오입). 부동소수점 오차 보정용 미세 가산.
  function roundWon(x) {
    if (!isFinite(x)) return 0;
    return Math.floor(x + 0.5 + 1e-7);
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

  function pct(v, digits) {
    return (v * 100).toFixed(digits === undefined ? 2 : digits) + '%';
  }

  function fmtMonths(n) {
    if (n >= 12 && n % 12 === 0) return n + '개월 (' + (n / 12) + '년)';
    return n + '개월';
  }

  // ---------- 상환 스케줄 (월별, 원 단위) ----------
  // P: 원금(원), r: 월 이율(소수), g: 거치 개월, m: 본상환 개월, method: equal|principal|bullet
  function buildSchedule(P, r, g, m, method) {
    var rows = [];
    var balance = P;
    var k;
    var graceInterest = roundWon(P * r);

    // 거치기간: 이자만 납부
    for (k = 1; k <= g; k++) {
      rows.push({ month: k, payment: graceInterest, principal: 0, interest: graceInterest, balance: P, phase: 'grace' });
    }
    if (m <= 0) return rows;

    if (method === 'bullet') {
      var bulletInterest = roundWon(P * r);
      for (k = 1; k <= m; k++) {
        if (k < m) {
          rows.push({ month: g + k, payment: bulletInterest, principal: 0, interest: bulletInterest, balance: P, phase: 'repay' });
        } else {
          rows.push({ month: g + k, payment: P + bulletInterest, principal: P, interest: bulletInterest, balance: 0, phase: 'repay' });
        }
      }
      return rows;
    }

    if (method === 'equal') {
      var basePay;
      if (r === 0) {
        basePay = roundWon(P / m);
      } else {
        // A = P × r / (1 − (1+r)^−m), 수치 안정성을 위해 expm1/log1p 사용
        var denom = -Math.expm1(-m * Math.log1p(r));
        basePay = roundWon(P * r / denom);
      }
      for (k = 1; k <= m; k++) {
        var interest = roundWon(balance * r);
        var princ;
        var pay;
        if (k < m) {
          princ = basePay - interest;
          if (princ < 0) princ = 0;
          if (princ > balance) princ = balance;
          pay = princ + interest;
          balance -= princ;
        } else {
          princ = balance;
          pay = princ + interest;
          balance = 0;
        }
        rows.push({ month: g + k, payment: pay, principal: princ, interest: interest, balance: balance, phase: 'repay' });
      }
      return rows;
    }

    // 원금균등상환
    var basePrin = roundWon(P / m);
    for (k = 1; k <= m; k++) {
      var interest2 = roundWon(balance * r);
      var princ2;
      if (k < m) {
        princ2 = basePrin;
        if (princ2 > balance) princ2 = balance;
      } else {
        princ2 = balance;
      }
      var pay2 = princ2 + interest2;
      balance -= princ2;
      rows.push({ month: g + k, payment: pay2, principal: princ2, interest: interest2, balance: balance, phase: 'repay' });
    }
    return rows;
  }

  // 한 가지 방식의 요약 계산
  function calcMethod(P, r, g, m, method) {
    var schedule = buildSchedule(P, r, g, m, method);
    var totalInterest = 0;
    var totalPrincipal = 0;
    var i;
    for (i = 0; i < schedule.length; i++) {
      totalInterest += schedule[i].interest;
      totalPrincipal += schedule[i].principal;
    }
    var firstRow = null;
    var lastRow = null;
    for (i = g; i < schedule.length; i++) {
      if (!firstRow) firstRow = schedule[i];
      lastRow = schedule[i];
    }
    var totalRepayment = totalPrincipal + totalInterest;
    return {
      key: method,
      firstPayment: firstRow ? firstRow.payment : 0,
      lastPayment: lastRow ? lastRow.payment : 0,
      graceMonthlyInterest: g > 0 ? schedule[0].interest : roundWon(P * r),
      totalInterest: totalInterest,
      totalRepayment: totalRepayment,
      interestRatio: totalRepayment > 0 ? totalInterest / totalRepayment : 0,
      interestToPrincipal: P > 0 ? totalInterest / P : 0,
      schedule: schedule
    };
  }

  // 월별 스케줄 -> 연차별 요약 (1년 = 12회차)
  function buildYearly(schedule) {
    var yearly = [];
    for (var i = 0; i < schedule.length; i += 12) {
      var chunk = schedule.slice(i, i + 12);
      var principal = 0;
      var interest = 0;
      for (var j = 0; j < chunk.length; j++) {
        principal += chunk[j].principal;
        interest += chunk[j].interest;
      }
      yearly.push({
        year: i / 12 + 1,
        fromMonth: chunk[0].month,
        toMonth: chunk[chunk.length - 1].month,
        principal: principal,
        interest: interest,
        payment: principal + interest,
        balance: chunk[chunk.length - 1].balance
      });
    }
    return yearly;
  }

  // ---------- 통합 계산 ----------
  // st: { principalWon, annualRate, months, graceMonths, method }
  function compute(st) {
    st = st || {};
    var method = METHODS[st.method] ? st.method : 'equal';
    var principal = Math.max(0, Math.round(st.principalWon || 0));
    var annualRate = Math.max(0, Number(st.annualRate) || 0);
    var months = Math.max(0, Math.floor(st.months || 0));
    var grace = Math.max(0, Math.floor(st.graceMonths || 0));
    var warnings = [];
    var valid = true;

    if (months > 0 && grace >= months) {
      warnings.push('거치기간(' + grace + '개월)은 전체 대출 기간(' + months + '개월)보다 짧아야 합니다. 거치기간을 줄이거나 대출 기간을 늘려 주세요.');
      valid = false;
    }
    if (months > 600) {
      warnings.push('대출 기간이 600개월(50년)을 넘습니다. 입력한 기간이 맞는지 확인해 주세요.');
    }
    if (annualRate > 0.3) {
      warnings.push('연 이자율이 30%를 넘습니다. 입력한 이자율이 맞는지 확인해 주세요.');
    }
    if (grace > 0 && grace >= months) {
      valid = false;
    }

    var has = valid && principal > 0 && months > 0 && grace < months;
    var r = annualRate / 12;
    var repayMonths = Math.max(0, months - grace);

    if (!has) {
      return {
        has: false,
        valid: valid,
        method: method,
        principal: principal,
        annualRate: annualRate,
        months: months,
        graceMonths: grace,
        repayMonths: repayMonths,
        monthlyRate: r,
        firstPayment: 0,
        lastPayment: 0,
        graceMonthlyInterest: roundWon(principal * r),
        totalInterest: 0,
        totalRepayment: 0,
        interestRatio: 0,
        interestToPrincipal: 0,
        comparison: [],
        schedule: [],
        yearly: [],
        warnings: warnings
      };
    }

    var primary = calcMethod(principal, r, grace, repayMonths, method);

    var comparison = METHOD_ORDER.map(function (key) {
      var c = calcMethod(principal, r, grace, repayMonths, key);
      return {
        key: key,
        label: METHODS[key].label,
        short: METHODS[key].short,
        firstPayment: c.firstPayment,
        lastPayment: c.lastPayment,
        totalInterest: c.totalInterest,
        totalRepayment: c.totalRepayment,
        interestRatio: c.interestRatio
      };
    });
    var bulletInterest = comparison[2].totalInterest;
    comparison.forEach(function (c) {
      c.saving = bulletInterest - c.totalInterest; // 만기일시상환 대비 이자 절감액
    });

    return {
      has: true,
      valid: true,
      method: method,
      principal: principal,
      annualRate: annualRate,
      months: months,
      graceMonths: grace,
      repayMonths: repayMonths,
      monthlyRate: r,
      firstPayment: primary.firstPayment,
      lastPayment: primary.lastPayment,
      graceMonthlyInterest: primary.graceMonthlyInterest,
      totalInterest: primary.totalInterest,
      totalRepayment: primary.totalRepayment,
      interestRatio: primary.interestRatio,
      interestToPrincipal: primary.interestToPrincipal,
      comparison: comparison,
      schedule: primary.schedule,
      yearly: buildYearly(primary.schedule),
      warnings: warnings
    };
  }

  // ---------- 상태 ----------
  var methodMode = 'equal';
  var termUnit = 'year'; // 'year' | 'month'

  function readMonths() {
    var v = num('term');
    return termUnit === 'month' ? Math.round(v) : Math.round(v * 12);
  }

  function readState() {
    return {
      method: methodMode,
      principalWon: num('amount') * W,
      annualRate: num('annualRate') / 100,
      months: readMonths(),
      graceMonths: Math.floor(num('grace'))
    };
  }

  // ---------- 렌더링 ----------
  function row(label, value, cls, valueCls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '">' + value + '</td></tr>';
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
      mainSub.textContent = '대출 금액·연 이자율·기간을 입력하면 월 상환액과 총 이자가 바로 계산됩니다.';
      if (badge) badge.style.display = 'none';
      if (refund) refund.style.display = 'none';
      $('statInterest').textContent = '0원';
      $('statTotal').textContent = '0원';
      $('statRatio').textContent = '0%';
    } else {
      var mInfo = METHODS[r.method];
      mainAmount.textContent = fmtWon(r.firstPayment);
      if (badge) {
        badge.style.display = 'inline-block';
        badge.className = 'res-badge ' + (r.method === 'bullet' ? 'floor' : (r.method === 'equal' ? 'cap' : 'mid'));
        badge.textContent = mInfo.label + ' · ' + fmtMonths(r.months) + (r.graceMonths > 0 ? ' · 거치 ' + r.graceMonths + '개월' : '');
      }
      mainSub.innerHTML = esc('본상환 첫 달 상환액 · 총 ' + r.months + '회 · 마지막 달 ' + fmtWon(r.lastPayment)) +
        (r.graceMonths > 0 ? '<br>' + esc('거치기간 ' + r.graceMonths + '개월 동안은 매월 이자 ' + fmtWon(r.graceMonthlyInterest) + '만 납부') : '');

      $('statInterest').textContent = fmtWon(r.totalInterest);
      $('statTotal').textContent = fmtWon(r.totalRepayment);
      $('statRatio').textContent = pct(r.interestRatio, 1);

      if (refund) {
        refund.style.display = 'block';
        var cmp = {};
        r.comparison.forEach(function (c) { cmp[c.key] = c; });
        var eq = cmp.equal, pr = cmp.principal, bu = cmp.bullet;
        if (r.method === 'equal') {
          refund.innerHTML = '만기일시 대비 <b>' + esc(fmtWon(eq.saving)) + ' 이자 절감</b> · 원금균등 대비 ' + esc(fmtWon(eq.totalInterest - pr.totalInterest)) + ' 더 부담';
        } else if (r.method === 'principal') {
          refund.innerHTML = '세 방식 중 총 이자 최소 · 만기일시 대비 <b>' + esc(fmtWon(pr.saving)) + ' 절감</b> · 원리금균등보다 ' + esc(fmtWon(eq.totalInterest - pr.totalInterest)) + ' 적음';
        } else {
          refund.innerHTML = '월 부담은 가장 적지만 총 이자는 가장 많음 · 원리금균등보다 ' + esc(fmtWon(bu.totalInterest - eq.totalInterest)) + ' 더 부담';
        }
      }
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      var label = METHODS[r.method].label;
      h += '<tr class="section-row"><td colspan="2">1. 대출 조건</td></tr>';
      h += row('대출 금액 (원금)', fmtWon(r.principal));
      h += row('연 이자율', (r.annualRate * 100).toFixed(2) + '%');
      h += row('월 이율 (연이율 ÷ 12)', (r.monthlyRate * 100).toFixed(4) + '%');
      h += row('대출 기간', esc(fmtMonths(r.months)));
      h += row('거치기간', r.graceMonths > 0 ? esc(r.graceMonths + '개월 (이자만 납부)') : '없음 (0개월)');
      h += row('본상환 기간', esc(fmtMonths(r.repayMonths)));
      h += row('상환 방식', esc(label + ' — ' + METHODS[r.method].desc));

      h += '<tr class="section-row"><td colspan="2">2. 상환 내역 (' + esc(METHODS[r.method].short) + ')</td></tr>';
      if (r.graceMonths > 0) {
        h += row('거치기간 월 이자 (' + r.graceMonths + '개월)', fmtWon(r.graceMonthlyInterest));
      }
      h += row('본상환 첫 달 상환액', fmtWon(r.firstPayment), 'total');
      h += row('마지막 달 상환액', fmtWon(r.lastPayment));
      h += row('총 납입 이자', fmtWon(r.totalInterest), 'total');
      h += row('총 상환액 (원금 + 이자)', fmtWon(r.totalRepayment), 'total');
      h += row('이자 비율 (총 상환액 중 이자)', esc(pct(r.interestRatio, 1)) + ' <span style="font-weight:500;color:#5b6b7f">(' + esc(fmtWon(r.totalInterest) + ' ÷ ' + fmtWon(r.totalRepayment)) + ')</span>');
      h += row('원금 대비 이자 비율', esc(pct(r.interestToPrincipal, 1)) + ' <span style="font-weight:500;color:#5b6b7f">(' + esc(fmtWon(r.totalInterest) + ' ÷ ' + fmtWon(r.principal)) + ')</span>');

      h += '<tr class="section-row"><td colspan="2">3. 계산식</td></tr>';
      if (r.method === 'equal') {
        h += row('월 상환액', esc(r.monthlyRate === 0
          ? '원금 ÷ ' + r.repayMonths
          : '원금 × r × (1+r)^' + r.repayMonths + ' ÷ ((1+r)^' + r.repayMonths + ' − 1)  (r = 연이율 ÷ 12)'));
        h += row('매월 이자', '남은 원금(잔액) × r');
      } else if (r.method === 'principal') {
        h += row('매월 원금', esc('원금 ÷ ' + r.repayMonths + ' = ' + fmtWon(roundWon(r.principal / r.repayMonths)) + ' (마지막 회차 잔액 정리)'));
        h += row('매월 이자', '남은 원금(잔액) × r — 매월 감소');
      } else {
        h += row('매월 이자', esc('원금 × r = ' + fmtWon(roundWon(r.principal * r.monthlyRate))));
        h += row('만기 상환', '만기 회차에 원금 전액 + 마지막 달 이자');
      }
      h += row('원 단위 처리', '매월 이자·상환액 원 미만 반올림, 마지막 회차 잔액 원 단위 정리');
    } else {
      h += '<tr><td colspan="2" class="zero">대출 금액·연 이자율·기간을 입력하면 상세 내역이 표시됩니다.</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    // 상환 방식 3종 비교표
    var ch = '';
    if (r.has) {
      r.comparison.forEach(function (c) {
        var cur = c.key === r.method ? ' class="current"' : '';
        ch += '<tr' + cur + '>' +
          '<td>' + esc(c.short || c.label) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.firstPayment)) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.lastPayment)) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.totalInterest)) + '</td>' +
          '<td class="num">' + esc(fmtWon(c.totalRepayment)) + '</td>' +
          '<td class="num save">' + (c.key === 'bullet' ? '—' : (c.saving > 0 ? esc(fmtWon(c.saving)) : '0원')) + '</td>' +
          '</tr>';
      });
      $('compareNote').textContent = '같은 조건(' + fmtWon(r.principal) + ' · 연 ' + (r.annualRate * 100).toFixed(2) + '% · ' + r.months + '개월' +
        (r.graceMonths > 0 ? ' · 거치 ' + r.graceMonths + '개월' : '') + ') 기준 · 첫 달 상환액은 거치 후 본상환 첫 달 기준 · 절감액은 만기일시상환 대비 총 이자 차액입니다.';
    } else {
      ch = '<tr><td colspan="6" class="zero">대출 금액·연 이자율·기간을 입력하면 세 가지 상환 방식을 비교해 드립니다.</td></tr>';
      $('compareNote').textContent = '';
    }
    $('compareBody').innerHTML = ch;

    // 연차별 요약
    var yh = '';
    if (r.has) {
      r.yearly.forEach(function (y) {
        yh += '<tr>' +
          '<td>' + y.year + '년차 <span style="font-weight:500;color:#5b6b7f">(' + y.fromMonth + '~' + y.toMonth + '회)</span></td>' +
          '<td class="num">' + esc(fmtWon(y.payment)) + '</td>' +
          '<td class="num">' + esc(fmtWon(y.principal)) + '</td>' +
          '<td class="num">' + esc(fmtWon(y.interest)) + '</td>' +
          '<td class="num">' + esc(fmtWon(y.balance)) + '</td>' +
          '</tr>';
      });
    } else {
      yh = '<tr><td colspan="5" class="zero">대출 조건을 입력하면 연차별 원금·이자·잔액 요약이 표시됩니다.</td></tr>';
    }
    $('yearlyBody').innerHTML = yh;

    // 월별 전체 스케줄 (접기/펼치기)
    var mh = '';
    if (r.has) {
      r.schedule.forEach(function (s) {
        var cls = s.phase === 'grace' ? ' class="grace"' : '';
        var label2 = s.phase === 'grace' ? '거치 ' + s.month + '개월' : s.month + '회차';
        mh += '<tr' + cls + '>' +
          '<td>' + label2 + '</td>' +
          '<td>' + esc(fmtWon(s.payment)) + '</td>' +
          '<td>' + esc(fmtWon(s.principal)) + '</td>' +
          '<td>' + esc(fmtWon(s.interest)) + '</td>' +
          '<td>' + esc(fmtWon(s.balance)) + '</td>' +
          '</tr>';
      });
    } else {
      mh = '<tr><td colspan="5" class="zero">대출 조건을 입력하면 월별 상환 스케줄이 표시됩니다.</td></tr>';
    }
    $('monthlyBody').innerHTML = mh;
    if ($('monthlySummary')) {
      $('monthlySummary').textContent = r.has
        ? '월별 상환 스케줄 전체 보기 (' + r.months + '회차' + (r.graceMonths > 0 ? ' · 거치 ' + r.graceMonths + '개월 포함' : '') + ')'
        : '월별 상환 스케줄 전체 보기';
    }

    var warnEl = $('warnings');
    warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 입력 방식 ----------
  var METHOD_HINTS = {
    equal: '매월 원금과 이자를 합친 같은 금액을 납부합니다. 소득이 일정한 직장인에게 많이 쓰입니다.',
    principal: '매월 같은 원금에 남은 잔액의 이자를 더해 납부합니다. 첫 달 부담이 가장 크고 매월 줄어들며 총 이자가 가장 적습니다.',
    bullet: '기간 중에는 이자만 납부하고 만기에 원금 전액을 한 번에 갚습니다. 월 부담은 가장 적지만 총 이자는 가장 많습니다.'
  };

  function setMethod(newMethod) {
    if (!METHODS[newMethod]) return;
    methodMode = newMethod;
    document.querySelectorAll('.method-btn').forEach(function (b) {
      var on = b.getAttribute('data-method') === methodMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('methodHint')) $('methodHint').textContent = METHOD_HINTS[methodMode];
    render();
  }

  function applyUnitUI() {
    document.querySelectorAll('.unit-btn').forEach(function (b) {
      var on = b.getAttribute('data-unit') === termUnit;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('termUnit')) $('termUnit').textContent = termUnit === 'year' ? '년' : '개월';
    if ($('term')) $('term').placeholder = termUnit === 'year' ? '예: 10' : '예: 120';
  }

  function setTermUnit(newUnit, convert) {
    if (newUnit !== 'year' && newUnit !== 'month') return;
    if (newUnit === termUnit) return;
    var el = $('term');
    var v = num('term');
    if (convert && v > 0 && el) {
      if (newUnit === 'month') {
        el.value = Math.round(v * 12);
      } else {
        var yrs = v / 12;
        el.value = Math.round(yrs * 100) / 100;
      }
    }
    termUnit = newUnit;
    applyUnitUI();
    render();
  }

  // ---------- 예시 / 초기화 ----------
  var EXAMPLE = { amount: 10000, annualRate: 4.2, term: 10, method: 'equal', grace: 0 };

  function applyValues(v) {
    termUnit = 'year';
    applyUnitUI();
    $('amount').value = v.amount;
    $('annualRate').value = v.annualRate;
    $('term').value = v.term;
    $('grace').value = v.grace;
    setMethod(v.method);
    render();
  }

  function init() {
    if (!$('calcForm')) return;

    var form = $('calcForm');
    form.addEventListener('input', function () { render(); });
    form.addEventListener('change', function () { render(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    document.querySelectorAll('.method-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMethod(b.getAttribute('data-method')); });
    });
    document.querySelectorAll('.amount-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('amount').value = b.getAttribute('data-amount');
        render();
      });
    });
    document.querySelectorAll('.term-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        termUnit = 'year';
        applyUnitUI();
        $('term').value = b.getAttribute('data-years');
        render();
      });
    });
    document.querySelectorAll('.unit-btn').forEach(function (b) {
      b.addEventListener('click', function () { setTermUnit(b.getAttribute('data-unit'), true); });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      termUnit = 'year';
      applyUnitUI();
      $('amount').value = '';
      $('annualRate').value = '';
      $('term').value = '';
      $('grace').value = '';
      setMethod('equal');
      render();
    });

    setMethod('equal');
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
      buildSchedule: buildSchedule,
      buildYearly: buildYearly,
      METHODS: METHODS,
      METHOD_ORDER: METHOD_ORDER
    };
  }
})();
