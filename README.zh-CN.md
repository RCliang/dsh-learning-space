<p align="center">
  <img src="plugin/icon.svg" alt="学习空间" width="80" height="80">
</p>

<h1 align="center">Learning Space · 学习空间</h1>

<p align="center">
  <strong>把 AI 聊天变成一门有进度的课。</strong><br>
  DeepSeek Harness 的 AI 私教插件：从摸底、规划到教学与测验，<br>
  学习成果沉淀为工作区里属于你的 Markdown 知识库。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-learn-space"><img src="https://img.shields.io/npm/v/dsh-learn-space?style=flat-square" alt="npm 版本"></a>
  <a href="plugin/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT 许可证"></a>
  <a href="plugin/package.json"><img src="https://img.shields.io/badge/node-%3E%3D20-green?style=flat-square" alt="Node.js 20 及以上"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · 简体中文<br>
  <a href="#开始使用">开始使用</a> ·
  <a href="#一节课如何进行">学习流程</a> ·
  <a href="#学习成果保存在自己的文件里">数据与笔记</a> ·
  <a href="https://github.com/RCliang/dsh-learning-space/issues">反馈建议</a>
</p>

---

## 让每一次学习都有方向

AI 能很快解释一个概念，但你学到了哪、漏掉了什么、接下来该学什么，往往还得自己整理。

学习空间为聊天补上这套结构：先摸清你的水平，再画出知识依赖图，逐个节点教学，用测验确认理解。笔记、错题和进度都写入本地文件，方便回顾，也能长期积累。

你可以用它系统学习新技术、消化自己的资料，或按考试大纲跟着 AI 推进。

## 你会得到什么

| 能力 | 对学习有什么用 |
| --- | --- |
| 先测再教 | 用摸底题定位理解边界，根据已掌握的知识和薄弱点安排课程。 |
| 课程依赖图 | 用 Mermaid 连接知识节点，看清先修关系和学习进度。 |
| 逐节点测验 | 每个概念都检查理解，答后给解析，错题留待复习。 |
| 自带资料或联网研究 | 支持 PDF、Markdown、代码等参考资料；有可用网络工具时，也可让 AI 检索核实。 |
| 侧边栏学习面板 | 集中查看课程进度、节点笔记、错题、学习记录和答题历史。 |
| 可迁移的学习成果 | 本地 Markdown 保存记录，自包含 HTML 报告支持离线查看。 |

## 开始使用

学习空间是 **DeepSeek Harness（dsh）** 的插件。请先准备可用的 dsh 环境；插件要求 Node.js 20 及以上。

> 当前面板、报告模板和内置教学指引以中文为主。英文讲解可在聊天中提出；答题历史识别仍依赖内置的中文题号格式，界面尚未完成全面国际化。

### 1. 安装插件

在 dsh 插件搜索中搜索 **`dsh-learn-space`** 并安装。

<details>
<summary>手动安装</summary>

在 dsh profile 目录运行：

```bash
pnpm add dsh-learn-space
```

然后将 `dsh-learn-space` 加入该 profile 的 `package.json` 中的 `dsh.profile.bundles` 数组。

</details>

### 2. 说出你的学习目标

在 dsh 聊天里告诉 AI：

```text
用 teach 开始学如何构建 AI agent。
我的目标是自己写出一个能调用工具的小型 agent。
```

### 3. 选择资料，确认计划

把参考资料放进 `materials/<主题>/`，告诉 AI 文件位置。没有资料时，可以让它使用 dsh 中可用的网络工具检索研究。

AI 会先出题摸底，再展示课程依赖图，等你确认后开课。在侧边栏打开学习空间面板，即可跟踪进度。

## 一节课如何进行

```mermaid
flowchart LR
    A[目标与参考资料] --> B[摸底定位]
    B --> C[确认学习计划]
    C --> D[学习一个概念]
    D --> E{测验确认}
    E -->|需要复习| F[解释错因并重学]
    F --> D
    E -->|已确认| G[保存笔记与进度]
    G --> H[下一个概念]
    H --> D
```

教学从你已经理解的知识出发，把概念之间的推导关系讲清楚。答错的题会留下解析，进入复习记录；后续教学沿依赖关系推进，在理解得到确认后再建立新知识。

## 学习成果保存在自己的文件里

教学发生在聊天中，学习记录保存在工作区：

```text
your-workspace/
├── curriculum/
│   └── <topic>/
│       ├── plan.md          # 课程依赖图与节点状态
│       ├── notes/           # 已确认节点的教学笔记
│       ├── mistakes.md      # 错题与解析
│       └── study-log.md     # 学习摘要与掌握情况
├── materials/
│   └── <topic>/             # 你的参考资料
└── journal/
    └── YYYY-MM.md           # 按月记录的学习日志
```

`plan.md` 中的节点有四种状态：

| 标记 | 状态 |
| --- | --- |
| `[ ]` | 未学 |
| `[~]` | 进行中 |
| `[!]` | 有错题待修复 |
| `[x]` | 已通过测验确认 |

这些学习目录已在本仓库的 [`.gitignore`](.gitignore) 中排除。卸载插件后，文件仍然保留。AI 对话和联网研究使用你在 dsh 中配置的服务。

### 导出报告，复盘或分享

在面板中导出自包含 HTML 学习报告，内容包括课程依赖图、节点学习内容与笔记、学习记录、答题历史和错题。报告内嵌 Mermaid，导出后可离线打开。

### 固定数据目录

默认使用 dsh 进程的工作目录。如需固定位置，在 profile 的 `cordis.patch.yml` 中添加覆盖配置：

```yaml
- id: learning-space
  name: dsh-learn-space
  config:
    root: 'D:/my-learning-space'
```

将示例路径替换为你机器上的绝对路径。

## 探索与贡献

本仓库包含插件代码、教学 skill 和设计文档，不包含个人学习数据。

| 资源 | 内容 |
| --- | --- |
| [`plugin/`](plugin/) | Host 集成、学习面板与 npm 包 |
| [`skills/teach/SKILL.md`](skills/teach/SKILL.md) | 摸底、规划与教学方法 |
| [`skills/quiz/SKILL.md`](skills/quiz/SKILL.md) | 出题格式与反馈规则 |
| [`DESIGN.md`](DESIGN.md) | 架构与设计决策 |
| [`UI-DESIGN.md`](UI-DESIGN.md) | 面板设计 |
| [`mockup/`](mockup/) | 浏览器 UI 原型，与已安装插件独立 |

插件已内置两份教学 skill。如需定制，在学习工作区的 `skills/teach/SKILL.md` 和 `skills/quiz/SKILL.md` 放置自己的版本，工作区文件优先加载。

遇到问题或有改进建议，欢迎 [提交 issue](https://github.com/RCliang/dsh-learning-space/issues)。也欢迎参与国际化、教学方法和学习面板的改进。

## 许可证

插件采用 [MIT 许可证](plugin/LICENSE)。
