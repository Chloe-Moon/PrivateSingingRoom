# 카라오켕 (PrivateSingingRoom)

집에서 혼자 연습하는 온라인 노래방. GitHub Pages(main 브랜치 루트)로 배포돼요.

- 서비스: `/` (index.html)
- 예전 음향 효과 테스트 페이지: `/test/`
- UI 실험실: `/lab/` (서비스와 같은 CSS로 그린 부품·상태 모음, 실시간 오디오, 새 기능 샌드박스 `lab/sandbox.js`)

## 구조

빌드 도구 없이 브라우저 ES 모듈로 돌아가요. 아무 정적 서버로 열면 돼요 (`python3 -m http.server`). 마이크는 https 또는 localhost에서만 켜져요.

```
index.html              화면 5개 (첫 화면, 마이크 설정, 노래방, 녹음 결과, 내 녹음함) - #/경로로 전환
assets/css/app.css      깔끔+ 그라데이션 디자인
assets/js/
  app.js                해시 라우터, 효과 슬라이더 연결, 화면별 애니메이션 루프
  config.js             YouTube Data API 키(선택), 주간 목표 등
  audio.js              Web Audio 엔진 (테스트 페이지에서 이식: EQ, 컴프레서, 에코, 리버브, 키 조절, 분위기 7종)
  recorder.js           MediaRecorder 녹음 (효과 들어간 목소리 + MP3 반주)
  youtube.js            유튜브 IFrame 플레이어, 주소 해석, 제목(oEmbed), 검색(API 키 있을 때)
  songs.js              지금 곡 / 예약 / 최근 부른 곡
  db.js                 녹음 저장소 (IndexedDB). 로그인 도입 시 같은 인터페이스로 서버 저장소로 교체
  stats.js              연속 연습, 이번 주 목표, 배지
  settings.js           사용자 설정 (localStorage)
  views/*.js            화면별 동작
```

## 알아둘 제약

- 유튜브 반주 소리는 브라우저 보안 때문에 Web Audio에 들어올 수 없어요. 그래서 유튜브로 부르면 효과는 목소리에만, 녹음에는 목소리만 들어가요. MP3 반주는 효과·키 조절·녹음 모두 돼요.
- `config.js`의 `ytApiKey`가 비어 있으면 "찾기"는 유튜브 검색을 새 탭으로 열고, 사용자가 주소를 붙여넣는 방식이에요.
- 녹음은 브라우저(IndexedDB)에만 저장돼요. 로그인·멤버십 자리는 헤더와 녹음함에 "준비 중"으로 비워 뒀어요.
