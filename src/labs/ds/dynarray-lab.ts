/** 2강 실습 1: append와 재할당 — 용량, 복사, 연산별 비용 (교육용 시뮬레이션) */
import { mountStepLab, h, type Step } from '../engine/step-lab';
import { dynCode, simulateDyn, totalCost, simulateCoins, firstNegative, type DynState, type Growth, type CoinState } from './dynarray-model';

function arrayRow(label: string, cap: number, items: number[], hl: number[] = [], dim = false) {
  const row = h('div', { class: 'ds-cells', 'aria-label': `${label}: 용량 ${cap}, 길이 ${items.length}` });
  if (cap === 0) row.append(h('span', { class: 'sv-empty', text: '칸 없음 (용량 0)' }));
  for (let i = 0; i < cap; i++) {
    const has = i < items.length;
    row.append(h('div', { class: 'ds-cell', 'data-st': hl.includes(i) ? 'moved' : has ? 'idle' : 'empty' },
      h('span', { class: 'ds-idx', text: String(i) }), h('span', { class: 'ds-val', text: has ? String(items[i]) : '' })));
  }
  return h('div', { class: 'ds-arr', 'data-dim': String(dim) }, h('div', { class: 'small muted', text: label }), row);
}

function costBars(history: number[]) {
  const max = Math.max(4, ...history);
  const wrap = h('div', { class: 'ds-costbars', role: 'img', 'aria-label': `append별 비용: ${history.join(', ') || '아직 없음'}` });
  history.forEach((c, i) => wrap.append(h('i', { 'data-big': String(c > 1), style: `height:${(c / max) * 100}%`, title: `${i + 1}번째 append: 비용 ${c}` })));
  return wrap;
}

export function mountDynArrayLab(root: HTMLElement) {
  let n = 12;
  mountStepLab<DynState>(root, {
    title: 'append 뒤에서 일어나는 재할당',
    mode: 'simulation',
    modeNote: 'CPython 리스트가 꽉 찼을 때 더 큰 배열을 받아 참조를 옮기는 과정을 재현합니다. CPython 정책의 용량 값은 Python 3.13에서 sys.getsizeof로 실제 측정한 값과 같습니다. (실제로는 realloc이 제자리에서 늘려 복사를 피하는 경우도 있습니다.)',
    variants: [
      { id: 'double', label: '2배로 늘리기', note: '교과서의 기본 정책: 꽉 차면 용량을 2배로. 복사는 가끔, 크게 일어난다.' },
      { id: 'plus1', label: '1칸씩 늘리기', buggy: true, note: '흔한 착각: "필요한 만큼만 늘리면 메모리를 아낀다." 매번 꽉 차서 매번 전부 복사한다.' },
      { id: 'cpython', label: 'CPython 실제 규칙', note: 'Python 3.13의 규칙: 새 용량 = (n + n÷8 + 6)을 4의 배수로 내림. 약 1.125배라 2배보다 자주 늘리지만 여전히 비율로 늘린다.' },
    ],
    controls(host, change) {
      const out = h('output', { for: 'da-n', text: String(n) });
      const range = h('input', { type: 'range', id: 'da-n', min: '4', max: '20', value: String(n) }) as HTMLInputElement;
      range.addEventListener('input', () => { out.textContent = range.value; });
      range.addEventListener('change', () => { n = Number(range.value); change(); });
      host.append(h('div', { class: 'sl-field' }, h('label', { for: 'da-n' }, 'append 횟수 n: ', out), range));
    },
    codeBlocks: (v) => [{ id: 'main', title: 'append.py', code: dynCode(v as Growth, n).join('\n') }],
    build: (v) => simulateDyn(v as Growth, n),
    renderState(host, step: Step<DynState>) {
      const s = step.state;
      const box = h('div', { class: 'sv-box' }, h('div', { class: 'sv-label' }, h('span', { text: '내부 배열 ob_item' }), h('span', { text: `길이 ${s.items.length} / 용량 ${s.cap}` })));
      box.append(arrayRow(s.newCap !== null ? '옛 배열' : '현재 배열', s.cap, s.items, s.hl.old ?? [], s.newCap !== null && s.newItems.length > 0));
      if (s.newCap !== null) box.append(arrayRow('새 배열', s.newCap, s.newItems, s.hl.neu ?? []));
      box.append(h('div', { class: 'ds-legend small muted' }, h('span', {}, h('i', { 'data-st': 'moved' }), '방금 쓰거나 복사한 칸'), h('span', {}, h('i', { 'data-st': 'empty' }), '확보했지만 비어 있는 칸')));
      const total = s.writes + s.copies;
      const cost = h('div', { class: 'sv-box' },
        h('div', { class: 'sv-label' }, h('span', { text: 'append별 비용' }), h('span', { text: `쓰기 ${s.writes} + 복사 ${s.copies} = ${total}` })),
        costBars(s.history),
        h('p', { class: 'small muted', style: 'margin:6px 0 0', text: s.writes ? `지금까지 평균 ${(total / s.writes).toFixed(2)} / append` : '막대 하나가 append 한 번입니다. 높은 막대가 재할당입니다.' }));
      host.append(box, cost);
    },
    predict: (v) => ({
      prompt: `n=${n}. 처음 빈 리스트(용량 0)에서 시작해 append를 ${n}번 하면 총비용(쓰기 + 복사)은?`,
      kind: 'number',
      answer: String(totalCost(v as Growth, n)),
      explain: (_g, ok) => (ok ? '정확합니다. ' : '') + (v === 'plus1'
        ? `쓰기 ${n} + 복사 0+1+…+${n - 1} = ${n} + ${(n * (n - 1)) / 2}. n²에 비례합니다.`
        : v === 'double' ? `쓰기 ${n} + 복사 1+2+4+… (n보다 작은 2의 거듭제곱의 합 < 2n). 총합 < 3n입니다.`
        : `쓰기 ${n} + 재할당 때마다 그때 길이만큼 복사. 용량이 4, 8, 16, 24…로 비율 있게 커져서 복사 합이 n의 상수배입니다.`),
    }),
  });
}

