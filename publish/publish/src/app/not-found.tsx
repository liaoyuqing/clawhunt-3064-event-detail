import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="notfound" data-testid="not-found">
      <h1>404</h1>
      <h2>活动不存在或已下线</h2>
      <p>你访问的活动可能已撤销，或链接有误。</p>
      <Link href="/events">查看全部活动</Link>
    </section>
  );
}
