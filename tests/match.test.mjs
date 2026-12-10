import test from 'node:test'
import assert from 'node:assert/strict'
import { score, search } from '../src/match.js'

const LIB = [
  { name: '某某路排水改造工程' },
  { name: '某某镇片区管网工程（第一标段）' },
  { name: '某某产业园区厂房基坑工程' },
]

test('完全相等得满分', () => {
  assert.equal(score('某某路排水改造工程', '某某路排水改造工程'), 100)
})

test('半截关键词可以命中', () => {
  assert.ok(score('某某路', '某某路排水改造工程') >= 88)
  assert.ok(score('排水改造', '某某路排水改造工程') >= 78)
})

test('清洗后再比较：带后缀也能查全名', () => {
  assert.equal(score('某某镇片区管网工程', '某某镇片区管网工程（第一标段）'), 100)
})

test('分词逐项命中', () => {
  assert.ok(score('某某镇 管网', '某某镇片区管网工程（第一标段）') >= 70)
})

test('空查询不命中任何项目', () => {
  assert.equal(score('', '某某路排水改造工程'), 0)
})

test('无关词返回 0', () => {
  assert.equal(score('桥梁加固', '某某路排水改造工程'), 0)
})

test('搜索结果按分数降序并过滤 0 分', () => {
  const r = search('管网', LIB)
  assert.equal(r.length, 1)
  assert.equal(r[0].project.name, '某某镇片区管网工程（第一标段）')
})
