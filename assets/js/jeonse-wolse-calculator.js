/* 2026~2027 전월세 전환율 & 월세·전세대출 비교 계산기 (한국어 웹앱, 브라우저 전용)
 * 근거:
 *  - 주택임대차보호법 제7조의2(월차임 전환 시 산정률의 제한)·제10조, 같은 법 시행령 제9조
 *      법정 전환율 상한 = min(연 10%, 한국은행 기준금리 + 연 2.0%p)
 *      2026-11-26 기준금리 3.25% → 상한 5.25%
 *  - 조세특례제한법 제95조의2(월세액 세액공제): 총급여 5,500만 원 이하 17%, 5,500만 원 초과~8,000만 원 이하 15%,
 *      월세액 연 1,000만 원 한도
 *  - 소득세법 제52조·시행령 제112조(주택임차차입금 원리금 상환액 소득공제): 원리금 상환액의 40%, 연 400만 원 한도
 *      (주택청약종합저축 소득공제와 합산 400만 원 한도)
 *  - 소득세법 제47조·제55조(근로소득공제·누진세율), 지방소득세 10%
 * 계산 가정:
 *  - 전환: 보증금 증감분 × 전환율 ÷ 12를 월세로 전환(원 미만 반올림), 월세→보증금은 월세 감소분 × 12 ÷ 전환율
 *  - 비교: 전세대출은 이자만 납부(원금 상환 없음) 가정, 전세대출 = max(0, 전세보증금 − 보유 현금)
 *          월세 보증금은 보유 현금에서 지출(대출 없음) 가정
 *          세금 추정: 총급여 − 근로소득공제 − 기본공제(본인 1인 150만 원) − 4대보험료 근로자 부담 추정
 *          소득공제 절감액 = (공제 전 산출세액 − 공제 후 산출세액) × 1.1(지방소득세 포함)
 *          월세 세액공제 = min(연 월세, 1,000만 원) × 17%/15% (산출세액 한도), 지방소득세 감소분 포함
 *  - 실제 금융기관 일수 계산·기회비용·보증료·관리비·변동금리·다른 세액공제는 반영하지 않은 참고용 예상치
 * 입력값은 서버로 전송·저장되지 않습니다.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var W = 10000; // 만원 -> 원

  // ---------- 공식 기준값 (2026-12-21 확인) ----------
  var BASE_RATE_PCT = 3.25;      // 한국은행 기준금리 (2026-11-26 0.25%p 인상 후 유지)
  var LEGAL_SPREAD_PCT = 2.0;    // 주택임대차보호법 시행령 제9조 제2호
  var LEGAL_MAX_PCT = 10.0;      // 같은 조 제1호 (연 1할)
  var LEGAL_CAP_PCT = Math.min(LEGAL_MAX_PCT, BASE_RATE_PCT + LEGAL_SPREAD_PCT); // 5.25%
  var RENT_CREDIT_LIMIT = 10000000; // 월세액 세액공제 연 한도 1,000만 원
  var LOAN_DED_RATE = 0.40;         // 주택임차차입금 원리금 상환액 소득공제율 40%
  var LOAN_DED_CAP = 4000000;       // 연 400만 원 한도 (주택청약종합저축 공제와 합산)
  var BASIC_DEDUCTION = 1500000;    // 기본공제 본인 1인 가정

  // ---------- 유틸 ----------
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

  function fmtManWon(n) {
    n = Math.round(n || 0);
    if (n <= 0) return '0원';
    if (n >= 100000000) return (n / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억 원';
    return Math.round(n / 10000).toLocaleString('ko-KR') + '만 원';
  }

  // ---------- 세금 추정 함수 (연말정산 계산기와 같은 2026년 기준) ----------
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

  function marginalRate(taxBase) {
    if (taxBase <= 0) return 0;
    var edges = [14000000, 50000000, 88000000, 150000000, 300000000, 500000000, 1000000000];
    var rates = [0.06, 0.15, 0.24, 0.35, 0.38, 0.40, 0.42, 0.45];
    for (var i = 0; i < edges.length; i++) {
      if (taxBase <= edges[i]) return rates[i];
    }
    return rates[rates.length - 1];
  }

  function floor10(x) {
    return Math.floor(x / 10 + 1e-6) * 10;
  }

  // 2026년 4대보험료 근로자 부담 추정 (연말정산 계산기와 동일)
  function estimateInsurance(grossAnnual) {
    if (grossAnnual <= 0) return 0;
    var m = grossAnnual / 12;
    var npBase = Math.min(m, 6590000);
    var np = floor10(npBase * 0.0475);
    var hi = Math.min(floor10(m * 0.03595), 4591740);
    var lt = floor10(hi * (0.9448 / 7.19));
    var ei = floor10(m * 0.009);
    return (np + hi + lt + ei) * 12;
  }

  // ---------- 1) 보증금 ↔ 월세 전환 계산 ----------
  // st: { mode: 'depositToRent'|'rentToDeposit', rateMode: 'legal'|'manual', manualRatePct,
  //       currentDepositWon, currentMonthlyWon, targetDepositWon, targetMonthlyWon }
  function computeConversion(st) {
    st = st || {};
    var mode = st.mode === 'rentToDeposit' ? 'rentToDeposit' : 'depositToRent';
    var rateMode = st.rateMode === 'manual' ? 'manual' : 'legal';
    var legalCapPct = LEGAL_CAP_PCT;
    var manualRatePct = Number(st.manualRatePct);
    if (!isFinite(manualRatePct) || manualRatePct < 0) manualRatePct = 0;
    var appliedRatePct = rateMode === 'manual' ? manualRatePct : legalCapPct;
    var rate = appliedRatePct / 100;

    var curDeposit = Math.max(0, Math.round(st.currentDepositWon || 0));
    var curMonthly = Math.max(0, Math.round(st.currentMonthlyWon || 0));
    var targetDeposit = Math.max(0, Math.round(st.targetDepositWon || 0));
    var targetMonthly = Math.max(0, Math.round(st.targetMonthlyWon || 0));

    var warnings = [];
    var valid = true;

    if (rateMode === 'manual') {
      if (manualRatePct <= 0) {
        warnings.push('전환율을 0보다 크게 입력해 주세요.');
        valid = false;
      } else if (manualRatePct > legalCapPct + 1e-9) {
        warnings.push('입력한 전환율 ' + manualRatePct.toFixed(2) + '%는 법정 상한 ' + legalCapPct.toFixed(2) +
          '%(기준금리 ' + BASE_RATE_PCT.toFixed(2) + '% + 연 ' + LEGAL_SPREAD_PCT.toFixed(1) +
          '%p)보다 높습니다. 존속 중인 임대차에서 보증금을 월세로 전환할 때는 법정 상한 초과분이 무효가 될 수 있습니다(주택임대차보호법 제7조의2·제10조).');
      }
      if (manualRatePct > 30) {
        warnings.push('전환율이 30%를 넘습니다. 입력한 전환율이 맞는지 확인해 주세요.');
      }
    }

    var newDeposit = curDeposit;
    var newMonthly = curMonthly;
    var convertedAmount = 0;   // 보증금 → 월세 전환금액 (보증금 감소분)
    var monthlyIncrease = 0;   // 월세 증가분
    var monthlyDecrease = 0;   // 월세 감소분
    var depositIncrease = 0;   // 보증금 증가분
    var has = false;

    if (rate > 0) {
      if (mode === 'depositToRent') {
        if (curDeposit <= 0) {
          valid = false;
        } else if (targetDeposit > curDeposit) {
          warnings.push('변경 후 보증금(' + fmtWon(targetDeposit) + ')은 현재 보증금(' + fmtWon(curDeposit) +
            ')보다 클 수 없습니다. 보증금을 늘려 월세를 줄이려면 "월세 → 보증금"을 선택하세요.');
          valid = false;
        } else {
          convertedAmount = curDeposit - targetDeposit;
          if (convertedAmount <= 0) {
            warnings.push('변경 후 보증금이 현재 보증금과 같아 전환할 금액이 0원입니다.');
          } else {
            monthlyIncrease = roundWon(convertedAmount * rate / 12);
            newMonthly = curMonthly + monthlyIncrease;
            newDeposit = targetDeposit;
            has = valid;
          }
        }
      } else {
        if (curMonthly <= 0) {
          valid = false;
        } else if (targetMonthly > curMonthly) {
          warnings.push('변경 후 월세(' + fmtWon(targetMonthly) + ')는 현재 월세(' + fmtWon(curMonthly) +
            ')보다 클 수 없습니다. 월세를 늘려 보증금을 줄이려면 "보증금 → 월세"를 선택하세요.');
          valid = false;
        } else {
          monthlyDecrease = curMonthly - targetMonthly;
          if (monthlyDecrease <= 0) {
            warnings.push('변경 후 월세가 현재 월세와 같아 전환할 금액이 0원입니다.');
          } else {
            depositIncrease = roundWon(monthlyDecrease * 12 / rate);
            newDeposit = curDeposit + depositIncrease;
            newMonthly = targetMonthly;
            has = valid;
          }
        }
      }
    } else {
      valid = false;
    }

    // 환산보증금 = 보증금 + (월세 × 12 ÷ 전환율)
    var equivBefore = rate > 0 ? roundWon(curDeposit + curMonthly * 12 / rate) : 0;
    var equivAfter = rate > 0 ? roundWon(newDeposit + newMonthly * 12 / rate) : 0;

    return {
      has: has,
      valid: valid,
      mode: mode,
      rateMode: rateMode,
      baseRatePct: BASE_RATE_PCT,
      legalCapPct: legalCapPct,
      appliedRatePct: appliedRatePct,
      rate: rate,
      currentDeposit: curDeposit,
      currentMonthly: curMonthly,
      targetDeposit: targetDeposit,
      targetMonthly: targetMonthly,
      newDeposit: newDeposit,
      newMonthly: newMonthly,
      convertedAmount: convertedAmount,
      monthlyIncrease: monthlyIncrease,
      monthlyDecrease: monthlyDecrease,
      depositIncrease: depositIncrease,
      annualNewMonthly: newMonthly * 12,
      annualIncrease: monthlyIncrease * 12,
      annualDecrease: monthlyDecrease * 12,
      equivBefore: equivBefore,
      equivAfter: equivAfter,
      warnings: warnings
    };
  }

  // ---------- 2) 전세(대출 이자) vs 월세(세액공제) 실질 주거비 비교 ----------
  // st: { grossWon, jeonseDepositWon, cashWon, loanRatePct, wolseDepositWon, wolseMonthlyWon, eligible }
  function computeCompare(st) {
    st = st || {};
    var gross = Math.max(0, Math.round(st.grossWon || 0));
    var jDeposit = Math.max(0, Math.round(st.jeonseDepositWon || 0));
    var cash = Math.max(0, Math.round(st.cashWon || 0));
    var loanRatePct = Number(st.loanRatePct);
    if (!isFinite(loanRatePct) || loanRatePct < 0) loanRatePct = 0;
    var loanRate = loanRatePct / 100;
    var wDeposit = Math.max(0, Math.round(st.wolseDepositWon || 0));
    var wMonthly = Math.max(0, Math.round(st.wolseMonthlyWon || 0));
    var eligible = st.eligible !== false;

    var warnings = [];

    // 세금 기초 추정
    var earnedDed = roundWon(calcEarnedIncomeDeduction(gross));
    var earnedIncome = gross - earnedDed;
    var insuranceDed = estimateInsurance(gross);
    var taxBase0 = Math.max(0, earnedIncome - BASIC_DEDUCTION - insuranceDed);
    var taxBefore = roundWon(calcTax(taxBase0));
    var marginal = marginalRate(taxBase0);

    // 전세
    var loan = Math.max(0, jDeposit - cash);
    var annualInterest = roundWon(loan * loanRate);
    var monthlyInterest = roundWon(annualInterest / 12);
    var deductionRaw = roundWon(annualInterest * LOAN_DED_RATE);
    var deduction = Math.min(deductionRaw, LOAN_DED_CAP);
    var deductionLimited = deductionRaw > LOAN_DED_CAP;
    var jeonseTaxBaseAfter = Math.max(0, taxBase0 - deduction);
    var jeonseTaxAfter = roundWon(calcTax(jeonseTaxBaseAfter));
    var jeonseIncomeTaxSaving = eligible ? Math.max(0, taxBefore - jeonseTaxAfter) : 0;
    var jeonseLocalSaving = roundWon(jeonseIncomeTaxSaving * 0.10);
    var jeonseTaxSaving = jeonseIncomeTaxSaving + jeonseLocalSaving;
    var jeonseAnnualNet = annualInterest - jeonseTaxSaving;
    var jeonseMonthlyNet = roundWon(jeonseAnnualNet / 12);

    // 월세
    var annualRent = wMonthly * 12;
    var creditBase = Math.min(annualRent, RENT_CREDIT_LIMIT);
    var creditRate = 0;
    if (gross > 0 && gross <= 55000000) creditRate = 0.17;
    else if (gross > 55000000 && gross <= 80000000) creditRate = 0.15;
    var creditRaw = roundWon(creditBase * creditRate);
    var rentCredit = eligible ? Math.min(creditRaw, taxBefore) : 0;
    var creditLimited = eligible && creditRaw > taxBefore;
    var rentLocalSaving = roundWon(rentCredit * 0.10);
    var rentTaxSaving = rentCredit + rentLocalSaving;
    var wolseAnnualNet = annualRent - rentTaxSaving;
    var wolseMonthlyNet = roundWon(wolseAnnualNet / 12);

    // 비교
    var diffAnnual = jeonseAnnualNet - wolseAnnualNet; // > 0이면 월세가 유리
    var winner = diffAnnual > 0 ? 'wolse' : (diffAnnual < 0 ? 'jeonse' : 'tie');
    var absDiffAnnual = Math.abs(diffAnnual);
    var absDiffMonthly = roundWon(absDiffAnnual / 12);
    var maxNet = Math.max(jeonseAnnualNet, wolseAnnualNet);
    var jeonseShare = maxNet > 0 ? jeonseAnnualNet / maxNet : 0;
    var wolseShare = maxNet > 0 ? wolseAnnualNet / maxNet : 0;

    var has = gross > 0 && jDeposit > 0 && wMonthly > 0;

    if (gross > 0 && gross <= 80000000 && wMonthly > 0 && !eligible) {
      warnings.push('무주택 세대주 요건을 체크하지 않아 월세 세액공제와 전세대출 이자 소득공제를 반영하지 않았습니다.');
    }
    if (gross > 80000000 && wMonthly > 0) {
      warnings.push('총급여가 8,000만 원을 넘어 월세 세액공제 대상에서 제외됩니다(공제율 0%).');
    }
    if (deductionLimited && eligible) {
      warnings.push('전세대출 이자 소득공제는 연 400만 원이 한도라 초과분 ' + fmtWon(deductionRaw - LOAN_DED_CAP) +
        '은 공제에서 제외했습니다. 주택청약종합저축 소득공제와 합산해 400만 원이 한도입니다.');
    }
    if (creditLimited) {
      warnings.push('월세 세액공제액(' + fmtWon(creditRaw) + ')이 산출세액 추정액(' + fmtWon(taxBefore) +
        ')을 넘어 산출세액 한도까지만 반영했습니다.');
    }
    if (eligible && gross > 0 && gross <= 80000000 && annualRent > RENT_CREDIT_LIMIT) {
      warnings.push('월세 세액공제는 연 1,000만 원까지만 공제됩니다. 초과분 ' + fmtWon(annualRent - RENT_CREDIT_LIMIT) + '은 공제 대상에서 빠집니다.');
    }
    if (wDeposit > cash && wMonthly > 0) {
      warnings.push('월세 보증금(' + fmtWon(wDeposit) + ')이 보유 현금(' + fmtWon(cash) +
        ')보다 큽니다. 이 계산기는 월세 보증금을 보유 현금으로 낸다고 가정하며, 보증금 대출 이자는 반영하지 않습니다.');
    }
    if (jDeposit > 0 && cash >= jDeposit) {
      warnings.push('보유 현금이 전세 보증금보다 커서 전세대출이 0원입니다.');
    }
    if (loanRatePct > 20) {
      warnings.push('전세대출 금리가 20%를 넘습니다. 입력한 금리를 확인해 주세요.');
    }

    return {
      has: has,
      gross: gross,
      earnedDed: earnedDed,
      earnedIncome: earnedIncome,
      basicDeduction: BASIC_DEDUCTION,
      insuranceDed: insuranceDed,
      taxBase0: taxBase0,
      taxBefore: taxBefore,
      marginalRate: marginal,
      jeonse: {
        deposit: jDeposit,
        cashUsed: Math.min(cash, jDeposit),
        loan: loan,
        loanRatePct: loanRatePct,
        annualInterest: annualInterest,
        monthlyInterest: monthlyInterest,
        deductionRaw: deductionRaw,
        deduction: deduction,
        deductionLimited: deductionLimited,
        taxBaseAfter: jeonseTaxBaseAfter,
        incomeTaxSaving: jeonseIncomeTaxSaving,
        localTaxSaving: jeonseLocalSaving,
        taxSaving: jeonseTaxSaving,
        annualNet: jeonseAnnualNet,
        monthlyNet: jeonseMonthlyNet
      },
      wolse: {
        deposit: wDeposit,
        monthly: wMonthly,
        annualRent: annualRent,
        creditBase: creditBase,
        creditRate: creditRate,
        creditRaw: creditRaw,
        credit: rentCredit,
        creditLimited: creditLimited,
        incomeTaxSaving: rentCredit,
        localTaxSaving: rentLocalSaving,
        taxSaving: rentTaxSaving,
        annualNet: wolseAnnualNet,
        monthlyNet: wolseMonthlyNet
      },
      diffAnnual: diffAnnual,
      absDiffAnnual: absDiffAnnual,
      absDiffMonthly: absDiffMonthly,
      winner: winner,
      jeonseShare: jeonseShare,
      wolseShare: wolseShare,
      warnings: warnings
    };
  }

  // ---------- 상태 ----------
  var convMode = 'depositToRent';
  var convRateMode = 'legal';

  function readConversionState() {
    return {
      mode: convMode,
      rateMode: convRateMode,
      manualRatePct: num('manualRate'),
      currentDepositWon: num('curDeposit') * W,
      currentMonthlyWon: num('curMonthly') * W,
      targetDepositWon: num('targetDeposit') * W,
      targetMonthlyWon: num('targetMonthly') * W
    };
  }

  function readCompareState() {
    var el = $('eligible');
    return {
      grossWon: num('gross') * W,
      jeonseDepositWon: num('jeonseDeposit') * W,
      cashWon: num('cash') * W,
      loanRatePct: num('loanRate'),
      wolseDepositWon: num('wolseDeposit') * W,
      wolseMonthlyWon: num('wolseMonthly') * W,
      eligible: el ? !!el.checked : true
    };
  }

  // ---------- 렌더링: 전환 탭 ----------
  function row(label, value, cls, valueCls) {
    return '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num' +
      (valueCls ? ' ' + valueCls : '') + '">' + value + '</td></tr>';
  }

  function renderConversion() {
    if (!$('convForm')) return;
    var st = readConversionState();
    var r = computeConversion(st);

    var mainLabel = $('convLabel');
    var mainAmount = $('convAmount');
    var mainBadge = $('convBadge');
    var mainSub = $('convSub');
    var refBox = $('convRefund');
    var heading = $('convBreakHead');
    var rateHint = $('rateHint');

    if (rateHint) {
      rateHint.textContent = convRateMode === 'legal'
        ? '법정 상한 자동 적용: 한국은행 기준금리 ' + BASE_RATE_PCT.toFixed(2) + '% + 연 ' + LEGAL_SPREAD_PCT.toFixed(1) +
          '%p = ' + LEGAL_CAP_PCT.toFixed(2) + '% (연 10%와 비교해 낮은 비율)'
        : '직접 입력한 전환율을 적용합니다. 법정 상한 ' + LEGAL_CAP_PCT.toFixed(2) + '%를 넘으면 경고가 표시됩니다.';
    }

    if (!r.has) {
      if (mainLabel) mainLabel.textContent = convMode === 'depositToRent' ? '변경 후 월세' : '변경 후 보증금';
      if (mainAmount) mainAmount.textContent = '0원';
      if (mainBadge) mainBadge.style.display = 'none';
      if (mainSub) mainSub.textContent = convMode === 'depositToRent'
        ? '현재 보증금·월세와 변경 후 보증금을 입력하면 월세가 바로 계산됩니다.'
        : '현재 보증금·월세와 변경 후 월세를 입력하면 보증금이 바로 계산됩니다.';
      if (refBox) refBox.style.display = 'none';
      $('convStat1').textContent = '0원';
      $('convStat2').textContent = '0원';
      $('convStat3').textContent = '0원';
      $('convStat1K').textContent = convMode === 'depositToRent' ? '월세 증가액' : '보증금 증가액';
      $('convStat2K').textContent = convMode === 'depositToRent' ? '연간 월세' : '변경 후 보증금';
      $('convStat3K').textContent = convMode === 'depositToRent' ? '전환금액 (보증금 감소)' : '연간 월세 감소';
    } else {
      if (mainLabel) mainLabel.textContent = convMode === 'depositToRent' ? '변경 후 월세 (월)' : '변경 후 보증금';
      if (mainAmount) mainAmount.textContent = fmtWon(convMode === 'depositToRent' ? r.newMonthly : r.newDeposit);
      if (mainBadge) {
        mainBadge.style.display = 'inline-block';
        var over = r.rateMode === 'manual' && r.appliedRatePct > r.legalCapPct + 1e-9;
        mainBadge.className = 'res-badge ' + (over ? 'floor' : 'cap');
        mainBadge.textContent = (r.rateMode === 'legal' ? '법정 상한 ' : '직접 입력 ') + r.appliedRatePct.toFixed(2) + '% 적용';
      }
      if (mainSub) {
        if (convMode === 'depositToRent') {
          mainSub.innerHTML = esc('현재 월세 ' + fmtWon(r.currentMonthly) + ' + 증가분 ' + fmtWon(r.monthlyIncrease) +
            ' · 연간 월세 ' + fmtWon(r.annualNewMonthly));
        } else {
          mainSub.innerHTML = esc('현재 보증금 ' + fmtWon(r.currentDeposit) + ' + 증가분 ' + fmtWon(r.depositIncrease) +
            ' · 월세 ' + fmtWon(r.currentMonthly) + ' → ' + fmtWon(r.newMonthly));
        }
      }
      if (refBox) {
        refBox.style.display = 'block';
        if (convMode === 'depositToRent') {
          refBox.innerHTML = '보증금 ' + esc(fmtManWon(r.currentDeposit)) + ' → ' + esc(fmtManWon(r.newDeposit)) +
            ' · 연간으로는 <b>' + esc(fmtWon(r.annualIncrease)) + ' 증가</b> · 환산보증금 ' + esc(fmtWon(r.equivAfter));
        } else {
          refBox.innerHTML = '월세 ' + esc(fmtWon(r.currentMonthly)) + ' → ' + esc(fmtWon(r.newMonthly)) +
            ' · 보증금 <b>+' + esc(fmtWon(r.depositIncrease)) + '</b> · 환산보증금 ' + esc(fmtWon(r.equivAfter));
        }
      }
      if (convMode === 'depositToRent') {
        $('convStat1K').textContent = '월세 증가액';
        $('convStat1').textContent = fmtWon(r.monthlyIncrease);
        $('convStat2K').textContent = '연간 월세';
        $('convStat2').textContent = fmtWon(r.annualNewMonthly);
        $('convStat3K').textContent = '전환금액 (보증금 감소)';
        $('convStat3').textContent = fmtWon(r.convertedAmount);
      } else {
        $('convStat1K').textContent = '보증금 증가액';
        $('convStat1').textContent = fmtWon(r.depositIncrease);
        $('convStat2K').textContent = '변경 후 보증금';
        $('convStat2').textContent = fmtWon(r.newDeposit);
        $('convStat3K').textContent = '연간 월세 감소';
        $('convStat3').textContent = fmtWon(r.annualDecrease);
      }
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      h += '<tr class="section-row"><td colspan="2">1. 입력 조건</td></tr>';
      h += row('현재 보증금', fmtWon(r.currentDeposit));
      h += row('현재 월세', fmtWon(r.currentMonthly));
      if (convMode === 'depositToRent') {
        h += row('변경 후 보증금', fmtWon(r.targetDeposit));
        h += row('전환금액 (보증금 감소분)', fmtWon(r.convertedAmount));
      } else {
        h += row('변경 후 월세', fmtWon(r.targetMonthly));
        h += row('월세 감소분', fmtWon(r.monthlyDecrease));
      }

      h += '<tr class="section-row"><td colspan="2">2. 적용 전환율</td></tr>';
      h += row('전환율 설정', r.rateMode === 'legal' ? '법정 상한 자동' : '직접 입력');
      h += row('한국은행 기준금리', BASE_RATE_PCT.toFixed(2) + '% (2026-11-26 기준)');
      h += row('법정 상한 (min(연 10%, 기준금리+2.0%p))', r.legalCapPct.toFixed(2) + '%');
      h += row('적용 전환율', r.appliedRatePct.toFixed(2) + '%' + (r.rateMode === 'manual' && r.appliedRatePct > r.legalCapPct + 1e-9 ? ' <span style="font-weight:700;color:#b45309">(법정 상한 초과)</span>' : ''));

      h += '<tr class="section-row"><td colspan="2">3. 전환 계산</td></tr>';
      if (convMode === 'depositToRent') {
        h += row('계산식', esc('월세 증가분 = 전환금액 × ' + r.appliedRatePct.toFixed(2) + '% ÷ 12'));
        h += row('월세 증가분', fmtWon(r.monthlyIncrease), 'total');
        h += row('변경 후 월세', fmtWon(r.newMonthly), 'total');
        h += row('연간 월세', fmtWon(r.annualNewMonthly));
        h += row('연간 월세 증가분', fmtWon(r.annualIncrease));
      } else {
        h += row('계산식', esc('보증금 증가분 = 월세 감소분 × 12 ÷ ' + r.appliedRatePct.toFixed(2) + '%'));
        h += row('보증금 증가분', fmtWon(r.depositIncrease), 'total');
        h += row('변경 후 보증금', fmtWon(r.newDeposit), 'total');
        h += row('변경 후 월세', fmtWon(r.newMonthly));
        h += row('연간 월세 감소', fmtWon(r.annualDecrease));
      }
      h += row('환산보증금 (변경 전)', fmtWon(r.equivBefore));
      h += row('환산보증금 (변경 후)', fmtWon(r.equivAfter));
      h += row('원 단위 처리', '월세·보증금 원 미만 반올림(사사오입)');
    } else {
      h += '<tr><td colspan="2" class="zero">보증금·월세를 입력하면 전환 계산 내역이 표시됩니다.</td></tr>';
    }
    $('convBreakdownBody').innerHTML = h;
    if (heading) heading.textContent = convMode === 'depositToRent' ? '계산 상세 내역 — 보증금을 줄이고 월세로' : '계산 상세 내역 — 월세를 줄이고 보증금으로';

    var warnEl = $('convWarnings');
    if (warnEl) warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 렌더링: 비교 탭 ----------
  function renderCompare() {
    if (!$('cmpForm')) return;
    var st = readCompareState();
    var r = computeCompare(st);

    var mainLabel = $('cmpLabel');
    var mainAmount = $('cmpAmount');
    var mainBadge = $('cmpBadge');
    var mainSub = $('cmpSub');
    var refBox = $('cmpRefund');

    if (!r.has) {
      if (mainLabel) mainLabel.textContent = '연간 실질 주거비 차이';
      if (mainAmount) mainAmount.textContent = '0원';
      if (mainBadge) mainBadge.style.display = 'none';
      if (mainSub) mainSub.textContent = '총급여·보유 현금·전세 보증금(대출 금리)·월세 보증금과 월세를 모두 입력하면 어느 쪽이 연간 얼마나 유리한지 바로 비교해 드립니다.';
      if (refBox) refBox.style.display = 'none';
      $('cmpStat1').textContent = '0원';
      $('cmpStat2').textContent = '0원';
      $('cmpStat3').textContent = '0원';
    } else {
      if (mainLabel) mainLabel.textContent = '연간 실질 주거비 차이 (전세 vs 월세)';
      if (mainAmount) mainAmount.textContent = fmtWon(r.absDiffAnnual);
      if (mainBadge) {
        mainBadge.style.display = 'inline-block';
        mainBadge.className = 'res-badge ' + (r.winner === 'tie' ? 'mid' : 'cap');
        mainBadge.textContent = r.winner === 'tie' ? '두 조건 차이 없음'
          : (r.winner === 'jeonse' ? '전세가 더 유리' : '월세가 더 유리');
      }
      if (mainSub) {
        if (r.winner === 'tie') {
          mainSub.innerHTML = esc('연간 실질 주거비가 같습니다 · 월 환산 ' + fmtWon(r.absDiffMonthly));
        } else {
          mainSub.innerHTML = esc((r.winner === 'jeonse' ? '전세' : '월세') + '가 연 ' + fmtWon(r.absDiffAnnual) + ' · 월 ' +
            fmtWon(r.absDiffMonthly) + ' 더 유리') + '<br>' +
            esc('전세 실질 연 ' + fmtWon(r.jeonse.annualNet) + ' vs 월세 실질 연 ' + fmtWon(r.wolse.annualNet));
        }
      }
      if (refBox) {
        refBox.style.display = 'block';
        var ten = r.absDiffAnnual * 10;
        refBox.innerHTML = '10년 단순 환산 차이 <b>' + esc(fmtWon(ten)) + '</b> · 세제 혜택: 전세 소득공제 ' +
          esc(fmtWon(r.jeonse.taxSaving)) + ' vs 월세 세액공제 ' + esc(fmtWon(r.wolse.taxSaving)) +
          ' <span style="opacity:.85">(지방소득세 포함)</span>';
      }
      $('cmpStat1').textContent = fmtWon(r.jeonse.annualNet);
      $('cmpStat2').textContent = fmtWon(r.wolse.annualNet);
      $('cmpStat3').textContent = fmtWon(r.absDiffMonthly);
    }

    // 막대 비교
    var bh = '';
    if (r.has) {
      var jw = Math.max(2, Math.round(r.jeonseShare * 100));
      var ww = Math.max(2, Math.round(r.wolseShare * 100));
      if (r.jeonse.annualNet === 0) jw = 0;
      if (r.wolse.annualNet === 0) ww = 0;
      bh += '<div class="bar-row jeonse">' +
        '<span class="bar-label">전세 실질</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + jw + '%"></span></span>' +
        '<span class="bar-amount">' + esc(fmtWon(r.jeonse.annualNet)) + '<small>월 ' + esc(fmtWon(r.jeonse.monthlyNet)) + '</small></span>' +
        '</div>';
      bh += '<div class="bar-row wolse">' +
        '<span class="bar-label">월세 실질</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + ww + '%"></span></span>' +
        '<span class="bar-amount">' + esc(fmtWon(r.wolse.annualNet)) + '<small>월 ' + esc(fmtWon(r.wolse.monthlyNet)) + '</small></span>' +
        '</div>';
    } else {
      bh = '<p class="bars-empty">조건을 입력하면 전세·월세 연간 실질 주거비를 막대로 비교해 드립니다.</p>';
    }
    $('compareBars').innerHTML = bh;
    if ($('barsNote')) {
      $('barsNote').textContent = r.has
        ? '막대 길이는 두 조건 중 큰 실질 주거비를 100%로 본 상대 비교입니다. 실질 주거비 = 대출 이자(또는 연 월세) − 세제 혜택(지방소득세 포함).'
        : '';
    }

    // 요약 비교표
    var th = '';
    if (r.has) {
      var jWin = r.winner === 'jeonse' ? ' win' : '';
      var wWin = r.winner === 'wolse' ? ' win' : '';
      function crow(label, jv, wv) {
        return '<tr><td>' + label + '</td><td class="num' + jWin + '">' + esc(jv) + '</td><td class="num' + wWin + '">' + esc(wv) + '</td></tr>';
      }
      th += crow('보증금', fmtWon(r.jeonse.deposit), fmtWon(r.wolse.deposit));
      th += crow('보유 현금 투입', fmtWon(r.jeonse.cashUsed), fmtWon(Math.min(st.cashWon, r.wolse.deposit)));
      th += crow('대출금액', fmtWon(r.jeonse.loan), '없음 (현금 납부 가정)');
      th += crow('연간 이자 / 월세', r.jeonse.annualInterest > 0 ? fmtWon(r.jeonse.annualInterest) : '0원', fmtWon(r.wolse.annualRent));
      th += crow('소득공제 대상액 (이자 40%)', fmtWon(r.jeonse.deduction), '—');
      th += crow('세제 혜택 (연, 지방세 포함)', fmtWon(r.jeonse.taxSaving), fmtWon(r.wolse.taxSaving));
      th += '<tr class="total-row"><td>연간 실질 주거비</td><td class="num' + jWin + '">' + esc(fmtWon(r.jeonse.annualNet)) + '</td><td class="num' + wWin + '">' + esc(fmtWon(r.wolse.annualNet)) + '</td></tr>';
      th += '<tr class="total-row"><td>월 실질 주거비</td><td class="num' + jWin + '">' + esc(fmtWon(r.jeonse.monthlyNet)) + '</td><td class="num' + wWin + '">' + esc(fmtWon(r.wolse.monthlyNet)) + '</td></tr>';
    } else {
      th = '<tr><td colspan="3" class="zero">총급여·전세 보증금·월세를 입력하면 전세와 월세를 나란히 비교해 드립니다.</td></tr>';
    }
    $('compareBody').innerHTML = th;
    if ($('compareNote')) {
      $('compareNote').textContent = r.has
        ? '총급여 ' + fmtWon(r.gross) + ' · 전세대출 연 ' + r.jeonse.loanRatePct.toFixed(2) + '% · 월세 세액공제율 ' +
          (r.wolse.creditRate * 100).toFixed(0) + '% · 전세대출은 이자만 납부(원금 상환 없음) 가정, 월세 보증금은 보유 현금으로 납부 가정입니다.'
        : '';
    }

    // 상세 내역
    var h = '';
    if (r.has) {
      h += '<tr class="section-row"><td colspan="2">1. 세금 기초 추정 (근로자 본인 1인 가정)</td></tr>';
      h += row('총급여', fmtWon(r.gross));
      h += row('근로소득공제', fmtWon(r.earnedDed));
      h += row('근로소득금액', fmtWon(r.earnedIncome));
      h += row('기본공제 (본인 1인 가정)', fmtWon(r.basicDeduction));
      h += row('4대보험료 근로자 부담 추정', fmtWon(r.insuranceDed));
      h += row('과세표준 추정', fmtWon(r.taxBase0), 'total');
      h += row('산출세액 추정 (지방소득세 제외)', fmtWon(r.taxBefore), 'total');
      h += row('추정 한계세율', r.marginalRate > 0 ? (r.marginalRate * 100).toFixed(0) + '% (+지방소득세 ' + (r.marginalRate * 10).toFixed(1) + '%)' : '0%');

      h += '<tr class="section-row"><td colspan="2">2. 전세 — 전세대출 이자와 소득공제</td></tr>';
      h += row('전세 보증금', fmtWon(r.jeonse.deposit));
      h += row('보유 현금 투입', fmtWon(r.jeonse.cashUsed));
      h += row('전세대출 금액 (보증금 − 보유 현금)', fmtWon(r.jeonse.loan));
      h += row('전세대출 금리 (연)', r.jeonse.loanRatePct.toFixed(2) + '%');
      h += row('연간 이자 (이자만 납부 가정)', fmtWon(r.jeonse.annualInterest), 'total');
      h += row('월 평균 이자', fmtWon(r.jeonse.monthlyInterest));
      h += row('주택임차차입금 소득공제 (이자 × 40%, 연 400만 한도)', fmtWon(r.jeonse.deduction) + (r.jeonse.deductionLimited ? ' <span style="font-weight:500;color:#5b6b7f">(한도 적용)</span>' : ''));
      h += row('소득공제 세금 절감 (소득세)', fmtWon(r.jeonse.incomeTaxSaving));
      h += row('지방소득세 감소분', fmtWon(r.jeonse.localTaxSaving));
      h += row('세제 혜택 합계', fmtWon(r.jeonse.taxSaving), 'total');
      h += row('연간 실질 주거비 (이자 − 절감 세액)', fmtWon(r.jeonse.annualNet), 'total');
      h += row('월 실질 주거비', fmtWon(r.jeonse.monthlyNet));

      h += '<tr class="section-row"><td colspan="2">3. 월세 — 월세 세액공제</td></tr>';
      h += row('월세 보증금', fmtWon(r.wolse.deposit));
      h += row('월세 (월)', fmtWon(r.wolse.monthly));
      h += row('연간 월세', fmtWon(r.wolse.annualRent), 'total');
      h += row('월세 세액공제 대상액 (연 1,000만 한도)', fmtWon(r.wolse.creditBase));
      h += row('월세 세액공제율', (r.wolse.creditRate * 100).toFixed(0) + '%' + (r.gross > 80000000 ? ' (총급여 8,000만 초과)' : (r.gross <= 55000000 ? ' (총급여 5,500만 이하)' : ' (총급여 5,500만 초과~8,000만 이하)')));
      h += row('월세 세액공제 (소득세)', fmtWon(r.wolse.incomeTaxSaving) + (r.wolse.creditLimited ? ' <span style="font-weight:500;color:#5b6b7f">(산출세액 한도)</span>' : ''));
      h += row('지방소득세 감소분', fmtWon(r.wolse.localTaxSaving));
      h += row('세제 혜택 합계', fmtWon(r.wolse.taxSaving), 'total');
      h += row('연간 실질 주거비 (연 월세 − 절감 세액)', fmtWon(r.wolse.annualNet), 'total');
      h += row('월 실질 주거비', fmtWon(r.wolse.monthlyNet));

      h += '<tr class="section-row"><td colspan="2">4. 비교 결과</td></tr>';
      h += row('연간 실질 주거비 차이', fmtWon(r.absDiffAnnual), 'total');
      h += row('월 평균 차이', fmtWon(r.absDiffMonthly));
      h += row('유리한 쪽', r.winner === 'tie' ? '차이 없음' : (r.winner === 'jeonse' ? '전세 (연 ' + fmtWon(r.absDiffAnnual) + ' 유리)' : '월세 (연 ' + fmtWon(r.absDiffAnnual) + ' 유리)'), 'total');
      h += row('원 단위 처리', '이자·세금·월세 원 미만 반올림(사사오입)');
    } else {
      h += '<tr><td colspan="2" class="zero">조건을 입력하면 세금 추정과 전세·월세 상세 내역이 표시됩니다.</td></tr>';
    }
    $('cmpBreakdownBody').innerHTML = h;

    var warnEl = $('cmpWarnings');
    if (warnEl) warnEl.innerHTML = (r.warnings || []).map(function (w) { return '<p>' + esc(w) + '</p>'; }).join('');
  }

  // ---------- 탭 전환 ----------
  function showTab(tab) {
    var isCompare = tab === 'compare';
    document.querySelectorAll('.tool-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === (isCompare ? 'compare' : 'convert');
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if ($('panelConvert')) $('panelConvert').hidden = isCompare;
    if ($('panelCompare')) $('panelCompare').hidden = !isCompare;
  }

  // ---------- 전환 탭 입력 처리 ----------
  function setConvMode(mode) {
    convMode = mode === 'rentToDeposit' ? 'rentToDeposit' : 'depositToRent';
    document.querySelectorAll('.conv-mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-cmode') === convMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('depositToRentField')) $('depositToRentField').hidden = convMode !== 'depositToRent';
    if ($('rentToDepositField')) $('rentToDepositField').hidden = convMode !== 'rentToDeposit';
    if ($('convModeHint')) {
      $('convModeHint').textContent = convMode === 'depositToRent'
        ? '보증금 일부를 줄이고 그만큼 월세를 받는 경우입니다. 월세 = 기존 월세 + (기존 보증금 − 변경 후 보증금) × 전환율 ÷ 12.'
        : '월세를 줄이고 그만큼 보증금을 올리는 경우입니다. 보증금 = 기존 보증금 + (기존 월세 − 변경 후 월세) × 12 ÷ 전환율.';
    }
    renderConversion();
  }

  function setConvRateMode(rateMode) {
    convRateMode = rateMode === 'manual' ? 'manual' : 'legal';
    document.querySelectorAll('.rate-mode-btn').forEach(function (b) {
      var on = b.getAttribute('data-rmode') === convRateMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if ($('manualRateField')) $('manualRateField').hidden = convRateMode !== 'manual';
    renderConversion();
  }

  // ---------- 예시 / 초기화 ----------
  var CONV_EXAMPLE = { mode: 'depositToRent', rateMode: 'legal', curDeposit: 30000, curMonthly: 0, targetDeposit: 20000, manualRate: 5.25, targetMonthly: 0 };
  var CMP_EXAMPLE = { gross: 6000, cash: 10000, jeonseDeposit: 30000, loanRate: 4.0, wolseDeposit: 5000, wolseMonthly: 80, eligible: true };

  function applyConvValues(v) {
    $('curDeposit').value = v.curDeposit;
    $('curMonthly').value = v.curMonthly;
    $('targetDeposit').value = v.targetDeposit;
    $('targetMonthly').value = v.targetMonthly;
    $('manualRate').value = v.manualRate;
    setConvRateMode(v.rateMode);
    setConvMode(v.mode);
    renderConversion();
  }

  function applyCmpValues(v) {
    $('gross').value = v.gross;
    $('cash').value = v.cash;
    $('jeonseDeposit').value = v.jeonseDeposit;
    $('loanRate').value = v.loanRate;
    $('wolseDeposit').value = v.wolseDeposit;
    $('wolseMonthly').value = v.wolseMonthly;
    if ($('eligible')) $('eligible').checked = !!v.eligible;
    renderCompare();
  }

  function init() {
    var hasConv = !!$('convForm');
    var hasCmp = !!$('cmpForm');
    if (!hasConv && !hasCmp) return;

    document.querySelectorAll('.tool-tab').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });
    if (typeof location !== 'undefined' && location.hash === '#compare') showTab('compare');
    else showTab('convert');

    if (hasConv) {
      var cf = $('convForm');
      cf.addEventListener('input', function () { renderConversion(); });
      cf.addEventListener('change', function () { renderConversion(); });
      cf.addEventListener('submit', function (e) { e.preventDefault(); renderConversion(); });
      document.querySelectorAll('.conv-mode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setConvMode(b.getAttribute('data-cmode')); });
      });
      document.querySelectorAll('.rate-mode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setConvRateMode(b.getAttribute('data-rmode')); });
      });
      document.querySelectorAll('.dep-preset').forEach(function (b) {
        b.addEventListener('click', function () {
          var t = b.getAttribute('data-target');
          var el = $(t);
          if (el) { el.value = b.getAttribute('data-val'); renderConversion(); }
        });
      });
      if ($('convExampleBtn')) $('convExampleBtn').addEventListener('click', function () { applyConvValues(CONV_EXAMPLE); });
      if ($('convResetBtn')) $('convResetBtn').addEventListener('click', function () {
        $('curDeposit').value = '';
        $('curMonthly').value = '';
        $('targetDeposit').value = '';
        $('targetMonthly').value = '';
        $('manualRate').value = '';
        setConvRateMode('legal');
        setConvMode('depositToRent');
        renderConversion();
      });
      setConvRateMode('legal');
      setConvMode('depositToRent');
    }

    if (hasCmp) {
      var mf = $('cmpForm');
      mf.addEventListener('input', function () { renderCompare(); });
      mf.addEventListener('change', function () { renderCompare(); });
      mf.addEventListener('submit', function (e) { e.preventDefault(); renderCompare(); });
      document.querySelectorAll('.cmp-preset').forEach(function (b) {
        b.addEventListener('click', function () {
          var t = b.getAttribute('data-target');
          var el = $(t);
          if (el) { el.value = b.getAttribute('data-val'); renderCompare(); }
        });
      });
      if ($('cmpExampleBtn')) $('cmpExampleBtn').addEventListener('click', function () { applyCmpValues(CMP_EXAMPLE); });
      if ($('cmpResetBtn')) $('cmpResetBtn').addEventListener('click', function () {
        $('gross').value = '';
        $('cash').value = '';
        $('jeonseDeposit').value = '';
        $('loanRate').value = '';
        $('wolseDeposit').value = '';
        $('wolseMonthly').value = '';
        if ($('eligible')) $('eligible').checked = true;
        renderCompare();
      });
      renderCompare();
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  // 테스트(Node·quickjs 등)용 내보내기
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeConversion: computeConversion,
      computeCompare: computeCompare,
      calcEarnedIncomeDeduction: calcEarnedIncomeDeduction,
      calcTax: calcTax,
      estimateInsurance: estimateInsurance,
      marginalRate: marginalRate,
      BASE_RATE_PCT: BASE_RATE_PCT,
      LEGAL_SPREAD_PCT: LEGAL_SPREAD_PCT,
      LEGAL_MAX_PCT: LEGAL_MAX_PCT,
      LEGAL_CAP_PCT: LEGAL_CAP_PCT
    };
  }
})();
