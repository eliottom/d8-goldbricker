# Cell Wars — Python 後端（FastAPI + WebSocket）

取代原本的 Node.js / Hono 伺服器，**協定與 port(8787) 完全相同**，前端不需改。

## 執行
```bash
cd server-py
bash run.sh            # 自動建 venv + 安裝 + 啟動 uvicorn
# 或手動：
pip install -r requirements.txt
uvicorn main:app --port 8787 --reload
```

## 檔案
- `engine.py` — numpy 遊戲引擎（Immigration Game，0/1/2），與 D8 `starter.py` 同核心
- `game.py`   — 框架無關的房間 / 配對 / 演化狀態機（可單元測試）
- `main.py`   — FastAPI WebSocket 薄適配層（包 game.Session）
- `test_engine.py` — 引擎測試（blinker / block / glider / immigration）
- `test_game.py`   — 配對測試（雙人加入、中途加入不卡、ready→evolve）

## 測試
```bash
python test_engine.py && python test_game.py   # 免安裝依賴（只需 numpy）
```

## 協定（與前端共用）
Client → Server：`join` / `place` / `clear` / `ready` / `rematch`
Server → Client：`joined` / `peer` / `phase` / `grid` / `ready` / `result` / `error`

grid 以 '0'/'1'/'2' 字串（row-major）傳輸，對應前端 `decodeGrid`。
