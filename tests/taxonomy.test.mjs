import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { TAXONOMY } from '../src/taxonomy.js'

const here = dirname(fileURLToPath(import.meta.url))
const json = JSON.parse(readFileSync(join(here, '../config/taxonomy.example.json'), 'utf8'))

test('运行时枚举与 config JSON 保持一致', () => {
  assert.deepEqual(TAXONOMY.districts, json.districts, 'districts 不一致')
  assert.deepEqual(TAXONOMY.categories, json.categories, 'categories 不一致')
  assert.deepEqual(TAXONOMY.status, json.status, 'status 不一致')
  assert.deepEqual(TAXONOMY.stages, json.stages, 'stages 不一致')
  assert.deepEqual(TAXONOMY.siteProgress, json.site_progress, 'site_progress 不一致')
  assert.deepEqual(TAXONOMY.sources, json.sources, 'sources 不一致')
})

test('区县枚举包含「未标注」兜底项', () => {
  assert.ok(TAXONOMY.districts.includes('未标注'))
})

test('暂停与终止默认隐藏', () => {
  assert.deepEqual(TAXONOMY.stageHiddenByDefault, ['暂停', '终止'])
})
