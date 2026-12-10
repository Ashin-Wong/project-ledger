import { TAXONOMY } from './taxonomy.js'
import { normalize, uniqueKey } from './normalize.js'
import { search } from './match.js'
import { load, save, clear, block, isBlocked, exportCsv } from './store.js'
import { SAMPLE } from './sample.js'

/* ---------------- 状态 ---------------- */

let projects = load()
let currentId = null
let view = 'search'

const $ = (id) => document.getElementById(id)
const el = (tag, cls, text) => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text != null) n.textContent = text
  return n
}
const today = () => new Date().toISOString().slice(0, 10)
const daysFromNow = (dateStr) => {
  if (!dateStr) return null
  const a = new Date(dateStr + 'T00:00:00')
  const b = new Date(today() + 'T00:00:00')
  return Math.round((b - a) / 86400000)
}
const isOverdue = (p) =>
  !!p.remindAt && daysFromNow(p.remindAt) > 0 && (p.status === '待跟进' || p.status === '跟进中')

function toast(msg) {
  const t = $('toast')
  t.textContent = msg
  t.classList.add('on')
  clearTimeout(toast._h)
  toast._h = setTimeout(() => t.classList.remove('on'), 1800)
}

function persist() {
  save(projects)
}

/* ---------------- 徽标 ---------------- */

function badge(cls, text) {
  return `<span class="tag ${cls}">${text}</span>`
}
function statusTag(status) {
  const cls = status === '跟进中' ? 'blue' : status === '待跟进' ? 'amber' : 'gray'
  return badge(cls, status)
}
function stageTag(stage) {
  const cls = stage === '暂停' || stage === '终止' ? 'amber' : stage === '中标结果' ? 'blue' : 'gray'
  return badge(cls, stage)
}

/* ---------------- 搜索 ---------------- */

function renderSearch(query = '') {
  const box = $('searchResult')
  box.innerHTML = ''

  if (!query.trim()) {
    const card = el('div', 'card')
    card.appendChild(el('div', 'empty', '输入半截关键词即可检索，例如地名、路段或项目片段'))
    box.appendChild(card)
    return
  }

  const hits = search(query, projects)

  if (hits.length) {
    const head = el('div', 'card')
    head.innerHTML = `<h3>库内命中 ${hits.length} 条</h3><div class="meta">按匹配强度排序，点击查看档案</div>`
    box.appendChild(head)

    hits.forEach(({ project, score }) => {
      const card = el('div', 'card clickable')
      card.innerHTML = `
        <h3>${esc(project.name)}</h3>
        <div class="meta">${esc(project.district)} · ${esc(project.cat)} · ${esc(project.location || '位置待补')}</div>
        <div>${statusTag(project.status)}${stageTag(project.stage)}${project.star ? badge('amber', '重点') : ''}${
          isOverdue(project) ? badge('amber', '逾期') : ''
        }</div>
        <div class="meta" style="margin-top:8px">公告 ${(project.notices || []).length} 条 · 更新 ${project.updatedAt} · 匹配度 ${score}</div>`
      card.onclick = () => openDrawer(project.id)
      box.appendChild(card)
    })
  } else {
    const card = el('div', 'card')
    card.innerHTML = `<div class="empty">本地库没有找到「${esc(query)}」<br>可直接建档，或换个更短的关键词</div>`
    const wrap = el('div', 'btns center')
    const btn = el('button', 'btn primary', '以该关键词新建档案')
    btn.onclick = () => createProject(query.trim())
    wrap.appendChild(btn)
    card.appendChild(wrap)
    box.appendChild(card)
  }
}

/* ---------------- 项目库 ---------------- */

