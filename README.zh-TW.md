# 🧬 Cell Wars · 細胞戰爭

> 以 **Conway's Game of Life**（D8 課題）為核心的**多人對戰 Web App**：把「單純局部規則 → 複雜全域湧現」從教學模擬升級成能和朋友對戰的遊戲。

**語言:** [English](README.en.md) · [日本語](README.ja.md) · **繁體中文** · [简体中文](README.zh-CN.md)

---

## 🏗️ 系統架構

共有兩種執行方式:

- **單檔版（`play.html`）** — 完全自我包含的單一 HTML 檔,引擎全在瀏覽器端 JS。免建置、免伺服器。支援本機雙人與對戰電腦。
- **線上版** — *權威式（authoritative）* Python 伺服器 + React 前端。

線上資料流:

```
 Player A ┐                                   ┌ evolve grid (numpy)
          ├─ WebSocket /ws ──▶ FastAPI ──────▶┤ GameHub / Session
 Player B ┘   (Vite proxy)     (main.py)      └ score → broadcast
          ◀──────── grid + scores (authoritative) ───────
```

**伺服器為唯一真實來源**:雙方都按下 Ready 後,只有伺服器負責演化棋盤,並把結果的 grid 與分數廣播給雙方,因此兩端永遠不會不同步。

| 層 | 路徑 | 職責 |
| --- | --- | --- |
| 引擎 | `server-py/engine.py` | numpy 版 Immigration Game 引擎: `create_grid`, `step`, `score`, `PATTERNS`, `stamp` |
| 遊戲狀態 | `server-py/game.py` | 不依賴框架的 `GameHub` + `Session`: 房間、配對、回合狀態機（可單元測試）|
| 傳輸 | `server-py/main.py` | 輕量 FastAPI WebSocket 適配層 |
| 共用型別 | `packages/shared` | grid 解碼 + WebSocket 協定型別（TypeScript）|
| 前端 | `web/` | React 19 + Vite + Tailwind: `Board`(Canvas)、`Hud`、`Menu`、`net/useRoom.ts`、`i18n/` |

WebSocket 協定:

- **Client → Server:** `join`、`place`、`clear`、`ready`、`rematch`
- **Server → Client:** `joined`、`peer`、`phase`、`grid`、`ready`、`result`、`error`

---

## 🧠 技術棧

- **後端:** Python 3.10+ · FastAPI + WebSocket（`uvicorn --reload`）· **numpy** 引擎
- **前端:** React 19 + TypeScript · **Vite 6** · **Tailwind v4** + shadcn 風格 tokens · Canvas 繪製
- **3D 顯示:** 可選的 **Three.js** 3D 棋盤,提供 **2D / 3D** 切換（拖曳旋轉、滾輪縮放、點擊放置）。`play.html` 從 CDN 延遲載入 Three.js,React app 使用 `three` 套件
- **共用:** grid／協定型別的 TypeScript 套件（`packages/shared`）
- **多語言（i18n）:** 內建 UI 多語言（English / 繁體中文 / 日本語）,選擇記憶於 `localStorage`,React app 與 `play.html` 皆已實作
- **工具:** npm workspaces · 輔助腳本 `dev.sh` / `run.sh` / `preview.sh` / `share.sh` · GitHub **Codespaces** 開發容器（`.devcontainer/`）

---

## 🎮 遊戲規則

棋盤是一個 **2D 環面（邊界相接）grid**。每格為 **死（0）**、**玩家一（藍）** 或 **玩家二（紅）**。規則採 **Immigration Game**（多色版 Conway）,以 **8 近傍（Moore）** 判定,每代**一齊更新**:

| 情況 | 結果 |
| --- | --- |
| 活細胞周圍有 **2 或 3** 個活鄰居 | 存活（保留原色）|
| 死細胞周圍剛好 **3** 個活鄰居 | 誕生,顏色 = 3 個鄰居中的**多數色**（平手 → P1）|
| 其他 | 死亡 / 維持死亡 |

這正是 D8 的湧現核心:你只能「放子」,但擴張、死亡、佔領等整體行為,都是從這些局部規則*湧現*出來的。

---

## 🕹️ 遊戲方法

每一**回合**分三個階段:

1. **佈局** — 用**預算**把自己的細胞與圖樣放到棋盤上: 單一 **cell**、**blinker**、**glider**、**block**。
2. **演化** — 引擎推進 **N 代**。
3. **計分** — 數各方存活細胞數,累加到總分。

模式:

- 🤝 **同機雙人** — 兩人共用一台,輪流佈局。
- 🤖 **對戰電腦** — 與自動佈局的 AI 對戰。
- 🌐 **線上對戰** — 兩人輸入**相同房間代碼**,各自佈局後按 **Ready**,由伺服器演化並廣播給雙方。

棋盤可隨時用上方的切換鈕在 **2D / 3D** 之間切換——3D 中**拖曳**旋轉、**滾輪**縮放、**點擊**放置細胞。

預設設定: **32×32** 棋盤 · 預算 **18** · 每回合 **24** 代 · **3** 回合 · 環繞 **開啟**。

---

## 🏆 勝敗條件

**每一回合** — 當細胞演化到設定的世代數而停止時,凍結棋盤,**單純數每一方顏色的存活細胞數**:

- **該回合分數 = 你存活的細胞數**。藍方數藍格、紅方數紅格。
- **細胞較多的一方贏得該回合**;數量相同為**該回合平手**。

**整場比賽** — 每回合的細胞數會**累加到總分**。最後一回合結束後,**總分較高的一方贏得整場**。

計算範例（3 回合制）:

| 回合 | 藍方存活細胞 | 紅方存活細胞 | 該回合勝方 |
| --- | --- | --- | --- |
| 1 | 40 | 28 | 🔵 藍方 |
| 2 | 15 | 33 | 🔴 紅方 |
| 3 | 22 | 20 | 🔵 藍方 |
| **總計** | **77** | **81** | 🔴 **紅方** |

**結果:紅方贏得整場（81 > 77）。** 勝負由**所有回合的細胞總數**決定,而非贏得的回合數——此例中藍方雖然贏了 3 回合中的 2 回合,整場仍然落敗。若總分相同則為**平手**。

策略: 用 glider 侵略、用 blinker 固守陣地,並善用「多數色誕生」規則,把對手的細胞*同化*成自己的顏色。

---

## 🚀 快速開始

```bash
# 免安裝 — 直接用瀏覽器打開單檔:
open play.html            # 同機雙人 + 對戰電腦

# 完整線上版（Python 後端 + Vite 前端）:
bash dev.sh               # 後端 :8787 + 前端 :5173
# 然後開兩個分頁進入 http://localhost:5173,輸入相同房間代碼
```

用 **GitHub Codespaces** 雲端開發: 把 repo push 上去,點 **Code ▸ Codespaces ▸ Create codespace**,開發容器會自動安裝所有依賴並轉發 **5173** 埠。進入 Codespace 後執行 `bash dev.sh`。

---

## 📜 授權

MIT — 自由使用於學習用途。
