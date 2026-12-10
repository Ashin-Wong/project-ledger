import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_CONFIG,
  FALLBACK_DISTRICT,
  sanitizeConfig,
  buildPrompt,
  noticeHref,
  parseConfigJson,
} from '../src/config.js'

test('空配置回落到默认值', () => {
  const c = sanitizeConfig({})
  assert.equal(c.region, DEFAULT_CONFIG.region)
  assert.deepEqual(c.categories, DEFAULT_CONFIG.categories)
})

test('自定义区域与类别被保留，且补回「未标注」', () => {
  const c = sanitizeConfig({ region: '某市', districts: ['一区', '二区'], categories: ['管网'] })
  assert.equal(c.region, '某市')
  assert.deepEqual(c.districts, ['一区', '二区', FALLBACK_DISTRICT])
  assert.deepEqual(c.categories, ['管网'])
})

test('重复值与空白被清掉', () => {
  const c = sanitizeConfig({ districts: ['一区', ' 一区 ', '', '二区'], keywords: ['排水', '排水', ' '] })
  assert.deepEqual(c.districts, ['一区', '二区', FALLBACK_DISTRICT])
  assert.deepEqual(c.keywords, ['排水'])
})

test('非法输入不抛错，回落到默认', () => {
  assert.equal(sanitizeConfig(null).region, DEFAULT_CONFIG.region)
  assert.equal(sanitizeConfig('乱写').region, DEFAULT_CONFIG.region)
  assert.deepEqual(sanitizeConfig({ districts: 'x' }).districts, DEFAULT_CONFIG.districts)
})

test('三段提示词带有用户自己的口径，且都含禁止编造的要求', () => {
  const cfg = { region: '某市', districts: ['一区', '二区', FALLBACK_DISTRICT], keywords: ['排水'], subject: '市政材料供应' }
  const s = buildPrompt('search', cfg)
  const c = buildPrompt('clean', cfg)
  const l = buildPrompt('library', cfg)
  assert.ok(s.includes('市政材料供应') && s.includes('某市') && s.includes('排水'), '检索提示词缺口径')
  assert.ok(s.includes('未找到'), '检索提示词必须要求写「未找到」')
  assert.ok(c.includes('待核对'), '清洗提示词必须要求标「待核对」')
  assert.ok(l.includes('不要编造'), '整理提示词必须禁止编造')
  assert.ok(s.includes('一区、二区'), '检索提示词应把区域列成清单，兜底项不进清单')
})

test('未知提示词类型直接报错', () => {
  assert.throws(() => buildPrompt('nope', {}), /未知/)
})

test('公告链接：模板为空不生成，有模板则替换占位符', () => {
  assert.equal(noticeHref({ code: 'A02' }, { noticeUrlTpl: '' }), '')
  assert.equal(
    noticeHref({ code: 'A02', id: 'X9' }, { noticeUrlTpl: 'https://e.com/n/{id}/{code}' }),
    'https://e.com/n/X9/A02'
  )
})

test('导入 JSON：非对象报错', () => {
  assert.throws(() => parseConfigJson('[1,2]'), /不是对象/)
  assert.equal(parseConfigJson('{"region":"某市"}').region, '某市')
})
