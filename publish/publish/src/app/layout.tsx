import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '会员空间平台 · 官网',
  description: '商务会员空间平台的官网活动详情页。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <a className="brand" href="/">
            会员空间平台
          </a>
          <nav aria-label="主导航">
            <a href="/events">活动</a>
            <a href="/join">入会申请</a>
          </nav>
        </header>
        <main className="site-main">{children}</main>
        <footer className="site-footer">本站内容为交付演示用的虚构测试数据。</footer>
      </body>
    </html>
  );
}
