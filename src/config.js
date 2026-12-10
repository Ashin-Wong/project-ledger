/**
 * 用户口径层：让每个人把自己的项目库改成自己的样子，而不改代码。
 *
 * - 默认值来自 src/taxonomy.js（中性占位）
 * - 用户改动存本机 localStorage，只覆盖自己动过的键
 * - buildPrompt() 把口径拼成可直接粘给 AI 的提示词，是「AI 帮你检索、帮你整理」的入口
 */
import { TAXONOMY } from './taxonomy.js'

export const CONFIG_KEY = 'project-ledger:config:v1'
export const FALLBACK_DISTRICT = '未标注'

/** 只开放这几项给用户改；status / stages 被业务规则硬引用，不开放 */
export const DEFAULT_CONFIG = {
  region: TAXONOMY.region,
  districts: [...TAXONOMY.districts],
  categories: [...TAXONOMY.categories],
  sources: [...TAXONOMY.sources],
  keywords: [],
  subject: '',
  noticeUrlTpl: '',
}

const uniq = (arr) =>
  [...new Set((Array.isArray(arr) ? arr : []).map((s) => String(s ?? '').trim()).filter(Boolean))]

const text = (v, fallback = '') => (typeof v === 'string' ? v.trim() : fallback)

/**
 * 把任意来源的对象收敛成一份合法配置：
 * 丢掉非法类型、去重、补回「未标注」兜底项。
 */
export function sanitizeConfig(raw = {}) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const arr = (v, fb) => (Array.isArray(v) && v.length ? v : fb)
  const districts = uniq(arr(src.districts, DEFAULT_CONFIG.districts))
  if (!districts.includes(FALLBACK_DISTRICT)) districts.push(FALLBACK_DISTRICT)

  return {
    region: text(src.region) || DEFAULT_CONFIG.region,
    districts,
    categories: uniq(arr(src.categories, DEFAULT_CONFIG.categories)),
    sources: uniq(arr(src.sources, DEFAULT_CONFIG.sources)),
    keywords: uniq(arr(src.keywords, [])),
    subject: text(src.subject),
    noticeUrlTpl: text(src.noticeUrlTpl),
  }
}

/** 把配置写回运行时枚举（TAXONOMY 被各模块直接引用，就地覆盖） */
export function applyConfig(cfg) {
  const safe = sanitizeConfig(cfg)
  TAXONOMY.region = safe.region
  TAXONOMY.districts = safe.districts
  TAXONOMY.categories = safe.categories
  TAXONOMY.sources = safe.sources
  return safe
}

export function loadConfig() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CONFIG_KEY) : null
    return applyConfig(raw ? JSON.parse(raw) : {})
  } catch {
    return applyConfig({})
  }
}

export function saveConfig(cfg) {
  const safe = sanitizeConfig(cfg)
  if (typeof localStorage !== 'undefined') localStorage.setItem(CONFIG_KEY, JSON.stringify(safe))
  applyConfig(safe)
  return safe
}

export function resetConfig() {
  if (typeof localStorage !== 'undefined') localStorage.removeItem(CONFIG_KEY)
  return applyConfig({})
}

/** 导入用：接受 JSON 文本，解析失败原样抛错，由调用方提示 */
export function parseConfigJson(t) {
  const obj = JSON.parse(t)
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('不是对象')
  return sanitizeConfig(obj)
}

/** 公告链接：模板为空时返回空串，界面只显示编号与日期，不伪造链接 */
export function noticeHref(n, cfg = DEFAULT_CONFIG) {
  const tpl = text(cfg.noticeUrlTpl)
  if (!tpl || !n) return ''
  return tpl.replace(/\{code\}/g, n.code ?? '').replace(/\{id\}/g, n.id ?? '')
}

const list = (arr, sep = '、') => (arr.length ? arr.join(sep) : '（未设置，按你的专业判断归类）')

/**
 * 三段式提示词：先让 AI 检索，再让 AI 清洗合并，最后让 AI 整理成台账。
 * @param {'search'|'clean'|'library'} kind
 */
export function buildPrompt(kind, cfg = DEFAULT_CONFIG) {
  const c = sanitizeConfig(cfg)
  const who = c.subject ? `我在${c.region}做「${c.subject}」相关的项目线索跟踪。` : `我在${c.region}跟踪工程类项目线索。`

  if (kind === 'search') {
    return `${who}请联网帮我检索最近 30 天与下列项目相关的公开信息。

项目类别：${list(c.categories)}
关注关键词：${list(c.keywords)}
所属区域：${c.districts.filter((d) => d !== FALLBACK_DISTRICT).join('、')}（认不出就写「${FALLBACK_DISTRICT}」）

只采信能点开的公开来源，优先级：交易平台 / 建设单位或政府官网 / 公众号文章。
输出一张表，列固定为：
项目名称（照抄原文标题，一个字都不要改写）｜所属区域｜公告阶段（招标中 / 中标结果 / 暂停 / 终止 / 更正 / 其他）｜发布日期｜建设单位｜总包单位｜原文链接

硬要求：
1. 不得推测、不得补全任何字段，没有就写「未找到」；
2. 同一项目的多条公告只保留最新一条，并注明「另有 N 条更早」；
3. 每条都要给可点开的链接，给不出链接的整条不要写。
`
  }

  if (kind === 'clean') {
    return `下面是我从平台和公众号捞到的一批项目标题，请按规则清洗成「规范名称」，并合并同一项目的多条。

清洗规则：
1. 去掉开头的「关于 / 关于印发 / 关于开展 / 关于做好」；
2. 去掉结尾的阶段词：招标公告、中标候选人公示、中标结果公告/公示、成交结果公告、资格预审公告、招标文件、更正公告、澄清公告、延期公告、暂停公告、恢复公告、终止公告、流标公告、合同公示、结果公告；
3. 去掉「（第一标段）」「标段二」「第二次」「2024年度」「（2024）」这类标段与年份编号；
4. 结尾残留的「的 / 之」一并去掉；
5. 剥完为空，或整串只是一个阶段词，原样保留并标「待核对」。

输出表格：规范名称｜原文标题｜所属区域｜阶段｜日期。
同一规范名称的多条合并成一行，只留最新阶段。

硬要求：不要新增我没给的标题，不要改写项目主体名（路段名、工程名必须是原文里的字），认不出的标「待核对」。
`
  }

  if (kind === 'library') {
    return `把上面的结果整理成我的项目台账，字段顺序固定：
项目名称｜区域｜项目类别（${c.categories.join(' / ')}）｜建设位置｜建设单位｜总包单位｜跟进状态（待跟进 / 跟进中 / 已跟进-无商机 / 项目结束 / 不相关）｜公告阶段｜最后更新｜下一步动作｜备注

要求：
1. 按区域分组，组内按日期从新到旧；
2. 缺的字段留空，不要编造，另出一张「待补清单」，写明每条缺什么、建议去哪补；
3. 末尾给三条结论：本周优先跑哪 3 个（说明理由）、哪些已暂停不必跑、哪些信息不足先放着。
`
  }

  throw new Error('未知的提示词类型：' + kind)
}