function fillFilters() {
  const fill = (id, label, values) => {
    const s = $(id)
    s.innerHTML = `<option value="">${label}</option>` + values.map((v) => `<option>${v}</option>`).join('')
  }
  fill('fDistrict', '全部区县', TAXONOMY.districts)
  fill('fCategory', '全部类别', TAXONOMY.categories)
  fill('fStatus', '全部状态', TAXONOMY.status)
  fill('fStage', '全部阶段', TAXONOMY.stages)
}

function renderLibrary() {
  const f = {
    district: $('fDistrict').value,
    cat: $('fCategory').value,
    status: $('fStatus').value,
    stage: $('fStage').value,
    star: $('fStar').checked,
    overdue: $('fOverdue').checked,
    hidden: $('fHidden').checked,
  }

  const rows = projects
    .filter((p) => {
      if (!f.hidden && TAXONOMY.stageHiddenByDefault.includes(p.stage)) return false
      if (f.district && p.district !== f.district) return false
      if (f.cat && p.cat !== f.cat) return false
      if (f.status && p.status !== f.status) return false
      if (f.stage && p.stage !== f.stage) return false
      if (f.star && !p.star) return false
      if (f.overdue && !isOverdue(p)) return false
      return true
    })
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))

  const table = $('libraryTable')
  table.innerHTML = `
    <thead><tr>
      <th>项目名称</th><th>区县</th><th>状态</th><th>阶段</th><th>提醒</th><th>更新</th>
    </tr></thead>`

  const tbody = el('tbody')
  if (!rows.length) {
    const tr = el('tr')
    const td = el('td')
    td.colSpan = 6
    td.innerHTML = '<div class="empty">当前筛选下没有项目，换个条件试试</div>'
    tr.appendChild(td)
    tbody.appendChild(tr)
  } else {
    rows.forEach((p) => {
      const tr = el('tr', 'row')
      tr.innerHTML = `
        <td>${esc(p.name)} ${p.star ? badge('amber', '重点') : ''}</td>
        <td>${esc(p.district)}</td>
        <td>${statusTag(p.status)}</td>
        <td>${stageTag(p.stage)}</td>
        <td>${p.remindAt ? (isOverdue(p) ? `<span class="red">${p.remindAt} 逾期</span>` : p.remindAt) : '—'}</td>
        <td>${p.updatedAt || '—'}</td>`
      tr.onclick = () => openDrawer(p.id)
      tbody.appendChild(tr)
    })
  }
  table.appendChild(tbody)
}

/* ---------------- 跟进 ---------------- */

function renderFollow() {
  const box = $('followBody')
  const overdue = projects.filter(isOverdue)
  const waiting = projects.filter((p) => p.status === '待跟进' && !isOverdue(p))
  const doing = projects.filter((p) => p.status === '跟进中' && !isOverdue(p))

  box.innerHTML = `
    <div class="stat">
      <div class="box"><b>${overdue.length}</b><span>逾期未跟进</span></div>
      <div class="box"><b>${waiting.length}</b><span>待跟进</span></div>
      <div class="box"><b>${doing.length}</b><span>跟进中</span></div>
    </div>`

  const group = (title, list, color) => {
    const card = el('div', 'card')
    card.appendChild(el('h3', null, title))
    if (!list.length) {
      card.appendChild(el('div', 'empty', '无'))
    } else {
      list.forEach((p) => {
        const row = el('div', 'line clickable')
        row.innerHTML = `<div class="grow"><b>${esc(p.name)}</b><div class="meta">${esc(p.district)} · ${esc(
          p.nextAction || '未写下一步动作'
        )}</div></div><div style="color:${color};font-size:12.5px">${p.remindAt || '—'}</div>`
        row.onclick = () => openDrawer(p.id)
        card.appendChild(row)
      })
    }
    box.appendChild(card)
  }

  group('逾期未跟进', overdue, '#d83931')
  group('待跟进', waiting, '#3370ff')
  group('跟进中', doing, '#6b7280')
}

/* ---------------- 看板 ---------------- */

