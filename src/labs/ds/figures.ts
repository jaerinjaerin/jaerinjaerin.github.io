/**
 * 자료구조 본문 그림 (빌드 시 SVG 문자열 생성). 숫자는 실습과 같은 모델 함수에서 나온다.
 * 색은 사이트 토큰(CSS 변수)만 쓰고, 계열은 직접 라벨 + 선 모양으로도 구분한다.
 */
import { appendCosts, grow, simulateDyn, totalCopies, type Growth } from './dynarray-model';
import { makeNge, ngeComparisons, simulateNge, traceBracket } from './stack-model';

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


/* ================= 3강: 스택 ================= */

/** SVG 세로 스택: 바닥(y0)에서 위로 쌓는다 */
function tower(x: number, y0: number, items: string[], o: { w?: number; hh?: number; hotTop?: string } = {}) {
  const w = o.w ?? 40, hh = o.hh ?? 22;
  let r = el('line', { x1: x - 4, x2: x + w + 4, y1: y0 + 2, y2: y0 + 2, class: 'f-axis', 'stroke-width': 2.5 });
  items.forEach((t, i) => {
    const y = y0 - (i + 1) * (hh + 2);
    const top = i === items.length - 1;
    r += rect(x, y, w, hh, top && o.hotTop ? `f-cell ${o.hotTop}` : 'f-cell', 2);
    r += text(x + w / 2, y + hh / 2 + 4, t, 'm b', 'middle');
  });
  return r;
}

/* Fig 3-1 리스트로 만든 스택: 끝에서만 넣고 뺀다 */
function stackEnds(): Figure {
  let b = '';
  const X = 36, Y = 40, W = 44;
  const vals = ['10', '20', '30', '40'];
  b += text(8, 18, 'stack = [10, 20, 30, 40]', 'm b');
  vals.forEach((v, i) => { b += rect(X + i * W, Y, W, 32, 'f-cell', 0); b += text(X + i * W + W / 2, Y + 21, v, 'm b', 'middle'); b += text(X + i * W + W / 2, Y - 4, String(i), 's', 'middle'); });
  b += rect(X + 4 * W, Y, W, 32, 'f-cell empty', 0);
  b += text(X + 4 * W + W / 2, Y + 20, '예비', 's', 'middle');
  // 끝(top) 쪽
  b += arrow(X + 4 * W + 70, Y - 6, X + 4 * W + 22, Y + 10, 'ok');
  b += text(X + 4 * W + 72, Y - 8, 'append(x)', 'm s ok');
  b += arrow(X + 3 * W + 30, Y + 44, X + 4 * W + 70, Y + 64, 'ok');
  b += text(X + 4 * W + 74, Y + 70, 'pop()', 'm s ok');
  b += text(X + 3 * W + W / 2, Y + 96, 'top = 맨 끝: 다른 칸을 안 건드림, O(1)', 'b ok', 'middle');
  // 앞쪽
  b += text(X, Y + 128, '앞을 top으로 쓰면: insert(0, x), pop(0)', 'm s err');
  const Y2 = Y + 140;
  vals.forEach((v, i) => { b += rect(X + i * W, Y2, W, 32, 'f-cell hot', 0); b += text(X + i * W + W / 2, Y2 + 21, v, 'm b', 'middle'); });
  for (let i = 0; i < 4; i++) b += arrow(X + i * W + 14, Y2 + 44, X + i * W + W + 10, Y2 + 44, 'warn');
  b += text(X, Y2 + 70, '넣고 뺄 때마다 모든 칸을 한 칸씩 밀거나 당김, O(n)', 'b err');
  return { svg: svg(400, 270, '리스트를 스택으로 쓸 때 끝을 top으로 하면 append와 pop이 O(1), 앞을 top으로 하면 모든 칸이 움직여 O(n)', b) };
}

