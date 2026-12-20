/* 처음 한 번만 넣는 샘플 글 (메뉴마다 3개). 넣은 뒤에는 settings.samplesAdded 가 켜져서 다시 넣지 않아요.
   샘플 글에는 sample:true 가 붙어 있어 언제든 지워도 돼요. */
window.JCS2_SAMPLES = {
  inbox: [
    { title: '일기 쓸 때 날씨가 저절로 들어가면 좋겠다', html: '<p>일기 쓸 때 오늘 날씨가 저절로 들어가면 좋겠다. 기상청 주간 예보도 같이 보기 <a href="https://www.weather.go.kr">weather.go.kr</a></p>', tags: ['정창실'] },
    { title: 'youtube.com', html: '<p><a href="https://www.youtube.com/">https://www.youtube.com/</a> 메모 잘하는 법 영상, 주말에 보고 아이디어노트로 옮기기</p>', url: 'https://www.youtube.com/', tags: ['영상'] },
    { title: '도서관리 앱 이름 후보: 책곳간', html: '<p>도서관리 앱 이름 후보 — <b>책곳간</b>, 책마루, 서재일기. 짧고 부르기 쉬운 이름이 좋겠다.</p>', tags: ['아이디어'] },
  ],
  '일기': [
    { title: '정창실 2.0을 처음 연 날', html: '<p>오늘 정창실 2.0을 처음 열어 봤다. 라일락빛 화면이 생각보다 차분하고 예쁘다.</p><p>떠오르는 건 Ctrl+Alt+J로 바로 적고, 주말에 몰아서 정리하기로 했다.</p>', bg: 'line' },
    { title: '작은 실천 하나', html: '<p>아침에 10분 일찍 일어나서 어제 담아 둔 생각 세 개를 다시 읽었다. 그중 하나는 바로 해 볼 만했다.</p><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>담아 둔 생각 다시 읽기</p></li><li data-type="taskItem" data-checked="false"><p>하나는 오늘 바로 해 보기</p></li></ul>', bg: 'line' },
    { title: '주말 정리 시간', html: '<p>일요일 저녁, 수집함에 쌓인 것들을 아이디어노트와 메모장으로 나눴다. 버릴 건 과감히 버리니 마음이 가볍다.</p>', bg: 'grid' },
  ],
  '아이디어노트': [
    { title: '정창실 2.0 기획서', html: '<h2>1. 왜 다시 만드나</h2><p>아이디어는 많은데 적어 둔 곳이 흩어져서 다시 찾을 수가 없다. 떠오른 순간 3초 안에 적고, 정리는 주말에 몰아서 한다.</p><h2>2. 꼭 필요한 기능만</h2><table><tr><th><p>기능</p></th><th><p>설명</p></th><th><p>우선순위</p></th></tr><tr><td><p>빠른 기록</p></td><td><p>Ctrl+Alt+J 한 번에 바로 적기</p></td><td><p>1순위</p></td></tr><tr><td><p>포스트잇</p></td><td><p>화면 위에 늘 떠 있는 메모</p></td><td><p>1순위</p></td></tr></table>', bg: 'none', tags: ['정창실'] },
    { title: 'wall4k 첫 수익 90일 계획', html: '<h2>목표</h2><p>90일 안에 wall4k로 첫 수익 내기.</p><ul><li><p>1~30일: 배경화면 묶음 3종 만들기</p></li><li><p>31~60일: 판매 페이지와 무료 샘플</p></li><li><p>61~90일: 후기 모으고 가격 시험</p></li></ul>', bg: 'none', tags: ['wall4k'] },
    { title: '명언 배경화면 시리즈', html: '<p>오늘의 명언에 모아 둔 문장으로 4K 배경화면 시리즈를 만든다. 계절마다 색을 바꾸고, 글꼴은 명조 한 가지로 통일.</p>', bg: 'none', tags: ['wall4k', '명언'] },
  ],
  '스크랩': [
    { title: '기상청 날씨누리', html: '<p><a href="https://www.weather.go.kr">https://www.weather.go.kr</a></p><p>동네 예보와 주간 예보. 일기에 날씨 넣을 때 참고.</p>', url: 'https://www.weather.go.kr', bg: 'none' },
    { title: 'Tauri 공식 문서', html: '<p><a href="https://v2.tauri.app/">https://v2.tauri.app/</a></p><p>정창실 윈도우 프로그램을 감싸는 도구. 창·단축키·트레이 아이콘 설명이 잘 되어 있다.</p>', url: 'https://v2.tauri.app/', bg: 'none' },
    { title: '좋은 화면 디자인 모음', html: '<p><a href="https://www.figma.com/community">https://www.figma.com/community</a></p><p>밝은 라일락·하늘색 화면 참고용. 마음에 드는 건 사진째로 저장해 두기.</p>', url: 'https://www.figma.com/community', bg: 'none' },
  ],
  memo: [
    { title: '오후 3시 치과', html: '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>보험증 챙기기</p></li></ul>', color: 'butter', pinned: true },
    { title: '월넷 배너 문구 정하기', html: '<p>“벽을 바꾸는 4K 한 장” <a href="https://wall4k.net">wall4k.net</a></p>', color: 'lilac' },
    { title: '드라이브 사진 정리', html: '<p>12월 사진만 따로 폴더로 옮기기</p>', color: 'mint' },
  ],
  quotes: [
    { kind: '감성문구', text: '담기는 3초, 정리는 나중에.', author: '나' },
    { kind: '비법', text: '생각은 적는 순간 계획이 되고, 다시 읽는 순간 실천이 된다.', author: '나' },
    { kind: '명언', text: '천천히 가도 멈추지만 않으면 된다.', author: '공자, 『논어』의 뜻을 새로 옮김' },
  ],
};