function renderBoard() {
  const box = $('boardBody')
  const weekAgo = (() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d.toISOString().slice(0, 10)
  })()

  const newLead = projects.filter((p) => (p.createdAt || '') >= weekAgo).length
  const doing = projects.filter((p) => p.status === '跟进中').length
  const overdue = projects.filter(isOverdue).length

  const seen = new Set()
  let dup = 0
  projects.forEach((p) => {
    const k = uniqueKey(p.name, p.district)
    if (seen.has(k)) dup++
    seen.add(k)
  })

  const byDistrict = {}
  projects.forEach((p) => {
    byDistrict[p.district] = (byDistrict[p.district] || 0) + 1
  })
  const max = Math.max(1, ...Object.values(byDistrict))

  box.innerHTML = `
    <div class="stat">
      <div class="box"><b>${projects.length}</b><span>项目档案</span></div>
      <div class="box"><b>${newLead}</b><span>本周新增</span></div>
      <div class="box"><b>${doing}</b><span>跟进中</span></div>
      <div class="box"><b>${overdue}</b><span>逾期未跟进</span></div>
      <div class="box"><b>${dup}</b><span>疑似重复</span></div>
    </div>`

  const bars = el('div', 'card')
  bars.appendChild(el('h3', null, '区县分布'))
  if (!Object.keys(byDistrict).length) {
    bars.appendChild(el('div', 'empty', '还没有档案'))
  } else {
    Object.keys(byDistrict)
      .sort((a, b) => byDistrict[b] - byDistrict[a])
      .forEach((k) => {
        const row = el('div', 'bar')
        row.innerHTML = `<div class="nm">${esc(k)}</div><div class="track"><div class="fill" style="width:${Math.round(
          (100 * byDistrict[k]) / max
        )}%"></div></div><div class="vv">${byDistrict[k]}</div>`
        bars.appendChild(row)
      })
  }
  box.appendChild(bars)
  box.appendChild(
    el('div', 'note', '数据存在本机浏览器，不同步到其他设备。接后端时替换 src/store.js 的 load/save 即可。')
  )
}

/* ---------------- 公众号导入 ---------------- */

function parseImport() {
  const raw = $('importText').value.trim()
  const out = $('importResult')
  out.innerHTML = ''
  if (!raw) return toast('先粘贴链接')

  const lines = raw.split(/\n+/).map((s) => s.trim()).filter(Boolean)

  const card = el('div', 'card')
  card.appendChild(el('h3', null, `解析结果（${lines.length} 条）`))
  card.appendChild(el('div', 'meta', '名称已做清洗：剥离「关于」前缀、阶段后缀、标段与年份编号'))

  lines.forEach((line) => {
    const m = line.match(/https?:\/\/[^\s，,、]+/)
    const url = m ? m[0] : ''
    const tail = url ? line.replace(url, '').trim() : line
    const title = tail || '（未填项目名，正式系统从正文抽取）'
    const key = normalize(title).key

    const hit = projects.find(
      (p) => normalize(p.name).key === key || (key.length >= 4 && normalize(p.name).key.includes(key))
    )

    const row = el('div', 'line')
    const left = el('div', 'grow')
    left.innerHTML = `<b>${esc(key || title)}</b>
      <div class="meta">${hit ? `库内已有：${esc(hit.name)}（建议并入）` : '库内无重名，建议新建'}</div>
      <div class="link">${esc(url || '无链接')}</div>`

    const right = el('div', 'vstack')
    const primary = el('button', 'btn primary', hit ? '并入' : '新建')
    primary.onclick = () => {
      if (hit) mergeInto(hit.id, title)
      else createProject(key, { source: '公众号', notes: url ? `公众号：${url}` : '' })
      row.remove()
      toast(hit ? '已并入' : '已新建，补区县与业主')
    }
    const skip = el('button', 'btn', '忽略')
    skip.onclick = () => {
      row.remove()
      toast('已忽略')
    }
    right.append(primary, skip)

    row.append(left, right)
    card.appendChild(row)
  })

  out.appendChild(card)
}

