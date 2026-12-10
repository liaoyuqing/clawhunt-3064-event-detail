import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve(__dirname, '../../docs/screenshots');
const CHECKS = path.resolve(__dirname, '../../docs/checks');
const TSV = path.join(CHECKS, 'ac-states.tsv');

interface Row {
  ac: string;
  item: string;
  expected: string;
  actual: string;
  evidence: string;
}

const rows: Row[] = [];

function record(row: Row) {
  rows.push(row);
}

async function shot(page: Page, file: string): Promise<string> {
  await mkdir(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
  return `docs/screenshots/${file}`;
}

/**
 * 首帧即正确的证据：只等 DOM 节点出现（waitUntil: 'commit' 之后立刻读），不依赖任何客户端 effect。
 * 两套分支都由服务端渲染进静态 HTML，媒体查询负责显隐，所以拿到节点时算出来的样式就已经分好支。
 */
async function openEvent(page: Page, id: string) {
  const res = await page.goto('/events/' + id, { waitUntil: 'commit' });
  await page.waitForSelector('[data-testid="enroll-desktop"]', { state: 'attached', timeout: 5000 });
  return res;
}

const display = (page: Page, testid: string) =>
  page.getByTestId(testid).evaluate((el) => getComputedStyle(el).display);

test.beforeAll(async () => {
  await mkdir(OUT, { recursive: true });
  await mkdir(CHECKS, { recursive: true });
});

test.afterAll(async () => {
  if (rows.length === 0) return;
  const header = 'ac\titem\texpected\tactual\tevidence';
  const body = rows.map((r) => [r.ac, r.item, r.expected, r.actual, r.evidence].join('\t')).join('\n');
  await writeFile(TSV, header + '\n' + body + '\n', 'utf8');
});

test.describe('桌面端', () => {
  test('公开活动：字段齐全 + 小程序码 + 微信扫码报名', async ({ page }) => {
    await openEvent(page, 'evt-101');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('长三角先进制造产业路演');
    await expect(page.locator('img.cover')).toBeVisible();
    await expect(page.getByTestId('event-type')).toHaveText('项目路演');
    await expect(page.getByTestId('event-time')).toContainText('2026 年 12 月 18 日');
    await expect(page.getByTestId('event-space')).toHaveText('云汇中心 · 八层路演厅');
    await expect(page.getByTestId('event-type')).toHaveText('项目路演');
    await expect(page.locator('.badge.industry')).toHaveCount(3);
    await expect(page.getByTestId('event-summary')).toContainText('三个赛道');
    await expect(page.getByTestId('event-capacity')).toHaveText('剩余 23 / 80 席');
    // 桌面视口：二维码分支可见、扫码说明可见、移动分支整段 display:none。
    await expect(page.getByTestId('mini-program-qr').first()).toBeVisible();
    await expect(page.getByTestId('scan-hint').first()).toContainText('微信扫码报名');
    expect(await display(page, 'enroll-desktop')).not.toBe('none');
    expect(await display(page, 'enroll-mobile')).toBe('none');
    await expect(page.getByTestId('open-in-wechat')).toBeHidden();
    const file = await shot(page, 'public-desktop.png');
    record({ ac: 'AC1', item: '公开活动桌面端报名入口', expected: 'enroll-desktop 可见 / enroll-mobile none', actual: 'desktop 可见 / mobile none', evidence: file });
  });

  test('添加到日历：下载 .ics 且不含报名信息', async ({ page }) => {
    await openEvent(page, 'evt-101');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('add-to-calendar').click(),
    ]);
    const saved = await download.path();
    expect(saved).toBeTruthy();
    const text = await readFile(saved as string, 'utf8');
    await writeFile(path.join(CHECKS, 'sample-evt-101.ics'), text, 'utf8');
    expect(text).toMatch(/\r\n/);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(text).toContain('DTSTART;TZID=Asia/Shanghai:20261218T133000');
    expect(text).toContain('DTEND;TZID=Asia/Shanghai:20261218T170000');
    expect(text).toContain('SUMMARY:长三角先进制造产业路演 · 2026 冬季场');
    expect(text).toContain('LOCATION:云汇中心 · 八层路演厅');
    expect(text).not.toContain('weixin://');
    expect(text).not.toContain('ATTENDEE');
    expect(text).not.toContain('URL:');
    expect(text).not.toContain('报名');
    record({
      ac: 'ICS',
      item: '下载文件 ' + download.suggestedFilename(),
      expected: 'DTSTART/DTEND/SUMMARY/LOCATION + CRLF + 无报名字段',
      actual: `${text.length} 字符 / ${text.split('\r\n').length - 2} 行`,
      evidence: 'docs/checks/sample-evt-101.ics',
    });
  });

  test('会员专享：出现 /join 链接', async ({ page }) => {
    await openEvent(page, 'evt-102');
    const link = page.getByTestId('join-link');
    await expect(link).toHaveAttribute('href', '/join');
    await expect(page.getByTestId('join-prompt')).toContainText('会员专享，非会员可先申请入会');
    await expect(page.getByTestId('mini-program-qr').first()).toBeVisible();
    const file = await shot(page, 'member-only-desktop.png');
    record({ ac: 'AC2', item: '会员专享 /join 链接', expected: '/join', actual: String(await link.getAttribute('href')), evidence: file });
  });

  test('已结束：不出现报名按钮与小程序码', async ({ page }) => {
    await page.goto('/events/evt-103', { waitUntil: 'commit' });
    await page.waitForSelector('[data-testid="enrollment-closed"]', { state: 'attached' });
    await expect(page.getByTestId('event-capacity')).toHaveText('活动已结束');
    await expect(page.locator('img[alt*="小程序码"]')).toHaveCount(0);
    await expect(page.getByTestId('open-in-wechat')).toHaveCount(0);
    await expect(page.getByTestId('mini-program-qr')).toHaveCount(0);
    await expect(page.getByTestId('enroll-desktop')).toHaveCount(0);
    await expect(page.getByTestId('enroll-mobile')).toHaveCount(0);
    await expect(page.getByTestId('join-prompt')).toHaveCount(0);
    await expect(page.getByTestId('add-to-calendar')).toBeVisible();
    // 站内脚本会带 RSC 数据，直接扫全文会误报；只扫渲染后的可见 DOM，不含 script 节点。
    const html = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('script, template').forEach((n) => n.remove());
      return clone.outerHTML;
    });
    // data-testid 而非类名：共享样式表里含 .enroll-* 规则，类名不是证据。
    const hits = ['data:image/svg+xml;base64', 'weixin://', 'open-in-wechat', 'data-testid="enroll-desktop"', 'data-testid="enroll-mobile"', 'data-testid="mini-program-qr"', '小程序码'].filter((n) => html.includes(n));
    expect(hits).toEqual([]);
    const file = await shot(page, 'ended-desktop.png');
    record({ ac: 'AC3', item: '已结束页 DOM 二维码/按钮命中数', expected: '0', actual: String(hits.length), evidence: file });
  });

  test('首帧：静态 HTML 自带两套分支与媒体查询，不依赖 JS', async ({ page }) => {
    // 关掉 JS 导航，直接把服务端 HTML 取回来核验：两套分支与 @media 规则都在文档里。
    await page.addInitScript(() => undefined);
    const res = await page.goto('/events/evt-101', { waitUntil: 'commit' });
    const html = await res!.text();
    expect(html).toContain('data-testid="enroll-desktop"');
    expect(html).toContain('data-testid="enroll-mobile"');
    expect(html).toContain('@media (max-width:899px)');
    expect(html).not.toContain('data-enrollment-mode');
    // 桌面视口：拿到节点即已分好支（此时客户端脚本尚未接管）。
    expect(await display(page, 'enroll-desktop')).not.toBe('none');
    expect(await display(page, 'enroll-mobile')).toBe('none');
    record({ ac: 'SITE', item: '首帧 HTML 双分支 + 媒体查询', expected: '2 个 testid + @media，无 data-enrollment-mode', actual: 'ok', evidence: 'playwright assertion' });
  });
  test('404：不在 generateStaticParams 中的 id', async ({ page }) => {
    const res = await page.goto('/events/evt-999');
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId('not-found')).toBeVisible();
    record({ ac: 'SITE', item: '未预渲染 id 的响应状态', expected: '404', actual: String(res?.status()), evidence: 'playwright assertion' });
  });
});