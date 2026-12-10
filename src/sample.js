/**
 * 示例数据 —— 全部为虚构条目，仅用于点开界面看交互，不含任何真实项目。
 * 首次使用请保持库为空；换区域时请删掉这个文件或不再引用。
 */
const d = (offset) => {
  const t = new Date()
  t.setDate(t.getDate() + offset)
  return t.toISOString().slice(0, 10)
}

export const SAMPLE = [
  {
    id: 'sample-1',
    name: '示例项目：某区某路排水改造工程',
    district: '未标注',
    cat: '市政管网',
    location: '某区某路',
    owner: '（示例业主）',
    contractors: [],
    status: '跟进中',
    stage: '招标中',
    star: false,
    source: '平台',
    notes: '示例记录：已走访，围挡已起，总包待核实。',
    nextAction: '下周约项目部',
    remindAt: d(-2),
    progress: ['围挡'],
    notices: [{ code: 'A02', date: d(-20) }],
    createdAt: d(-22),
    updatedAt: d(-3),
  },
  {
    id: 'sample-2',
    name: '示例项目：某镇某片区管网工程',
    district: '未标注',
    cat: '市政管网',
    location: '某镇某片区',
    owner: '（示例业主）',
    contractors: ['（示例总包）'],
    status: '待跟进',
    stage: '中标结果',
    star: true,
    source: '公众号',
    notes: '示例记录：公众号推送进场。',
    nextAction: '现场核实总包后报价',
    remindAt: d(1),
    progress: ['围挡', '开挖'],
    notices: [{ code: 'A06', date: d(-8) }],
    createdAt: d(-8),
    updatedAt: d(-5),
  },
  {
    id: 'sample-3',
    name: '示例项目：某园区厂房基坑工程',
    district: '未标注',
    cat: '房建基坑',
    location: '某产业园区',
    owner: '（示例业主）',
    contractors: [],
    status: '待跟进',
    stage: '暂停',
    star: false,
    source: '平台',
    notes: '示例记录：公告暂停，等恢复后重排。',
    nextAction: '暂停中，暂不安排',
    remindAt: null,
    progress: [],
    notices: [{ code: 'A02', date: d(-50) }, { code: 'A09', date: d(-4) }],
    createdAt: d(-50),
    updatedAt: d(-4),
  },
]
