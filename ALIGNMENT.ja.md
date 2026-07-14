# D8 課題との整合方針

**言語：** [English](./ALIGNMENT.en.md) · [繁體中文](./ALIGNMENT.zh-TW.md) · [简体中文](./ALIGNMENT.zh-CN.md) · [日本語](./ALIGNMENT.ja.md)

参照基準：**D8_conway_game_of_life**（ライフゲーム —— 元課題の numpy 学習コア）。

## 採点対象のコアは決して変えない

本課題の成果物は **Python / numpy 学習コア** であり、`D8_conway_game_of_life/README.md` に挙げられた 4 つの要点です：

1. 2D グリッドを `np.ndarray` として表現する
2. `np.roll` によるベクトル化した近傍カウント
3. ブールマスク（`&`、`|`、`~`、`.astype`）による更新ルール
4. matplotlib による可視化（スナップショット、GIF、グラフ）

これらの概念は 2 か所に存在し、常に中心に据えなければなりません：

- `D8_conway_game_of_life/` —— 元のライフゲーム（変更なし）。
- `jungle-python/` —— **同じ 4 つの概念**でどうぶつしょうぎを再表現（numpy の駒プレーン、`np.roll` による到達判定、ブールマスク、matplotlib）。

リポジトリ内のそれ以外はすべて**任意の拡張**であり、このコアを置き換えたり覆い隠したりしてはいけません。

## 最近の各機能がコアへどう対応するか

| 機能 | 本質 | D8 コアとの結び付き |
|---|---|---|
| 3D 盤面（Three.js） | 表示のみ | `jungle-python` と対応する同一の `packages/shared` ルールを読む |
| 移動ヒント | UX のみ | 既存の `legalDestinations` ルール補助関数を使用 —— 新ルールなし |
| オンライン部屋（Workers + Durable Objects） | 通信 | Worker が共有ルールを**インポート**；ルールロジックの重複はゼロ |
| D1 / R2 の永続化 | 保存 | 保存結果は `jungle-python/analyze_results.py` で numpy 解析される |

## 今後の作業のためのガードレール

何かを追加する前に問いかけてください：**それは numpy コアを中心かつ実行可能に保つか？** 新しいデータ（例：保存された対戦結果）は numpy 解析から離れるのではなく、そこへ*戻って来る*べきです。`jungle-python/analyze_results.py` はまさにその実演で、D1/R2 の対戦記録を numpy 配列に読み込み、ベクトル化演算 + matplotlib グラフで集計します —— D8 と全く同じツール群です。

したがって依存の向きは常に次のとおりです：

```
D8 numpy の概念  ->  jungle-python（numpy コア）  ->  packages/shared（ルール）
                                                   ->  web（2D/3D UI）
                                                   ->  worker（オンライン + D1/R2）
                         analyze_results.py  <-  D1/R2 の対戦データ
```

矢印が numpy コアへ*向かって*ウェブアプリに依存させることは決してないため、課題のコアは自己完結し、単独で採点可能なまま保たれます。
