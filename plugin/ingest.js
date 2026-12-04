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

export function noteFilename(label) {
  const clean = String(label || '').replace(/[\\/:*?"<>|]/g, '-').trim() || '未命名'
  return `${clean}.md`
}

export function matchPlanNode(plan, want) {
  const raw = String(want || '').trim()
  if (!plan || !Array.isArray(plan.nodes) || !raw) return null
  const norm = s => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/[\s\u3000（）()：:、，,。.\-—_]/g, '')
  const nw = norm(raw)
  const hit = n => ({ noteKey: n.label || n.id })
  for (const n of plan.nodes) {
    if (n.label === raw || n.id === raw || n.checkbox === raw) return hit(n)
  }
  if (!nw) return null
  for (const n of plan.nodes) {
    if (norm(n.label) === nw || norm(n.checkbox) === nw || norm(n.id) === nw) return hit(n)
  }
  for (const line of plan.order || []) {
    if (line !== raw && norm(line) !== nw) continue
    const n = plan.nodes.find(x =>
      x.checkbox === line || x.label === line || norm(x.label) === norm(line) || norm(x.checkbox) === norm(line))
    if (n) return hit(n)
  }
  return null
}

/** 笔记文件名匹配：notes 目录文件列表 + 节点名 → 匹配的文件名（精确/清洗/归一化三级） */
export function matchNoteFile(files, node) {
  const stem = n => n.replace(/\.md$/i, '')
  const norm = s => s.replace(/[\s\u3000（）()：:、，,。.\-—_/\\]/g, '')
  return files.find(f =>
    stem(f) === node
    || stem(f) === node.replace(/[\\/:*?"<>|]/g, '-')
    || norm(stem(f)) === norm(node)) || null
}

function balancedObject(text, start) {
  if (text[start] !== '{') return null
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      if (esc) { esc = false; continue }
      if (c === '\\') { esc = true; continue }
      if (c === '"') inStr = false
      continue
    }
    if (c === '"') { inStr = true; continue }
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  return null
}

export function extractJson(text) {
  const raw = String(text || '')
  let found = null
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== '{') continue
    const slice = balancedObject(raw, i)
    if (!slice) continue
    try {
      const value = JSON.parse(slice)
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      if (!('nodes' in value) && !('unmatched' in value)) continue
      found = value
    } catch { /* 继续找下一个 */ }
  }
  return found
}

export function latestTurnReply(events) {
  let start = -1
  let end = -1
  let text = ''
  for (const ev of events || []) {
    if (!ev || typeof ev.seq !== 'number') continue
    if (ev.type === 'turn/start' && ev.seq >= start) { start = ev.seq; text = '' }
    else if (ev.type === 'assistant/message' && ev.seq > start && ev.text) text = ev.text
    else if (ev.type === 'turn/end' && ev.seq > end) end = ev.seq
  }
  const running = start > end
  return { running, text: running ? '' : text }
}