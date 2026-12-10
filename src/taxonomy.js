/**
 * 唯一运行时枚举来源。与 config/taxonomy.example.json 保持一致，
 * 改一处要同步另一处；tests/taxonomy.test.mjs 会校验两者相同。
 */
export const TAXONOMY = {
  region: '茂名市',
  districts: ['茂南区', '电白区', '信宜市', '高州市', '化州市', '茂名市', '滨海新区', '未标注'],
  districtMergeRules: { 高新区: '电白区', 茂名港: '电白区', 水东湾新城: '电白区' },
  categories: ['房建基坑', '市政管网', '道路桥梁', '产业园区', '水利', '其他'],
  status: ['待跟进', '跟进中', '已跟进-无商机', '项目结束', '不相关'],
  stages: ['招标中', '中标结果', '暂停', '终止', '更正', '其他'],
  stageHiddenByDefault: ['暂停', '终止'],
  siteProgress: ['围挡', '临建', '地勘', '开挖', '打桩', '其他'],
  sources: ['现场', '公众号', '平台'],
}
