# 项目与 D8 作业的对齐说明

**语言：** [English](./ALIGNMENT.en.md) · [繁體中文](./ALIGNMENT.zh-TW.md) · [简体中文](./ALIGNMENT.zh-CN.md) · [日本語](./ALIGNMENT.ja.md)

参考基准：**D8_conway_game_of_life**（康威生命游戏 —— 原始作业的 numpy 学习核心）。

## 评分核心永不改变

本作业真正要交付的是 **Python / numpy 学习核心**，也就是 `D8_conway_game_of_life/README.md` 所列的四个重点：

1. 以 `np.ndarray` 表示 2D 棋盘格
2. 用 `np.roll` 做向量化的邻居计数
3. 用布尔掩码（`&`、`|`、`~`、`.astype`）实现更新规则
4. 用 matplotlib 可视化（快照、GIF、图表）

这些概念存在于两个地方，且必须保持在核心位置：

- `D8_conway_game_of_life/` —— 原始的生命游戏（保持不变）。
- `jungle-python/` —— 用**相同四个概念**重新诠释斗兽棋（numpy 棋子平面、`np.roll` 可达性、布尔掩码、matplotlib）。

仓库里的其他所有东西都属于**可选扩展**，绝不能取代或遮盖这个核心。

## 每项近期功能如何对应回核心

| 功能 | 本质 | 与 D8 核心的联系 |
|---|---|---|
| 3D 棋盘（Three.js） | 仅为呈现层 | 读取与 `jungle-python` 对映的同一套 `packages/shared` 规则 |
| 移动提示 | 仅为 UX | 使用既有的 `legalDestinations` 规则辅助函数 —— 没有新增规则 |
| 在线房间（Workers + Durable Objects） | 网络连接 | Worker **导入**共用规则；规则逻辑零重复 |
| D1 / R2 数据保存 | 存储 | 保存的结果会用 `jungle-python/analyze_results.py` 以 numpy 分析 |

## 未来工作的护栏

在加入任何东西之前先自问：**这是否让 numpy 核心保持在中心且可运行？** 新数据（例如保存的对局结果）应该*回流*到 numpy 分析，而不是远离它。`jungle-python/analyze_results.py` 正是示范：它把 D1/R2 的对局记录载入 numpy 数组，用向量化运算 + matplotlib 图表汇总 —— 与 D8 完全相同的工具组。

因此依赖方向永远是：

```
D8 numpy 概念  ->  jungle-python（numpy 核心）  ->  packages/shared（规则）
                                                  ->  web（2D/3D UI）
                                                  ->  worker（在线 + D1/R2）
                        analyze_results.py  <-  D1/R2 对局数据
```

箭头永远不会*指向* numpy 核心而使其反过来依赖网页 App，所以作业核心能自成一体、可独立评分。
