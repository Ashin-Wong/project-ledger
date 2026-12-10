/**
 * 五级匹配 —— 用于"只记得半截"的场景。
 *
 *   L1 完全相等     100
 *   L2 开头匹配      88
 *   L3 包含          78
 *   L4 分词逐项      70 / 40~60
 *   L5 编辑距离      55 / 35（兜底，容错错别字与漏字）
 *
 * 返回 0 表示不命中。
 */
import { normalize } from './normalize.js'

function levenshtein(a, b) {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  let cur = new Array(n + 1)
  for (let i = 1; i <= m; i++) {
    cur[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
    }
    ;[prev, cur] = [cur, prev]
  }
  return prev[n]
}

/**
 * @param {string} query 用户输入（可半截）
 * @param {string} name  库内项目名称
 */
export function score(query, name) {
  const q = String(query ?? '').trim()
  if (!q) return 0

  const raw = String(name ?? '')
  const key = normalize(raw).key

  if (raw === q || key === q) return 100
  if (key.startsWith(q)) return 88
  if (key.includes(q)) return 78

  const parts = q.split(/[\s,，、/]+/u).filter(Boolean)
  if (parts.length > 1) {
    const hit = parts.filter((p) => key.includes(p)).length
    if (hit === parts.length) return 70
    if (hit > 0) return 40 + Math.round(20 * (hit / parts.length))
  }

  const d = levenshtein(q, key)
  if (d <= Math.max(1, Math.floor(q.length / 3))) return 55
  if (d <= Math.floor(q.length / 2)) return 35
  return 0
}

/** 按分数降序返回命中项 */
export function search(query, projects) {
  return projects
    .map((p) => ({ project: p, score: score(query, p.name) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
}
