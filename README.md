<p align="center">
  <img src="plugin/icon.svg" alt="Learning Space" width="80" height="80">
</p>

<h1 align="center">Learning Space</h1>

<p align="center">
  <strong>Turn AI conversations into a course you can follow.</strong><br>
  A personal AI tutor for DeepSeek Harness, with a learning plan, quizzes,<br>
  and a Markdown knowledge base that stays in your workspace.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-learn-space"><img src="https://img.shields.io/npm/v/dsh-learn-space?style=flat-square" alt="npm version"></a>
  <a href="plugin/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="License: MIT"></a>
  <a href="plugin/package.json"><img src="https://img.shields.io/badge/node-%3E%3D20-green?style=flat-square" alt="Node.js 20 or newer"></a>
</p>

<p align="center">
  English · <a href="README.zh-CN.md">简体中文</a><br>
  <a href="#get-started">Get started</a> ·
  <a href="#how-a-lesson-works">How it works</a> ·
  <a href="#your-learning-in-plain-files">Your data</a> ·
  <a href="https://github.com/RCliang/dsh-learning-space/issues">Feedback</a>
</p>

---

## Give your learning a direction

AI can explain a topic in seconds. Keeping track of what you understand, what you missed, and what to learn next takes more work.

Learning Space adds that structure to your chats. It starts by checking your current understanding, builds a map of the concepts you need, and teaches one concept at a time. Quizzes check understanding before you move on. Notes, mistakes, and progress become files you can read and keep.

Use it to work through a new technology, study from your own materials, or follow a syllabus with an AI tutor.

## What you get

| Capability | What it does for your learning |
| --- | --- |
| Assessment before teaching | Uses diagnostic questions to find gaps and plan around what you already know. |
| A map of the course | Connects concepts in a Mermaid dependency graph so you can see prerequisites and progress. |
| Quizzes at each step | Checks each concept, explains answers, and records mistakes for review. |
| Your materials or web research | Works from PDFs, Markdown, code, and other reference files, or asks the AI to research the topic when web search is available. |
| A learning panel | Keeps course progress, concept notes, mistakes, study records, and answer history accessible from the dsh sidebar. |
| Portable notes and reports | Saves learning records as local Markdown and exports a self-contained HTML report you can open offline. |

## Get started

Learning Space is a plugin for **DeepSeek Harness**, also called **dsh**. You need a working dsh installation; this repository is not a standalone tutoring app. The plugin requires Node.js 20 or newer.

> **Language support:** The panel labels, report templates, and bundled teaching instructions currently use Chinese. Quiz history recognition also expects the bundled Chinese question-heading format. You can ask the tutor for English explanations, but the interface is not yet fully localized.

### 1. Install the plugin

Search for **`dsh-learn-space`** in the dsh plugin search and install it.

<details>
<summary>Manual installation</summary>

Run this in your dsh profile directory:

```bash
pnpm add dsh-learn-space
```

Then add `dsh-learn-space` to the `dsh.profile.bundles` array in that profile's `package.json`.

</details>

### 2. Start with a goal

Tell the AI in dsh chat:

```text
Use teach to help me learn how to build an AI agent.
My goal is to build a small agent that can call tools.
Please explain in English and keep the bundled quiz format for answer tracking.
```

The original Chinese prompt also works: `用 teach 开始学 <主题>`.

### 3. Choose your materials and approve the plan

Put your references in `materials/<topic>/` and tell the AI where to find them. If you have no materials, ask it to research the topic using dsh's available web tools.

The tutor checks your level, proposes a dependency graph, and waits for your approval before teaching. Open the Learning Space panel in the sidebar to follow your progress.

## How a lesson works

```mermaid
flowchart LR
    A[Your goal and materials] --> B[Assess understanding]
    B --> C[Review the learning plan]
    C --> D[Learn one concept]
    D --> E{Quiz check}
    E -->|Needs review| F[Explain and revisit]
    F --> D
    E -->|Confirmed| G[Save notes and progress]
    G --> H[Next concept]
    H --> D
```

The teaching method builds on ideas you already understand and makes the reasoning between concepts explicit. A wrong answer becomes a review item with an explanation. The tutor follows the course's dependencies and checks understanding before building on a concept.

## Your learning, in plain files

Teaching happens in chat. Your learning record lives in your workspace:

```text
your-workspace/
├── curriculum/
│   └── <topic>/
│       ├── plan.md          # Dependency graph and concept status
│       ├── notes/           # Notes for confirmed concepts
│       ├── mistakes.md      # Wrong answers and explanations
│       └── study-log.md     # Learning summaries and mastery records
├── materials/
│   └── <topic>/             # Your reference files
└── journal/
    └── YYYY-MM.md           # Monthly learning journal
```

Each concept in `plan.md` has one of four states:

| Marker | State |
| --- | --- |
| `[ ]` | Not started |
| `[~]` | In progress |
| `[!]` | Needs review |
| `[x]` | Confirmed by a quiz |

These learning directories are excluded from this repository by [`.gitignore`](.gitignore). Your files remain available after you uninstall the plugin. AI conversations and web research use your configured dsh services.

### Export a course for review or sharing

Export a self-contained HTML learning report from the panel. It includes the course graph, concept content and notes, study records, answer history, and mistakes. Mermaid is bundled into the report, so the exported file opens offline.

### Choose a data directory

By default, the plugin uses the dsh process's working directory. To use a fixed location, add this override to your profile's `cordis.patch.yml`:

```yaml
- id: learning-space
  name: dsh-learn-space
  config:
    root: 'D:/my-learning-space'
```

Replace the example with an absolute path on your machine.

## Explore and contribute

This repository contains the plugin, teaching skills, and design documents. Personal learning data is not included.

| Resource | Contents |
| --- | --- |
| [`plugin/`](plugin/) | Host integration, learning panel, and npm package |
| [`skills/teach/SKILL.md`](skills/teach/SKILL.md) | Assessment, planning, and teaching method, in Chinese |
| [`skills/quiz/SKILL.md`](skills/quiz/SKILL.md) | Question format and feedback rules, in Chinese |
| [`DESIGN.md`](DESIGN.md) | Architecture and design decisions, in Chinese |
| [`UI-DESIGN.md`](UI-DESIGN.md) | Panel design, in Chinese |
| [`mockup/`](mockup/) | Browser-based UI prototype, separate from the installed plugin |

The plugin bundles both teaching skills. To customize them, place files at the same `skills/teach/SKILL.md` and `skills/quiz/SKILL.md` paths in your learning workspace. Workspace copies take precedence.

Found a bug or have an idea? [Open an issue](https://github.com/RCliang/dsh-learning-space/issues). Contributions to localization, teaching methods, and the learning panel are welcome.

## License

The plugin is licensed under [MIT](plugin/LICENSE).
