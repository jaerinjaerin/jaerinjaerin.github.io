/** 실습 1: 리스트 in vs 집합 in — 연산 횟수가 자라는 모양 (교육용 시뮬레이션) */
import { mountStepLab, h, type Step } from '../engine/step-lab';
import { searchCode, simulateSearch, totalOps, type SearchState, type SearchVariant } from './search-model';

const N_MAX = 12;

function cellsBox(st: SearchState) {
  const row = h('div', { class: 'ds-cells', role: 'list', 'aria-label': '리스트 nums의 칸' });
  st.nums.forEach((x, i) => row.append(h('div', { class: 'ds-cell', role: 'listitem', 'data-st': st.marks[i] },
    h('span', { class: 'ds-idx', text: String(i) }), h('span', { class: 'ds-val', text: String(x) }))));
  return h('div', { class: 'sv-box' },
    h('div', { class: 'sv-label' }, h('span', { text: '리스트 nums (연속된 칸)' }), h('span', { text: st.query === null ? '' : `찾는 값: ${st.query}` })),
    row,
    h('div', { class: 'ds-legend small muted' }, h('span', {}, h('i', { 'data-st': 'scan' }), '비교한 칸'), h('span', {}, h('i', { 'data-st': 'hit' }), '찾은 칸')));
}

function setBox(st: SearchState) {
  const row = h('div', { class: 'ds-cells' });
  st.nums.forEach((x, i) => row.append(h('div', { class: 'ds-cell', 'data-st': i >= st.setBuilt ? 'empty' : st.setHit === x ? 'hit' : 'idle' },
    h('span', { class: 'ds-val', text: i < st.setBuilt ? String(x) : '' }))));
  const miss = st.setHit === -1;
  return h('div', { class: 'sv-box' },
    h('div', { class: 'sv-label' }, h('span', { text: '집합 seen' }), h('span', { text: st.query === null ? '' : `찾는 값: ${st.query}${miss ? ' → 자리에 없음' : ''}` })),
    row, h('p', { class: 'small muted', style: 'margin:6px 0 0', text: '집합은 값으로 자리를 계산해 그 자리 하나만 봅니다(평균). 칸 배치 원리는 4단원에서.' }));
}

function counterBox(st: SearchState) {
  return h('div', { class: 'sv-box' },
    h('div', { class: 'sv-label' }, h('span', { text: '기본 연산 횟수' }), h('span', { text: `질의 ${st.qi}개 처리` })),
    h('div', { class: 'ds-counter' }, h('span', { class: 'sv-big', text: String(st.ops) }), st.thisOps ? h('span', { class: 'ds-plus', text: `+${st.thisOps}` }) : null));
}

/** n = 1..N_MAX 의 총 연산 횟수 막대그래프 (두 방식 비교) */
function growthChart(cur: number) {
  const list = Array.from({ length: N_MAX }, (_, i) => totalOps('list', i + 1));
  const set = Array.from({ length: N_MAX }, (_, i) => totalOps('set', i + 1));
  const max = Math.max(...list, ...set);
  const bars = h('div', { class: 'ds-chart', role: 'img', 'aria-label': `n이 1부터 ${N_MAX}까지일 때 총 연산 횟수. 리스트 방식 ${list.join(', ')}. 집합 방식 ${set.join(', ')}.` });
  for (let i = 0; i < N_MAX; i++) {
    bars.append(h('div', { class: 'ds-bar-col', 'data-cur': String(i + 1 === cur) },
      h('div', { class: 'ds-bars' },
        h('i', { class: 'b-list', style: `height:${(list[i] / max) * 100}%`, title: `리스트 ${list[i]}` }),
        h('i', { class: 'b-set', style: `height:${(set[i] / max) * 100}%`, title: `집합 ${set[i]}` })),
      h('span', { class: 'ds-bar-n', text: String(i + 1) })));
  }
  return h('div', { class: 'sv-box' },
    h('div', { class: 'sv-label' }, h('span', { text: 'n에 따른 총 연산 횟수' }), h('span', { text: `n=${cur}: 리스트 ${list[cur - 1]}, 집합 ${set[cur - 1]}` })),
    bars,
    h('div', { class: 'ds-legend small muted' }, h('span', {}, h('i', { class: 'b-list' }), '리스트 in (곡선, 약 n²)'), h('span', {}, h('i', { class: 'b-set' }), '집합 in (직선, 2n)')));
}

export function mountSearchCostLab(root: HTMLElement) {
  let n = 6;
  mountStepLab<SearchState>(root, {
    title: '찾을 때마다 몇 번 일하나',
    mode: 'simulation',
    modeNote: 'CPython이 리스트와 집합에서 in을 처리할 때 하는 비교·조회 횟수를 셉니다. 출력과 횟수의 증가 모양은 Python 3.13에서 실제로 실행해 확인했습니다.',
    variants: [
      { id: 'list', label: '반복문 안에서 리스트 in', buggy: true, note: '흔한 실수: 질의마다 리스트를 처음부터 훑는다. 코드는 짧지만 질의 수 × 리스트 길이만큼 일한다.' },
      { id: 'set', label: '집합으로 바꿔서 in (정답)', note: '올바른 방식: 한 번 set으로 만들어 두고(n회), 질의마다 1회로 찾는다.' },
    ],
    controls(host, change) {
      const out = h('output', { for: 'sc-n', text: String(n) });
      const range = h('input', { type: 'range', id: 'sc-n', min: '3', max: String(N_MAX), value: String(n) }) as HTMLInputElement;
      range.addEventListener('input', () => { out.textContent = range.value; });
      range.addEventListener('change', () => { n = Number(range.value); change(); });
      host.append(h('div', { class: 'sl-field' }, h('label', { for: 'sc-n' }, '리스트 길이 n (질의도 n개): ', out), range));
    },
    codeBlocks: (v) => [{ id: 'main', title: 'search.py', code: searchCode(v as SearchVariant, n).join('\n') }],
    build: (v) => simulateSearch(v as SearchVariant, n),
    renderState(host, step: Step<SearchState>, { variant }) {
      host.append(variant === 'list' ? cellsBox(step.state) : setBox(step.state), counterBox(step.state));
      host.append(h('div', {}, h('div', { class: 'small muted', text: '출력' }), h('div', { class: 'sv-log', text: step.state.out.join('\n') || ' ' })));
    },
    predict: (v) => ({
      prompt: v === 'list'
        ? `n=${n}. 끝까지 실행하면 in 검사에서 비교한 총 횟수는? (찾으면 그 자리까지, 못 찾으면 n개 모두 비교)`
        : `n=${n}. 집합 만들기(원소마다 1회) + 질의마다 1회. 총 몇 회?`,
      kind: 'number',
      answer: String(totalOps(v as SearchVariant, n)),
      explain: (_g, ok) => v === 'list'
        ? `${ok ? '정확합니다. ' : ''}질의 하나에 최대 n번이므로 n개의 질의는 최대 n²번입니다. 이번 데이터는 없는 값이 많아 n² = ${n * n}에 가깝습니다.`
        : `${ok ? '정확합니다. ' : ''}n + n = ${2 * n}. 질의 하나의 비용이 리스트 길이와 상관없는 1회라서 전체가 n에 비례합니다.`,
    }),
    onFinish(_last, _v, host) { host.append(growthChart(n)); },
  });
}
