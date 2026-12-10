// 二维码 mock：把活动 id 画成确定性点阵，输出 SVG data URI（不引入任何第三方 SDK、不发外部请求）。
// 对接 S3-MINI 时替换为小程序模块下发的真实小程序码图片 URL。

const MODULE = 4;
const QUIET = 2;
const GRID = 25;
const SIZE = (GRID + QUIET * 2) * MODULE;

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(state: number): [number, number] {
  let x = state || 1;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  x >>>= 0;
  return [x, x];
}

/** 三个定位角是二维码的结构特征，mock 也画出来，视觉上更像小程序码。 */
function isFinder(row: number, col: number): boolean {
  const inBox = (r0: number, c0: number) => row >= r0 && row < r0 + 7 && col >= c0 && col < c0 + 7;
  const topLeft = inBox(0, 0);
  const topRight = inBox(0, GRID - 7);
  const bottomLeft = inBox(GRID - 7, 0);
  if (!topLeft && !topRight && !bottomLeft) return false;
  const r = topLeft || topRight ? row : row - (GRID - 7);
  const c = topLeft || bottomLeft ? col : col - (GRID - 7);
  const onRing = r === 0 || r === 6 || c === 0 || c === 6;
  const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
  return onRing || inCore;
}

export function buildQrSvg(eventId: string): string {
  let rand = hashSeed(eventId);
  const cells: string[] = [];
  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      let dark: boolean;
      if (isFinder(row, col)) {
        dark = true;
      } else {
        const [n, s] = nextRand(rand);
        rand = s;
        dark = n % 100 < 47;
      }
      if (dark) {
        cells.push(`<rect x="${(col + QUIET) * MODULE}" y="${(row + QUIET) * MODULE}" width="${MODULE}" height="${MODULE}"/>`);
      }
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}" role="img" shape-rendering="crispEdges">` +
    `<rect width="${SIZE}" height="${SIZE}" fill="#ffffff"/>` +
    `<g fill="#111111">${cells.join('')}</g></svg>`;
  const base64 = Buffer.from(svg, 'utf8').toString('base64');
  return `data:image/svg+xml;base64,${base64}`;
}

export function mockQrImage(eventId: string, alt: string): { src: string; alt: string } {
  return { src: buildQrSvg(eventId), alt };
}
