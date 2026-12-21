/* 2026~2027 대출 갈아타기(대환) & 중도상환수수료 손익분기 계산기 (한국어 웹앱, 브라우저 전용)
 * 계산 가정:
 *  - 대환 금액 = 기존 대출 잔액(증액 없는 잔액 이내 대환 가정)
 *  - 중도상환수수료 = 잔액 × 수수료율 × 잔존일수 ÷ 1,095일(3년)
 *      실행 경과 m개월 → 잔존 비율 = max(0, 36 − m) ÷ 36, m ≥ 36이면 0원(3년 부과기간 경과)
 *      (원래 대출기간이 3년보다 짧은 전세대출 등은 분모가 그 대출기간이 되므로 별도 확인)
 *  - 인지세 고객 부담(총액의 50%, 인지세법): 5천만 원 이하 0원 /
 *      5천만 원 초과~1억 원 이하 35,000원 / 1억 원 초과~10억 원 이하 75,000원 / 10억 원 초과 175,000원
 *  - 총 갈아타기 비용 = 중도상환수수료 + 인지세(고객 부담) + 설정·기타 부대비용
 *  - 월 절감액(간이) = 잔액 × 금리차 ÷ 12, 손익분기 개월 = 총비용 ÷ 월 절감액
 *  - 현재·대환 후 월 상환액과 총 잔여 이자: 원리금균등·원금균등·만기일시 스케줄을 원 단위 반올림으로 계산
 *  - 순이익 = 총 잔여 이자 절감액 − 총 갈아타기 비용
 *  - 참고: 스케줄 기준 누적 회수 개월 = 매월 (현재 상환액 − 대환 후 상환액) 누적이 총비용 이상이 되는 첫 회차
 *  - 실제 금리·우대조건·일수 계산·법무비는 기관·약정서에 따라 달라질 수 있는 참고용 예상치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000;            // 만원 -> 원
  var FEE_DAYS = 1095;      // 3년 = 1,095일

  var METHODS = {
    equal: { key: 'equal', label: '원리금균등상환', short: '원리금균등', desc: '매월 같은 금액(원금+이자)을 납부' },
    principal: { key: 'principal', label: '원금균등상환', short: '원금균등', desc: '매월 같은 원금 + 남은 잔액의 이자' },
    bullet: { key: 'bullet', label: '만기일시상환', short: '만기일시', desc: '매월 이자만 납부, 만기에 원금 전액 상환' }
  };
  var METHOD_ORDER = ['equal', 'principal', 'bullet'];

  // 금리차 시나리오: 0.20·0.30·0.50·0.80·1.00%p (단위: 0.01%p)
  var SCENARIOS = [20, 30, 50, 80, 100];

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

  function fmtMonths(n) {
    if (n >= 12 && n % 12 === 0) return n + '개월 (' + (n / 12) + '년)';
    return n + '개월';
  }

  // 백분율 숫자(%p)를 `0.01%p` 정수 단위로 (예: 5.2% -> 520)
  function toH(pct) {
    return Math.round((Number(pct) || 0) * 100);
  }

  // ---------- 인지세 (고객 부담 50%) ----------
  function stampDuty(P) {
    if (P <= 50000000) return 0;
    if (P <= 100000000) return 35000;
    if (P <= 1000000000) return 75000;
    return 175000;
  }

  function stampDutyInfo(P) {
    if (P <= 0) return { value: 0, note: '대출 잔액을 입력하면 자동 계산됩니다.' };
    if (P <= 50000000) return { value: 0, note: '5,000만 원 이하 — 인지세 0원 (비과세)' };
    if (P <= 100000000) return { value: 35000, note: '5,000만 원 초과~1억 원 이하 — 총 7만 원의 50% = 3만 5,000원' };
    if (P <= 1000000000) return { value: 75000, note: '1억 원 초과~10억 원 이하 — 총 15만 원의 50% = 7만 5,000원' };
    return { value: 175000, note: '10억 원 초과 — 총 35만 원의 50% = 17만 5,000원' };
  }

  // ---------- 상환 스케줄 (월별, 원 단위) — 거치기간 없는 표준 스케줄 ----------
  // P: 원금(원), r: 월 이율(소수), m: 상환 개월, method: equal|principal|bullet
  function buildSchedule(P, r, m, method) {
    var rows = [];
    var balance = P;
    var k;

    if (m <= 0) return rows;

    if (method === 'bullet') {
      var bulletInterest = roundWon(P * r);
      for (k = 1; k <= m; k++) {
        if (k < m) {
          rows.push({ month: k, payment: bulletInterest, principal: 0, interest: bulletInterest, balance: P, phase: 'repay' });
        } else {
          rows.push({ month: k, payment: P + bulletInterest, principal: P, interest: bulletInterest, balance: 0, phase: 'repay' });
        }
      }
      return rows;
    }

    if (method === 'equal') {
      var basePay;
      if (r === 0) {
        basePay = roundWon(P / m);
      } else {
        var powv = Math.pow(1 + r, m);
        basePay = roundWon(P * r * powv / (powv - 1));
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
        rows.push({ month: k, payment: pay, principal: princ, interest: interest, balance: balance, phase: 'repay' });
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
      rows.push({ month: k, payment: pay2, principal: princ2, interest: interest2, balance: balance, phase: 'repay' });
    }
    return rows;
  }

  function calcMethod(P, r, m, method) {
    var schedule = buildSchedule(P, r, m, method);
    var totalInterest = 0;
    var totalPrincipal = 0;
    var i;
    for (i = 0; i < schedule.length; i++) {
      totalInterest += schedule[i].interest;
      totalPrincipal += schedule[i].principal;
    }
    var firstRow = schedule.length ? schedule[0] : null;
    var lastRow = schedule.length ? schedule[schedule.length - 1] : null;
    return {
      key: method,
      firstPayment: firstRow ? firstRow.payment : 0,
      lastPayment: lastRow ? lastRow.payment : 0,
      totalInterest: totalInterest,
      totalRepayment: totalPrincipal + totalInterest,
      schedule: schedule
    };
  }

  // ---------- 통합 계산 ----------
  // st: { principalWon, currentRate, newRate, months, method, elapsedMonths, feeRate, otherCostWon }
  //  currentRate / newRate / feeRate 는 소수(예: 5.2% -> 0.052)
  function compute(st) {
    st = st || {};
    var method = METHODS[st.method] ? st.method : 'equal';
    var principal = Math.max(0, Math.round(st.principalWon || 0));
    var currentRate = Math.max(0, Number(st.currentRate) || 0);
    var newRate = Math.max(0, Number(st.newRate) || 0);
    var months = Math.max(0, Math.floor(st.months || 0));
    var elapsedMonths = Math.max(0, Math.floor(st.elapsedMonths || 0));
    var feeRate = Math.max(0, Number(st.feeRate) || 0);
    var otherCost = Math.max(0, Math.round(st.otherCostWon || 0));
    var warnings = [];
    var valid = true;

    var curH = toH(currentRate * 100); // 소수 -> %p -> 0.01%p 정수
    var newH = toH(newRate * 100);
    var feeH = toH(feeRate * 100);
    var diffH = curH - newH;

    var has = valid && principal > 0 && months > 0;

    if (months > 600) {
      warnings.push('남은 상환기간이 600개월(50년)을 넘습니다. 입력한 기간이 맞는지 확인해 주세요.');
    }
    if (currentRate > 0.3 || newRate > 0.3) {
      warnings.push('금리가 30%를 넘습니다. 입력한 금리가 맞는지 확인해 주세요.');
    }
    if (feeRate > 0.02) {
      warnings.push('중도상환수수료율이 2%를 넘습니다. 2025년 1월 13일 이전 계약(1.2~1.4%대)인지 약정서를 확인해 주세요.');
    }

    var remainingRatio = elapsedMonths >= 36 ? 0 : (36 - elapsedMonths) / 36;
    var remainingDays = elapsedMonths >= 36 ? 0 : roundWon(FEE_DAYS * (36 - elapsedMonths) / 36);
    var elapsedDays = FEE_DAYS - remainingDays;

    if (!has) {
      return {
        has: false, valid: valid, method: method, principal: principal,
        currentRate: currentRate, newRate: newRate, months: months,
        elapsedMonths: elapsedMonths, feeRate: feeRate, otherCost: otherCost,
        curH: curH, newH: newH, feeH: feeH, diffH: diffH,
        remainingRatio: remainingRatio, remainingDays: remainingDays, elapsedDays: elapsedDays,
        fee: 0, stampDuty: 0, totalCost: 0,
        monthlySaving: 0, breakEvenTenths: null, breakEvenMonths: null, recoverable: false,
        exactBreakEven: null,
        current: { firstPayment: 0, lastPayment: 0, totalInterest: 0, totalRepayment: 0, schedule: [] },
        refinanced: { firstPayment: 0, lastPayment: 0, totalInterest: 0, totalRepayment: 0, schedule: [] },
        monthlyPaymentDiff: 0, totalInterestSavings: 0, netBenefit: 0,
        scenarios: [], verdict: 'idle', warnings: warnings
      };
    }

    var rCur = (curH / 10000) / 12;
    var rNew = (newH / 10000) / 12;

    var cur = calcMethod(principal, rCur, months, method);
    var ref = calcMethod(principal, rNew, months, method);

    // 중도상환수수료: 잔액 × 요율 × (36 - 경과개월) ÷ 36 (36개월 이상이면 0원)
    var fee = elapsedMonths >= 36 ? 0 : roundWon(principal * feeH * (36 - elapsedMonths) / (10000 * 36));
    var stamp = stampDuty(principal);
    var totalCost = fee + stamp + otherCost;

    // 간이 월 절감액 = 잔액 × 금리차 ÷ 12 (금리차는 0.01%p 정수 단위)
    var monthlySaving = roundWon(principal * diffH / (10000 * 12));

    var breakEvenTenths = null;
    var breakEvenMonths = null;
    var recoverable = false;
    var verdict = 'no_gain';

    if (diffH > 0) {
      // 손익분기 = 총비용 ÷ (잔액 × 금리차 ÷ 12) = 총비용 × 120,000 ÷ (잔액 × diffH)
      breakEvenTenths = Math.floor((totalCost * 1200000) / (principal * diffH) + 0.5 + 1e-9);
      breakEvenMonths = breakEvenTenths / 10;
      recoverable = (totalCost * 120000) <= (principal * diffH * months);
      verdict = recoverable ? 'recover' : 'unrecoverable';
    } else {
      verdict = 'no_gain';
    }

    // 스케줄 기준 누적 회수 개월 (매월 현재 상환액 − 대환 후 상환액 누적 ≥ 총비용)
    var exactBreakEven = null;
    if (diffH > 0) {
      if (totalCost === 0) {
        exactBreakEven = 0;
      } else {
        var cum = 0;
        for (var k = 0; k < months; k++) {
          cum += cur.schedule[k].payment - ref.schedule[k].payment;
          if (cum >= totalCost) { exactBreakEven = k + 1; break; }
        }
      }
    }

    var monthlyPaymentDiff = cur.firstPayment - ref.firstPayment;
    var totalInterestSavings = cur.totalInterest - ref.totalInterest;
    var netBenefit = totalInterestSavings - totalCost;

    // 금리차 시나리오
    var scenarios = SCENARIOS.map(function (spreadH) {
      var scNewH = Math.max(0, curH - spreadH);
      var scDiffH = curH - scNewH;
      var scRate = scNewH / 10000;
      var scRef = calcMethod(principal, scRate / 12, months, method);
      var scMonthly = roundWon(principal * scDiffH / (10000 * 12));
      var scTenths = null;
      var scRecover = false;
      if (scDiffH > 0) {
        scTenths = Math.floor((totalCost * 1200000) / (principal * scDiffH) + 0.5 + 1e-9);
        scRecover = (totalCost * 120000) <= (principal * scDiffH * months);
      }
      return {
        spreadH: spreadH,
        spreadPp: spreadH / 100,
        newRate: scRate,
        effectiveDiffH: scDiffH,
        monthlySaving: scMonthly,
        totalInterestSavings: cur.totalInterest - scRef.totalInterest,
        breakEvenTenths: scTenths,
        breakEvenMonths: scTenths === null ? null : scTenths / 10,
        recoverable: scRecover,
        active: diffH === spreadH
      };
    });

    // 경고 문구
    if (diffH < 0) {
      warnings.push('갈아탈 금리(' + (newH / 100).toFixed(2) + '%)가 현재 금리(' + (curH / 100).toFixed(2) +
        '%)보다 높습니다(금리 역전). 금리가 더 높은 대출로 갈아타면 이자 부담이 늘어 대환 이득이 없습니다.');
    } else if (diffH === 0) {
      warnings.push('현재 금리와 갈아탈 금리가 같습니다(0.00%p). 금리차가 없으면 갈아타기 비용만 발생하므로 손익분기를 계산할 수 없습니다.');
    }
    if (diffH > 0 && !recoverable) {
      warnings.push('남은 상환기간(' + months + '개월)이 손익분기(' + breakEvenMonths.toFixed(1) +
        '개월)보다 짧아 갈아타기 비용을 회수하지 못합니다.');
    }
    if (elapsedMonths > 0 && elapsedMonths < 6) {
      warnings.push('기존 대출 실행 후 ' + elapsedMonths + '개월 경과했습니다. 온라인·원스톱 대환대출 인프라는 아파트 주택담보대출은 실행 6개월, 보증부 전세대출은 3개월이 지나야 이용할 수 있습니다.');
    }

    return {
      has: true, valid: true, method: method, principal: principal,
      currentRate: currentRate, newRate: newRate, months: months,
      elapsedMonths: elapsedMonths, feeRate: feeRate, otherCost: otherCost,
      curH: curH, newH: newH, feeH: feeH, diffH: diffH,
      remainingRatio: remainingRatio, remainingDays: remainingDays, elapsedDays: elapsedDays,
      fee: fee, stampDuty: stamp, totalCost: totalCost,
      monthlySaving: monthlySaving,
      breakEvenTenths: breakEvenTenths, breakEvenMonths: breakEvenMonths,
      recoverable: recoverable, verdict: verdict,
      exactBreakEven: exactBreakEven,
      current: {
        firstPayment: cur.firstPayment, lastPayment: cur.lastPayment,
        totalInterest: cur.totalInterest, totalRepayment: cur.totalRepayment, schedule: cur.schedule
      },
      refinanced: {
        firstPayment: ref.firstPayment, lastPayment: ref.lastPayment,
        totalInterest: ref.totalInterest, totalRepayment: ref.totalRepayment, schedule: ref.schedule
      },
      monthlyPaymentDiff: monthlyPaymentDiff,
      totalInterestSavings: totalInterestSavings,
      netBenefit: netBenefit,
      scenarios: scenarios,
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
      currentRate: num('currentRate') / 100,
      newRate: num('newRate') / 100,
      months: readMonths(),
      elapsedMonths: Math.floor(num('elapsed')),
      feeRate: num('feeRate') / 100,
      otherCostWon: num('otherCost') * W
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

    // 인지세 미리보기
    var stampEl = $('stampPreview');
    if (stampEl) {
      var info = stampDutyInfo(r.principal);
      stampEl.innerHTML = '<strong>인지세 고객 부담: ' + esc(fmtWon(info.value)) + '</strong> · ' + esc(info.note);
    }

    if (!r.has) {
      mainAmount.textContent = '—';
      mainSub.textContent = '대출 잔액·현재 금리·갈아탈 금리·남은 상환기간을 입력하면 중도상환수수료·인지세와 손익분기 개월을 바로 계산합니다.';
      if (badge) badge.style.display = 'none';
      if (refund) refund.style.display = 'none';
      $('statCost').textContent = '0원';
      $('statMonthly').textContent = '0원';
      $('statSaving').textContent = '0원';
    } else {
      $('statCost').textContent = fmtWon(r.totalCost);
      $('statMonthly').textContent = (r.monthlyPaymentDiff > 0 ? '' : '') + fmtWon(r.monthlyPaymentDiff);
      $('statSaving').textContent = fmtWon(r.totalInterestSavings);

      if (r.verdict === 'no_gain') {
        mainAmount.textContent = '이득 없음';
        if (badge) {
          badge.style.display = 'inline-block';
          badge.className = 'res-badge floor';
          badge.textContent = r.diffH < 0 ? '금리 역전 — 대환 이득 없음' : '금리차 0.00%p — 손익분기 없음';
        }
        mainSub.innerHTML = r.diffH < 0
          ? esc('현재 금리보다 갈아탈 금리가 ' + (Math.abs(r.diffH) / 100).toFixed(2) + '%p 높아 금리 역전 상태입니다. 총 갈아타기 비용 ' + fmtWon(r.totalCost) + ' · 월 상환액 차이 ' + fmtWon(r.monthlyPaymentDiff) + '.')
          : esc('현재 금리와 갈아탈 금리가 같아(0.00%p) 금리차가 없습니다. 총 갈아타기 비용 ' + fmtWon(r.totalCost) + ' · 월 상환액 차이 ' + fmtWon(r.monthlyPaymentDiff) + '.');
      } else {
        mainAmount.textContent = r.breakEvenMonths.toFixed(1) + '개월';
        if (badge) {
          badge.style.display = 'inline-block';
          badge.className = 'res-badge ' + (r.recoverable ? 'cap' : 'floor');
          badge.textContent = r.recoverable ? '남은 기간 내 회수 가능' : '남은 기간 내 회수 불가';
        }
        var subLine = '총 갈아타기 비용 ' + fmtWon(r.totalCost) + ' ÷ 월 절감액 ' + fmtWon(r.monthlySaving) +
          ' (금리차 ' + (r.diffH / 100).toFixed(2) + '%p) · 남은 기간 ' + fmtMonths(r.months);
        if (r.exactBreakEven !== null) {
          subLine += '<br>실제 상환 스케줄 기준 누적 회수: ' + (r.exactBreakEven === 0 ? '즉시 (비용 없음)' : '약 ' + r.exactBreakEven + '개월');
        }
        if (r.elapsedMonths >= 36) {
          subLine += ' · 실행 36개월 이상 경과로 중도상환수수료 0원';
        }
        mainSub.innerHTML = esc(subLine).replace(/&lt;br&gt;/g, '<br>');
      }

      if (refund) {
        refund.style.display = 'block';
        var sign = r.netBenefit > 0 ? '+' : '';
        refund.innerHTML = '부대비용 제외 순이익 (총 잔여 이자 절감 − 갈아타기 비용)<strong>' +
          esc(sign + fmtWon(r.netBenefit)) + '</strong>' +
          '중도상환수수료 ' + esc(fmtWon(r.fee)) + ' · 인지세 ' + esc(fmtWon(r.stampDuty)) +
          ' · 기타 ' + esc(fmtWon(r.otherCost)) +
          (r.netBenefit <= 0 && r.diffH > 0 ? '<br>남은 기간 전체로도 갈아타기 비용을 회수하지 못합니다.' : '');
      }
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      var mInfo = METHODS[r.method];
      h += '<tr class="section-row"><td colspan="2">1. 갈아타기 비용</td></tr>';
      h += row('대출 잔액 (대환 금액)', fmtWon(r.principal));
      h += row('중도상환수수료율', (r.feeH / 100).toFixed(2) + '%');
      if (r.elapsedMonths >= 36) {
        h += row('실행 경과', esc(r.elapsedMonths + '개월 — 3년(1,095일) 경과, 부과기간 종료'));
        h += row('중도상환수수료', '0원 (3년 경과 면제)', '', 'zero');
      } else {
        h += row('실행 경과 · 잔존일수', esc(r.elapsedMonths + '개월 · 잔존 ' + r.remainingDays + '일 / 1,095일 (' + (r.remainingRatio * 100).toFixed(1) + '%)'));
        h += row('중도상환수수료 (잔액 × 요율 × 잔존일수 ÷ 1,095)', fmtWon(r.fee));
      }
      h += row('인지세 (고객 부담 50%)', fmtWon(r.stampDuty), '', r.stampDuty === 0 ? 'zero' : '');
      h += row('설정·기타 부대비용', fmtWon(r.otherCost), '', r.otherCost === 0 ? 'zero' : '');
      h += row('총 갈아타기 비용', fmtWon(r.totalCost), 'total');

      h += '<tr class="section-row"><td colspan="2">2. 현재 대출 vs 대환 후 (' + esc(mInfo.short) + ' · ' + r.months + '개월)</td></tr>';
      h += row('현재 금리 ' + (r.curH / 100).toFixed(2) + '% — 월 상환액 (첫 달)', fmtWon(r.current.firstPayment));
      h += row('대환 금리 ' + (r.newH / 100).toFixed(2) + '% — 월 상환액 (첫 달)', fmtWon(r.refinanced.firstPayment));
      h += row('월 상환액 차이 (첫 달)', fmtWon(r.monthlyPaymentDiff), '', r.monthlyPaymentDiff < 0 ? 'zero' : '');
      h += row('현재 총 잔여 이자', fmtWon(r.current.totalInterest));
      h += row('대환 후 총 잔여 이자', fmtWon(r.refinanced.totalInterest));
      h += row('총 잔여 이자 절감액', fmtWon(r.totalInterestSavings), '', r.totalInterestSavings < 0 ? 'zero' : '');
      h += row('부대비용 제외 순이익 (절감액 − 총비용)', fmtWon(r.netBenefit), 'total', r.netBenefit < 0 ? 'zero' : '');

      h += '<tr class="section-row"><td colspan="2">3. 손익분기</td></tr>';
      h += row('금리차', (r.diffH / 100).toFixed(2) + '%p');
      h += row('월 절감액 (잔액 × 금리차 ÷ 12)', fmtWon(r.monthlySaving));
      if (r.breakEvenMonths === null) {
        h += row('손익분기 개월 (총비용 ÷ 월 절감액)', '계산 불가 (금리차 0 이하)');
        h += row('판정', '대환 이득 없음');
      } else {
        h += row('손익분기 개월 (총비용 ÷ 월 절감액)', r.breakEvenMonths.toFixed(1) + '개월', 'total');
        h += row('스케줄 기준 누적 회수 (참고)', r.exactBreakEven === null ? '남은 기간 내 회수 불가' :
          (r.exactBreakEven === 0 ? '즉시 (비용 없음)' : r.exactBreakEven + '개월'));
        h += row('판정', r.recoverable ? '남은 기간(' + r.months + '개월) 내 회수 가능' : '남은 기간(' + r.months + '개월) 내 회수 불가');
      }
    } else {
      h += '<tr><td>대출 잔액과 금리를 입력하면 중도상환수수료·인지세·총 갈아타기 비용과 손익분기가 여기에 표시됩니다.</td><td class="num">—</td></tr>';
    }
    $('breakdownBody').innerHTML = h;

    // 경고
    var w = '';
    for (var i = 0; i < r.warnings.length; i++) {
      w += '<p>' + esc(r.warnings[i]) + '</p>';
    }
    $('warnings').innerHTML = w;

    // 금리차 시나리오 표
    var sh = '';
    if (r.has) {
      for (var j = 0; j < r.scenarios.length; j++) {
        var sc = r.scenarios[j];
        var beTxt = sc.breakEvenMonths === null ? '—' : sc.breakEvenMonths.toFixed(1) + '개월';
        var verdictTxt = sc.breakEvenMonths === null ? '이득 없음' : (sc.recoverable ? '회수 가능' : '회수 불가');
        sh += '<tr' + (sc.active ? ' class="current"' : '') + '>' +
          '<td>' + sc.spreadPp.toFixed(1) + '%p</td>' +
          '<td>' + (sc.newRate * 100).toFixed(2) + '%</td>' +
          '<td>' + fmtWon(sc.monthlySaving) + '</td>' +
          '<td>' + fmtWon(sc.totalInterestSavings) + '</td>' +
          '<td>' + beTxt + '</td>' +
          '<td' + (sc.recoverable ? ' class="save"' : '') + '>' + verdictTxt + '</td>' +
          '</tr>';
      }
    }
    $('scenarioBody').innerHTML = sh;
    var noteEl = $('scenarioNote');
    if (noteEl) {
      if (!r.has) {
        noteEl.textContent = '대출 잔액·금리·남은 상환기간을 입력하면 금리차별 손익분기 비교표가 표시됩니다.';
      } else {
        var clampNote = '';
        if (r.curH < 100) {
          clampNote = ' 현재 금리(' + (r.curH / 100).toFixed(2) + '%)보다 큰 금리차는 대환 금리를 0%로 두고 계산합니다.';
        }
        var hasActive = false;
        for (var k = 0; k < r.scenarios.length; k++) {
          if (r.scenarios[k].active) { hasActive = true; break; }
        }
        noteEl.textContent = '현재 금리 ' + (r.curH / 100).toFixed(2) + '%에서 각 금리차를 뺀 대환 금리를 가정합니다. 월 절감액 = 잔액 × 금리차 ÷ 12, 총 이자 절감은 ' +
          METHODS[r.method].short + ' ' + r.months + '개월 스케줄 기준입니다. ' +
          (hasActive ? '음영 행은 입력한 금리차(' + (r.diffH / 100).toFixed(2) + '%p)와 같은 시나리오입니다.' : '입력한 금리차(' + (r.diffH / 100).toFixed(2) + '%p)와 정확히 같은 시나리오는 없어 음영 표시가 없습니다.') + clampNote;
      }
    }
  }

  // ---------- 방식/단위 UI ----------
  function setMethod(method) {
    if (!METHODS[method]) method = 'equal';
    methodMode = method;
    document.querySelectorAll('.method-btn').forEach(function (b) {
      var on = b.getAttribute('data-method') === method;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var hint = $('methodHint');
    if (hint) {
      var hints = {
        equal: '매월 원금과 이자를 합친 같은 금액을 납부합니다. 소득이 일정한 직장인에게 많이 쓰입니다.',
        principal: '매월 같은 원금에 남은 잔액의 이자를 더해 납부합니다. 첫 달 부담이 크고 매월 줄어듭니다.',
        bullet: '기간 중에는 이자만 내고 만기에 원금을 한 번에 갚습니다. 전세대출·한도대출에 많이 쓰입니다.'
      };
      hint.textContent = hints[method];
    }
    render();
  }

  function applyUnitUI() {
    var unitLabel = $('termUnit');
    if (unitLabel) unitLabel.textContent = termUnit === 'month' ? '개월' : '년';
    document.querySelectorAll('.unit-btn').forEach(function (b) {
      var on = b.getAttribute('data-unit') === termUnit;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setTermUnit(newUnit, convert) {
    if (newUnit !== 'year' && newUnit !== 'month') return;
    if (newUnit === termUnit) return;
    var el = $('term');
    if (convert && el && el.value !== '') {
      var v = num('term');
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
  // 가이드 예시: 3억·현재 5.2%→4.4%(0.8%p)·30년 원리금균등·실행 12개월 경과·수수료율 0.65%·기타 0
  var EXAMPLE = {
    amount: 30000, currentRate: 5.2, newRate: 4.4, term: 30,
    method: 'equal', elapsed: 12, feeRate: 0.65, otherCost: 0
  };

  function applyValues(v) {
    termUnit = 'year';
    applyUnitUI();
    $('amount').value = v.amount;
    $('currentRate').value = v.currentRate;
    $('newRate').value = v.newRate;
    $('term').value = v.term;
    $('elapsed').value = v.elapsed;
    $('feeRate').value = v.feeRate;
    $('otherCost').value = v.otherCost;
    methodMode = v.method;
    document.querySelectorAll('.method-btn').forEach(function (b) {
      var on = b.getAttribute('data-method') === v.method;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var hint = $('methodHint');
    if (hint) {
      var hints = {
        equal: '매월 원금과 이자를 합친 같은 금액을 납부합니다. 소득이 일정한 직장인에게 많이 쓰입니다.',
        principal: '매월 같은 원금에 남은 잔액의 이자를 더해 납부합니다. 첫 달 부담이 크고 매월 줄어듭니다.',
        bullet: '기간 중에는 이자만 내고 만기에 원금을 한 번에 갚습니다. 전세대출·한도대출에 많이 쓰입니다.'
      };
      hint.textContent = hints[v.method];
    }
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
    document.querySelectorAll('.elapsed-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('elapsed').value = b.getAttribute('data-months');
        render();
      });
    });
    document.querySelectorAll('.fee-preset').forEach(function (b) {
      b.addEventListener('click', function () {
        $('feeRate').value = b.getAttribute('data-rate');
        render();
      });
    });

    var exampleBtn = $('exampleBtn');
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyValues(EXAMPLE); });

    var resetBtn = $('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      termUnit = 'year';
      applyUnitUI();
      $('amount').value = '';
      $('currentRate').value = '';
      $('newRate').value = '';
      $('term').value = '';
      $('elapsed').value = '';
      $('feeRate').value = '';
      $('otherCost').value = '';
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
      calcMethod: calcMethod,
      stampDuty: stampDuty,
      METHODS: METHODS,
      METHOD_ORDER: METHOD_ORDER,
      SCENARIOS: SCENARIOS
    };
  }
})();
