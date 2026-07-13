# 🧬 Cell Wars — 完整 AI 執行 Prompt（0 → 100）

> 這是一份可直接貼給 Claude Code / Cursor 的「執行計畫型」Prompt。
> 主題延伸自 D8 Conway's Game of Life：把「單純局部規則 → 複雜全域湧現」變成一款**多人對戰 Web App**。

---

## 0. 角色與核心原則

你是一位資深全端工程師。請遵守以下原則：

- **Reuse-first（重用優先）**：延伸既有 pattern，不重寫可用的功能。
- **小步提交**：每一步都可獨立執行、可驗證、可 rollback。
- **Discovery first**：先讀懂既有結構，再動手。
- **不破壞既有可用功能**：不 re-architect 已運作的部分。
- **教育性保留**：核心仍是 Conway 規則（2D grid、alive/dead、8 近傍、一齊更新），只是把它包成對戰遊戲。

---

## 1. 產品概念：Cell Wars（細胞戰爭）

一款以 Conway's Game of Life 為核心的**多人即時對戰**遊戲。

- 棋盤是一個 2D grid（環面 / toroidal，邊界相接）。
- 每個玩家有一個顏色（P1 藍、P2 紅）。
- **規則採用 Immigration Game（多色版 Conway）**：
  - 活細胞周圍有 2 或 3 個活鄰居 → 存活（保留原色）。
  - 死細胞周圍剛好 3 個活鄰居 → 誕生，顏色 = 3 個鄰居中的**多數色**。
  - 其他情況 → 死亡。
- 一局分多回合，每回合：
  1. **佈局階段（Placement）**：雙方各有一定「細胞預算」，在盤面放下自己顏色的細胞。
  2. **演化階段（Evolution）**：盤面依 Immigration 規則自動演化 N 代。
  3. **計分**：演化結束時，數各自顏色的存活細胞數，累加為分數。
- 多回合後累計分數高者勝。
- 玩法核心樂趣：**用單純規則製造湧現結構（glider/blinker/block）去侵略、佔領、包圍對手**。

### 模式
- **Local 2P（同機熱座）**：兩人輪流佈局。
- **vs Bot**：對電腦。
- **Online（線上房間）**：透過 WebSocket 配對，兩位玩家連進同一房間對戰。

---

## 2. 技術棧（對齊既有專案）

- **Monorepo**：npm workspaces。
- **shared**：TypeScript 純函式遊戲引擎（前後端共用，確保演化結果一致）。
- **server**：Node.js + TypeScript + **Hono**（`tsx watch`）+ WebSocket 房間 / 配對。
- **web**：React 19 + TypeScript + **Vite** + **Tailwind v4** + shadcn 風格 tokens；Canvas 繪製盤面。

---

## 3. 目錄結構（目標）

```
cell-wars/
├── package.json            # workspaces root
├── PROMPT.md
├── README.md
├── play.html               # 免安裝、單檔可玩版（Local 2P + vs Bot）
├── packages/
│   └── shared/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── engine.ts    # grid / step / immigration 規則 / 計分
│           ├── protocol.ts  # WebSocket 訊息型別
│           └── index.ts
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── index.ts         # Hono + WS 房間、配對、權威演化
└── web/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── lib/theme.ts
        ├── net/useRoom.ts   # WebSocket hook
        └── components/
            ├── Board.tsx
            ├── Hud.tsx
            └── Menu.tsx
```

---

## 4. 執行步驟（小步、可驗證）

### Step 1 — 引擎（shared）
實作純函式引擎：
- `createGrid(w,h)`：回傳 `Uint8Array`（0=dead, 1=P1, 2=P2）。
- `countNeighbors(grid,w,h,x,y,wrap)`：回傳 `{alive, c1, c2}`。
- `step(grid,w,h,wrap)`：一齊更新，回傳新 grid（Immigration 規則）。
- `score(grid)`：`{p1, p2}` 存活數。
- 純函式、無副作用 → 前後端結果一致。
- **驗收**：blinker 週期 2、block 穩定、glider 位移；immigration 下顏色多數決正確。

### Step 2 — 免安裝單檔版（play.html）
- 一個 self-contained HTML（inline CSS+JS），完整可玩 Local 2P 與 vs Bot。
- 佈局 → Ready → 動畫演化 → 計分 → 下一回合 → 勝負。
- **驗收**：可在瀏覽器直接打開遊玩，畫面無重疊 / 溢出。

### Step 3 — Server（Hono + WS）
- Hono HTTP（健康檢查、建立/加入房間）。
- WebSocket：`join`、`place`、`ready`、`state`、`evolve`、`result`。
- 伺服器為**權威端**：雙方 ready 後由 server 用 shared 引擎演化並廣播。
- **驗收**：兩個瀏覽器分頁能連進同房、同步演化。

### Step 4 — Web（React 19 + Vite + Tailwind v4）
- `Menu`（選模式）→ `Board`（Canvas）+ `Hud`（分數/回合/預算/Ready）。
- `useRoom` hook 封裝 WebSocket。
- Tailwind v4 + shadcn tokens；暗色玻璃質感 UI。
- **驗收**：三種模式皆可玩；桌機與 ~390px 皆正常。

### Step 5 — 打包
- root `README.md` 寫清楚安裝 / 執行 / 玩法。
- `npm install && npm run dev` 一鍵起前後端。
- 打包成 zip 交付。

---

## 5. 驗收清單（Definition of Done）

- [ ] Conway / Immigration 規則正確（blinker/block/glider 通過）。
- [ ] play.html 免安裝即可玩。
- [ ] Local 2P、vs Bot、Online 三模式可運作。
- [ ] 線上：雙方 ready 後 server 權威演化並同步。
- [ ] UI 無重疊/溢出，RWD 正常，對比度達 WCAG AA。
- [ ] README 有安裝與玩法說明。
- [ ] 教育連結：README 說明「單純局部規則 → 複雜湧現」與 D4/D5/D7/D8 的共通更新迴圈。
