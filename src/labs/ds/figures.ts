/**
 * 자료구조 본문 그림 (빌드 시 SVG 문자열 생성). 숫자는 실습과 같은 모델 함수에서 나온다.
 * 색은 사이트 토큰(CSS 변수)만 쓰고, 계열은 직접 라벨 + 선 모양으로도 구분한다.
 */
import { appendCosts, grow, simulateDyn, totalCopies, type Growth } from './dynarray-model';

type Attrs = Record<string, string | number | undefined>;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function el(tag: string, a: Attrs = {}, inner = ''): string {
  const at = Object.entries(a).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${esc(String(v))}"`).join('');
  return `<${tag}${at}>${inner}</${tag}>`;
}
const text = (x: number, y: number, s: string, cls = '', anchor = 'start') => el('text', { x, y, class: `f-t ${cls}`, 'text-anchor': anchor }, esc(s));
const rect = (x: number, y: number, w: number, hh: number, cls: string, rx = 3) => el('rect', { x, y, width: w, height: hh, rx, class: cls });
/** 화살표 (끝에 삼각형 머리) */
function arrow(x1: number, y1: number, x2: number, y2: number, cls = '') {
  const a = Math.atan2(y2 - y1, x2 - x1), L = 7;
  const p = (t: number) => `${x2 - L * Math.cos(a + t)},${y2 - L * Math.sin(a + t)}`;
  return el('line', { x1, y1, x2: x2 - 4 * Math.cos(a), y2: y2 - 4 * Math.sin(a), class: `f-arrow ${cls}` }) + el('polygon', { points: `${x2},${y2} ${p(0.45)} ${p(-0.45)}`, class: `f-tip ${cls}` });
}
const svg = (w: number, hh: number, title: string, body: string) =>
  `<svg viewBox="0 0 ${w} ${hh}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(title)}</title>${body}</svg>`;

export type Figure = { svg: string; table?: { head: string[]; rows: (string | number)[][] } };

/* ---------- Fig 2-1 리스트 객체의 메모리 배치 ---------- */
function layout(): Figure {
  let b = '';
  b += rect(10, 8, 150, 86, 'f-box');
  b += text(20, 26, 'PyListObject  (a)', 'b');
  b += text(20, 46, 'ob_size   = 5', 'm');
  b += text(20, 64, 'allocated = 8', 'm');
  b += text(20, 82, 'ob_item   = ●', 'm');
  b += text(176, 30, '리스트 객체: 길이·용량과', 's');
  b += text(176, 44, '배열의 시작 주소만 가진다', 's');
  const X0 = 20, Y = 128, W = 44;
  b += arrow(108, 78, X0 + 8, Y - 2);
  for (let i = 0; i < 8; i++) {
    b += rect(X0 + i * W, Y, W, 34, i < 5 ? 'f-cell' : 'f-cell empty', 0);
    b += text(X0 + i * W + W / 2, Y - 5, String(i), 's', 'middle');
    if (i < 5) b += el('circle', { cx: X0 + i * W + W / 2, cy: Y + 17, r: 4, class: 'f-tip' });
    else b += text(X0 + i * W + W / 2, Y + 21, '예비', 's', 'middle');
  }
  // 길이 / 용량 괄호
  const brace = (x1: number, x2: number, y: number, label: string, cls: string) =>
    el('path', { d: `M${x1} ${y} v6 H${x2} v-6`, class: 'f-arrow' }) + text((x1 + x2) / 2, y + 20, label, `b halo ${cls}`, 'middle');
  // 흩어진 int 객체
  const objX = [40, 150, 96, 250, 200], objY = [272, 286, 300, 276, 304];
  [10, 20, 30, 40, 50].forEach((v, i) => {
    b += rect(objX[i] - 18, objY[i] - 13, 36, 22, 'f-obj');
    b += text(objX[i], objY[i] + 3, String(v), 'm', 'middle');
    b += arrow(X0 + i * W + W / 2, Y + 21, objX[i], objY[i] - 14);
  });
  b += brace(X0 + 2, X0 + 5 * W - 2, Y + 40, '길이 5: 쓴 칸', 'acc');
  b += brace(X0 + 2, X0 + 8 * W - 2, Y + 66, '용량 8: 확보한 칸 (연속, 칸마다 8바이트)', '');
  b += text(300, 290, 'int 객체는', 's');
  b += text(300, 304, '메모리 여기저기에', 's');
  return { svg: svg(400, 320, 'a = [10, 20, 30, 40, 50]의 메모리 배치: 리스트 객체, 용량 8칸의 연속 배열(5칸 사용), 흩어진 정수 객체', b) };
}

