# Aidenblog 생활금융 (aidenblog.github.io)

연말정산 환급 계산기와 환급금·숨은돈 가이드를 제공하는 정적 사이트입니다.

- **라이브 URL**: https://aidenblog.github.io/
- **저장소**: `Aidenblog/aidenblog.github.io` (PUBLIC)
- **배포 방식**: GitHub Pages (레거시 빌드) — **`gh-pages` 브랜치 루트**를 배포 소스로 사용합니다.
  - 기본 브랜치는 `main`입니다. 수정 후 아래처럼 두 브랜치에 함께 푸시하세요.
    ```bash
    git push origin main main:gh-pages
    ```
  - 푸시 후 30초~1분 안에 Pages가 자동 빌드됩니다. (`gh api repos/Aidenblog/aidenblog.github.io/pages --jq .status`)

## 폴더 구조

```
index.html                              메인 허브 (대표 도구 + 가이드 카드)
tools/yearend-settlement-calculator/
  index.html                            2026 연말정산 세액·소득공제 예상 환급 계산기
tools/salary-calculator/
  index.html                            2026 월급 실수령액·4대보험·소득세 계산기
tools/unemployment-calculator/
  index.html                            2026 실업급여(구직급여) 계산기 (3호기)
guides/tax-refund/index.html            국세 환급금 조회·수령 방법
guides/hidden-money/index.html          숨은 보험금·휴면예금 조회·환급 방법
guides/nhis-refund/index.html           건강보험 환급금 조회·신청 방법
guides/kpass/index.html                 K-패스 모두의 카드 교통비 환급 총정리
guides/telecom-refund/index.html        통신비 미환급액 조회·환급 방법 총정리
guides/unemployment-benefit/index.html  2026 실업급여 조건·금액·신청 방법 총정리
guides/wolse-tax-credit/index.html       2026 월세 세액공제 조건·금액 총정리
guides/pension-irp-tax-credit/index.html 2026 연금저축·IRP 세액공제 총정리
guides/cheongyak-tax-deduction/index.html 2026 주택청약종합저축 소득공제 총정리
guides/culture-fitness-deduction/index.html 2026 문화비·헬스장 소득공제 총정리
assets/css/style.css                    공용 스타일 (반응형·인쇄)
assets/js/calculator.js                 연말정산 계산기 로직 (브라우저 전용, 서버 전송 없음)
assets/js/salary-calculator.js          실수령액 계산기 로직 (브라우저 전용)
assets/js/unemployment-calculator.js    실업급여 계산기 로직 (브라우저 전용)
assets/img/*.png                        가이드 대표 카드 이미지
sitemap.xml, robots.txt, favicon.svg, 404.html
```

## 계산기 기준 (2026년 귀속)

- 근로소득공제·기본세율(소득세법 제47조·제55조), 근로소득세액공제(제59조), 표준세액공제 13만 원
- 기본공제 1명당 150만 원, 4대보험료 자동 추정(2026년 근로자 요율: 국민연금 4.75%, 건강보험 3.595%, 장기요양 포함, 고용보험 0.9%)
- 주택청약종합저축(총급여 7,000만 원 이하, 연 300만 원의 40%)
- 신용카드 등 사용금액(총급여 25% 초과분, 15/30/40%, 2026년 자녀 수별 기본한도 300/350/400만 원·250/275/300만 원, 추가한도 300/200만 원)
- 연금계좌(연금저축 600만 원, IRP 합산 900만 원, 15%/12%)
- 월세액(총급여 8,000만 원 이하, 17%/15%, 연 1,000만 원 한도)
- 고향사랑기부금(10만 원까지 100/110, 10~20만 원 40%, 20만~2,000만 원 15%)
- 의료비(총급여 3% 초과분 15%, 700만 원 한도), 자녀세액공제(9세 이상, 1명 25만·2명 55만·3명 이상 55만+40만)
- 지방소득세는 결정세액의 10%로 계산

## 실업급여 계산기 기준 (2026년 1월 1일 이후 이직자)

- 1일 기초일액 = 최근 3개월 평균 월급 ÷ 30일 (또는 1일 평균임금 직접 입력)
- 1일 구직급여액 = 기초일액 × 60%, 상한 68,100원(기초일액 상한 113,500원 × 60%), 하한 66,048원(최저시급 10,320원 × 8시간 × 80%)
- 하한액은 소정근로시간에 비례: 8h 66,048 / 7h 57,792 / 6h 49,536 / 5h 41,280 / 4h 이하 33,024 (시간당 8,256원)
- 2025년 이직자(종전 기준): 상한 66,000원(기초일액 110,000원 × 60%), 하한 64,192원(최저시급 10,030원 × 8시간 × 80%)
- 소정급여일수(고용보험법 별표 1): 50세 미만 120·150·180·210·240일 / 50세 이상·장애인 120·180·210·240·270일
- 대기기간 7일(지급 없음), 수급기한 이직일 다음 날부터 12개월

> 간이 추정치이며 세무·법률 자문이 아닙니다. 자세한 가정은 계산기 페이지 하단에 표시됩니다.

## 폰트

- 웹: **SUIT (수트)** v2.0.5 (SUNN, https://sun.fo/suit) — SIL Open Font License 1.1, 상업적 이용 가능.
  `assets/css/style.css` 상단에서 jsDelivr(`sun-typeface/SUIT@2.0.5`) 가변 웹폰트(Variable woff2)를 `@import`하고 `font-family` 첫 순위로 둡니다.
- 요약 카드 이미지: 같은 SUIT 정적 TTF(Regular/Bold)로 `downloads/nada0429-draft-2026-12-16/make_*_card.py`가 렌더링합니다.
- SUIT에 없는 글리프(`—` U+2014, `›` U+203A)는 카드에서는 `―`(U+2015)와 직접 그린 꺾쇠로 대체합니다.

## 가이드 원고 변환

가이드 10편은 `downloads/nada0429-draft-2026-12-16/*.md` 원고를 `work/build_articles.py`로 변환한 HTML입니다. 새 가이드를 같은 형식으로 추가할 때 재사용할 수 있습니다.
