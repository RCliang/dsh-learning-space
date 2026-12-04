export const SKELETON_LABELS = ['无条件真理', '目标']

export function isSkeletonPlan(nodes) {
  return Array.isArray(nodes)
    && nodes.length === 2
    && nodes.every(n => n && SKELETON_LABELS.includes(n.label))
}

export function shouldIngest(plan) {
  if (!plan || !Array.isArray(plan.nodes)) return false
  return !isSkeletonPlan(plan.nodes)
}