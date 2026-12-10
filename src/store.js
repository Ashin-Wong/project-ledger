/**
 * 本地存储：单键存整个数组，读失败回退空库。
 * 换成后端时，只需替换 load/save 两个函数，其余代码不动。
 */
const KEY = 'project-ledger:v1'

export function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export function save(list) {
  localStorage.setItem(KEY, JSON.stringify(list))
}

export function clear() {
  localStorage.removeItem(KEY)
}

/**
 * 黑名单：删除的记录不允许被再次抓取/导入复活。
 * 与项目库分开存，避免"删了又被抓回来"。
 */
const BLOCK_KEY = 'project-ledger:blacklist:v1'

export function loadBlocked() {
  try {
    const raw = localStorage.getItem(BLOCK_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function block(uniqueKey) {
  const list = loadBlocked()
  if (!list.includes(uniqueKey)) {
    list.push(uniqueKey)
    localStorage.setItem(BLOCK_KEY, JSON.stringify(list))
  }
}

export function unblock(uniqueKey) {
  const list = loadBlocked().filter((k) => k !== uniqueKey)
  localStorage.setItem(BLOCK_KEY, JSON.stringify(list))
}

export function isBlocked(uniqueKey) {
  return loadBlocked().includes(uniqueKey)
}

export function exportCsv(list) {
  const head = [
    '项目名称', '区县', '项目类别', '建设位置', '项目业主', '总包单位',
    '跟进状态', '公告阶段', '公告数量', '来源', '重点',
    '下一步动作', '提醒日期', '现场进度', '跟进备注', '最后更新',
  ]
  const rows = list.map((p) => [
    p.name, p.district, p.cat, p.location, p.owner, (p.contractors || []).join('；'),
    p.status, p.stage, p.noticeCount ?? 0, p.source, p.star ? '是' : '',
    p.nextAction, p.remindAt ?? '', (p.progress || []).join('；'), p.notes, p.updatedAt,
  ])
  const csv = [head, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\r\n')
  return '\ufeff' + csv
}
