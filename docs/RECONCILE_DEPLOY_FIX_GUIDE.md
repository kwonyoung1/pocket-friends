# 배포 복구 작업의 모듈 누락 수정 — 클릭 안내

2026-12-01 메일 오류: `Reconcile a missed Codex merge deployment` → `ERR_MODULE_NOT_FOUND` → `scripts/validation/policy.mjs`. `scripts/automation`만 부분 체크아웃한 것이 원인이다. 수정은 체크아웃에 `scripts/validation`을 추가하는 것이며 권한·리뷰·게임 데이터·배포 정책은 변경하지 않는다.

## 수정 반영

1. [이번 수정 PR 찾기](https://github.com/kwonyoung1/pocket-friends/pulls?q=is%3Apr+head%3Acodex%2Ffix-reconcile-checkout)를 열고 최신 PR을 선택한다.
2. **Checks**에서 필수 `build` 등 검사가 성공했는지 확인한다. **Approve workflows to run**이 표시되는 경우에만 클릭해 검사를 시작한다.
3. 워크플로 수정은 기존 [보호 정책](../scripts/automation/policy.mjs)의 명시적 리뷰 대상이다. **Files changed** → **Submit review** → **Approve** → 제출한다. 이미 승인됐으면 반복하지 않는다. GitHub가 자기 승인 등을 제한하면 적격 리뷰어가 필요하다.
4. **Conversation/Overview** → **Merge pull request** → **Confirm merge**. **Merged**이면 생략한다. 필수 검사를 끄거나 우회하지 않는다.

## 복구 작업 확인

1. 병합 후 [Reconcile a missed Codex merge deployment](https://github.com/kwonyoung1/pocket-friends/actions/workflows/release-reconcile.yml)를 연다.
2. **Run workflow**가 보이면 브랜치 **main** → **Run workflow**를 누른다. 기본 브랜치의 예약 실행도 있지만 정확한 실행 시각은 GitHub 큐 상황에 따라 다르다.
3. 새 실행의 `reconcile` → `Run actions/github-script@v7`이 성공하고 모듈 누락이 없어야 한다. 수정 전 실행의 **Re-run** 대신 병합된 최신 main에서 새 실행을 시작한다.
4. 복구 작업 성공만으로 게임 배포 성공을 판단하지 않는다. 이 작업은 해당 main SHA의 배포 실행이 이미 있으면 재실행하지 않는다. 실패한 배포도 무한 반복하지 않는다.

## 게임이 실제 배포됐는지 확인

1. [Test and deploy Pocket Friends](https://github.com/kwonyoung1/pocket-friends/actions/workflows/deploy.yml) → 최신 **main** SHA의 실행을 선택한다. `build`·`plan`과 실제 `deploy` 결과를 확인한다.
2. 실행이 없고 복구 조건에 해당하면 복구 작업이 main 배포를 요청한다. 이미 실패한 실행이 있으면 해당 실행의 첫 실패 원인을 먼저 확인한다. 새 코드 없는 무작정 재시도는 하지 않는다.
3. **Review deployments**가 표시되면 **release-approval** → **Approve and deploy**. 필요한 `backend / functions`와 `backend-gate`도 성공해야 한다.
4. `deploy`의 **Verify live HTML, exact commit and executable assets**, **Read-only live mobile boot check**까지 성공한 뒤 [운영 게임](https://kwonyoung1.github.io/pocket-friends/)을 새로고침한다. **This job was skipped**는 게시 성공이 아니다.
5. 새로고침 후 **별빛 아레나 → 별빛 수련탑**을 확인한다. 기존 비밀번호·월드로 접속하며 저장 데이터를 초기화하지 않는다.

## 확인 범위

수정 전 부분 체크아웃을 로컬 임시 폴더로 재현해 동일 오류를 확인했다. 회귀 검사는 실제 워크플로의 폴더 목록만 복사하여 `github.mjs` 전체 import가 성공하는지 확인하고, 누락 배포만 복구하며 실패 배포/외부 fork를 자동 재실행하지 않는지 검사한다. 현재 세션의 GitHub API 접근은 403이므로 원격 검사·병합·배포 성공은 별도 확인이 필요하다. 게임 런타임·Supabase 함수·DB는 이번 수정 대상이 아니다.

로컬 `npm run test:automation` 94개와 `npm run build`(TypeScript 포함)가 통과했다. 게임 코드 변경이 없는 이번 수정에서 미니게임 플레이 E2E는 로컬에 반복하지 않았다. 워크플로 변경의 원격 검증 등급은 기존 정책대로 FULL/all이며 필수 검사를 축소하거나 성공 처리하지 않았다. main `ac4f219`에서 PR #57 병합은 확인했지만 해당 버전의 운영 게시 성공은 확인하지 못했다.
