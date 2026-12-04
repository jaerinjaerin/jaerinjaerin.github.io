/** 실습 2: pop(0)은 왜 느린가 — 꺼낼 때 칸들이 움직이는 모습 (교육용 시뮬레이션) */
import { mountStepLab, h, type Step } from '../engine/step-lab';
import { BLOCK, popCode, simulatePop, totalMoves, type PopState, type PopVariant } from './pop-model';

function slotsBox(st: PopState, v: PopVariant) {
  const label = v === 'deque' ? `deque 블록 (${BLOCK}칸씩, 실제 CPython은 64칸)` : '리스트 내부 배열 ob_item';
  const box = h('div', { class: 'sv-box' }, h('div', { class: 'sv-label' }, h('span', { text: label }), h('span', { text: v === 'deque' ? `left = ${st.left}` : `길이 ${st.slots.length}` })));
  if (v === 'deque') {
    for (let b = 0; b * BLOCK < st.slots.length; b++) {
      const part = st.slots.slice(b * BLOCK, (b + 1) * BLOCK);
      const gone = part.every((x) => x === null) && !Object.keys(st.marks).some((k) => Math.floor(Number(k) / BLOCK) === b);
      const row = h('div', { class: 'ds-cells ds-block', 'data-gone': String(gone), 'aria-label': `블록 ${b}${gone ? ' (해제됨)' : ''}` });
      part.forEach((x, j) => {
        const i = b * BLOCK + j;
        row.append(h('div', { class: 'ds-cell', 'data-st': st.marks[i] ?? (x === null ? 'empty' : i === st.left ? 'front' : 'idle') },
          h('span', { class: 'ds-idx', text: String(j) }), h('span', { class: 'ds-val', text: x === null ? '' : String(x) })));
      });
      box.append(h('div', { class: 'ds-block-wrap' }, h('span', { class: 'small muted', text: gone ? `블록 ${b} 해제` : `블록 ${b}` }), row));
    }
  } else {
    const row = h('div', { class: 'ds-cells' });
    if (st.slots.length === 0) row.append(h('span', { class: 'sv-empty', text: '빈 리스트' }));
    st.slots.forEach((x, i) => row.append(h('div', { class: 'ds-cell', 'data-st': st.marks[i] ?? 'idle' },
      h('span', { class: 'ds-idx', text: String(i) }), h('span', { class: 'ds-val', text: String(x) }))));
    box.append(row, h('p', { class: 'small muted', style: 'margin:6px 0 0', text: '각 칸에는 정수 객체를 가리키는 참조(64비트 기준 8바이트 주소)가 들어 있습니다.' }));
  }
  box.append(h('div', { class: 'ds-legend small muted' },
    h('span', {}, h('i', { 'data-st': 'out' }), '꺼낸 칸'),
    v === 'pop0' ? h('span', {}, h('i', { 'data-st': 'moved' }), '한 칸 앞으로 옮긴 칸') : null,
    v === 'deque' ? h('span', {}, h('i', { 'data-st': 'front' }), '맨 앞(left)') : null));
  return box;
}

function movesBox(st: PopState) {
  return h('div', { class: 'sv-box' },
    h('div', { class: 'sv-label' }, h('span', { text: '포인터 이동 횟수' })),
    h('div', { class: 'ds-counter' }, h('span', { class: 'sv-big', text: String(st.moves) }), st.thisMoves ? h('span', { class: 'ds-plus', text: `+${st.thisMoves}` }) : null));
}

