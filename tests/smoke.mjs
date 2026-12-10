import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM, VirtualConsole } from 'jsdom'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(join(root, 'dist', 'index.html'), 'utf8')
const errors = []

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://example.com/',
  virtualConsole: new VirtualConsole().on('jsdomError', (e) => errors.push(e.message)),
})

const { window } = dom
const doc = window.document
const $ = (s) => doc.querySelector(s)

await new Promise((r) => setTimeout(r, 200))

const report = []
const check = (name, cond, extra = '') => report.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)

check('页面渲染无脚本错误', errors.length === 0, errors.join(' | '))
check('默认 0 条档案', doc.body.textContent.includes('还没有档案') || doc.body.textContent.includes('当前筛选下没有项目'))

// 建档
$('#btnNew').click()
await new Promise((r) => setTimeout(r, 50))
const drawerOpen = $('#drawer').classList.contains('on')
check('点「现场建档」打开编辑抽屉', drawerOpen)

const nameInput = $('#eName')
check('抽屉含项目名称输入框', !!nameInput)

// 空名称保存应报错
const errName = $('#errName')
$('#btnSave').click()
check('空名称保存被拦下并显示红字', errName && errName.style.display === 'block')

// 填名称保存
nameInput.value = '某某路排水改造工程的招标公告'
$('#btnSave').click()
await new Promise((r) => setTimeout(r, 50))

const saved = JSON.parse(window.localStorage.getItem('project-ledger:v1') || '[]')
check('保存后写入 localStorage', saved.length === 1, `len=${saved.length}`)
check('粘贴公告标题保存时自动清洗', saved[0] && saved[0].name === '某某路排水改造工程', saved[0] && saved[0].name)
check('原文进曾用名', saved[0] && (saved[0].aliases || '').includes('招标公告'), saved[0] && saved[0].aliases)

// 检索
$('.tab[data-view="search"]').click()
$('#searchInput').value = '某某路'
$('#btnSearch').click()
await new Promise((r) => setTimeout(r, 50))
check('半截关键词可命中', $('#searchResult').textContent.includes('库内命中 1 条'), $('#searchResult').textContent.slice(0, 60))

// 状态联动
$('#searchResult .card.clickable').click()
await new Promise((r) => setTimeout(r, 50))
$('#eStatus').value = '跟进中'
$('#eStatus').dispatchEvent(new window.Event('change'))
check('状态改非待跟进后重点被禁用', $('#eStar').disabled === true)
$('#btnSave').click()
await new Promise((r) => setTimeout(r, 50))

const after = JSON.parse(window.localStorage.getItem('project-ledger:v1') || '[]')
check('状态已持久化', after[0].status === '跟进中')
check('重点标记被自动清除', after[0].star === false)

// 删除写黑名单
$('.tab[data-view="library"]').click()
window.confirm = () => true
$('#libraryTable tbody tr').click()
await new Promise((r) => setTimeout(r, 30))
$('#btnDelete').click()
await new Promise((r) => setTimeout(r, 30))
const bl = JSON.parse(window.localStorage.getItem('project-ledger:blacklist:v1') || '[]')
check('删除写入黑名单', bl.length === 1, JSON.stringify(bl))

// 示例数据 + 我的口径
$('.tab[data-view="settings"]').click()
await new Promise((r) => setTimeout(r, 50))

// 我的口径
$('#cRegion').value = '测试市'
$('#cDistricts').value = '一区\n二区'
$('#cCategories').value = '管网\n道路'
$('#cSubject').value = '市政材料供应'
$('#btnCfgSave').click()
await new Promise((r) => setTimeout(r, 50))
const cfgSaved = JSON.parse(window.localStorage.getItem('project-ledger:config:v1') || '{}')
check('口径保存到本机', cfgSaved.region === '测试市', cfgSaved.region)
check('兜底区域自动补回', (cfgSaved.districts || []).includes('未标注'), JSON.stringify(cfgSaved.districts))
const opts = [...doc.querySelectorAll('#fDistrict option')].map((o) => o.textContent)
check('筛选下拉跟着口径改', opts.includes('一区') && !opts.includes('甲区'), opts.join('/'))

// AI 助手
$('.tab[data-view="ai"]').click()
await new Promise((r) => setTimeout(r, 50))
const prompts = [...doc.querySelectorAll('#aiBody textarea')].map((t) => t.value)
check('AI 页给出三段提示词', prompts.length === 3, `n=${prompts.length}`)
check('提示词用的是自己的口径', prompts[0].includes('测试市') && prompts[0].includes('市政材料供应'), prompts[0].slice(0, 40))
check('提示词含禁止编造要求', prompts.every((t) => t.includes('未找到') || t.includes('待核对') || t.includes('不要编造')))

$('.tab[data-view="settings"]').click()
await new Promise((r) => setTimeout(r, 50))
$('#btnSample').click()
await new Promise((r) => setTimeout(r, 50))
const withSample = JSON.parse(window.localStorage.getItem('project-ledger:v1') || '[]')
check('载入 3 条示例', withSample.length === 3, `len=${withSample.length}`)

// 看板
$('.tab[data-view="board"]').click()
await new Promise((r) => setTimeout(r, 50))
check('看板有统计卡', $('#boardBody').textContent.includes('本项目档案') || $('#boardBody').textContent.includes('项目档案'))

// 导入
$('.tab[data-view="import"]').click()
$('#importText').value = 'https://mp.weixin.qq.com/s/abc 某某镇片区管网工程'
$('#btnParse').click()
await new Promise((r) => setTimeout(r, 50))
check('公告导入给出判重结果', $('#importResult').textContent.includes('解析结果'), $('#importResult').textContent.slice(0, 80))

console.log(report.join('\n'))
console.log('\nJS errors:', errors.length ? errors : 'none')