function mergeInto(id, title) {
  const p = projects.find((x) => x.id === id)
  if (!p) return
  const t = today()
  p.notes = (p.notes ? p.notes + '；' : '') + `公众号：${title}（${t}）`
  p.updatedAt = t
  persist()
  renderAll()
}

/* ---------------- 详情编辑 ---------------- */

function openDrawer(id) {
  const p = projects.find((x) => x.id === id)
  if (!p) return
  currentId = id
  const d = $('drawer')

  const opt = (values, cur) =>
    values.map((v) => `<option${v === cur ? ' selected' : ''}>${v}</option>`).join('')

  d.innerHTML = `
    <h2>${esc(p.name)}</h2>
    <div class="meta">${esc(p.district)} · ${esc(p.cat)} · 来源 ${esc(p.source)} · 更新 ${p.updatedAt}</div>

    <div class="field">
      <label for="eName">项目名称</label>
      <input id="eName" value="${escAttr(p.name)}">
      <div class="err" id="errName">项目名称不能为空</div>
    </div>

    <div class="field"><label for="eDistrict">区县</label><select id="eDistrict">${opt(TAXONOMY.districts, p.district)}</select></div>
    <div class="field"><label for="eCat">项目类别</label><select id="eCat">${opt(TAXONOMY.categories, p.cat)}</select></div>
    <div class="field"><label for="eLocation">建设位置</label><input id="eLocation" value="${escAttr(p.location)}"></div>
    <div class="field"><label for="eOwner">项目业主</label><input id="eOwner" value="${escAttr(p.owner)}"></div>
    <div class="field">
      <label for="eContractors">总包单位（多个用逗号分隔）</label>
      <input id="eContractors" value="${escAttr((p.contractors || []).join('，'))}">
      <div class="hint">空行会在保存时自动剔除</div>
    </div>

    <div class="field">
      <label for="eStatus">跟进状态</label>
      <select id="eStatus">${opt(TAXONOMY.status, p.status)}</select>
      <div class="hint" id="starHint"></div>
    </div>
    <div class="field"><label for="eStage">公告阶段</label><select id="eStage">${opt(TAXONOMY.stages, p.stage)}</select></div>
    <div class="field"><label for="eSource">来源</label><select id="eSource">${opt(TAXONOMY.sources, p.source)}</select></div>
    <div class="field"><label for="eNext">下一步动作</label><input id="eNext" value="${escAttr(p.nextAction)}"></div>
    <div class="field"><label for="eRemind">提醒日期</label><input type="date" id="eRemind" value="${p.remindAt || ''}"></div>
    <div class="field"><label for="eNotes">跟进备注</label><textarea id="eNotes">${esc(p.notes || '')}</textarea></div>

    <div class="field">
      <label>公告轨迹</label>
      <div class="list-box">
        ${
          (p.notices || []).length
            ? p.notices
                .map(
                  (n) =>
                    `<div class="notice"><span class="tag gray">${n.code}</span> ${n.date}
                     <br><a class="link" target="_blank" rel="noopener"
                     href="https://ygp.gdzwfw.gov.cn/ggzy-portal/#/jygg/v3/{项目编号}/A/${n.code}">公告原文（占位链接）</a></div>`
                )
                .join('')
            : '<div class="meta">暂无公告</div>'
        }
      </div>
    </div>

    <div class="field">
      <label>重点标记</label>
      <label class="chk"><input type="checkbox" id="eStar" ${p.star ? 'checked' : ''}> 标为重点（仅「待跟进」可用）</label>
    </div>

    <div class="field">
      <button class="btn danger block" id="btnDelete">删除项目（写入黑名单）</button>
    </div>

    <div class="dfoot">
      <button class="btn" id="btnCancel">取消</button>
      <button class="btn primary" id="btnSave">保存</button>
    </div>`

  $('mask').style.display = 'block'
  requestAnimationFrame(() => d.classList.add('on'))

  syncStar()
  $('eStatus').onchange = syncStar
  $('btnSave').onclick = saveDrawer
  $('btnCancel').onclick = closeDrawer
  $('btnDelete').onclick = () => deleteProject(id)
}