/* ---------- Fig 2-2 꽉 찬 상태에서 append(5): 재할당 세 장면 ---------- */
function resize(): Figure {
  const steps = simulateDyn('double', 5).filter((s) => s.phase === 'append(5)');
  const [full, copy, done] = steps; // 새 배열 확보, 복사, 쓰기
  const W = 38, X = 92;
  const row = (y: number, cap: number, items: number[], hot: number[] = [], free = false) => {
    let r = '';
    for (let i = 0; i < cap; i++) {
      const cls = free ? 'f-cell free' : hot.includes(i) ? 'f-cell hot' : i < items.length ? 'f-cell' : 'f-cell empty';
      r += rect(X + i * W, y, W, 28, cls, 0);
      if (i < items.length && !free) r += text(X + i * W + W / 2, y + 19, String(items[i]), 'm b', 'middle');
    }
    return r;
  };
  let b = '';
  // 장면 1
  b += text(8, 26, '① 꽉 참', 'b'); b += text(8, 42, '4 / 4', 's');
  b += row(12, 4, full.state.items);
  b += text(X + 4 * W + 10, 31, 'append(5) → 넣을 칸이 없다', 'warn');
  // 장면 2
  b += text(8, 92, '② 새 8칸', 'b'); b += text(8, 108, '확보·복사', 's');
  b += row(78, 4, copy.state.items, [], false);
  b += row(136, 8, copy.state.newItems, copy.state.hl.neu ?? []);
  for (let i = 0; i < 4; i++) b += arrow(X + i * W + W / 2, 108, X + i * W + W / 2 + 2, 134, 'warn');
  b += text(X + 4 * W + 10, 98, '옛 배열', 's');
  b += text(X, 180, '새 배열 (8칸, 다른 주소)', 's');
  b += text(8, 158, '복사 4번', 'warn b');
  // 장면 3
  b += text(8, 222, '③ 해제·쓰기', 'b'); b += text(8, 238, '5 / 8', 's');
  b += row(208, 8, done.state.items, done.state.hl.old ?? []);
  b += text(X, 260, `이번 append 비용 = 복사 4 + 쓰기 1 = ${done.state.history.at(-1)}`, 'b');
  b += text(X, 278, '다음 3번(6, 7, 8)은 빈 칸에 쓰기만: 비용 1', 's');
  return { svg: svg(420, 288, '용량 4가 꽉 찬 리스트에 append(5)를 하면: 8칸 새 배열 확보, 원소 4개 복사, 옛 배열 해제 후 5를 씀', b) };
}

/* ---------- 차트 공통 ---------- */
type Series = { name: string; cls: 'acc' | 'err' | 'ok'; pts: [number, number][]; dash?: boolean; step?: boolean };
function lineChart(o: { w?: number; h?: number; xMax: number; yMax: number; xLabel: string; yLabel: string; series: Series[]; refs?: { pts: [number, number][]; label: string }[]; yTicks: number[]; xTicks: number[]; title: string; labelAt?: Record<string, [number, number]> }): string {
  const W = o.w ?? 400, H = o.h ?? 240, L = 44, R = 14, T = 28, B = 38;
  const sx = (x: number) => L + (x / o.xMax) * (W - L - R), sy = (y: number) => H - B - (y / o.yMax) * (H - T - B);
  let b = '';
  for (const t of o.yTicks) b += el('line', { x1: L, x2: W - R, y1: sy(t), y2: sy(t), class: 'f-grid' }) + text(L - 6, sy(t) + 4, t.toLocaleString(), 's', 'end');
  for (const t of o.xTicks) b += text(sx(t), H - B + 15, String(t), 's', 'middle');
  b += el('line', { x1: L, x2: W - R, y1: sy(0), y2: sy(0), class: 'f-axis' });
  b += text((L + W - R) / 2, H - 4, o.xLabel, 's', 'middle');
  b += text(4, 12, o.yLabel, 's');
  const path = (pts: [number, number][], step?: boolean) => pts.map(([x, y], i) => {
    if (i === 0) return `M${sx(x)} ${sy(y)}`;
    return step ? `H${sx(x)} V${sy(y)}` : `L${sx(x)} ${sy(y)}`;
  }).join(' ');
  for (const r of o.refs ?? []) {
    b += el('path', { d: path(r.pts), class: 'f-line ref' });
    const [lx, ly] = r.pts.at(-1)!; b += text(sx(lx) - 2, sy(ly) - 6, r.label, 's', 'end');
  }
  for (const s of o.series) {
    b += el('path', { d: path(s.pts, s.step), class: `f-line ${s.cls}`, 'stroke-dasharray': s.dash ? '6 3' : undefined }, el('title', {}, esc(s.name)));
    const [lx, ly] = o.labelAt?.[s.name] ?? s.pts.at(-1)!;
    b += text(sx(lx) - 4, sy(ly) - 7, s.name, `b halo ${s.cls}`, 'end');
  }
  return svg(W, H, o.title, b);
}