export function mountCoinLab(root: HTMLElement) {
  let n = 16;
  {
    mountStepLab<CoinState>(root, {
      title: '동전으로 증명하기: 회계 방법',
      mode: 'simulation',
      modeNote: '상환 분석의 회계 방법(accounting method)을 재현합니다. 용량은 2배로 늘린다고 가정합니다.',
      variants: [
        { id: '3', label: '요금 3개 (정답)', note: '원소 하나가 자기 쓰기 1, 나중에 자기 복사 1, 이미 있던 원소 하나의 복사 1을 미리 낸다.' },
        { id: '2', label: '요금 2개', buggy: true, note: '흔한 착각: "쓰기 1 + 자기 복사 1이면 충분하다." 재할당 직후에 옛 원소들의 복사비를 낼 사람이 없다.' },
      ],
      controls(host, change) {
        const out = h('output', { for: 'cn-n', text: String(n) });
        const range = h('input', { type: 'range', id: 'cn-n', min: '4', max: '32', value: String(n) }) as HTMLInputElement;
        range.addEventListener('input', () => { out.textContent = range.value; });
        range.addEventListener('change', () => { n = Number(range.value); change(); });
        host.append(h('div', { class: 'sl-field' }, h('label', { for: 'cn-n' }, 'append 횟수 n: ', out), range));
      },
      codeBlocks: () => [{ id: 'main', title: 'append.py', code: ['a = []', `for x in range(1, ${n + 1}):`, '    a.append(x)', 'print(len(a))'].join('\n') }],
      build: (v) => simulateCoins(Number(v), n),
      renderState(host, step: Step<CoinState>) {
        const s = step.state;
        const coins = h('div', { class: 'ds-coins', 'aria-label': `은행 잔고 ${s.bank}` });
        for (let i = 0; i < Math.min(Math.abs(s.bank), 40); i++) coins.append(h('i', { 'data-neg': String(s.bank < 0) }));
        const max = Math.max(4, ...s.history.map((b: number) => Math.abs(b)));
        const tl = h('div', { class: 'ds-bank', role: 'img', 'aria-label': `append별 잔고: ${s.history.join(', ')}` });
        s.history.forEach((b: number, i: number) => tl.append(h('div', { class: 'ds-bank-col', title: `${i + 1}번째 후 잔고 ${b}` },
          h('i', { class: 'pos', style: `height:${(Math.max(b, 0) / max) * 50}%` }), h('i', { class: 'neg', style: `height:${(Math.max(-b, 0) / max) * 50}%` }))));
        host.append(
          h('div', { class: 'sv-box' },
            h('div', { class: 'sv-label' }, h('span', { text: '은행' }), h('span', { text: `길이 ${s.size} / 용량 ${s.cap}` })),
            h('div', { class: 'ds-counter' }, h('span', { class: 'sv-big', text: String(s.bank) }), s.lastCharge ? h('span', { class: 'ds-plus', text: `+${s.lastCharge} −${s.lastSpend}` }) : null),
            coins),
          h('div', { class: 'sv-box' },
            h('div', { class: 'sv-label' }, h('span', { text: '잔고의 변화 (가운데 선 = 0)' }), h('span', { text: `최저 ${s.minBank}` })),
            tl));
      },
      predict: (v) => ({
        prompt: `n=${n}, 요금 ${v}개. 잔고가 처음으로 음수가 되는 것은 몇 번째 append일까요? (끝까지 음수가 안 되면 0)`,
        kind: 'number',
        answer: String(firstNegative(Number(v), n)),
        explain: (_g, ok) => (ok ? '정확합니다. ' : '') + (v === '3'
          ? '요금 3이면 재할당 직후 잔고가 항상 3으로 돌아옵니다. 다음 재할당까지 새 원소마다 2개씩 모아, 옛 원소 수만큼의 복사비를 냅니다.'
          : n < 5 ? `n=${n}에서는 아직 큰 복사가 없어 음수가 되지 않습니다. n을 5 이상으로 늘려 다시 해 보세요.`
          : '5번째 append에서 4개를 복사해야 하는데, 직전까지 1개만 모였습니다. 요금 2는 옛 원소의 복사비를 감당하지 못합니다.'),
      }),
    });
  }
}
