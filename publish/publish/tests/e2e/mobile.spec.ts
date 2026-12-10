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

async function waitHydrated(page: Page) {
  await page.waitForSelector('[data-testid="enrollment-panel"][data-enrollment-mode]', { state: 'attached' });
}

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
    await page.goto('/events/evt-101');
    await waitHydrated(page);
    const btn = page.getByTestId('open-in-wechat');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('href', 'weixin://dl/business/?t=mock_evt-101_site');
    await expect(page.getByTestId('mini-program-qr')).toHaveCount(0);
    await expect(page.getByTestId('enrollment-panel')).toHaveAttribute('data-enrollment-mode', 'app-link');
    const file = await shot(page, 'mobile-app-link.png');
    rows.push(['AC4', '移动端 · mini_program_link 非空', 'app-link + 按钮可见', 'app-link', file].join('\t'));
  });

  test('链接为空：退化为小程序码', async ({ page }) => {
    // evt-104：miniProgramLink 为 null、未结束、仍有名额。
    await page.goto('/events/evt-104');
    await waitHydrated(page);
    await expect(page.getByTestId('open-in-wechat')).toHaveCount(0);
    await expect(page.getByTestId('mini-program-qr')).toBeVisible();
    await expect(page.getByTestId('enrollment-panel')).toHaveAttribute('data-enrollment-mode', 'qr-fallback');
    const file = await shot(page, 'mobile-qr-fallback.png');
    rows.push(['AC4', '移动端 · mini_program_link 为空', 'qr-fallback + 小程序码可见', 'qr-fallback', file].join('\t'));
  });
});
