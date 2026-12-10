import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 固定项目根，避免上层目录的 lockfile 影响构建输出路径。
  outputFileTracingRoot: path.join(__dirname),
  images: { unoptimized: true },
  poweredByHeader: false,
};

export default nextConfig;
