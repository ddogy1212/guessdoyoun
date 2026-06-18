> ✅ 이 파일 묶음은 `firebase-config.js`에 Firebase 연결값이 이미 입력된 버전입니다.  
> 남은 작업: **Firestore Database 만들기 → 규칙 게시 → GitHub 업로드 → Pages 켜기**

# 이도윤 주간 예측소 — 라면 콤보 버전

가상 캐릭터 **이도윤**의 월요일~일요일 상태를 예측하는 실시간 친구용 웹게임입니다.

이 버전의 라면은 현금, 상품, 쿠폰 등과 교환할 수 없고 다른 사람에게 전송할 수도 없는 **게임 내부 점수**입니다.

## 게임 규칙

- 처음 참가하면 `3라면`을 받습니다.
- 월요일부터 일요일까지 각 날짜를 `연애중 / 헤어져있음` 중 하나로 예측합니다.
- 관리자가 실제 결과 7개를 입력하고 확정하면 자동 채점됩니다.
- 연속 정답 콤보:
  - 연속 1일째 정답: `+1라면`
  - 연속 2일째 정답: `+2라면`
  - 연속 3일째 정답: `+3라면`
  - 연속 4일째 정답: `+4라면`
  - 연속 5일째 이상 정답: 매일 `+5라면`
- 오답인 날은 `+0라면`이고 연속 콤보만 초기화됩니다.
- 주간 정답 보너스:
  - 5일 정답: `+3라면`
  - 6일 정답: `+5라면`
  - 7일 정답: `+10라면`
- 같은 주차의 결과는 두 번 정산되지 않습니다.
- 월요일이 바뀌면 자동으로 새로운 주차가 나타납니다.

## 들어 있는 기능

- 닉네임 참가
- 최초 3라면 지급
- 같은 닉네임의 라면과 전적 유지
- 이번 주 7일 예측 등록 및 결과 확정 전 수정
- 참가 및 예측 제출·수정 알림 실시간 공유
- 라면 순위 실시간 표시
- 관리자 전용 실제 결과 입력창
- 관리자 확정 시 전 참가자 자동 채점
- 개인별 주차 기록, 정답·오답, 콤보 배수, 획득 라면 확인
- 매주 월요일 새 주차 자동 생성

## 파일 구조

```text
index.html          사이트 화면
style.css           디자인
app.js              예측·실시간 동기화·콤보 채점 로직
firebase-config.js  본인의 Firebase 연결값을 넣는 파일
firestore.rules     친구끼리 테스트할 때 사용할 Firestore 규칙
README.md           이 설치 설명서
.nojekyll           GitHub Pages에서 파일을 그대로 배포하도록 하는 표시
```

---

# 0. 준비물

아래 두 계정이 필요합니다.

1. Google 계정 — Firebase 사용
2. GitHub 계정 — 사이트 공개

컴퓨터에는 별도 프로그램을 설치하지 않아도 됩니다. 메모장으로도 가능하지만 `Visual Studio Code`가 있으면 편합니다.

---

# 1. ZIP 압축 풀기

1. 받은 ZIP 파일을 마우스 오른쪽 버튼으로 누릅니다.
2. `압축 풀기` 또는 `모두 추출`을 누릅니다.
3. 압축을 푼 폴더를 엽니다.
4. 폴더 안에 아래 파일이 바로 보여야 합니다.

```text
index.html
style.css
app.js
firebase-config.js
firestore.rules
README.md
.nojekyll
```

중요: GitHub에는 ZIP 자체가 아니라 위 파일들을 올립니다.

---

# 2. Firebase 프로젝트 만들기

1. 웹브라우저에서 Firebase Console을 엽니다.
2. Google 계정으로 로그인합니다.
3. `프로젝트 만들기`를 누릅니다.
4. 프로젝트 이름을 입력합니다.
   - 예시: `idoyoon-weekly-forecast`
5. Google 애널리틱스는 이 사이트에 필요하지 않으므로 꺼도 됩니다.
6. `프로젝트 만들기`를 누릅니다.
7. 생성이 끝나면 `계속`을 누릅니다.

---

# 3. Firestore 데이터베이스 만들기

1. Firebase 프로젝트 왼쪽 메뉴에서 `빌드` 또는 `Databases & Storage`를 찾습니다.
2. `Firestore Database`를 누릅니다.
3. `데이터베이스 만들기`를 누릅니다.
4. 데이터베이스 ID는 기본값 `(default)` 그대로 둡니다.
5. 위치를 선택합니다.
   - 한국에서 친구들끼리 사용한다면 가까운 아시아 위치를 선택합니다.
   - 위치는 나중에 쉽게 바꾸기 어렵습니다.