/* Fig 3-2 호출 스택: factorial(3) */
function callStack(): Figure {
  // 순수 계산: 호출/반환 순서를 시뮬레이션
  const frames: string[][] = []; const notes: [string, string][] = []; const isCall: boolean[] = [];
  const st: string[] = [];
  const call = (k: number): number => {
    st.push(`f(${k})`); frames.push([...st]); notes.push([`f(${k})`, '호출']); isCall.push(true);
    const r = k === 0 ? 1 : k * call(k - 1);
    st.pop(); frames.push([...st]); notes.push([`f(${k})`, `→ ${r}`]); isCall.push(false);
    return r;
  };
  call(3);
  let b = '';
  const colW = 52;
  frames.forEach((fr, t) => {
    const x = 8 + t * colW;
    b += tower(x, 176, fr, { w: 44, hh: 24, hotTop: isCall[t] ? 'hot' : undefined });
    b += text(x + 22, 196, notes[t][0], 'm s', 'middle');
    b += text(x + 22, 210, notes[t][1], isCall[t] ? 's' : 's ok', 'middle');
  });
  b += text(8, 16, '시간 →', 's');
  b += text(8, 32, '아래 = main에서 처음 부른 함수, 위 = 지금 실행 중인 함수', 's');
  return { svg: svg(8 + frames.length * colW, 218, 'factorial(3)의 호출 스택: f(3), f(2), f(1), f(0)이 차례로 쌓였다가 1, 1, 2, 6을 반환하며 위에서부터 사라진다', b) };
}

/* Fig 3-3 "([)]" — 스택과 카운터의 기록 비교 */
function bracketTrace(): Figure {
  const s = '([)]';
  const A = traceBracket('stack', s), B = traceBracket('counter', s);
  let b = '';
  const colW = 76, X = 96;
  b += text(8, 16, `입력 "${s}"를 한 글자씩`, 'b');
  [...s].forEach((c, i) => { b += text(X + i * colW + 22, 38, `'${c}'`, 'm b', 'middle'); });
  b += text(8, 120, '스택', 'b'); b += text(8, 136, '종류+순서', 's');
  A.frames.forEach((f, i) => {
    b += tower(X + i * colW, 150, f.stack, { w: 44, hotTop: f.mark === 'bad' ? 'hot' : undefined });
    if (f.mark === 'bad') { b += text(X + i * colW + 22, 66, `'${f.stack.at(-1)}' ≠ 짝`, 's err', 'middle'); b += text(X + i * colW + 22, 168, 'False', 'b err', 'middle'); }
  });
  if (A.frames.length < s.length) for (let i = A.frames.length; i < s.length; i++) b += text(X + i * colW + 22, 120, '(검사 끝)', 's', 'middle');
  b += text(8, 208, '카운터', 'b'); b += text(8, 224, '개수만', 's');
  B.frames.forEach((f, i) => { b += rect(X + i * colW, 196, 44, 30, 'f-cell', 2); b += text(X + i * colW + 22, 216, String(f.count), 'm b', 'middle'); });
  b += text(X + 3 * colW + 22, 246, 'True (오답)', 'b err', 'middle');
  b += text(X, 246, '0이 되었으니 통과?', 's');
  return { svg: svg(400, 256, '"([)]"를 검사할 때 스택은 세 번째 글자에서 짝이 다름을 발견해 False를 내지만, 카운터는 1,2,1,0으로 끝나 True라고 잘못 답한다', b) };
}

/* Fig 3-4 단조 스택의 변화 (오큰수) */
function monoTrace(): Figure {
  const a = makeNge('mix', 8);
  const steps = simulateNge('stack', a);
  const after = steps.filter((x) => x.title.startsWith('위치'));        // push 직후
  const pops = steps.filter((x) => x.line === 6 && x.phase.startsWith('i ='));
  let b = '';
  const colW = 48, X = 10;
  b += text(8, 16, `a = [${a.join(', ')}]`, 'm b');
  after.forEach((stp, i) => {
    const x = X + i * colW;
    b += text(x + 20, 38, `i=${i}`, 's', 'middle');
    b += text(x + 20, 54, String(a[i]), 'm b acc', 'middle');
    const popped = pops[i].state.popped;
    if (popped.length) b += text(x + 20, 70, `pop ${popped.map((k) => a[k]).join(',')}`, 's ok', 'middle');
    b += tower(x, 168, stp.state.stack.map((k) => String(a[k])), { w: 40, hh: 22, hotTop: 'hot' });
  });
  const res = steps.at(-1)!.state.res;
  b += text(8, 192, `답: ${res.join(' ')}`, 'm b ok');
  b += text(8, 208, '스택 안은 항상 위로 갈수록 작거나 같다 (단조 감소)', 's');
  return { svg: svg(400, 216, `오큰수 단조 스택: 각 i에서 push 직후의 스택. 더 큰 수가 오면 작은 수들이 pop되며 답이 정해진다. 답 ${res.join(' ')}`, b) };
}

