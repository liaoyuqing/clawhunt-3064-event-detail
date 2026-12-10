// 活动 mock 数据（虚构测试数据，无真实企业与个人信息）。
// 对接点：S1-PROTO / 中台活动服务。真实实现时把 loadEvents() 换成服务端读取即可，页面组件不感知数据来源。
import { buildLink } from '../mock/mini-program';
import { mockQrImage } from '../mock/qrcode';
import type { SiteEvent } from '../types';

/** 演示用「当前时间」：可用 SITE_DEMO_NOW 环境变量覆盖，便于截图与端到端测试稳定复现。 */
export const DEMO_NOW = process.env.SITE_DEMO_NOW ?? '2026-12-10T10:00:00+08:00';

const RAW: SiteEvent[] = [
  {
    id: 'evt-101',
    title: '长三角先进制造产业路演 · 2026 冬季场',
    startAt: '2026-12-18T13:30:00+08:00',
    endAt: '2026-12-18T17:00:00+08:00',
    timezone: 'Asia/Shanghai',
    space: { id: 'sp-08', name: '云汇中心 · 八层路演厅', address: '云汇商务中心 B 座 8 层' },
    type: 'roadshow',
    summary:
      '聚焦智能装备、工业软件与新材料三个赛道，6 个项目同台路演，邀请会员企业投资负责人与产业方现场评估，会后安排一对一对接时段。',
    industries: [
      { code: 'adv-manufacturing', label: '先进制造' },
      { code: 'industrial-software', label: '工业软件' },
      { code: 'new-material', label: '新材料' },
    ],
    capacity: { seats: 80, remaining: 23 },
    visibility: 'public',
    cover: { src: '/img/cover-101.svg', alt: '长江三角洲先进制造产业路演海报' },
    miniProgramCode: mockQrImage('evt-101', 'evt-101 报名小程序码'),
    miniProgramLink: buildLink({ eventId: 'evt-101', source: 'site' }),
  },
  {
    id: 'evt-102',
    title: '会员专享 · 制造业数字化改造落地工作坊',
    startAt: '2026-12-22T09:30:00+08:00',
    endAt: '2026-12-22T16:30:00+08:00',
    timezone: 'Asia/Shanghai',
    space: { id: 'sp-12', name: '云汇中心 · 十二层研讨室', address: '云汇商务中心 B 座 12 层' },
    type: 'training',
    summary:
      '面向会员企业信息化负责人的一天制工作坊，覆盖精益数字化评估、产线数据采集与改造成本测算，现场给出一页版诊断建议。',
    industries: [
      { code: 'digital-transformation', label: '数字化转型' },
      { code: 'smart-factory', label: '智能制造' },
    ],
    capacity: { seats: 30, remaining: 5 },
    visibility: 'member_only',
    cover: { src: '/img/cover-102.svg', alt: '制造业数字化改造落地工作坊海报' },
    miniProgramCode: mockQrImage('evt-102', 'evt-102 报名小程序码'),
    miniProgramLink: buildLink({ eventId: 'evt-102', source: 'site' }),
  },
  {
    id: 'evt-103',
    title: '会员专享 · 产业资源晚宴（已结束）',
    startAt: '2026-11-26T18:00:00+08:00',
    endAt: '2026-11-26T21:00:00+08:00',
    timezone: 'Asia/Shanghai',
    space: { id: 'sp-b1', name: '云汇中心 · 负一层宴会厅', address: '云汇商务中心 B 座 B1 层' },
    type: 'salon',
    summary: '会员企业负责人与产业投资方闭门交流，围绕供应链协同与联合投资展开分组讨论。',
    industries: [
      { code: 'supply-chain', label: '供应链' },
      { code: 'capital', label: '产业投资' },
    ],
    capacity: { seats: 60, remaining: 0 },
    visibility: 'member_only',
    cover: { src: '/img/cover-103.svg', alt: '产业资源晚宴闭门交流海报' },
    miniProgramCode: mockQrImage('evt-103', 'evt-103 报名小程序码'),
    miniProgramLink: buildLink({ eventId: 'evt-103', source: 'site' }),
  },
  {
    id: 'evt-104',
    title: '绿色能源供需对接会 · 第四季度',
    startAt: '2026-12-28T14:00:00+08:00',
    endAt: '2026-12-28T17:30:00+08:00',
    timezone: 'Asia/Shanghai',
    space: { id: 'sp-03', name: '云汇中心 · 三层洽谈区', address: '云汇商务中心 B 座 3 层' },
    type: 'matchmaking',
    summary: '以储能、光伏与综合能源服务为核心，参会企业按供需清单预约洽谈，现场安排 12 场一对一撮合。',
    industries: [
      { code: 'new-energy', label: '新能源' },
      { code: 'energy-storage', label: '储能' },
    ],
    capacity: { seats: 50, remaining: 18 },
    visibility: 'public',
    cover: { src: '/img/cover-104.svg', alt: '绿色能源供需对接会海报' },
    miniProgramCode: mockQrImage('evt-104', 'evt-104 报名小程序码'),
    miniProgramLink: null,
  },
  {
    id: 'evt-105',
    title: '年度会员大会 · 2026 回顾（已结束）',
    startAt: '2026-10-16T09:00:00+08:00',
    endAt: '2026-10-16T12:00:00+08:00',
    timezone: 'Asia/Shanghai',
    space: { id: 'sp-01', name: '云汇中心 · 一层多功能厅', address: '云汇商务中心 B 座 1 层' },
    type: 'salon',
    summary: '回顾全年产业活动与服务数据，公布下一年度空间与资源对接计划。',
    industries: [
      { code: 'member-service', label: '会员服务' },
      { code: 'industry-resource', label: '产业资源' },
    ],
    capacity: { seats: 200, remaining: 0 },
    visibility: 'public',
    cover: { src: '/img/cover-103.svg', alt: '年度会员大会回顾海报' },
    miniProgramCode: mockQrImage('evt-105', 'evt-105 报名小程序码'),
    miniProgramLink: buildLink({ eventId: 'evt-105', source: 'site' }),
  },
];

export function loadEvents(): SiteEvent[] {
  return RAW;
}

export function getEvent(id: string): SiteEvent | undefined {
  return RAW.find((e) => e.id === id);
}

/** 增量静态生成：构建期只预渲染这些 id，其余 id 由 dynamicParams=false 直接 404。 */
export function listEventIds(): string[] {
  return RAW.map((e) => e.id);
}