// 店裡擺的遊戲。要多擺一款：加一筆、放三張圖（art/logo、art/poster、art/banner）、錄一段畫面。
// palette：搖桿、三色按鈕、開始鈕、機身
export const GAMES = [
  { id: 'dive', name: '誒你在潛水喔', kind: '海底倖存者', line: '一直往下潛，海怪圍過來就打。', players: '1 人', time: '10 分鐘', phone: true, url: 'https://deyugogo.github.io/nameless-sea/',
    keys: [['WASD', '移動'], ['Shift', '衝刺'], ['空白鍵', '大招']], palette: [0xc8281c, 0xe0a21a, 0xe8e6de, 0xc8281c, 0xe8e6de, 0xf1f1ec], tone: '#c22139' },
  { id: 'await', name: '誒，你等一下', kind: '八人自動戰棋', line: '買人、合裝備、擺陣，打到剩一個。', players: '1～8 人', time: '20 分鐘', load: '166 MB', phone: true, url: 'https://deyugogo.github.io/a-wait-play/',
    keys: [['拖曳', '擺陣、穿裝備'], ['點一下', '買、賣、看數值']], palette: [0xe8ad1e, 0xe8ad1e, 0xe8e6de, 0xdd5a26, 0xe8e6de, 0xffebbf], tone: '#f0b71c' },
  { id: 'burp', name: '嗝嗝堡跑腿', kind: '3D 跑腿', line: '記住全家要吃什麼，買齊了跑回公園。', players: '1 人', time: '3 分鐘', phone: true, url: 'play/burp/',
    keys: [['WASD', '走路'], ['E', '互動'], ['拖曳', '轉鏡頭']], palette: [0xe0531f, 0xe0531f, 0xf0c21c, 0x2fae7a, 0xe8e6de, 0xf3f8f8], tone: '#d8f53b' },
  { id: 'goddess', name: '誒，你守一下', kind: '合作守城', line: '女神睡著了，別讓牠們把她吵醒。', players: '1 人＋3 電腦', time: '14 分鐘', load: '40 MB', phone: false, url: 'play/goddess/',
    keys: [['滑鼠', '走路、打'], ['QWER', '放招'], ['P', '買裝備']], palette: [0xe77aa0, 0xe77aa0, 0xf4d35e, 0x6cb8e6, 0xe8e6de, 0xfbf2dd], tone: '#7a63e8' },
  { id: 'paw', name: '帕特邦', kind: '狗狗公司經營', line: '一群狗開的遊戲公司，你來當老闆。', players: '1 人', pace: '進度', time: '自動存檔', phone: true, url: 'https://deyu-cela.github.io/DogOffice/', login: '要先註冊', by: '畫小餅工作室', first: '#fff1f0',
    keys: [['點一下', '全部用點的']], palette: [0x3a9bd8, 0x3a9bd8, 0x8bcf6a, 0xf4a63a, 0xe8e6de, 0xffe7be], tone: '#f08a2c' },
  { id: 'mid', name: '中路合戰', kind: '一對一對線', line: '守住中路，先拆掉對面的塔。', players: '1 人', time: '17 分鐘', phone: false, url: 'play/mid/',
    keys: [['右鍵', '走路、打'], ['QWER', '放招'], ['B', '商店']], palette: [0xc8281c, 0x2a6fd0, 0xe8ad1e, 0xc8281c, 0xe8e6de, 0xe4e4dd], tone: '#c79a3f' },
  { id: 'trio', name: '三人小隊', kind: '自動戰鬥', line: '六個選三個，連打九場到魔王。', players: '1 人', time: '5 分鐘', phone: true, url: 'play/trio/',
    keys: [['點一下', '選人、選強化']], palette: [0x218f4b, 0x218f4b, 0xe8ad1e, 0xcf2f22, 0xe8e6de, 0xfff1d6], tone: '#3f6fe0' }
];
export const EMPTY = { id: 'next', name: '調整中', palette: [0xe8e6de, 0xb9bcbd, 0xb9bcbd, 0xb9bcbd, 0xe8e6de, 0xf1dab0] };
export const SPARE = GAMES.length < 8, SPOTS = SPARE ? [...GAMES, EMPTY] : GAMES;   // 還沒擺滿的話，最後一台是「調整中」