/* ---------- Fig 2-3 append별 비용과 누적 비용 (2배 정책, n=32) ---------- */
function cost(): Figure {
  const n = 32, costs = appendCosts('double', n);
  const W = 400, H = 150, L = 44, R = 14, T = 16, B = 30, max = 17;
  const bw = (W - L - R) / n;
  const sy = (y: number) => H - B - (y / max) * (H - T - B);
  let a = text(4, 12, '(가) append 한 번의 비용', 'b');
  for (const t of [0, 8, 16]) a += el('line', { x1: L, x2: W - R, y1: sy(t), y2: sy(t), class: 'f-grid' }) + text(L - 6, sy(t) + 4, String(t), 's', 'end');
  costs.forEach((c, i) => {
    const v = 1 + c.copy;
    a += el('rect', { x: L + i * bw + 1, y: sy(v), width: bw - 2, height: sy(0) - sy(v), rx: 2, class: `f-bar${c.copy ? ' big' : ''}` }, el('title', {}, `${c.i}번째 append: 비용 ${v}`));
    if (c.copy >= 4) a += text(L + i * bw + bw / 2, sy(v) - 4, String(v), 's', 'middle');
  });
  for (const t of [1, 8, 16, 24, 32]) a += text(L + (t - 0.5) * bw, H - B + 14, String(t), 's', 'middle');
  a += text((L + W - R) / 2, H - 2, 'i번째 append', 's', 'middle');
  const top = svg(W, H, 'append 32번의 연산별 비용: 대부분 1이고, 2·3·5·9·17번째에서 2·3·5·9·17로 튐', a);
  let total = 0; const cum: [number, number][] = [[0, 0]];
  costs.forEach((c) => { total += 1 + c.copy; cum.push([c.i, total]); });
  const bottom = lineChart({ xMax: n, yMax: 100, xLabel: 'append 횟수 n', yLabel: '(나) 누적 비용', yTicks: [0, 25, 50, 75, 100], xTicks: [0, 8, 16, 24, 32],
    series: [{ name: '실제 누적 비용', cls: 'acc', pts: cum, step: true }], refs: [{ pts: [[0, 0], [n, 3 * n]], label: '3n' }, { pts: [[0, 0], [n, n]], label: 'n' }],
    labelAt: { '실제 누적 비용': [31, 36] },
    title: '누적 비용은 계단 모양으로 늘지만 항상 3n 아래에 있음', h: 210 });
  return { svg: top + bottom, table: { head: ['i', '비용', '누적'], rows: costs.map((c, k) => [c.i, 1 + c.copy, cum[k + 1][1]]) } };
}

/* ---------- Fig 2-4 늘리는 방식별 누적 복사 ---------- */
function policies(): Figure {
  const n = 64, pol: [Growth, string, Series['cls'], boolean][] = [['plus1', '1칸씩', 'err', false], ['cpython', 'CPython', 'ok', true], ['double', '2배', 'acc', false]];
  const series: Series[] = pol.map(([g, name, cls, dash]) => {
    const pts: [number, number][] = [[0, 0]]; let s = 0;
    appendCosts(g, n).forEach((c) => { s += c.copy; pts.push([c.i, s]); });
    return { name: `${name} (${s.toLocaleString()})`, cls, pts, dash, step: g !== 'plus1' };
  });
  const svgStr = lineChart({ xMax: n, yMax: 2100, xLabel: 'append 횟수 n', yLabel: '누적 복사 횟수', yTicks: [0, 500, 1000, 1500, 2000], xTicks: [0, 16, 32, 48, 64], series,
    labelAt: { [series[1].name]: [64, 330], [series[2].name]: [64, 170] },
    title: `n=64까지 누적 복사: ${series.map((x) => x.name).join(', ')}` });
  const rows = [8, 16, 32, 64].map((k) => [k, totalCopies('plus1', k), totalCopies('cpython', k), totalCopies('double', k)]);
  return { svg: svgStr, table: { head: ['n', '1칸씩', 'CPython', '2배'], rows } };
}