function syncStar() {
  const status = $('eStatus').value
  const star = $('eStar')
  const hint = $('starHint')
  if (status !== '待跟进') {
    star.checked = false
    star.disabled = true
    hint.textContent = '状态不是「待跟进」时，重点标记自动取消'
  } else {
    star.disabled = false
    hint.textContent = ''
  }
}

function saveDrawer() {
  const p = projects.find((x) => x.id === currentId)
  if (!p) return

  const typed = $('eName').value.trim()
  if (!typed) {
    $('errName').style.display = 'block'
    $('eName').focus()
    return
  }
  $('errName').style.display = 'none'

  // 粘贴来的常常是公告标题，保存前统一清洗；原文存入曾用名，可追溯
  const norm = normalize(typed)
  const name = norm.needsReview ? typed : norm.key

  const district = $('eDistrict').value
  const dup = projects.find(
    (x) => x.id !== p.id && normalize(x.name).key === norm.key && x.district === district
  )
  if (dup && !confirm(`库内已存在同区县同名项目「${dup.name}」，仍要保存吗？建议并入已有档案。`)) return

  if (p.name !== name && p.name !== typed) {
    p.aliases = (p.aliases ? p.aliases + '；' : '') + p.name
  }
  if (typed !== name && !(p.aliases || '').includes(typed)) {
    p.aliases = (p.aliases ? p.aliases + '；' : '') + typed
  }

  p.name = name
  p.district = district
  p.cat = $('eCat').value
  p.location = $('eLocation').value.trim()
  p.owner = $('eOwner').value.trim()
  p.contractors = $('eContractors')
    .value.split(/[，,、]/)
    .map((s) => s.trim())
    .filter(Boolean)
  p.status = $('eStatus').value
  p.stage = $('eStage').value
  p.source = $('eSource').value
  p.nextAction = $('eNext').value.trim()
  p.remindAt = $('eRemind').value || null
  p.notes = $('eNotes').value
  p.star = p.status === '待跟进' ? $('eStar').checked : false
  p.updatedAt = today()

  persist()
  renderAll()
  closeDrawer()
  toast('已保存')
}

function closeDrawer() {
  $('drawer').classList.remove('on')
  $('mask').style.display = 'none'
  currentId = null
}

function deleteProject(id) {
  const p = projects.find((x) => x.id === id)
  if (!p) return
  if (!confirm(`删除「${p.name}」？删除后抓取与导入不会再出现（已写入黑名单）。`)) return
  block(uniqueKey(p.name, p.district))
  projects = projects.filter((x) => x.id !== id)
  persist()
  renderAll()
  closeDrawer()
  toast('已删除并写入黑名单')
}

function createProject(rawName, extra = {}) {
  const norm = normalize(rawName)
  const name = norm.needsReview ? String(rawName).trim() : norm.key
  const key = norm.key
  if (key && isBlocked(`${key}::${extra.district ?? '未标注'}`)) {
    toast('该名称在黑名单中，如需恢复请到设置页')
    return
  }
  const p = {
    id: 'p-' + Math.random().toString(36).slice(2, 9),
    name,
    aliases: name !== String(rawName).trim() ? String(rawName).trim() : '',
    district: extra.district ?? '未标注',
    cat: '其他',
    location: '',
    owner: '',
    contractors: [],
    status: '待跟进',
    stage: '其他',
    source: extra.source ?? '现场',
    notes: extra.notes ?? '',
    nextAction: '',
    remindAt: null,
    progress: [],
    notices: [],
    createdAt: today(),
    updatedAt: today(),
  }
  projects.unshift(p)
  persist()
  renderAll()
  openDrawer(p.id)
}

