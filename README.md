# 誒，來玩一下

DeyuGoGo 的七款網頁遊戲，放在一間晚上的電動間裡。

**<https://deyugogo.github.io/game-center/>**

[![晚上的電動間，一排白色大型電玩](docs/img/share.jpg)](https://deyugogo.github.io/game-center/)

| 遊戲 | 玩什麼 | 裝置 |
| --- | --- | --- |
| [誒你在潛水喔](https://deyugogo.github.io/nameless-sea/) | 海底倖存者 | 電腦、手機 |
| [誒，你等一下](https://deyugogo.github.io/a-wait-play/) | 八人自動戰棋 | 電腦、手機 |
| [嗝嗝堡跑腿](https://deyugogo.github.io/game-center/play/burp/) | 3D 跑腿 | 電腦、手機 |
| [誒，你守一下](https://deyugogo.github.io/game-center/play/goddess/) | 合作守城 | 電腦 |
| [帕特邦](https://deyu-cela.github.io/DogOffice/) | 狗狗公司經營，畫小餅工作室製作（要先註冊） | 電腦、手機 |
| [中路合戰](https://deyugogo.github.io/game-center/play/mid/) | 一對一對線 | 電腦 |
| [三人小隊](https://deyugogo.github.io/game-center/play/trio/) | 自動戰鬥 | 電腦、手機 |

## 資料夾

| 位置 | 內容 |
| --- | --- |
| `docs/` | 網站本體，GitHub Pages 直接用這個資料夾 |
| `src/` | 網頁與 3D 店面的程式；遊戲清單在 `src/games.js` |
| `art/` | 海報、燈箱、字標、貼紙、膠帶、頁尾的貓、說明卡小圖（`still/`）的原圖 |
| `tools/` | 產生 `docs/` 的工具 |
| `work/` | 錄影與烤光照的暫存，不進 git |

## 改網站

```bash
npm install
node tools/build.mjs    # 改了 src/ 之後跑，更新 docs/
node tools/serve.mjs    # 在自己電腦上看：http://localhost:8330/
```

需要 Mac、Node 22、Xcode 的 `swiftc`，還有裝了 numpy 和 Pillow 的 Python（位置用環境變數 `PYTHON` 指定）。截圖類的工具會用到 Playwright 的 Chromium。

| 改了什麼 | 要跑什麼 |
| --- | --- |
| 文字、連結、樣式 | `build.mjs` |
| 遊戲更新了（嗝嗝堡、守一下、中路、三人小隊） | `node tools/host.mjs <代號>` |
| 海報、字標、說明卡 | `tools/images.py`、`node tools/art.mjs`（海報的摺痕、翹角在 `tools/paper.py` 的 `LOOK`） |
| 「開始玩」那顆按鈕 | `swiftc -O tools/push.swift -o work/bin/push`、`work/bin/push work/bake 640 6144`、`tools/push.py` |
| 地板、牆面、刮痕、貼紙、膠帶、門口的機車 | `tools/textures.py` |
| 機台螢幕播的畫面 | 4:3 的影格（30 fps、360 張以上）放 `work/footage/<代號>/`，再跑 `tools/clips.py build atlas <代號>`、`node tools/still.mjs at-<代號>` |
| 機台面板的搖桿、按鈕、標籤字 | 改 `src/scene/panel.json`，再跑 `tools/textures.py wear legend` 和下一列 |
| 店裡的擺設、燈光、招牌 | `tools/glow.py` → `tools/bake.sh 2048 2048`（約 10 分鐘） → `tools/light.py` → `build.mjs` → `node tools/still.mjs` |

第八台還空著，下一款放那裡：

1. `src/games.js` 加一筆。「調整中」會自己消失，標題的「七款」也會變成八款
2. 圖放進 `art/logo`、`art/poster`、`art/banner`、`art/still`，檔名用同一個代號
3. 影格放 `work/footage/<代號>/`
4. `src/scene/panel.json` 最後一組改成那款遊戲的操作
5. 從上表的「海報、字標、說明卡」開始，往下跑到「店裡的擺設、燈光、招牌」

## 使用的東西

- [three.js](https://threejs.org/)（MIT）
- 字型 [jf open 粉圓](https://github.com/justfont/open-huninn-font)（SIL OFL 1.1），網站上只放用到的字
- 機台外型參考 Sega Astro City、Blast City 與 Taito Egret II 的實機照片，模型是自己做的
- 海報、燈箱插畫、街景、貼紙、膠帶與手寫紙條用 AI 產生；頁尾的貓是照真貓的照片用 AI 畫的
- 機台上播的都是遊戲本身的畫面；帕特邦那段是在自己電腦上用假帳號錄的，近景把介面藏起來
