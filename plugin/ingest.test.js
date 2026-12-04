import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import {
  isSkeletonPlan,
  shouldIngest,
  matchPlanNode,
  noteFilename,
  matchNoteFile,
  extractJson,
  latestTurnReply,
  appendExcerpt,
  appendInbox,
  mergeNames,
  normalizeIngest,
  classify,
  buildIngestWrites,
  clipInbox,
  INBOX_PREVIEW_BYTES,
  decideIngestRequest,
  decideSettle,
  emptyIngest,
  ingestPrompt,
  retryPrompt,
  PRESERVE_EXCERPT_LINE,
  preserveExcerpts,
} from './ingest.js'

test('骨架计划不能解析', () => {
  const nodes = [{ label: '无条件真理' }, { label: '目标' }]
  assert.equal(isSkeletonPlan(nodes), true)
  assert.equal(shouldIngest({ nodes }), false)
})

test('没有计划不能解析', () => {
  assert.equal(shouldIngest(null), false)
  assert.equal(shouldIngest(undefined), false)
  assert.equal(isSkeletonPlan(undefined), false)
})

test('正式计划可以解析，不看节点数量和阶段', () => {
  assert.equal(shouldIngest({ nodes: [{ label: '导数' }] }), true)
  assert.equal(shouldIngest({ nodes: [{ label: '无条件真理' }, { label: '链式法则' }] }), true)
  assert.equal(shouldIngest({ nodes: [] }), true)
})

test('节点名按原文和去标点对齐，笔记身份用 label', () => {
  const plan = {
    nodes: [
      { id: 'A', label: '链式法则', checkbox: '链式法则（复合函数）' },
      { id: 'B', label: '积分' },
    ],
    order: ['链式法则（复合函数）', '积分'],
  }
  assert.deepEqual(matchPlanNode(plan, '链式法则'), { noteKey: '链式法则' })
  assert.deepEqual(matchPlanNode(plan, '链式法则(复合函数)'), { noteKey: '链式法则' })
  assert.deepEqual(matchPlanNode(plan, '没有这节'), null)
})

test('笔记文件名替换非法字符，匹配三级回退', () => {
  assert.equal(noteFilename('a/b:c'), 'a-b-c.md')
  const files = ['链式法则.md', '积分-分部.md']
  assert.equal(matchNoteFile(files, '链式法则'), '链式法则.md')
  assert.equal(matchNoteFile(files, '积分/分部'), '积分-分部.md')
  assert.equal(matchNoteFile(files, '没有'), null)
  assert.equal(matchNoteFile(['html-basics.md'], '控件是什么', 'html-basics'), 'html-basics.md')
})

test('抽出最后一个带 nodes 或 unmatched 的对象', () => {
  const payload = { nodes: [{ label: '导数', source: 'a.pdf', points: ['极限'] }], unmatched: [] }
  assert.deepEqual(extractJson(JSON.stringify(payload)), payload)
  const fenced = '说明如下\n```json\n' + JSON.stringify(payload) + '\n```\n'
  assert.deepEqual(extractJson(fenced), payload)
  assert.equal(extractJson('没有对象'), null)
})

test('一轮结束后才交出助手文本', () => {
  const events = [
    { type: 'turn/start', seq: 1 },
    { type: 'assistant/message', seq: 2, text: '{"nodes":[]}' },
    { type: 'turn/end', seq: 3 },
    { type: 'turn/start', seq: 4 },
    { type: 'assistant/message', seq: 5, text: '{"unmatched":[]}' },
  ]
  assert.deepEqual(latestTurnReply(events), { running: true, text: '' })
  events.push({ type: 'turn/end', seq: 6 })
  assert.deepEqual(latestTurnReply(events), { running: false, text: '{"unmatched":[]}' })
})

