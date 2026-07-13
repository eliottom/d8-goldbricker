# 🧬 Cell Wars · 细胞战争

> 以 **Conway's Game of Life**（D8 课题）为核心的**多人对战 Web App**：把「单纯局部规则 → 复杂全局涌现」从教学模拟升级成能和朋友对战的游戏。

**语言:** [English](README.en.md) · [日本語](README.ja.md) · [繁體中文](README.zh-TW.md) · **简体中文**

---

## 🏗️ 系统架构

共有两种运行方式:

- **单文件版（`play.html`）** — 完全自包含的单个 HTML 文件,引擎全在浏览器端 JS。免构建、免服务器。支持本机双人与对战电脑。
- **在线版** — *权威式（authoritative）* Python 服务器 + React 前端。

在线数据流:

```
 Player A ┐                                   ┌ evolve grid (numpy)
          ├─ WebSocket /ws ──▶ FastAPI ──────▶┤ GameHub / Session
 Player B ┘   (Vite proxy)     (main.py)      └ score → broadcast
          ◀──────── grid + scores (authoritative) ───────
```

**服务器为唯一真实来源**:双方都按下 Ready 后,只有服务器负责演化棋盘,并把结果的 grid 与分数广播给双方,因此两端永远不会不同步。

| 层 | 路径 | 职责 |
| --- | --- | --- |
| 引擎 | `server-py/engine.py` | numpy 版 Immigration Game 引擎: `create_grid`, `step`, `score`, `PATTERNS`, `stamp` |
| 游戏状态 | `server-py/game.py` | 不依赖框架的 `GameHub` + `Session`: 房间、匹配、回合状态机（可单元测试）|
| 传输 | `server-py/main.py` | 轻量 FastAPI WebSocket 适配层 |
| 共享类型 | `packages/shared` | grid 解码 + WebSocket 协议类型（TypeScript）|
| 前端 | `web/` | React 19 + Vite + Tailwind: `Board`(Canvas)、`Hud`、`Menu`、`net/useRoom.ts`、`i18n/` |

WebSocket 协议:

- **Client → Server:** `join`、`place`、`clear`、`ready`、`rematch`
- **Server → Client:** `joined`、`peer`、`phase`、`grid`、`ready`、`result`、`error`

---

## 🧠 技术栈

- **后端:** Python 3.10+ · FastAPI + WebSocket（`uvicorn --reload`）· **numpy** 引擎
- **前端:** React 19 + TypeScript · **Vite 6** · **Tailwind v4** + shadcn 风格 tokens · Canvas 绘制
- **3D 显示:** 可选的 **Three.js** 3D 棋盘,提供 **2D / 3D** 切换（拖拽旋转、滚轮缩放、点击放置）。`play.html` 从 CDN 延迟加载 Three.js,React app 使用 `three` 包
- **共享:** grid／协议类型的 TypeScript 包（`packages/shared`）
- **多语言（i18n）:** 内置 UI 多语言（English / 繁體中文 / 日本語）,选择记忆于 `localStorage`,React app 与 `play.html` 均已实现
- **工具:** npm workspaces · 辅助脚本 `dev.sh` / `run.sh` / `preview.sh` / `share.sh` · GitHub **Codespaces** 开发容器（`.devcontainer/`）

---

## 🎮 游戏规则

棋盘是一个 **2D 环面（边界相接）grid**。每格为 **死（0）**、**玩家一（蓝）** 或 **玩家二（红）**。规则采用 **Immigration Game**（多色版 Conway）,以 **8 邻域（Moore）** 判定,每代**同时更新**:

| 情况 | 结果 |
| --- | --- |
| 活细胞周围有 **2 或 3** 个活邻居 | 存活（保留原色）|
| 死细胞周围恰好 **3** 个活邻居 | 诞生,颜色 = 3 个邻居中的**多数色**（平手 → P1）|
| 其他 | 死亡 / 保持死亡 |

这正是 D8 的涌现核心:你只能「放子」,但扩张、死亡、占领等整体行为,都是从这些局部规则*涌现*出来的。

---

## 🕹️ 游戏方法

每一**回合**分三个阶段:

1. **布局** — 用**预算**把自己的细胞与图样放到棋盘上: 单个 **cell**、**blinker**、**glider**、**block**。
2. **演化** — 引擎推进 **N 代**。
3. **计分** — 数各方存活细胞数,累加到总分。

模式:

- 🤝 **同机双人** — 两人共用一台,轮流布局。
- 🤖 **对战电脑** — 与自动布局的 AI 对战。
- 🌐 **在线对战** — 两人输入**相同房间代码**,各自布局后按 **Ready**,由服务器演化并广播给双方。

棋盘可随时用上方的切换钮在 **2D / 3D** 之间切换——3D 中**拖拽**旋转、**滚轮**缩放、**点击**放置细胞。

默认设置: **32×32** 棋盘 · 预算 **18** · 每回合 **24** 代 · **3** 回合 · 环绕 **开启**。

---

## 🏆 胜负条件

**每一回合** — 当细胞演化到设定的世代数而停止时,冻结棋盘,**单纯数每一方颜色的存活细胞数**:

- **该回合分数 = 你存活的细胞数**。蓝方数蓝格、红方数红格。
- **细胞较多的一方赢得该回合**;数量相同为**该回合平手**。

**整场比赛** — 每回合的细胞数会**累加到总分**。最后一回合结束后,**总分较高的一方赢得整场**。

计算示例（3 回合制）:

| 回合 | 蓝方存活细胞 | 红方存活细胞 | 该回合胜方 |
| --- | --- | --- | --- |
| 1 | 40 | 28 | 🔵 蓝方 |
| 2 | 15 | 33 | 🔴 红方 |
| 3 | 22 | 20 | 🔵 蓝方 |
| **总计** | **77** | **81** | 🔴 **红方** |

**结果:红方赢得整场（81 > 77）。** 胜负由**所有回合的细胞总数**决定,而非赢得的回合数——此例中蓝方虽然赢了 3 回合中的 2 回合,整场仍然落败。若总分相同则为**平手**。

策略: 用 glider 侵略、用 blinker 固守阵地,并善用「多数色诞生」规则,把对手的细胞*同化*成自己的颜色。

---

## 🚀 快速开始

```bash
# 免安装 — 直接用浏览器打开单文件:
open play.html            # 同机双人 + 对战电脑

# 完整在线版（Python 后端 + Vite 前端）:
bash dev.sh               # 后端 :8787 + 前端 :5173
# 然后开两个标签页进入 http://localhost:5173,输入相同房间代码
```

用 **GitHub Codespaces** 云端开发: 把 repo push 上去,点 **Code ▸ Codespaces ▸ Create codespace**,开发容器会自动安装所有依赖并转发 **5173** 端口。进入 Codespace 后执行 `bash dev.sh`。

---

## 📜 许可

MIT — 自由用于学习用途。
