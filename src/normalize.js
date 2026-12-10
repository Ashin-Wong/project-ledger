/**
 * 项目名称清洗 —— 纯函数，无依赖，可单测。
 *
 * 目标：把平台上的各种写法，收敛到同一个键。
 *   「关于XX路排水改造工程招标公告」        → XX路排水改造工程
 *   「XX路排水改造工程（第一标段）中标公示」 → XX路排水改造工程
 *   「XX路排水改造工程第二次」              → XX路排水改造工程
 *
 * 规则：循环剥离，剥到不再变化为止；剥空则保留原名并标记 needsReview。
 */

export const PREFIX = [
  '关于印发', '关于开展', '关于做好', '关于', '印发',
]

/** 阶段后缀：按长度倒序匹配，避免「公告」先吃掉「招标公告」 */
export const STAGE_SUFFIX = [
  '中标候选人公示', '中标结果公告', '中标结果公示', '成交结果公告',
  '资格预审公告', '资格预审结果', '招标公告', '采购公告', '招标文件',
  '更正公告', '澄清公告', '延期公告', '暂停公告', '恢复公告',
  '终止公告', '流标公告', '合同公示', '结果公告', '成交公告',
]

const MAX_LOOP = 10

function stripPrefix(s) {
  let out = s
  for (const p of PREFIX) {
    if (out.startsWith(p) && out.length > p.length + 4) out = out.slice(p.length)
  }
  return out
}

function stripSuffix(s) {
  let out = s
  const sorted = [...STAGE_SUFFIX].sort((a, b) => b.length - a.length)
  for (const suf of sorted) {
    if (out.endsWith(suf) && out.length > suf.length + 3) {
      out = out.slice(0, -suf.length)
    }
  }
  return out
}

function stripSection(s) {
  return s
    .replace(/[（(]第?[一二三四五六七八九十0-9]+标段[)）]?$/u, '')
    .replace(/[（(]?标段[一二三四五六七八九十0-9]+[)）]?$/u, '')
    .replace(/[（(][一二三四五六七八九十0-9]+[)）]$/u, '')
    .replace(/第[二三四五六七八九十]次$/u, '')
}

function stripYearCode(s) {
  return s
    .replace(/^[（(]\d{4}[)）]/u, '')
    .replace(/^\d{4}年/u, '')
    .replace(/[（(]\d{4}年?[)）]$/u, '')
    .replace(/^[【\[]?\d{4}[】\]]?[-—\s]*/u, '')
    .replace(/[-—]\d{4,}$/u, '')
}

/** 后缀剥完常留下一个「的」，一并去掉 */
function stripDangling(s) {
  return s.replace(/[的之]$/u, '')
}

/** 去掉空白、全角空格、书名号等噪声 */
function normalizeSpace(s) {
  return s
    .replace(/[\s\u3000]+/gu, '')
    .replace(/^[《「『"'“”]+|[》」』"'“”]+$/gu, '')
}

/**
 * @param {string} raw 原始项目名
 * @returns {{key: string, needsReview: boolean}}
 */
export function normalize(raw) {
  const original = normalizeSpace(String(raw ?? ''))
  let s = original
  let guard = 0

  while (guard++ < MAX_LOOP) {
    const before = s
    s = stripPrefix(s)
    s = stripSuffix(s)
    s = stripSection(s)
    s = stripYearCode(s)
    s = stripDangling(s)
    s = normalizeSpace(s)
    if (s === before) break
  }

  if (!s) return { key: original, needsReview: true }

  // 整串就是一个阶段词（如「延期公告」），已无项目名可还原，交人工处理
  const isBareStage = STAGE_SUFFIX.some((suf) => s === suf || s === suf + '的')
  if (isBareStage) return { key: original, needsReview: true }

  return { key: s, needsReview: false }
}

/** 唯一键：规范名称 + 区县 */
export function uniqueKey(name, district) {
  return `${normalize(name).key}::${district ?? ''}`
}