/* ---------------- 设置 ---------------- */

function renderSettings() {
  const box = $('settingsBody')
  const list = JSON.parse(localStorage.getItem('project-ledger:blacklist:v1') || '[]')
  box.innerHTML = `
    <div class="card">
      <h3>数据</h3>
      <div class="meta">当前 ${projects.length} 条档案，存在本机浏览器。</div>
      <div class="btns">
        <button class="btn" id="btnExport">导出 CSV</button>
        <button class="btn" id="btnSample">载入示例（3 条虚构）</button>
        <button class="btn danger" id="btnClear">清空全部</button>
      </div>
    </div>
    <div class="card">
      <h3>已排除项目（黑名单 ${list.length} 条）</h3>
      <div class="meta">删除过的项目记在这里，抓取、导入、检索前都会先校验。</div>
      <div id="blockList"></div>
    </div>`

  $('btnExport').onclick = () => {
    const blob = new Blob([exportCsv(projects)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '项目档案.csv'
    a.click()
    toast('已导出')
  }

  $('btnSample').onclick = () => {
    const exist = new Set(projects.map((p) => p.id))
    const add = SAMPLE.filter((s) => !exist.has(s.id))
    projects = [...add, ...projects]
    persist()
    renderAll()
    switchView('library')
    toast(`已载入 ${add.length} 条示例`)
  }

  $('btnClear').onclick = () => {
    if (!confirm('清空全部档案？此操作不可撤销，建议先导出 CSV。')) return
    projects = []
    clear()
    renderAll()
    toast('已清空')
  }

  const blockBox = $('blockList')
  if (!list.length) {
    blockBox.appendChild(el('div', 'empty', '暂无'))
  } else {
    list.forEach((k) => {
      const row = el('div', 'line')
      row.innerHTML = `<div class="grow">${esc(k)}</div>`
      const btn = el('button', 'btn', '恢复')
      btn.onclick = () => {
        const next = list.filter((x) => x !== k)
        localStorage.setItem('project-ledger:blacklist:v1', JSON.stringify(next))
        renderSettings()
        toast('已恢复')
      }
      row.appendChild(btn)
      blockBox.appendChild(row)
    })
  }
}

/* ---------------- 路由 ---------------- */

const VIEWS = ['search', 'library', 'follow', 'board', 'import', 'settings']

function switchView(next) {
  view = next
  VIEWS.forEach((v) => {
    $('view-' + v).style.display = v === next ? 'block' : 'none'
  })
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('on', t.dataset.view === next)
  })
  renderAll()
}

function renderAll() {
  renderLibrary()
  renderFollow()
  renderBoard()
  if (view === 'settings') renderSettings()
  const q = $('searchInput').value.trim()
  if (view === 'search' && q) renderSearch(q)
}

/* ---------------- 工具 ---------------- */

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u0022/g, '&quot;')
}
function escAttr(s) {
  return esc(s)
}

/* ---------------- 启动 ---------------- */

function init() {
  fillFilters()

  $('tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('.tab')
    if (tab) switchView(tab.dataset.view)
  })

  $('btnSearch').onclick = () => renderSearch($('searchInput').value.trim())
  $('searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') renderSearch(e.target.value.trim())
  })
  $('btnNew').onclick = () => createProject('')

  ;['fDistrict', 'fCategory', 'fStatus', 'fStage', 'fStar', 'fOverdue', 'fHidden'].forEach((id) => {
    $(id).addEventListener('change', renderLibrary)
  })

  $('btnParse').onclick = parseImport
  $('btnClearImport').onclick = () => {
    $('importText').value = ''
    $('importResult').innerHTML = ''
  }

  $('mask').onclick = closeDrawer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer()
  })

  renderSearch('')
  switchView('search')
}

init()
