// 十二位英雄的基本資料。陣列是 [一級時, 每級增加]。wind 是普攻揮到目標要幾秒。
const melee = 2.0, mid = 3.4, far = 6.6;
export const HEROES = {
  lubu: { name: '呂布', job: '飛將', role: '近戰輸出', tag: 'fighter', r: .5, wind: .2, shot: null, color: '#ff4b3a', hard: 1,
    say: '誰吵，我打誰。', base: { hp: [650, 92], mp: [230, 28], ad: [62, 5.2], ap: [0, 0], armor: [24, 3], mr: [22, 1.9], as: [.74, .02], range: melee + .3, ms: 5.3, hpr: [2.6, .35], mpr: [4.2, .3] } },
  zhaoyun: { name: '趙雲', job: '白龍將軍', role: '突進救援', tag: 'fighter', r: .48, wind: .17, shot: null, color: '#49e2d2', hard: 2,
    say: '別怕，我過去帶你回來。', base: { hp: [610, 84], mp: [240, 30], ad: [56, 4.5], ap: [0, 0], armor: [26, 3.1], mr: [23, 2], as: [.8, .024], range: melee + .5, ms: 5.5, hpr: [2.6, .35], mpr: [4.4, .3] } },
  nobunaga: { name: '織田信長', job: '第六天魔王', role: '中距離指揮', tag: 'marksman', r: .48, wind: .2, shot: null, color: '#c33bff', hard: 2,
    say: '鐵砲隊，排好。', base: { hp: [620, 86], mp: [260, 32], ad: [57, 4.2], ap: [0, 0], armor: [25, 3], mr: [22, 1.9], as: [.76, .022], range: mid, ms: 5.2, hpr: [2.2, .3], mpr: [4.8, .35] } },
  hanzo: { name: '服部半藏', job: '影之頭領', role: '刺客', tag: 'assassin', r: .44, wind: .17, shot: null, color: '#a45cff', hard: 3,
    say: '……你沒看到我。', base: { hp: [600, 84], mp: [240, 28], ad: [56, 4.4], ap: [0, 0], armor: [24, 3], mr: [20, 1.7], as: [.86, .026], range: melee + .2, ms: 5.7, hpr: [2.2, .3], mpr: [4.6, .32] } },
  shangxiang: { name: '孫尚香', job: '弓腰姬', role: '射手', tag: 'marksman', r: .44, wind: .12, shot: { k: 'arrow', speed: 21 }, color: '#ff8a3c', hard: 1,
    say: '站遠一點，我要放箭了。', base: { hp: [510, 68], mp: [230, 28], ad: [53, 3.7], ap: [0, 0], armor: [18, 2.3], mr: [18, 1.5], as: [.82, .028], range: far + .4, ms: 5.3, hpr: [1.8, .25], mpr: [4.4, .3] } },
  mira: { name: '米菈', job: '莊家女王', role: '法師、賺錢', tag: 'mage', r: .42, wind: .2, shot: { k: 'card', speed: 18 }, color: '#ff4f9a', hard: 2,
    say: '這把我開，你們先下注。', base: { hp: [500, 66], mp: [330, 42], ad: [48, 2.6], ap: [21, 5], armor: [17, 2.2], mr: [22, 1.8], as: [.74, .016], range: far, ms: 5.2, hpr: [1.8, .25], mpr: [6.4, .5] } },
  zhuge: { name: '諸葛亮', job: '臥龍', role: '控場法師', tag: 'mage', r: .44, wind: .17, shot: { k: 'wind', speed: 16 }, color: '#4fe0b0', hard: 2,
    say: '風向剛好，等我三秒。', base: { hp: [505, 66], mp: [350, 44], ad: [47, 2.5], ap: [22, 5.1], armor: [17, 2.2], mr: [23, 1.9], as: [.7, .015], range: far - .2, ms: 5.15, hpr: [1.8, .25], mpr: [6.8, .52] } },
  zeus: { name: '宙斯', job: '眾神之王', role: '雷電法師', tag: 'mage', r: .5, wind: .21, shot: { k: 'bolt', speed: 24 }, color: '#ffe14a', hard: 1,
    say: '吵什麼吵，我劈下去喔。', base: { hp: [550, 74], mp: [340, 42], ad: [49, 2.7], ap: [26, 6.4], armor: [19, 2.4], mr: [23, 1.9], as: [.7, .015], range: far - .3, ms: 5.05, hpr: [2, .28], mpr: [6.4, .5] } },
  luna: { name: '紫宮露娜', job: '紫宮巨星', role: '治療輔助', tag: 'support', r: .42, wind: .19, shot: { k: 'note', speed: 17 }, color: '#b8a2ff', hard: 1,
    say: '受傷的先過來，我唱給你聽。', base: { hp: [510, 68], mp: [370, 46], ad: [45, 2.4], ap: [22, 5.2], armor: [18, 2.3], mr: [24, 2], as: [.72, .015], range: far - .2, ms: 5.25, hpr: [2, .28], mpr: [7.4, .56] } },
  renbaling: { name: '刀霸翎', job: '太陽獅王', role: '坦克', tag: 'tank', r: .56, wind: .17, shot: null, color: '#ffb52e', hard: 1,
    say: '都躲我後面，不要擠。', base: { hp: [760, 112], mp: [230, 28], ad: [59, 4.9], ap: [0, 0], armor: [32, 4], mr: [27, 2.5], as: [.72, .018], range: melee + .1, ms: 5.2, hpr: [3.6, .5], mpr: [4.4, .32] } },
  xigua: { name: '西瓜', job: '雲上萬歲爺', role: '躺著打的坦克', tag: 'tank', r: .54, wind: .2, shot: null, color: '#3fc98a', hard: 1,
    say: '抬一隻爪子就夠了，別吵朕睡覺。', base: { hp: [700, 104], mp: [240, 28], ad: [57, 4.5], ap: [0, 0], armor: [28, 3.6], mr: [25, 2.3], as: [.66, .015], range: melee + .4, ms: 4.95, hpr: [3.8, .5], mpr: [4.6, .32] } },
  corgi: { name: '柯基犬', job: '頭條報童', role: '幫隊友加傷害', tag: 'support', r: .42, wind: .16, shot: { k: 'yap', speed: 19 }, color: '#ff9d3c', hard: 1,
    say: '汪！大新聞！四個方向都有人來！', base: { hp: [530, 72], mp: [260, 32], ad: [50, 3.7], ap: [0, 0], armor: [20, 2.5], mr: [21, 1.7], as: [.84, .025], range: far - 1.2, ms: 5.9, hpr: [2.2, .3], mpr: [5, .36] } },
};
export const HERO_IDS = Object.keys(HEROES);