export function mountPopFrontLab(root: HTMLElement) {
  let n = 6;
  mountStepLab<PopState>(root, {
    title: '앞에서 꺼낼 때 메모리에서 일어나는 일',
    mode: 'simulation',
    modeNote: 'CPython의 리스트(연속 배열)와 deque(블록 연결)가 원소를 꺼낼 때 하는 일을 재현합니다. 출력 순서와 실행 시간의 증가 모양은 Python 3.13에서 실제로 측정해 확인했습니다.',
    variants: [
      { id: 'pop0', label: 'list.pop(0)', buggy: true, note: '흔한 실수: 리스트를 큐로 쓰면서 앞에서 꺼낸다. 꺼낼 때마다 남은 원소가 전부 움직인다.' },
      { id: 'popend', label: 'list.pop()', note: '빠르지만 함정: 이동은 없지만 순서가 거꾸로 나온다. 큐가 아니라 스택이다.' },
      { id: 'deque', label: 'deque.popleft() (정답)', note: '올바른 방식: 양쪽 끝에서 넣고 빼는 것이 O(1)인 deque를 쓴다.' },
    ],
    controls(host, change) {
      const out = h('output', { for: 'pf-n', text: String(n) });
      const range = h('input', { type: 'range', id: 'pf-n', min: '3', max: '10', value: String(n) }) as HTMLInputElement;
      range.addEventListener('input', () => { out.textContent = range.value; });
      range.addEventListener('change', () => { n = Number(range.value); change(); });
      host.append(h('div', { class: 'sl-field' }, h('label', { for: 'pf-n' }, '원소 수 n: ', out), range));
    },
    codeBlocks: (v) => [{ id: 'main', title: 'queue.py', code: popCode(v as PopVariant, n).join('\n') }],
    build: (v) => simulatePop(v as PopVariant, n),
    renderState(host, step: Step<PopState>, { variant }) {
      host.append(slotsBox(step.state, variant as PopVariant), movesBox(step.state));
      host.append(h('div', {}, h('div', { class: 'small muted', text: '출력' }), h('div', { class: 'sv-log', text: step.state.out.join(' ') || ' ' })));
    },
    predict: (v) => ({
      prompt: `n=${n}. 원소를 모두 꺼낼 때까지 참조를 옆 칸으로 옮기는 횟수는 총 몇 번?`,
      kind: 'number',
      answer: String(totalMoves(v as PopVariant, n)),
      explain: (_g, ok) => v === 'pop0'
        ? `${ok ? '정확합니다. ' : ''}처음엔 ${n - 1}개, 다음엔 ${n - 2}개 … 마지막엔 0개를 옮겨 합이 n(n-1)/2 = ${totalMoves('pop0', n)}입니다.`
        : v === 'popend' ? `${ok ? '정확합니다. ' : ''}끝에서 꺼내면 다른 칸을 옮길 필요가 없습니다. 하지만 출력 순서를 확인해 보세요.`
        : `${ok ? '정확합니다. ' : ''}deque는 맨 앞 위치만 한 칸 옮깁니다. 원소는 제자리에 있습니다.`,
    }),
    onFinish(_last, v, host) {
      host.append(h('div', { class: 'sv-box' },
        h('div', { class: 'sv-label' }, h('span', { text: '실제 측정 (Python 3.13, 모든 원소 꺼내기)' })),
        h('table', { class: 'ds-measure' },
          h('thead', {}, h('tr', {}, h('th', { text: 'n' }), h('th', { text: 'list.pop(0)' }), h('th', { text: 'deque.popleft()' }))),
          h('tbody', {}, ...[['5만', '181ms', '2.3ms'], ['10만', '746ms', '3.8ms'], ['20만', '2962ms', '7.9ms']]
            .map((r) => h('tr', {}, ...r.map((c) => h('td', { text: c })))))),
        h('p', { class: 'small', style: 'margin:6px 0 0', text: v === 'pop0'
          ? 'n이 2배가 될 때마다 pop(0)은 약 4배(O(n²)), deque는 약 2배(O(n))입니다. 위 이동 횟수가 그 이유입니다.'
          : '같은 표에서 pop(0)과 비교해 보세요. 기계마다 절대 시간은 다르지만 2배 → 4배, 2배 → 2배라는 비율은 같습니다.' })));
    },
  });
}