/* ---------- Fig 2-5 실제 측정한 CPython 3.13 용량 ---------- */
// python3.13: sys.getsizeof로 잰 (append 후 길이, 새 용량). (getsizeof - 56) / 8
const MEASURED: [number, number][] = [[1, 4], [5, 8], [9, 16], [17, 24], [25, 32], [33, 40], [41, 52], [53, 64], [65, 76], [77, 92]];
function measured(): Figure {
  // 모델과 측정이 다르면 빌드를 멈춘다
  const model = appendCosts('cpython', 80).filter((c) => c.copy > 0 || c.i === 1).map((c) => [c.i, c.capAfter]);
  MEASURED.forEach(([len, cap], k) => { if (model[k]?.[0] !== len || model[k]?.[1] !== cap) throw new Error(`CPython 모델 불일치: ${model[k]} vs ${len},${cap}`); });
  const pts: [number, number][] = [[0, 0]];
  let cap = 0;
  for (let len = 1; len <= 80; len++) { if (len > cap) cap = grow('cpython', cap, len); pts.push([len, cap]); }
  return {
    svg: lineChart({ xMax: 80, yMax: 92, xLabel: '리스트 길이 (append 횟수)', yLabel: '용량 (칸)', yTicks: [0, 20, 40, 60, 80], xTicks: [0, 20, 40, 60, 80],
      series: [{ name: '용량 (실측)', cls: 'acc', pts, step: true }], refs: [{ pts: [[0, 0], [80, 80]], label: '용량 = 길이' }],
      labelAt: { '용량 (실측)': [38, 56] },
      title: 'Python 3.13에서 측정한 리스트 용량: 4, 8, 16, 24, 32, 40, 52, 64, 76, 92로 계단식 증가' }),
    table: { head: ['재할당 시점 길이', '새 용량', '늘어난 비율'], rows: MEASURED.map(([l, c], k) => [l, c, k ? (c / MEASURED[k - 1][1]).toFixed(3) : '-']) },
  };
}

/* ---------- Fig 2-6 2차원 리스트의 함정 ---------- */
function alias(): Figure {
  let b = '';
  const outer = (y: number) => { let r = ''; for (let i = 0; i < 3; i++) { r += rect(24, y + i * 30, 44, 30, 'f-cell', 0); r += text(46, y + i * 30 + 19, `[${i}]`, 's', 'middle'); } return r; };
  const rowObj = (x: number, y: number, vals: number[], hot: number) => {
    let r = ''; vals.forEach((v, i) => { r += rect(x + i * 34, y, 34, 26, i === hot ? 'f-cell hot' : 'f-cell', 0); r += text(x + i * 34 + 17, y + 18, String(v), 'm b', 'middle'); }); return r;
  };
  b += text(8, 16, 'grid = [[0] * 3] * 3', 'm b err');
  b += text(8, 32, 'grid[0][1] = 7', 'm s');
  b += outer(44);
  b += rowObj(210, 76, [0, 7, 0], 1);
  for (let i = 0; i < 3; i++) b += arrow(66, 59 + i * 30, 208, 89, 'err');
  b += text(210, 120, '행 객체가 하나뿐', 's');
  b += text(8, 156, 'print(grid) → [[0, 7, 0], [0, 7, 0], [0, 7, 0]]', 'm s err');
  const y2 = 192;
  b += text(8, y2, 'grid = [[0] * 3 for _ in range(3)]', 'm b ok');
  b += text(8, y2 + 16, 'grid[0][1] = 7', 'm s');
  b += outer(y2 + 28);
  [[0, 7, 0], [0, 0, 0], [0, 0, 0]].forEach((vals, i) => { b += rowObj(210, y2 + 26 + i * 34, vals, i === 0 ? 1 : -1); b += arrow(66, y2 + 43 + i * 30, 208, y2 + 39 + i * 34); });
  b += text(8, y2 + 140, 'print(grid) → [[0, 7, 0], [0, 0, 0], [0, 0, 0]]', 'm s ok');
  return { svg: svg(420, 342, '[[0]*3]*3은 같은 행 객체를 세 번 가리키고, 리스트 컴프리헨션은 행 객체 세 개를 따로 만든다', b) };
}

export const DS_FIGURES: Record<string, () => Figure> = { layout, resize, cost, policies, measured, alias };
