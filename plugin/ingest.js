import { Buffer } from 'node:buffer'
import path from 'node:path'

export const SKELETON_LABELS = ['无条件真理', '目标']
export const INBOX_PREVIEW_BYTES = 20 * 1024
const INGEST_STATUS = new Set(['idle', 'running', 'done', 'error'])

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
  const lead = s => String(s || '').split(/[：:—–]/)[0].replace(/[\s\u3000]/g, '')
  const wantLead = lead(raw)
  if (wantLead) {
    for (const n of plan.nodes) {
      if (lead(n.label) === wantLead || lead(n.checkbox) === wantLead) return hit(n)
    }
  }
  return null
}

/** 笔记文件名匹配：精确、清洗、归一化，再按节点 id，最后退到冒号或破折号前的短名。
 *  Windows 文件名不能含 : ，笔记常按 id 存成 html-basics.md，面板传来的是完整标签。 */
export function matchNoteFile(files, node, id) {
  const raw = String(node || '')
  const stem = n => n.replace(/\.md$/i, '')
  const norm = s => s.replace(/[\s\u3000（）()：:、，,。.\-—_/\\]/g, '')
  const exact = files.find(f =>
    stem(f) === raw
    || stem(f) === raw.replace(/[\\/:*?"<>|]/g, '-')
    || norm(stem(f)) === norm(raw))
  if (exact) return exact
  if (id) {
    const byId = files.find(f => stem(f) === id || norm(stem(f)) === norm(String(id)))
    if (byId) return byId
  }
  const lead = raw.split(/[：:—–]/)[0].trim()
  if (!lead || lead === raw.trim()) return null
  return files.find(f => stem(f) === lead || norm(stem(f)) === norm(lead)) || null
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

function cleanPoints(points) {
  if (!Array.isArray(points)) return []
  const out = []
  const seen = new Set()
  for (const point of points) {
    if (typeof point !== 'string') continue
    const text = point.replace(/\s+/g, ' ').trim()
    if (!text || seen.has(text)) continue
    seen.add(text)
    out.push(text)
  }
  return out
}

function sectionParts(base, heading) {
  const idx = base.indexOf(heading)
  if (idx < 0) return null
  const head = base.slice(0, idx)
  const after = base.slice(idx + heading.length)
  const match = /\n(?=## )/.exec(after)
  return {
    head,
    body: match ? after.slice(0, match.index) : after,
    tail: match ? after.slice(match.index + 1) : '',
    cut: idx + heading.length + (match ? match.index : after.length),
  }
}

function insertBeforeTail(base, cut, addition) {
  let content = base.slice(0, cut)
  if (!content.endsWith('\n')) content += '\n'
  content += addition
  if (!content.endsWith('\n')) content += '\n'
  return content + base.slice(cut)
}

export function appendExcerpt(existing, { label, date, source, points }) {
  const clean = cleanPoints(points)
  const base = String(existing || '')
  if (!clean.length) return { content: base, added: 0 }
  const heading = `## 资料摘录 · ${source} · ${date}`
  if (!base.trim()) {
    return {
      added: clean.length,
      content: `---\nnode: ${label}\ndate: ${date}\nsource: materials\n---\n\n${heading}\n\n${clean.map(p => `- ${p}`).join('\n')}\n`,
    }
  }
  const parts = sectionParts(base, heading)
  if (!parts) {
    const sep = base.endsWith('\n') ? '\n' : '\n\n'
    return { added: clean.length, content: `${base}${sep}${heading}\n\n${clean.map(p => `- ${p}`).join('\n')}\n` }
  }
  const have = new Set([...parts.body.matchAll(/^- (.+)$/gm)].map(m => m[1]))
  const fresh = clean.filter(p => !have.has(p))
  if (!fresh.length) return { content: base, added: 0 }
  return { added: fresh.length, content: insertBeforeTail(base, parts.cut, fresh.map(p => `- ${p}`).join('\n')) }
}

export function appendInbox(existing, { date, source, why, points }) {
  const clean = cleanPoints(points)
  const reason = String(why || '').trim() || '对不上现有节点'
  const base = String(existing || '')
  const heading = `## ${source} · ${date}`
  if (!base.trim()) {
    const bullets = [`- 原因：${reason}`, ...clean.map(p => `- ${p}`)]
    return { added: clean.length, content: `# 未归类资料\n\n${heading}\n\n${bullets.join('\n')}\n` }
  }
  const parts = sectionParts(base, heading)
  if (!parts) {
    const sep = base.endsWith('\n') ? '\n' : '\n\n'
    const bullets = [`- 原因：${reason}`, ...clean.map(p => `- ${p}`)]
    return { added: clean.length, content: `${base}${sep}${heading}\n\n${bullets.join('\n')}\n` }
  }
  const hasWhy = /^- 原因：/m.test(parts.body)
  const have = new Set([...parts.body.matchAll(/^- (.+)$/gm)].map(m => m[1]).filter(line => !line.startsWith('原因：')))
  const fresh = clean.filter(p => !have.has(p))
  if (!fresh.length && hasWhy) return { content: base, added: 0 }
  const lines = []
  if (!hasWhy) lines.push(`- 原因：${reason}`)
  lines.push(...fresh.map(p => `- ${p}`))
  return { added: fresh.length, content: insertBeforeTail(base, parts.cut, lines.join('\n')) }
}

/** 重写全文时补回现有「## 资料摘录」段；传入文本已有同一标题行则不重复 */
export function preserveExcerpts(existing, incoming) {
  const base = String(existing || '')
  const next = String(incoming || '')
  const headings = []
  const re = /^## .*$/gm
  let match
  while ((match = re.exec(base))) headings.push({ index: match.index, line: match[0].replace(/\r$/, '') })
  const have = new Set(next.split(/\r?\n/))
  let extra = ''
  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i]
    if (!heading.line.startsWith('## 资料摘录')) continue
    if (have.has(heading.line)) continue
    const end = i + 1 < headings.length ? headings[i + 1].index : base.length
    extra += base.slice(heading.index, end)
  }
  if (!extra) return next
  if (!next) return extra
  return next.endsWith('\n') ? next + extra : `${next}\n${extra}`
}

export function emptyIngest() {
  return {
    status: 'idle', sessionId: null, files: [], pending: [],
    startedAt: null, finishedAt: null, error: '', applied: [], unmatched: 0, retried: false,
  }
}

export function normalizeIngest(raw) {
  const base = emptyIngest()
  if (!raw || typeof raw !== 'object') return base
  const status = INGEST_STATUS.has(raw.status) ? raw.status : 'idle'
  const names = list => Array.isArray(list) ? list.filter(x => typeof x === 'string') : []
  return {
    ...base,
    status,
    sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : null,
    files: names(raw.files),
    pending: names(raw.pending),
    startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : null,
    finishedAt: typeof raw.finishedAt === 'string' ? raw.finishedAt : null,
    error: typeof raw.error === 'string' ? raw.error : '',
    applied: names(raw.applied),
    unmatched: Number.isFinite(raw.unmatched) ? raw.unmatched : 0,
    retried: raw.retried === true,
  }
}

export function mergeNames(existing, extra) {
  const out = []
  const seen = new Set()
  for (const name of [...(existing || []), ...(extra || [])]) {
    if (typeof name !== 'string' || !name || name.includes('/') || name.includes('\\') || name.includes('..')) continue
    if (seen.has(name)) continue
    seen.add(name)
    out.push(name)
  }
  return out
}

export const INGEST_TIMEOUT_MS = 10 * 60 * 1000
export const PRESERVE_EXCERPT_LINE = '保存节点笔记时，文件里已有的每一个「## 资料摘录」段落必须原样保留，不能在重写全文时删掉。'

export function ingestPrompt({ topic, materialsDir, files, nodes }) {
  const paths = (files || []).map(name => path.join(materialsDir, name))
  const labels = (nodes || []).map(node => `- ${node.label || node.id}`).join('\n')
  return `【资料解析】课程《${topic}》刚导入了新资料。请只读这些文件：\n${paths.join('\n')}\n并只把 plan.md 当作节点名单来读，节点有：\n${labels}\n不调用 learn_update，不改任何文件，不讲课，不改 checkbox。最后一条回复只能是一个 JSON 对象，形状为 {"nodes":[{"label":"","source":"","points":[""]}],"unmatched":[{"source":"","why":"","points":[""]}]}。source 必须是本次文件名。`
}

export function retryPrompt() {
  return '【资料解析·重试】不要再读文件。把上一轮的归类结果只重发成一个 JSON 对象，形状为 {"nodes":[{"label":"","source":"","points":[""]}],"unmatched":[{"source":"","why":"","points":[""]}]}。'
}

function badName(name) {
  return typeof name !== 'string' || !name || name !== path.basename(name) || name.includes('..')
}

export function decideIngestRequest({ plan, ingest, names, present, now }) {
  const current = normalizeIngest(ingest)
  const list = Array.isArray(names) ? names : []
  const have = new Set(present || [])
  if (!list.length || list.some(name => badName(name) || !have.has(name))) {
    return { httpStatus: 400, body: { ok: false, error: '没有可解析的材料文件' }, ingest: null, action: 'none' }
  }
  if (!shouldIngest(plan)) {
    return { httpStatus: 200, body: { ok: true, skipped: true, reason: '学习计划还没生成' }, ingest: null, action: 'none' }
  }
  if (current.status === 'running') {
    return {
      httpStatus: 200,
      action: 'none',
      body: { ok: true, status: 'queued' },
      ingest: { ...current, pending: mergeNames(current.pending, list) },
    }
  }
  const startedAt = new Date(now).toISOString()
  return {
    httpStatus: 200,
    action: 'start',
    body: { ok: true, status: 'running' },
    ingest: {
      ...emptyIngest(),
      status: 'running',
      files: mergeNames([], list),
      startedAt,
    },
  }
}

function finishError(ingest, now, error) {
  return { ...normalizeIngest(ingest), status: 'error', error, finishedAt: new Date(now).toISOString(), retried: false }
}

export function decideSettle({ ingest, now, turn }) {
  const current = normalizeIngest(ingest)
  if (current.status !== 'running') return { action: 'none', ingest: current, json: null }
  if (!turn || turn.readable === false) return { action: 'lost', ingest: finishError(current, now, '解析会话已丢失'), json: null }
  const started = Date.parse(current.startedAt || '')
  if (!Number.isFinite(started) || now - started >= INGEST_TIMEOUT_MS) {
    return { action: 'timeout', ingest: finishError(current, now, '解析超时'), json: null }
  }
  if (turn.running) return { action: 'wait', ingest: current, json: null }
  const json = extractJson(turn.text)
  if (json) return { action: 'apply', ingest: current, json }
  if (current.retried !== true) return { action: 'retry', ingest: { ...current, retried: true }, json: null }
  return { action: 'invalid', ingest: finishError(current, now, '没有返回可解析的归类结果'), json: null }
}

export function clipInbox(text) {
  const raw = String(text || '')
  if (Buffer.byteLength(raw) <= INBOX_PREVIEW_BYTES) return { inbox: raw, inboxTruncated: false }
  return {
    inbox: Buffer.from(raw).subarray(0, INBOX_PREVIEW_BYTES).toString('utf8'),
    inboxTruncated: true,
  }
}

function pointsOf(entry) {
  return cleanPoints(entry && entry.points)
}

export function classify(plan, files, parsed) {
  const allowed = new Set(files || [])
  const unmatched = []
  const grouped = new Map()
  const take = (entry, fallbackWhy) => {
    const points = pointsOf(entry)
    if (!points.length) return
    const source = String(entry && entry.source || '')
    if (!allowed.has(source)) {
      unmatched.push({ source, why: '来源不在本批文件中', points })
      return
    }
    const hit = matchPlanNode(plan, entry && entry.label)
    if (!hit) {
      unmatched.push({ source, why: String(entry && entry.why || '').trim() || fallbackWhy, points })
      return
    }
    if (!grouped.has(hit.noteKey)) grouped.set(hit.noteKey, [])
    grouped.get(hit.noteKey).push({ source, points })
  }
  for (const entry of (parsed && parsed.nodes) || []) take(entry, '对不上现有节点')
  for (const entry of (parsed && parsed.unmatched) || []) take({ ...entry, label: '' }, '对不上现有节点')
  const notes = []
  for (const node of (plan && plan.nodes) || []) {
    const noteKey = node.label || node.id
    const blocks = grouped.get(noteKey)
    if (blocks && blocks.length) notes.push({ noteKey, blocks })
  }
  return { notes, unmatched }
}

export function buildIngestWrites({ plan, noteFiles, inbox, parsed, files, date }) {
  const classified = classify(plan, files, parsed)
  const writes = []
  const applied = []
  const filesByName = new Map((noteFiles || []).map(file => [file.name, file.content || '']))
  const names = [...filesByName.keys()]
  for (const note of classified.notes) {
    const existingName = matchNoteFile(names, note.noteKey)
    let content = existingName ? filesByName.get(existingName) : ''
    let added = 0
    for (const block of note.blocks) {
      const next = appendExcerpt(content, { label: note.noteKey, date, source: block.source, points: block.points })
      content = next.content
      added += next.added
    }
    if (!added) continue
    writes.push({ file: `notes/${existingName || noteFilename(note.noteKey)}`, content, noteKey: note.noteKey })
    applied.push(note.noteKey)
  }
  let inboxText = String(inbox || '')
  let unmatched = 0
  for (const item of classified.unmatched) {
    const next = appendInbox(inboxText, { ...item, date })
    inboxText = next.content
    unmatched += next.added
  }
  if (unmatched) writes.push({ file: 'inbox.md', content: inboxText })
  return { writes, applied, unmatched }
}
