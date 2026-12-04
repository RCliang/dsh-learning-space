import test from 'node:test'
import assert from 'node:assert/strict'
import { isSkeletonPlan, shouldIngest } from './ingest.js'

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