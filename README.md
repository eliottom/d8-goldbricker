# 🧬 Cell Wars · 細胞戰爭

> 以 **Conway's Game of Life**（D8 課題）為核心的**多人對戰 Web App**。
> 把「單純局部規則 → 複雜全域湧現」這個概念，從教學模擬升級成一款可以和朋友對戰的遊戲。

這套專案是由一份 **AI 執行 Prompt（`PROMPT.md`）** 驅動生成的完整成果。

---

## 🎮 玩法

棋盤是一個環面（邊界相接）的 2D grid。兩方各自一色（P1 藍、P2 紅），規則採用 **Immigration Game**（多色版 Conway）：

| 情況 | 結果 |
| --- | --- |
| 活細胞周圍有 **2 或 3** 個活鄰居 | 存活（保留原色）|
| 死細胞周圍剛好 **3** 個活鄰居 | 誕生，顏色 = 3 個鄰居中的**多數色** |
| 其他 | 死亡 |

每一回合：**佈局**（用預算放下自己的細胞 / glider / blinker / block）→ **演化 N 代** → **計分**（數存活細胞，累加）。多回合後分高者勝。

樂趣核心：用單純規則造出會移動的 glider、會振盪的 blinker，去侵略、包圍、同化對手的顏色。

---

## 🚀 快速開始

### 1）免安裝版（單檔，馬上能玩）
直接用瀏覽器打開 **`play.html`** 即可，支援：
- 🤝 **同機雙人**（輪流佈局）
- 🤖 **對戰電腦**（AI 自動佈局）

### 2）完整前後端版（線上對戰）
後端為 **Python（FastAPI + WebSocket）**，前端為 Vite；需要 Python 3.10+ 與 Node.js 20+：

```bash
bash dev.sh          # 一鍵啟動 Python backend (8787) + Vite web (5173)
```

然後開兩個瀏覽器分頁進入 <http://localhost:5173>，輸入**相同房間代碼**即可對戰。

分開啟動：
```bash
bash server-py/run.sh   # 只起 Python 後端（自動建 venv + 安裝依賴）
npm run dev:web         # 只起前端
```

### 3）最快的臨時預覽 / 分享
```bash
bash preview.sh   # 免安裝：本機以 http://localhost:8000/play.html 提供服務
bash share.sh     # 產生臨時公開網址（Cloudflare Quick Tunnel，或 `bash share.sh lt`）
```

---

## ☁️ 在 GitHub Codespaces 開發

不想在本機裝 Python / Node？用 [GitHub Codespaces](https://github.com/features/codespaces)：在雲端開一個已配置好的開發容器，瀏覽器內即可完整開發與遊玩（含線上多人對戰）。

**步驟：**
1. 把本專案推到 GitHub repo。
2. 在 repo 頁面點 **Code ▸ Codespaces ▸ Create codespace on main**。
3. 等容器建立完成（`.devcontainer/devcontainer.json` 會自動 `npm install` 並建立 Python venv 安裝依賴）。
4. 在終端機執行：
   ```bash
   bash dev.sh          # Python backend (8787) + Vite web (5173)
   ```
5. Codespaces 會自動轉發 **5173** 埠並跳出預覽；開兩個分頁輸入相同房間代碼即可對戰。

本專案已內含開發容器設定 `.devcontainer/devcontainer.json`：
- 基底映像 Python 3.12 + Node 20（devcontainer feature）。
- 自動轉發埠：`5173`（Web，自動開預覽）、`8787`（後端 WebSocket，內部使用）。
- 進場後 `bash dev.sh` 一鍵起完整堆疊。

> 提示：`web/vite.config.ts` 已針對 Codespaces 調整（`host: true` 並在 `CODESPACES` 環境下把 HMR client 指到 443 埠），因此透過轉發網址存取也能正常熱更新。

---

## 🗂️ 專案結構

```
cell-wars/
├─ PROMPT.md              # 完整 AI 執行 Prompt（0→100）
├─ .devcontainer/         # GitHub Codespaces 開發容器設定
│   └─ devcontainer.json  #   Python 3.12 + Node 20、埠轉發、postCreate 安裝
├─ play.html              # 免安裝單檔可玩版（Local 2P + vs Bot）
├─ preview.sh / share.sh  # 本機預覽 / 臨時公開網址
├─ package.json           # npm workspaces 根
├─ packages/shared/       # 前端共用：grid 編解碼與協定型別
│   └─ src/engine.ts      #   decodeGrid / 型別（後端邏輯已移至 server-py）
│   └─ src/protocol.ts    #   WebSocket 訊息型別
├─ server-py/             # Python 後端（FastAPI + WebSocket 權威伺服器）
│   ├─ engine.py          #   numpy 引擎（Immigration Game，與 D8 同核心）
│   ├─ game.py            #   房間 / 配對 / 演化狀態機（可單元測試）
│   ├─ main.py            #   FastAPI WebSocket 薄適配層
│   ├─ test_engine.py     #   引擎測試
│   └─ test_game.py       #   配對 / 狀態機測試
└─ web/                   # React 19 + Vite + Tailwind v4 + shadcn tokens
    └─ src/
        ├─ App.tsx
        ├─ i18n/              # 多語言字典與 useI18n（English / 繁中 / 日本語）
        ├─ net/useRoom.ts     # WebSocket hook
        └─ components/        # Board (Canvas) / Hud / Menu
```

---

## 🧠 技術棧

- **Backend**：**Python + FastAPI + WebSocket**（`uvicorn --reload`）+ **numpy** 引擎
- **Web**：React 19 + TypeScript + **Vite** + **Tailwind v4** + shadcn 風格 tokens，Canvas 繪製
- **多語言**：內建 UI i18n（English / 繁體中文 / 日本語），右上角可即時切換，選擇會記憶到 `localStorage`
- **引擎**：`server-py/engine.py` 以 numpy 向量化實作（與 D8 `starter.py` 同核心）
- 伺服器為**權威端**：雙方都按下 Ready 後，由 Python 後端演化並廣播給雙方，避免不同步。

---

## 🎓 與 D8 課題的連結（emergent behavior）

本專案保留了 D8 的教育核心，並將它包成對戰：

- **2D grid / alive-dead / 8 近傍 / 一齊更新**：完全保留（`countNeighbors` / `step`）。
- **單純局部規則 → 複雜全域湧現**：玩家只能放子，但整體行為（擴張、死亡、佔領）是演化出來的。
- **Simulation pipeline**：初始狀態（佈局）→ 規則（immigration）→ 時間發展（N 代）→ 可視化（Canvas）→ 觀察（分數）。
- 與 **D4 SIR / D5 放射性衰變 / D7 熱擴散** 相同：都是「現在狀態 → 更新規則 → 下一狀態」的重複迴圈。

### 可調參數（對應 D8 TODO）
- 棋盤大小、初始 alive 比例（細胞預算）、`steps`（每回合代數）、回合數。
- 修改 `step()` 的存活/誕生條件即可實驗其他細胞自動機（對應「修改規則」challenge）。

---

## 📜 授權
MIT，自由使用於學習用途。