6. 시작 모드는 우선 `테스트 모드`를 선택합니다.
7. `만들기`를 누릅니다.

데이터베이스가 생성되면 처음에는 비어 있는 것이 정상입니다. 사용자가 처음 접속할 때 `users`, `weeks` 컬렉션이 자동으로 생깁니다.

---

# 4. Firebase에 웹 앱 등록하기

1. Firebase 왼쪽 위의 프로젝트 개요 또는 집 모양을 누릅니다.
2. 화면 가운데 앱 추가 영역에서 `</>` 모양의 웹 아이콘을 누릅니다.
3. 앱 닉네임을 입력합니다.
   - 예시: `이도윤 예측소 웹`
4. `Firebase Hosting도 설정`은 체크하지 않습니다.
   - 이 사이트는 GitHub Pages로 공개합니다.
5. `앱 등록`을 누릅니다.
6. 화면에 아래처럼 생긴 설정값이 나옵니다.

```js
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "..."
};
```

이 화면을 닫지 말고 다음 단계로 갑니다.

---

# 5. firebase-config.js에 연결값 넣기

1. 압축을 푼 폴더에서 `firebase-config.js`를 엽니다.
2. 처음에는 다음처럼 가짜 값이 들어 있습니다.

```js
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

3. Firebase 화면에서 받은 실제 값으로 따옴표 안을 각각 바꿉니다.
4. 맨 앞은 반드시 `export const firebaseConfig =` 상태로 유지합니다.
5. 저장합니다. Windows 메모장은 `Ctrl + S`입니다.

완성 예시:

```js
export const firebaseConfig = {
  apiKey: "AIzaSy실제값",
  authDomain: "idoyoon-weekly-forecast.firebaseapp.com",
  projectId: "idoyoon-weekly-forecast",
  storageBucket: "idoyoon-weekly-forecast.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};
```

주의:

- 쉼표를 지우지 않습니다.
- 따옴표를 지우지 않습니다.
- Firebase의 `const firebaseConfig =` 코드를 통째로 붙여 넣으면 `export`가 사라질 수 있으므로 값만 바꾸는 것이 안전합니다.
- `measurementId`가 함께 표시되어도 이 사이트에는 없어도 됩니다.

---

# 6. Firestore 규칙 게시하기

1. Firebase Console에서 `Firestore Database`로 들어갑니다.
2. 상단의 `규칙` 탭을 누릅니다.
3. 현재 적힌 내용을 전부 선택해 지웁니다.
4. 압축 폴더의 `firestore.rules`를 열어 전체 내용을 복사합니다.
5. Firebase 규칙 편집기에 붙여넣습니다.
6. 오른쪽 위 `게시`를 누릅니다.
7. 게시 완료 메시지를 확인합니다.

현재 규칙은 로그인 기능이 없는 친구용 테스트 사이트가 작동하도록 모든 읽기와 쓰기를 허용합니다.

**중요한 한계**

- 링크를 아는 사람은 개발자 도구를 이용해 데이터에 접근할 가능성이 있습니다.
- 닉네임은 비밀번호가 아닙니다. 같은 닉네임을 입력하면 같은 기록을 열 수 있습니다.
- 이름, 전화번호, 주소, 비밀번호 등 개인정보를 입력하거나 저장하면 안 됩니다.
- 학교 전체나 인터넷에 널리 공개하는 장기 운영용 보안 구조는 아닙니다.

---

# 7. GitHub 저장소 만들기

1. GitHub에 로그인합니다.
2. 오른쪽 위 `+` 버튼을 누릅니다.
3. `New repository`를 누릅니다.
4. Repository name에 저장소 이름을 입력합니다.
   - 예시: `idoyoon-weekly-forecast`
5. 공개 범위는 `Public`으로 선택합니다.
6. 아래 항목은 체크하지 않습니다.
   - Add a README file
   - Add .gitignore
   - Choose a license
7. `Create repository`를 누릅니다.

---

# 8. 사이트 파일 GitHub에 업로드하기

새 저장소가 만들어지면 빈 저장소 안내 화면이 나옵니다.

1. `uploading an existing file` 링크를 누릅니다.
   - 링크가 안 보이면 `Add file → Upload files`를 누릅니다.
2. 압축을 푼 폴더 안의 파일을 전부 선택합니다.
3. 선택한 파일을 GitHub 업로드 영역에 끌어다 놓습니다.
4. 업로드 목록에 최소 아래 파일이 모두 보이는지 확인합니다.

```text
index.html
style.css
app.js
firebase-config.js
firestore.rules
README.md
.nojekyll
```

5. 화면 아래 `Commit changes`를 누릅니다.
6. 저장소 첫 화면으로 이동했을 때 `index.html`이 바로 보여야 합니다.

잘못된 예:

```text
idoyoon-weekly-forecast/ramen-prediction-site/index.html
```

올바른 예:

```text
idoyoon-weekly-forecast/index.html
```

즉, `index.html`이 저장소의 가장 바깥쪽에 있어야 합니다.

---

# 9. GitHub Pages 켜기

1. 저장소 상단의 `Settings`를 누릅니다.
2. 왼쪽 메뉴에서 `Pages`를 누릅니다.
   - 보통 `Code and automation` 묶음 안에 있습니다.
3. `Build and deployment`를 찾습니다.
4. Source를 `Deploy from a branch`로 선택합니다.
5. Branch 선택 칸에서 `main`을 고릅니다.
6. 폴더 선택 칸에서 `/(root)`를 고릅니다.
7. `Save`를 누릅니다.
8. 위쪽에 사이트 주소가 표시되면 그 주소를 엽니다.

사이트 주소는 보통 아래 형식입니다.

```text
https://내깃허브아이디.github.io/저장소이름/
```

예시:

```text
https://ddogy503.github.io/idoyoon-weekly-forecast/
```

---

# 10. 사이트가 정상인지 첫 테스트하기

## 일반 참가자 테스트

1. GitHub Pages 주소를 엽니다.
2. 아무 일반 닉네임을 입력하고 입장합니다.
3. 상단에 `🍜 3라면`이 표시되는지 확인합니다.
4. `예측하기`를 누릅니다.
5. 월요일부터 일요일까지 각 날짜를 눌러 상태를 선택합니다.
6. `예측 저장`을 누릅니다.
7. 실시간 활동에 제출 알림이 생기는지 확인합니다.

## 두 번째 참가자 실시간 테스트

1. Chrome에서 시크릿 창을 열거나 다른 휴대전화로 같은 주소에 접속합니다.
2. 다른 닉네임으로 입장합니다.
3. 첫 번째 참가자의 활동 알림과 라면 순위가 보이는지 확인합니다.
4. 두 번째 참가자도 예측을 저장합니다.
5. 첫 번째 창에서도 알림이 자동으로 나타나는지 확인합니다.

## 관리자 테스트

1. 관리용 닉네임으로 입장합니다.
2. 일반 참가자에게는 없던 `주간 결과 입력` 영역이 아래에 생기는지 확인합니다.
3. 월~일 실제 결과를 선택합니다.
4. `결과 확정 · 라면 지급`을 누릅니다.
5. 확인창에서 승인합니다.
6. 참가자들의 라면 수와 순위가 자동으로 바뀌는지 확인합니다.
7. `내 기록`에 날짜별 정답, 콤보 배수, 획득 라면이 나오는지 확인합니다.

주의: 결과 확정은 한 주에 한 번만 하세요. 코드상 중복 지급 방지가 들어 있지만, 확정 후 예측을 다시 수정할 수 없습니다.

---

# 11. Firebase에서 저장된 데이터 확인하기

1. Firebase Console → `Firestore Database` → `데이터` 탭으로 갑니다.
2. 사용자가 들어오면 아래 컬렉션이 자동 생성됩니다.

```text
users
weeks
```

`users` 안에는 사용자별 닉네임, 라면 수, 누적 정답·오답이 저장됩니다.

`weeks` 안에는 주차별 실제 결과, 예측 목록, 활동 알림이 저장됩니다.

대략적인 구조:

```text
users/{닉네임해시키}
  nickname
  ramen
  totalRounds
  correctDays
  wrongDays
  history/{주차ID}

weeks/{월요일날짜}
  settled
  results
  predictions/{닉네임해시키}
  activity/{자동ID}
```

---

# 12. 다음 주에는 어떻게 되는가

코드는 접속한 날짜가 속한 주의 월요일을 자동으로 계산합니다.

예를 들어 이번 주 월요일이 `2026-06-15`라면 주차 ID는 다음과 같습니다.

```text
2026-06-15
```

다음 월요일이 되면 자동으로 새 주차 문서가 만들어지고, 새 캘린더에 다시 예측할 수 있습니다.

과거 라면과 전적은 `users`에 남고, 지난주 기록은 `history`에서 계속 확인할 수 있습니다.

---

# 13. 사이트 수정 후 다시 반영하기

예를 들어 제목이나 글자를 바꾼 경우:

1. GitHub 저장소에서 수정할 파일을 누릅니다.
2. 오른쪽 연필 아이콘 `Edit this file`을 누릅니다.
3. 내용을 수정합니다.
4. `Commit changes`를 누릅니다.
5. 또는 `Add file → Upload files`로 수정된 파일을 다시 올려 덮어씁니다.
6. 같은 GitHub Pages 주소를 새로고침합니다.
7. 예전 화면이 보이면 Windows에서 `Ctrl + F5`를 누릅니다.

`firebase-config.js`를 컴퓨터에서 수정했다면 GitHub에 그 파일을 다시 업로드해야 실제 사이트에도 반영됩니다.

---

# 14. 자주 생기는 오류 해결

## “Firebase 설정 전입니다”가 표시됨

원인:

- `firebase-config.js`에 `YOUR_API_KEY` 같은 기본 문구가 남아 있음
- 파일을 수정했지만 GitHub에 다시 업로드하지 않음

해결:

1. `firebase-config.js`의 모든 값을 확인합니다.
2. 저장합니다.
3. GitHub에 다시 업로드해 기존 파일을 덮어씁니다.
4. `Ctrl + F5`로 새로고침합니다.

## `Missing or insufficient permissions`

원인:

- Firestore 규칙을 게시하지 않음
- 규칙 게시 후 아직 반영 중임

해결:

1. Firebase → Firestore Database → 규칙으로 이동합니다.
2. `firestore.rules` 내용과 같은지 확인합니다.
3. `게시`를 누릅니다.
4. 잠시 후 페이지를 다시 엽니다.

## GitHub Pages 주소가 404임

확인할 것:

- 저장소가 Public인지
- `Settings → Pages`의 Source가 `Deploy from a branch`인지
- Branch가 `main`인지
- 폴더가 `/(root)`인지
- `index.html`이 저장소 최상단에 있는지
- 주소 끝에 저장소 이름이 들어가는지

## 사이트는 열리지만 하얀 화면만 나옴

1. 키보드에서 `F12`를 누릅니다.
2. `Console` 탭을 엽니다.
3. 빨간 오류를 확인합니다.
4. 흔한 원인은 `firebase-config.js`의 따옴표·쉼표 오류입니다.
5. `app.js`와 `firebase-config.js`가 저장소 최상단에 있는지도 확인합니다.

## 라면 순위가 안 보임

기존 점수 버전의 Firebase 데이터를 그대로 사용했다면 기존 사용자 문서에 `ramen` 필드가 없을 수 있습니다.

해결 방법 1:

- 각 사용자가 사이트에 한 번씩 다시 입장하면 자동으로 `ramen` 필드가 만들어집니다.

해결 방법 2:

- Firebase 데이터 탭에서 기존 `users` 컬렉션을 삭제하고 새로 시작합니다.
- 삭제하면 기존 기록도 사라지므로 필요한 경우에만 합니다.

## 관리 화면이 나오지 않음

- 관리용 닉네임의 띄어쓰기와 철자를 정확히 입력했는지 확인합니다.
- 복사·붙여넣기 과정에서 앞뒤 공백이 들어가지 않았는지 확인합니다.
- 관리자 닉네임 원문은 화면이나 README에 적혀 있지 않고 `app.js`에는 SHA-256 해시만 저장되어 있습니다.

## 수정 후에도 예전 코드가 실행됨

- `Ctrl + F5`
- 시크릿 창에서 열기
- GitHub 저장소의 최신 커밋에 수정 파일이 실제로 올라갔는지 확인
- GitHub 저장소의 `Actions` 탭에서 Pages 배포가 성공했는지 확인

---

# 15. 운영 전에 꼭 알아둘 점

- 닉네임 방식은 진짜 계정 로그인이 아닙니다.
- 같은 닉네임을 아는 사람은 같은 기록으로 들어갈 수 있습니다.
- 현재 Firestore 규칙은 소규모 테스트를 위한 공개 규칙입니다.
- 사이트 주소와 코드, Firebase 연결 정보는 GitHub Pages 특성상 브라우저에서 볼 수 있습니다.
- Firebase의 `apiKey` 자체는 서버 비밀번호가 아니지만, 보안은 Firestore 규칙과 인증으로 결정됩니다.
- 친구들끼리 짧게 테스트하는 용도로만 사용하고 개인정보는 넣지 마세요.
- 장기 운영이나 학교 전체 공개가 필요하면 Firebase Authentication과 서버 측 관리자 검증을 추가해야 합니다.
