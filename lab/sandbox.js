// 샌드박스: 새 기능을 여기서 먼저 만들어 보세요.
// - #sandbox 상자 안만 채우면 돼요. 서비스 화면에는 영향이 없어요.
// - 서비스 모듈을 그대로 불러다 쓸 수 있어요. 예) import * as audio from '../assets/js/audio.js';
// - 스타일은 assets/css/app.css 클래스를 그대로 쓰고, 새 스타일은 이 파일 안에서 <style>로 붙여 보세요.
import { $, toast } from '../assets/js/util.js';

const box = $('#sandbox');
box.insertAdjacentHTML('beforeend', `
  <div class="row" style="margin-top:8px">
    <div class="song lift" style="flex:1 1 320px">
      <span class="cv"></span>
      <div class="tx"><b>새 기능 예시 카드</b><span>lab/sandbox.js 를 고쳐 보세요</span></div>
      <button type="button" class="btn gbtn btn-sm" id="sbHello">눌러 보기</button>
    </div>
  </div>`);
$('#sbHello').addEventListener('click', () => toast('샌드박스에서 보낸 토스트예요.'));
