import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve(__dirname, '../../docs/screenshots');
const TSV = path.resolve(__dirname, '../../docs/checks/ac-states.tsv');

const rows: string[] = [];

async function shot(page: Page, file: string): Promise<string> {
  await mkdir(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
  return `docs/screenshots/${file}`;
}

/** 只等 DOM 节点出现：分支由 CSS 媒体查询决定，不依赖客户端 effect。 */
async function openEvent(page: Page, id: string) {
  await page.goto('/events/' + id, { waitUntil: 'commit' });
  await page.waitForSelector('[data-testid="enroll-mobile"]', { state: 'attached', timeout: 5000 });
}

const display = (page: Page, testid: string) =>
  page.getByTestId(testid).evaluate((el) => getComputedStyle(el).display);

test.afterAll(async () => {
  if (rows.length === 0) return;
  await mkdir(path.dirname(TSV), { recursive: true });
  // 与桌面端用例共用同一个 tsv：已存在则追加（两个 project 顺序执行，workers=1）。
  const existing = await readFile(TSV, 'utf8').catch(() => '');
  const head = existing ? '' : 'ac\titem\texpected\tactual\tevidence\n';
  await writeFile(TSV, existing + head + rows.join('\n') + '\n', 'utf8');
});

test.describe('移动端', () => {
  test('链接非空：显示「在微信中打开报名」按钮并跳转小程序链接', async ({ page }) => {
    await openEvent(page, 'evt-101');
    const btn = page.getByTestId('open-in-wechat');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('href', 'weixin://dl/business/?t=mock_evt-101_site');
    // 移动视口：移动分支可见、桌面分支 display:none、整页没有可见的二维码。
    expect(await display(page, 'enroll-mobile')).not.toBe('none');
    expect(await display(page, 'enroll-desktop')).toBe('none');
    await expect(page.locator('[data-testid="mini-program-qr"]:visible')).toHaveCount(0);
    const html = await page.content();
    expect(html).toContain('@media (max-width:899px)');
    const file = await shot(page, 'mobile-app-link.png');
    rows.push(['AC4', '移动端 · mini_program_link 非空', 'enroll-mobile 可见 + 按钮可见 + enroll-desktop none', 'mobile 可见 / desktop none', file].join('\t'));
  });

  test('链接为空：退化为小程序码', async ({ page }) => {
    // evt-104：miniProgramLink 为 null、未结束、仍有名额。
    await openEvent(page, 'evt-104');
    await expect(page.getByTestId('open-in-wechat')).toHaveCount(0);
    await expect(page.locator('[data-testid="mini-program-qr"]:visible')).toHaveCount(1);
    expect(await display(page, 'enroll-mobile')).not.toBe('none');
    expect(await display(page, 'enroll-desktop')).toBe('none');
    const file = await shot(page, 'mobile-qr-fallback.png');
    rows.push(['AC4', '移动端 · mini_program_link 为空', 'enroll-mobile 内二维码可见 + enroll-desktop none', 'mobile 二维码可见 / desktop none', file].join('\t'));
  });
});