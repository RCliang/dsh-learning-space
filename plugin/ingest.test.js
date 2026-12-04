import test from 'node:test'
import assert from 'node:assert/strict'
import { isSkeletonPlan, shouldIngest, matchPlanNode, noteFilename, matchNoteFile } from './ingest.js'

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