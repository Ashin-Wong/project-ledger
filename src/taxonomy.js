/**
 * 默认枚举 —— 故意用中性占位值（示例市 / 甲区乙区丙区）。
 * 第一次打开请到「设置 → 我的口径」改成你所在的城市、区域、类别与来源，
 * 改完存在本机浏览器里，不写回代码。
 *
 * 与 config/taxonomy.example.json 保持一致，tests/taxonomy.test.mjs 会校验。
 *
 * 注意：status 与 stages 被业务规则硬引用（重点标记只认「待跟进」，
 * 「暂停 / 终止」默认隐藏），要改这两组请连 src/app.js 的判断一起改。
 */
export const TAXONOMY = {
  region: '示例市',
  districts: ['甲区', '乙区', '丙区', '未标注'],
  districtMergeRules: { 高新区: '甲区', 经济开发区: '乙区' },
  categories: ['房建基坑', '市政管网', '道路桥梁', '产业园区', '水利', '其他'],
  status: ['待跟进', '跟进中', '已跟进-无商机', '项目结束', '不相关'],
  stages: ['招标中', '中标结果', '暂停', '终止', '更正', '其他'],
  stageHiddenByDefault: ['暂停', '终止'],
  siteProgress: ['围挡', '临建', '地勘', '开挖', '打桩', '其他'],
  sources: ['现场', '公众号', '平台'],
}