test('传入正文没有资料摘录标题时保留原段落', () => {
  const existing = '讲解原文\n\n## 资料摘录 · a.pdf · 2026-12-04\n\n- 极限\n\n## 其他\n\n尾部\n'
  const merged = preserveExcerpts(existing, '新讲解\n')
  assert.match(merged, /^新讲解\n/)
  assert.match(merged, /## 资料摘录 · a.pdf · 2026-12-04\n\n- 极限/)
  assert.equal(merged.includes('讲解原文'), false)
  assert.equal(merged.includes('## 其他'), false)
  assert.equal(merged.includes('尾部'), false)
})

test('传入正文已有相同资料摘录标题时不重复', () => {
  const existing = '## 资料摘录 · a.pdf · 2026-12-04\n\n- 极限\n\n## 资料摘录 · b.pdf · 2026-12-04\n\n- 连续\n'
  const incoming = '新讲解\n\n## 资料摘录 · a.pdf · 2026-12-04\n\n- 新要点\n'
  const merged = preserveExcerpts(existing, incoming)
  assert.equal(merged.match(/## 资料摘录 · a.pdf · 2026-12-04/g).length, 1)
  assert.equal(merged.includes('- 极限'), false)
  assert.match(merged, /## 资料摘录 · b.pdf · 2026-12-04/)
  assert.match(merged, /^- 连续$/m)
})

test('摘录追加到原笔记，重复要点不写第二次', () => {
  const first = appendExcerpt('', { label: '导数', date: '2026-12-04', source: 'a.pdf', points: ['极限', '极限'] })
  assert.match(first.content, /^---\r?\nnode: 导数\r?\ndate: 2026-12-04\r?\nsource: materials\r?\n---/)
  assert.equal(first.added, 1)
  const old = `讲解原文\n\n## 资料摘录 · a.pdf · 2026-12-04\n\n- 极限\n`
  const second = appendExcerpt(old, { label: '导数', date: '2026-12-04', source: 'a.pdf', points: ['极限', '连续'] })
  assert.match(second.content, /^讲解原文/)
  assert.equal(second.added, 1)
  assert.equal(second.content.match(/^- 极限$/gm).length, 1)
  assert.match(second.content, /^- 连续$/m)
})

test('未归类保留原因并去重', () => {
  const first = appendInbox('', { date: '2026-12-04', source: 'b.pdf', points: ['冷门'] })
  assert.match(first.content, /^# 未归类资料/)
  assert.match(first.content, /^- 原因：对不上现有节点$/m)
  assert.equal(first.added, 1)
  const second = appendInbox(first.content, { date: '2026-12-04', source: 'b.pdf', why: '别的原因', points: ['冷门', '另一条'] })
  assert.equal(second.added, 1)
  assert.equal(second.content.match(/^- 原因：/gm).length, 1)
  assert.match(second.content, /^- 原因：对不上现有节点$/m)
})

test('来源不对或节点不对都进未归类，命中的按计划顺序', () => {
  const plan = { nodes: [{ id: 'A', label: '导数' }, { id: 'B', label: '积分' }], order: [] }
  const parsed = {
    nodes: [
      { label: '积分', source: 'a.pdf', points: ['面积'] },
      { label: '不存在', source: 'a.pdf', points: ['丢弃'] },
      { label: '导数', source: '别的.pdf', points: ['不该出现'] },
    ],
    unmatched: [],
  }
  const out = classify(plan, ['a.pdf'], parsed)
  assert.deepEqual(out.notes.map(n => n.noteKey), ['积分'])
  assert.equal(out.unmatched.length, 2)
  assert.equal(out.unmatched.find(x => x.points.includes('不该出现')).why, '来源不在本批文件中')
})

test('落盘清单不改计划文件，重复摘录不写', () => {
  const plan = { nodes: [{ id: 'A', label: '导数' }], order: [] }
  const note = appendExcerpt('', { label: '导数', date: '2026-12-04', source: 'a.pdf', points: ['极限'] }).content
  const again = buildIngestWrites({
    plan,
    noteFiles: [{ name: '导数.md', content: note }],
    inbox: '',
    parsed: { nodes: [{ label: '导数', source: 'a.pdf', points: ['极限'] }], unmatched: [] },
    files: ['a.pdf'],
    date: '2026-12-04',
  })
  assert.deepEqual(again.writes, [])
  assert.deepEqual(again.applied, [])
  const fresh = buildIngestWrites({
    plan,
    noteFiles: [],
    inbox: '',
    parsed: { nodes: [{ label: '导数', source: 'a.pdf', points: ['极限'] }], unmatched: [{ source: 'a.pdf', points: ['冷门'] }] },
    files: ['a.pdf'],
    date: '2026-12-04',
  })
  assert.deepEqual(fresh.writes.map(w => w.file), ['notes/导数.md', 'inbox.md'])
  assert.deepEqual(fresh.applied, ['导数'])
  assert.equal(fresh.unmatched, 1)
  assert.equal(fresh.writes.some(w => w.file === 'plan.md'), false)
})

test('排队名去重，状态缺省为空闲，inbox 超过 20KB 截断', () => {
  assert.deepEqual(mergeNames(['a.pdf', 'bad/x'], ['a.pdf', 'b.pdf']), ['a.pdf', 'b.pdf'])
  assert.equal(normalizeIngest(null).status, 'idle')
  assert.equal(normalizeIngest({ status: 'running', retried: true }).retried, true)
  assert.equal(clipInbox('短').inboxTruncated, false)
  const big = clipInbox('x'.repeat(INBOX_PREVIEW_BYTES + 10))
  assert.equal(big.inboxTruncated, true)
  assert.ok(Buffer.byteLength(big.inbox) <= INBOX_PREVIEW_BYTES)
})

test('解析请求：跳过、拒绝、排队、开始', () => {
  const now = Date.UTC(2026, 11, 4, 2, 0, 0)
  const skeleton = { nodes: [{ label: '无条件真理' }, { label: '目标' }] }
  const real = { nodes: [{ id: 'A', label: '导数' }] }
  const idle = emptyIngest()
  const skipped = decideIngestRequest({ plan: skeleton, ingest: idle, names: ['a.pdf'], present: ['a.pdf'], now })
  assert.equal(skipped.body.skipped, true)
  assert.equal(skipped.ingest, null)
  const missing = decideIngestRequest({ plan: real, ingest: idle, names: ['a.pdf'], present: [], now })
  assert.equal(missing.httpStatus, 400)
  const running = { ...idle, status: 'running', files: ['old.pdf'] }
  const queued = decideIngestRequest({ plan: real, ingest: running, names: ['a.pdf', 'a.pdf'], present: ['a.pdf'], now })
  assert.equal(queued.body.status, 'queued')
  assert.deepEqual(queued.ingest.pending, ['a.pdf'])
  const started = decideIngestRequest({ plan: real, ingest: idle, names: ['a.pdf'], present: ['a.pdf'], now })
  assert.equal(started.action, 'start')
  assert.equal(started.ingest.status, 'running')
  assert.equal(started.ingest.startedAt, new Date(now).toISOString())
})

test('收尾：丢失、超时、应用、重试、无效', () => {
  const now = Date.UTC(2026, 11, 4, 2, 0, 0)
  const running = { ...emptyIngest(), status: 'running', startedAt: new Date(now).toISOString(), sessionId: 's1' }
  assert.equal(decideSettle({ ingest: running, now, turn: { readable: false, running: false, text: '' } }).action, 'lost')
  const late = { ...running, startedAt: new Date(now - 600001).toISOString() }
  const timeout = decideSettle({ ingest: late, now, turn: { readable: true, running: false, text: '{"nodes":[]}' } })
  assert.equal(timeout.action, 'timeout')
  assert.equal(timeout.json, null)
  const payload = '{"nodes":[{"label":"导数","source":"a.pdf","points":["极限"]}],"unmatched":[]}'
  const apply = decideSettle({ ingest: running, now, turn: { readable: true, running: false, text: payload } })
  assert.equal(apply.action, 'apply')
  assert.equal(apply.json.nodes[0].label, '导数')
  const retry = decideSettle({ ingest: running, now, turn: { readable: true, running: false, text: '不是 json' } })
  assert.equal(retry.action, 'retry')
  assert.equal(retry.ingest.retried, true)
  const invalid = decideSettle({ ingest: retry.ingest, now, turn: { readable: true, running: false, text: '还是不行' } })
  assert.equal(invalid.action, 'invalid')
  assert.equal(invalid.ingest.error, '没有返回可解析的归类结果')
})

test('提示词点明路径并且不许改学习数据', () => {
  const materialsDir = 'E:/materials/微积分'
  const prompt = ingestPrompt({
    topic: '微积分',
    materialsDir,
    files: ['a.pdf'],
    nodes: [{ label: '导数' }],
  })
  assert.match(prompt, /^【资料解析】/)
  assert.ok(prompt.includes(path.join(materialsDir, 'a.pdf')))
  assert.match(prompt, /导数/)
  assert.match(prompt, /不调用 learn_update/)
  assert.match(retryPrompt(), /^【资料解析·重试】/)
  assert.match(PRESERVE_EXCERPT_LINE, /## 资料摘录/)
})

test('已有教学笔记只追加摘录，不按流程图编号另起一份', () => {
  const original = '---\nnode: html-basics\n---\n\n# 控件是什么\n\n正文还在。\n'
  const plan = { nodes: [{ id: 'A', label: 'html-basics: 控件是什么' }] }
  const built = buildIngestWrites({
    plan,
    noteFiles: [{ name: 'html-basics.md', content: original }],
    inbox: '',
    parsed: {
      nodes: [{ label: 'html-basics: 控件是什么', source: 'a.md', points: ['新要点'] }],
      unmatched: [],
    },
    files: ['a.md'],
    date: '2026-12-04',
  })
  assert.equal(built.writes.length, 1)
  assert.equal(built.writes[0].file, 'notes/html-basics.md')
  assert.match(built.writes[0].content, /正文还在/)
  assert.match(built.writes[0].content, /新要点/)
})

test('不带引号的流程图标签不会被收成节点编号', async () => {
  const { parsePlan } = await import('./index.js')
  const plan = parsePlan(`---
topic: 前端设计
goal: x
---

\`\`\`mermaid
graph TD
    A[html-basics: 控件是什么]:::done
    B[text-input: 文本输入]:::todo
    A --> B
\`\`\`

## 学习顺序

- [x] html-basics —— 控件是什么
- [ ] text-input —— 文本输入
`)
  const a = plan.nodes.find(n => n.id === 'A')
  assert.equal(a.label, 'html-basics: 控件是什么')
  assert.notEqual(a.label, 'A')
})
