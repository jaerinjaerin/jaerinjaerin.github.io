/** 3강 실습: 괄호 검사(스택 vs 카운터), 오큰수(이중 반복 vs 단조 스택) — 교육용 시뮬레이션 */
import { mountStepLab, h, type Step } from '../engine/step-lab';
import {
  BRACKET_INPUTS, bracketCode, bracketTruth, simulateBracket, traceBracket, type BracketState, type BracketVariant,
  makeNge, ngeCode, ngeComparisons, simulateNge, type NgeState, type NgeVariant,
} from './stack-model';

/** 세로 스택 그림 (아래 = 바닥, 위 = top) */
function stackTower(items: string[], label: string, hot?: 'push' | 'pop' | 'bad' | 'none') {
  const col = h('div', { class: 'ds-tower', role: 'list', 'aria-label': `${label}: 아래부터 ${items.join(' ') || '비어 있음'}` });
  if (!items.length) col.append(h('div', { class: 'ds-tower-empty', text: '비어 있음' }));
  items.forEach((x, i) => col.append(h('div', { class: 'ds-tower-cell', role: 'listitem', 'data-top': String(i === items.length - 1), 'data-hot': i === items.length - 1 ? hot ?? 'none' : 'none', text: x })));
  return h('div', { class: 'ds-tower-wrap' }, col, h('div', { class: 'ds-tower-base' }), h('div', { class: 'small muted', text: label }));
}

export function mountBracketLab(root: HTMLElement) {
  let s = '([)]';
  mountStepLab<BracketState>(root, {
    title: '괄호 짝 맞추기: 개수 세기로 충분할까',
    mode: 'simulation',
    modeNote: '스택과 카운터가 문자 하나마다 하는 일을 재현합니다. 다섯 입력의 결과는 Python 3.13에서 같은 코드로 실행해 확인했습니다.',
    variants: [
      { id: 'stack', label: '스택으로 검사 (정답)', note: '올바른 방식: 가장 최근에 연 괄호를 맨 위에 두고, 닫는 괄호가 나오면 그것과 짝을 맞춘다.' },
      { id: 'counter', label: '개수만 세기', buggy: true, note: '흔한 착각: "여는 괄호와 닫는 괄호 수만 같으면 된다." 종류가 섞이거나 순서가 엉키면 틀린다.' },
    ],
    controls(host, change) {
      const sel = h('select', { class: 'sl-input', id: 'br-s' }, ...BRACKET_INPUTS.map((x) => h('option', { value: x, text: x, selected: x === s }))) as HTMLSelectElement;
      sel.addEventListener('change', () => { s = sel.value; change(); });
      host.append(h('div', { class: 'sl-field' }, h('label', { for: 'br-s', text: '검사할 문자열 ' }), sel));
    },
    codeBlocks: (v) => [{ id: 'main', title: 'brackets.py', code: bracketCode(v as BracketVariant, s).join('\n') }],
    build: (v) => simulateBracket(v as BracketVariant, s),
    renderState(host, step: Step<BracketState>, { variant }) {
      const st = step.state;
      const chars = h('div', { class: 'ds-cells', 'aria-label': `입력 ${st.s}` });
      [...st.s].forEach((c, i) => chars.append(h('div', { class: 'ds-cell', 'data-st': i === st.i ? (st.mark === 'bad' ? 'out' : 'hit') : i < st.i ? 'scan' : 'idle' },
        h('span', { class: 'ds-idx', text: String(i) }), h('span', { class: 'ds-val', text: c }))));
      host.append(h('div', { class: 'sv-box' }, h('div', { class: 'sv-label' }, h('span', { text: '입력 (왼쪽부터 한 글자씩)' }), h('span', { text: `정답: ${bracketTruth(st.s) ? 'True' : 'False'}` })), chars));
      host.append(h('div', { class: 'sv-box' },
        h('div', { class: 'sv-label' }, h('span', { text: variant === 'stack' ? '스택 stack' : '카운터 count' }), h('span', { text: st.result === null ? '' : `결과 ${st.result ? 'True' : 'False'}` })),
        variant === 'stack' ? stackTower(st.stack, '맨 위 = 가장 최근에 연 괄호', st.mark) : h('div', { class: 'ds-counter' }, h('span', { class: 'sv-big', text: String(st.count) }), h('span', { class: 'small muted', text: '열린 괄호 수만 기억 (종류·순서는 잊음)' }))));
    },
    predict: (v) => ({
      prompt: `"${s}"를 이 코드로 검사하면 출력은?`,
      kind: 'choice',
      choices: [{ value: 'True', label: 'True' }, { value: 'False', label: 'False' }],
      answer: traceBracket(v as BracketVariant, s).result ? 'True' : 'False',
      explain: (_g, ok) => {
        const r = traceBracket(v as BracketVariant, s).result, t = bracketTruth(s);
        return (ok ? '정확합니다. ' : '') + (r === t ? `이 입력의 정답(${t ? 'True' : 'False'})과 같습니다.` : `이 코드는 ${r ? 'True' : 'False'}를 내지만 정답은 ${t ? 'True' : 'False'}입니다. 개수만 세면 순서를 놓칩니다.`);
      },
    }),
  });
}

