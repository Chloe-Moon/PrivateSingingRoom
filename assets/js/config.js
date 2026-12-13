// 서비스 설정. 배포 환경마다 바꿀 값만 여기에 둬요.
export const CONFIG = {
  // YouTube Data API v3 키. 비워 두면 "찾기"가 유튜브 검색을 새 탭으로 열어요.
  // 키를 넣을 땐 Google Cloud 콘솔에서 HTTP 리퍼러를 이 사이트 주소로 제한해 주세요.
  ytApiKey: '',
  // 이번 주 목표 곡 수 (내 녹음함 통계)
  weeklyGoal: 5,
  // 이 길이(초)보다 짧은 녹음은 연습 기록에 넣지 않아요.
  minPracticeSec: 20,
};
