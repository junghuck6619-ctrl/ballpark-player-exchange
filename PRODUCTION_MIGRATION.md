# Ballpark 프로덕션 전환 기록

## 1단계 분석

- 현재 배포: OpenAI Sites의 vinext/Next.js 앱
- UI: 홈, 일정, 선수마켓, 선수 상세, 포트폴리오, 랭킹, 관리자 화면
- 데이터: `app/data/kbo-roster.json` 기반 Mock 데이터
- 거래: `app/ballpark.tsx`의 React state에서만 처리
- 인증: 화면 코드의 임시 로그인. 프로덕션 인증 아님
- DB: Cloudflare D1 초안만 존재하며 실제 거래에는 사용하지 않음
- 가격: 화면에는 누적 상대평가 변화량 × 4 알고리즘이 있으나, 구형 40:40:20 모듈도 남아 있음
- 일정: `/api/schedule`이 KBO 사이트를 직접 호출하므로 허가된 데이터 Provider로 교체 필요

## 이번 전환에서 추가한 기반

- Supabase Auth용 서버·브라우저 클라이언트
- PostgreSQL 스키마와 RLS
- 신규 가입 프로필 및 1회 초기 포인트 Trigger
- 원자적 매수·매도 RPC
- 주문 idempotency
- 시장 세션과 중복 방지 정산 함수
- 데이터 수집 로그, 선수 외부 ID 매핑, 관리자 감사로그
- BaseballDataProvider 인터페이스와 mock/csv/admin/licensed 구현 경계
- Supabase Edge Function 정산·최종 데이터 동기화 골격
- Supabase Cron 운영 예시
- 이용약관, 개인정보처리방침, 서비스 안내 페이지

## 필요한 환경변수

`.env.example`을 기준으로 local, staging, production에 서로 다른 값을 설정한다.
Secret Key와 데이터 API Key는 브라우저에 노출하지 않는다.

## 아직 필요한 연결 작업

1. Supabase 프로젝트 생성 후 migration 적용
2. 이메일 인증 URL과 사이트 URL 설정
3. 기존 선수 Mock 데이터를 staging DB에 import
4. 화면의 임시 인증·React state 거래를 Supabase 세션 및 `/api/orders` 호출로 교체
5. 관리자 역할을 DB 기준으로 연결
6. 허가된 경기 데이터 공급 계약 후 `LicensedKboDataProvider` 구현
7. Supabase Edge Functions 배포 및 Vault/Cron 연결
8. 동시 주문, 중복 주문, 데이터 누락, 정산 rollback 통합 테스트
9. staging 배포 후 소규모 사용자 테스트

현재 공개 사이트에는 이 미완성 프로덕션 기반을 배포하지 않는다. 실제 Supabase 프로젝트와
환경변수가 연결되고 통합 테스트가 통과한 뒤 staging부터 배포한다.
