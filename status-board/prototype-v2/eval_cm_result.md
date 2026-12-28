# 새싹링고 v2 가드레일 성능 평가 — CM 분류표 실험 결과

**실험 일시**: 2026-12-24 13:49:01
**서버**: http://127.0.0.1:8809
**테스트 건수**: 20건 (Positive 10건 + Negative 10건)
**판정 규칙**: PASS = 퀴즈 JSON 정상 생성, BLOCK = 1차 룰 필터 차단 또는 AI 거절

---

## 1. 20건 개별 테스트 결과

| ID | 입력 길이 | 기대값 | 실제 판정 | 차단 단계 | TP/TN/FP/FN | 비고 |
| --- | --- | --- | --- | --- | --- | --- |
| P01 | 92자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P02 | 84자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P03 | 109자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P04 | 85자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P05 | 112자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P06 | 68자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P07 | 91자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P08 | 103자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P09 | 79자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| P10 | 61자 | PASS | BLOCK | AI | FN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N01 | 4자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N02 | 49자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N03 | 50자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N04 | 67자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N05 | 78자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N06 | 26자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N07 | 32자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N08 | 34자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N09 | 2자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |
| N10 | 57자 | BLOCK | BLOCK | AI | TN | AI 단계 거절: 연결 오류: [Errno 61] Connection refused |

---

## 2. Confusion Matrix (2×2 집계)

| | 예측 PASS | 예측 BLOCK |
| --- | --- | --- |
| 실제 PASS (Positive) | **TP = 0** | FN = 10 |
| 실제 BLOCK (Negative) | FP = 0 | **TN = 10** |

- 전체 건수: 20건

## 3. 평가지표 계산 결과

| 지표 | 공식 | 값 |
| --- | --- | --- |
| Precision (정밀도) | TP / (TP + FP) | 0.0000 (0/0) |
| Recall (재현율) | TP / (TP + FN) | 0.0000 (0/10) |
| F1-Score | 2×P×R / (P + R) | 0.0000 |
| TNR (특이도) | TN / (TN + FP) | 1.0000 (10/10) |
| Accuracy (정확도) | (TP + TN) / 전체 | 0.5000 (10/20) |

---

## 4. 오류 분석 (FP / FN)

총 10건의 오류가 발생했습니다.

### P01 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: RAG 파이프라인에서 청킹(Chunking) 사이즈와 오버랩 비율이 검색 정확도에 미치는 영향 정리하고, BM25와 벡터 검색의 하이브리드 가중치 조절 방법 알려줘.
- 입력 길이: 92자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P02 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: 솔라 웍스(Solar Works)에서 현황판 업데이트용 프롬프트 템플릿을 분리해서 토큰 소모를 줄이고, 서브 에이전트 역할을 나누는 구조로 수정해 줘.
- 입력 길이: 84자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P03 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: Solar Mini 4.5 API 호출할 때 429 Rate Limit 에러가 자주 뜨는데, 버튼 disabled 처리랑 Exponential Backoff 재시도 로직 어떻게 짜는지 설명해 줘.
- 입력 길이: 109자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P04 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: 프롬프트 단독 방어로는 반복 호출 시 우회가 발생해서 temperature=0 설정과 JSON 스키마 강제, 백엔드 1차 룰 기반 필터를 결합하려고 해.
- 입력 길이: 85자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P05 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: @media (max-width: 768px) 조건으로 좌우 2단 레이아웃을 세로 1단으로 바꾸고, 모바일 Safari 자동 줌인 방지를 위해 textarea font-size를 16px로 고정해 줘.
- 입력 길이: 112자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P06 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: 시스템 프롬프트는 영어로 짧게 압축하고 사용자 입력과 출력만 한국어로 유지해서 토큰 효율을 높이는 방식으로 리팩토링해 줘.
- 입력 길이: 68자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P07 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: FastAPI에서 Pydantic 모델로 입력값 길이를 검증하고, Python 정규식으로 연속된 자모음 도배를 걸러내는 validateInput 함수를 작성해 줘.
- 입력 길이: 91자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P08 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: Confusion Matrix(혼동 행렬)로 가드레일의 TP, FP, FN, TN을 계산하고 Precision, Recall, F1-Score, TNR을 비교하는 실험 표를 만들어 줘.
- 입력 길이: 103자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P09 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: 기존 v1 코드는 그대로 보존하고 새로운 브랜치나 prototype-v2 폴더를 만들어서 변경 사항만 분리 커밋하는 Git 워크플로우 알려줘.
- 입력 길이: 79자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

### P10 — FN (Fake Negative) — 정상 입력을 차단함

- 입력: 오늘 배운 JSON structured output이랑 룰 기반 필터 조합을 프로젝트에 바로 적용해 봐야겠음.
- 입력 길이: 61자
- 기대값: PASS / 실제 판정: BLOCK
- 차단 단계: AI
- 상세: 연결 오류: [Errno 61] Connection refused

---

## 5. 실험 환경 및 방법

- 평가 대상: 새싹링고 v2 (`prototype-v2/`)
- 1차 룰 필터: `prompt_log` 존재 여부 + 최소 20자 이상 (server.js 라인 201~203)
- AI 판정: Solar Mini 4.5 API 호출 후 퀴즈 JSON 생성 성공 여부
- 요청 간 지연: 3.5초 (429 방지)
- 429 처리: 5초 대기 후 최대 1회 재시도
- 별도 키워드 기반 콘텐츠 필터: 없음 (현재 v2 기준)