export function mountNgeLab(root: HTMLElement) {
  let kind: 'mix' | 'desc' = 'mix', n = 8;
  mountStepLab<NgeState>(root, {
    title: '오큰수: 한 번 본 원소를 다시 보지 않기',
    mode: 'simulation',
    modeNote: '백준 17298(오큰수) 유형을 두 방법으로 풉니다. 결과와 시간 증가 모양은 Python 3.13에서 같은 코드로 실행해 확인했습니다.',
    variants: [
      { id: 'brute', label: '이중 반복', buggy: true, note: '쉬운 방법: 원소마다 오른쪽을 훑는다. 맞지만 내림차순 입력에서 O(n²).' },
      { id: 'stack', label: '단조 스택 (정답)', note: '올바른 방식: 답을 못 찾은 원소를 스택에 쌓아 두고, 더 큰 수가 나타나면 한꺼번에 pop하며 답을 확정한다.' },
    ],
    controls(host, change) {
      const sel = h('select', { class: 'sl-input', id: 'ng-k' }, h('option', { value: 'mix', text: '섞인 수', selected: kind === 'mix' }), h('option', { value: 'desc', text: '내림차순 (최악)', selected: kind === 'desc' })) as HTMLSelectElement;
      sel.addEventListener('change', () => { kind = sel.value as 'mix' | 'desc'; change(); });
      const out = h('output', { for: 'ng-n', text: String(n) });
      const range = h('input', { type: 'range', id: 'ng-n', min: '4', max: '12', value: String(n) }) as HTMLInputElement;
      range.addEventListener('input', () => { out.textContent = range.value; });
      range.addEventListener('change', () => { n = Number(range.value); change(); });
      host.append(h('div', { class: 'sl-field' }, h('label', { for: 'ng-k', text: '입력 ' }), sel), h('div', { class: 'sl-field' }, h('label', { for: 'ng-n' }, '원소 수 n: ', out), range));
    },
    codeBlocks: (v) => [{ id: 'main', title: 'nge.py', code: ngeCode(v as NgeVariant, makeNge(kind, n)).join('\n') }],
    build: (v) => simulateNge(v as NgeVariant, makeNge(kind, n)),
    renderState(host, step: Step<NgeState>, { variant }) {
      const s = step.state;
      const inStack = new Set(s.stack);
      const row = h('div', { class: 'ds-cells' });
      s.a.forEach((x, k) => {
        let stt = 'idle';
        if (k === s.i) stt = 'front';
        if (variant === 'brute' && s.j !== null && k > s.i && k <= s.j) stt = k === s.j && s.res[s.i] === x ? 'hit' : 'scan';
        if (variant === 'stack' && s.popped.includes(k)) stt = 'hit';
        else if (variant === 'stack' && inStack.has(k) && k !== s.i) stt = 'scan';
        row.append(h('div', { class: 'ds-cell', 'data-st': stt }, h('span', { class: 'ds-idx', text: String(k) }), h('span', { class: 'ds-val', text: String(x) }),
          h('span', { class: 'ds-ans', text: k < s.i || (variant === 'stack' && s.res[k] !== -1) || s.i >= s.a.length ? String(s.res[k]) : '·' })));
      });
      host.append(h('div', { class: 'sv-box' }, h('div', { class: 'sv-label' }, h('span', { text: '배열 a (아래 줄 = 지금까지의 답)' }), h('span', { text: `비교 ${s.cmp}회` })), row,
        h('div', { class: 'ds-legend small muted' }, h('span', {}, h('i', { 'data-st': 'front' }), '현재 i'),
          variant === 'brute' ? h('span', {}, h('i', { 'data-st': 'scan' }), '훑은 칸') : h('span', {}, h('i', { 'data-st': 'scan' }), '스택에서 기다리는 칸'),
          h('span', {}, h('i', { 'data-st': 'hit' }), variant === 'brute' ? '찾은 오큰수' : '방금 답이 확정된 칸'))));
      if (variant === 'stack') host.append(h('div', { class: 'sv-box' }, h('div', { class: 'sv-label' }, h('span', { text: '스택 (위치:값)' }), h('span', { text: `push ${s.pushes} · pop ${s.pops}` })),
        stackTower(s.stack.map((k) => `${k}:${s.a[k]}`), '위로 갈수록 값이 작거나 같음 (단조 감소)')));
    },
    predict: (v) => ({
      prompt: `입력 [${makeNge(kind, n).join(', ')}]. 끝까지 실행하면 비교(a[j] > a[i] 또는 a[top] < a[i])는 총 몇 번?`,
      kind: 'number',
      answer: String(ngeComparisons(v as NgeVariant, makeNge(kind, n))),
      explain: (_g, ok) => (ok ? '정확합니다. ' : '') + (v === 'brute'
        ? `원소마다 오른쪽에서 더 큰 수를 찾을 때까지 비교합니다. 내림차순이면 n(n−1)/2 = ${(n * (n - 1)) / 2}회입니다.`
        : `while 검사는 pop할 때마다 1번, 멈출 때 1번입니다. pop은 전체에서 최대 n번, 멈춤도 i마다 최대 1번이라 2n = ${2 * n} 이하입니다.`),
    }),
  });
}
