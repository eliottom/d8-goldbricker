# 🧬 Cell Wars（セル・ウォーズ）

> **コンウェイのライフゲーム**（課題 D8）を対戦型マルチプレイに拡張。「単純な局所ルール → 複雑な大域的創発」を、友達との対戦ゲームにしました。

**言語:** [English](README.en.md) · **日本語** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md)

---

## 🏗️ システム構成

遊び方は 2 通りあります。

- **単体版（`play.html`）** — 完全に自己完結した 1 枚の HTML ファイル。エンジンはすべてクライアント側 JS。ビルド不要・サーバー不要。ローカル 2 人対戦と対 Bot に対応。
- **オンライン版** — *権威型（authoritative）* の Python サーバー＋ React ウェブクライアント。

オンライン時のデータフロー:

```
 Player A ┐                                   ┌ evolve grid (numpy)
          ├─ WebSocket /ws ──▶ FastAPI ──────▶┤ GameHub / Session
 Player B ┘   (Vite proxy)     (main.py)      └ score → broadcast
          ◀──────── grid + scores (authoritative) ───────
```

**サーバーが唯一の正（source of truth）** です。両プレイヤーが Ready を押した後、盤面の時間発展はサーバーだけが行い、結果のグリッドとスコアを両者に配信します。これによりクライアント間でズレが生じません。

| レイヤー | パス | 役割 |
| --- | --- | --- |
| エンジン | `server-py/engine.py` | numpy 製 Immigration Game エンジン: `create_grid`, `step`, `score`, `PATTERNS`, `stamp` |
| ゲーム状態 | `server-py/game.py` | フレームワーク非依存の `GameHub` + `Session`: 部屋・マッチング・ラウンド状態機械（単体テスト済み）|
| 通信 | `server-py/main.py` | 薄い FastAPI WebSocket アダプタ |
| 共有型 | `packages/shared` | グリッド復号 + WebSocket プロトコル型（TypeScript）|
| Web クライアント | `web/` | React 19 + Vite + Tailwind: `Board`(Canvas), `Hud`, `Menu`, `net/useRoom.ts`, `i18n/` |

WebSocket プロトコル:

- **Client → Server:** `join`, `place`, `clear`, `ready`, `rematch`
- **Server → Client:** `joined`, `peer`, `phase`, `grid`, `ready`, `result`, `error`

---

## 🧠 技術スタック

- **バックエンド:** Python 3.10+ · FastAPI + WebSocket（`uvicorn --reload`）· **numpy** エンジン
- **フロントエンド:** React 19 + TypeScript · **Vite 6** · **Tailwind v4** + shadcn 風トークン · Canvas 描画
- **共有:** グリッド／プロトコル型の TypeScript パッケージ（`packages/shared`）
- **多言語（i18n）:** UI の多言語対応を内蔵（English / 繁體中文 / 日本語）。選択は `localStorage` に記憶。React アプリと `play.html` の両方に実装
- **ツール:** npm workspaces · 補助スクリプト `dev.sh` / `run.sh` / `preview.sh` / `share.sh` · GitHub **Codespaces** 開発コンテナ（`.devcontainer/`）

---

## 🎮 ゲームのルール

盤面は **2 次元のトーラス（上下左右がつながる）グリッド**です。各セルは **死（0）**・**プレイヤー1（青）**・**プレイヤー2（赤）** のいずれか。ルールは **Immigration Game**（2 色版コンウェイ）に従い、**8 近傍（ムーア近傍）** を見て毎世代 **一斉更新** します。

| 状況 | 結果 |
| --- | --- |
| 生きたセルの周囲に生きた隣接が **2 または 3** | 生存（色を保持）|
| 死んだセルの周囲に生きた隣接がちょうど **3** | 誕生。色は 3 つの隣接の **多数派の色**（同数なら P1）|
| それ以外 | 死亡 / 死のまま |

これが D8 の創発の核心です。プレイヤーはセルを「置く」ことしかできませんが、拡大・消滅・侵略といった振る舞いは、この局所ルールから*創発*します。

---

## 🕹️ 遊び方

各**ラウンド**は 3 つのフェーズで進みます。

1. **配置** — **予算**を使って自分のセルやパターンを盤面に置きます: 単一 **cell**・**blinker**・**glider**・**block**。
2. **時間発展** — エンジンが **N 世代**進めます。
3. **採点** — 各陣営の生存セル数を数え、累計に加算します。

モード:

- 🤝 **ローカル 2 人** — 1 台の端末を 2 人で共有し、交代で配置。
- 🤖 **対 Bot** — 自動配置する AI と対戦。
- 🌐 **オンライン** — 2 人が**同じルームコード**を入力。各自が配置して **Ready** を押すと、サーバーが発展させ両者に配信。

既定設定: **32×32** の盤 · 予算 **18** · 1 ラウンド **24** 世代 · **3** ラウンド · ラップ **有効**。

---

## 🏆 勝敗条件

- 時間発展の後、**スコア = 自分の色の生存セル数**。
- スコアが多い方がその**ラウンドの勝ち**。同数なら**ラウンド引き分け**。
- スコアは**ラウンドをまたいで累計**（既定 3 ラウンド）。**累計が最も高い方が試合の勝者**。累計同数なら**引き分け**。

戦略: glider で侵攻し、blinker で陣地を保持し、「多数派の色で誕生する」ルールを利用して相手のセルを自分の色に*転換*しましょう。

---

## 🚀 クイックスタート

```bash
# インストール不要 — ブラウザで 1 枚のファイルを開くだけ:
open play.html            # ローカル 2 人 + 対 Bot

# フル版オンライン（Python バックエンド + Vite ウェブ）:
bash dev.sh               # backend :8787 + web :5173
# その後 http://localhost:5173 を 2 タブで開き、同じルームコードを入力
```

**GitHub Codespaces** でクラウド開発: リポジトリを push し、**Code ▸ Codespaces ▸ Create codespace** を選ぶと、開発コンテナが依存を自動インストールし、ポート **5173** を転送します。Codespace 内で `bash dev.sh` を実行してください。

---

## 📜 ライセンス

MIT — 学習用途で自由に利用できます。