/* Fig 3-5 비교 횟수: 이중 반복 vs 단조 스택 (내림차순 = 최악) */
function ngeCost(): Figure {
  const N = 40;
  const brute: [number, number][] = [[0, 0]], mono: [number, number][] = [[0, 0]];
  for (let n = 1; n <= N; n++) { brute.push([n, ngeComparisons('brute', makeNge('desc', n))]); mono.push([n, ngeComparisons('stack', makeNge('desc', n))]); }
  const svgStr = lineChart({ xMax: N, yMax: 800, xLabel: '원소 수 n (내림차순 입력)', yLabel: '비교 횟수', yTicks: [0, 200, 400, 600, 800], xTicks: [0, 10, 20, 30, 40],
    series: [{ name: `이중 반복 (${brute.at(-1)![1]})`, cls: 'err', pts: brute }, { name: `단조 스택 (${mono.at(-1)![1]})`, cls: 'acc', pts: mono, dash: true }],
    labelAt: { [`단조 스택 (${mono.at(-1)![1]})`]: [40, 90] },
    title: `내림차순 입력에서 비교 횟수: n=40일 때 이중 반복 ${brute.at(-1)![1]}회, 단조 스택 ${mono.at(-1)![1]}회` });
  return { svg: svgStr, table: { head: ['n', '이중 반복', '단조 스택'], rows: [5, 10, 20, 40].map((n) => [n, brute[n][1], mono[n][1]]) } };
}

/* Fig 3-6 push·pop 장부: 원소마다 push 1번, pop 최대 1번 */
function pushPop(): Figure {
  const a = makeNge('mix', 8);
  const steps = simulateNge('stack', a);
  const popAt: number[] = a.map(() => -1);
  steps.forEach((s) => { if (s.line === 6 && s.phase.startsWith('i =')) s.state.popped.forEach((k) => { popAt[k] = s.state.i; }); });
  const L = 70, R = 16, T = 30, rowH = 26, W = 400, n = a.length;
  const sx = (t: number) => L + (t / n) * (W - L - R);
  let b = '';
  b += text(8, 16, '원소마다 스택에 머문 기간 (push → pop)', 'b');
  for (let t = 0; t <= n; t++) b += el('line', { x1: sx(t), x2: sx(t), y1: T, y2: T + n * rowH, class: 'f-grid' });
  a.forEach((v, k) => {
    const y = T + k * rowH;
    b += text(L - 8, y + 17, `a[${k}]=${v}`, 'm s', 'end');
    const end = popAt[k] === -1 ? n : popAt[k];
    b += el('rect', { x: sx(k) + 2, y: y + 6, width: Math.max(4, sx(end) - sx(k) - 4), height: rowH - 12, rx: 3, class: popAt[k] === -1 ? 'f-cell empty' : 'f-bar' }, el('title', {}, popAt[k] === -1 ? `a[${k}] push(i=${k}), 끝까지 남음 → 답 −1` : `a[${k}] push(i=${k}), pop(i=${popAt[k]}) → 답 ${a[popAt[k]]}`));
    b += el('circle', { cx: sx(k) + 2, cy: y + rowH / 2, r: 4, class: 'f-dot acc' });
    if (popAt[k] !== -1) { b += el('circle', { cx: sx(end) - 2, cy: y + rowH / 2, r: 4, class: 'f-dot ok' }); b += text(sx(end) + 6, y + 17, String(a[popAt[k]]), 'm s ok'); }
    else b += text(sx(n) - 4, y + 17, '−1', 'm s', 'end');
  });
  for (let t = 0; t < n; t++) b += text(sx(t) + (sx(1) - sx(0)) / 2, T + n * rowH + 14, `i=${t}`, 's', 'middle');
  b += text(8, T + n * rowH + 34, '● 왼쪽 점 = push, 오른쪽 점 = pop(옆 숫자가 답). 막대는 원소당 1개뿐.', 's');
  return { svg: svg(W, T + n * rowH + 42, '원소 8개 각각이 한 번 push되고 많아야 한 번 pop된다. 막대 끝의 숫자가 그 원소의 오큰수', b) };
}

export const DS_FIGURES: Record<string, () => Figure> = { layout, resize, cost, policies, measured, alias, stackEnds, callStack, bracketTrace, monoTrace, ngeCost, pushPop };
