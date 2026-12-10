import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, uniqueKey } from '../src/normalize.js'

test('剥离「关于」前缀', () => {
  assert.equal(normalize('关于某某路排水改造工程的招标公告').key, '某某路排水改造工程')
})

test('剥离阶段后缀', () => {
  assert.equal(normalize('某某路排水改造工程招标公告').key, '某某路排水改造工程')
  assert.equal(normalize('某某路排水改造工程中标候选人公示').key, '某某路排水改造工程')
})

test('剥离标段与次数', () => {
  assert.equal(normalize('某某路排水改造工程（第一标段）').key, '某某路排水改造工程')
  assert.equal(normalize('某某路排水改造工程标段二').key, '某某路排水改造工程')
  assert.equal(normalize('某某片区管网工程第二次').key, '某某片区管网工程')
})

test('剥离年份与编号', () => {
  assert.equal(normalize('2024年某某镇管网工程').key, '某某镇管网工程')
  assert.equal(normalize('某某镇管网工程（2023）').key, '某某镇管网工程')
})

test('多层叠加需循环剥离', () => {
  assert.equal(normalize('关于某某园区厂房工程（第二标段）中标结果公告').key, '某某园区厂房工程')
})

test('剥空时保留原名并标记待确认', () => {
  const r = normalize('招标公告')
  assert.equal(r.key, '招标公告')
  assert.equal(r.needsReview, true)
})

test('唯一键包含区县', () => {
  assert.notEqual(uniqueKey('某路工程', '甲区'), uniqueKey('某路工程', '乙区'))
  assert.equal(uniqueKey('某路工程（第一标段）', '甲区'), uniqueKey('某路工程', '甲区'))
})

test('空白与全角空格视为无项目名', () => {
  assert.equal(normalize('   ').needsReview, true)
  assert.equal(normalize('').needsReview, true)
})
