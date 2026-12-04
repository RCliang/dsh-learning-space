import test from 'node:test'
import assert from 'node:assert/strict'
import { isSkeletonPlan, shouldIngest, matchPlanNode, noteFilename, matchNoteFile, extractJson, latestTurnReply, appendExcerpt, appendInbox } from './ingest.js'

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
