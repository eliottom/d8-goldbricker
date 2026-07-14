# 專案與 D8 作業的對齊說明

**語言：** [English](./ALIGNMENT.en.md) · [繁體中文](./ALIGNMENT.zh-TW.md) · [简体中文](./ALIGNMENT.zh-CN.md) · [日本語](./ALIGNMENT.ja.md)

參考基準：**D8_conway_game_of_life**（康威生命遊戲 —— 原始作業的 numpy 學習核心）。

## 評分核心永不改變

本作業真正要交付的是 **Python / numpy 學習核心**，也就是 `D8_conway_game_of_life/README.md` 所列的四個重點：

1. 以 `np.ndarray` 表示 2D 棋盤格
2. 用 `np.roll` 做向量化的鄰居計數
3. 用布林遮罩（`&`、`|`、`~`、`.astype`）實作更新規則
4. 用 matplotlib 視覺化（快照、GIF、圖表）

這些概念存在於兩個地方，且必須維持在核心位置：

- `D8_conway_game_of_life/` —— 原始的生命遊戲（保持不變）。
- `jungle-python/` —— 用**相同四個概念**重新詮釋鬥獸棋（numpy 棋子平面、`np.roll` 可達性、布林遮罩、matplotlib）。

倉庫裡的其他所有東西都屬於**選修延伸**，絕不能取代或遮蓋這個核心。

## 每項近期功能如何對應回核心

| 功能 | 本質 | 與 D8 核心的連結 |
|---|---|---|
| 3D 棋盤（Three.js） | 僅為呈現層 | 讀取與 `jungle-python` 對映的同一套 `packages/shared` 規則 |
| 移動提示 | 僅為 UX | 使用既有的 `legalDestinations` 規則輔助函式 —— 沒有新增規則 |
| 線上房間（Workers + Durable Objects） | 網路連線 | Worker **匯入**共用規則；規則邏輯零重複 |
| D1 / R2 資料保存 | 儲存 | 保存的結果會用 `jungle-python/analyze_results.py` 以 numpy 分析 |

## 未來工作的護欄

在加入任何東西之前先自問：**這是否讓 numpy 核心維持在中心且可執行？** 新資料（例如保存的對局結果）應該*回流*到 numpy 分析，而不是遠離它。`jungle-python/analyze_results.py` 正是示範：它把 D1/R2 的對局紀錄載入 numpy 陣列，用向量化運算 + matplotlib 圖表彙整 —— 與 D8 完全相同的工具組。

因此相依方向永遠是：

```
D8 numpy 概念  ->  jungle-python（numpy 核心）  ->  packages/shared（規則）
                                                  ->  web（2D/3D UI）
                                                  ->  worker（線上 + D1/R2）
                        analyze_results.py  <-  D1/R2 對局資料
```

箭頭永遠不會*指向* numpy 核心而使其反過來相依於網頁 App，所以作業核心能自成一體、可獨立評分。
