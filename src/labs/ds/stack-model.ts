/**
 * 3강 모델: 스택 — 괄호 검사, 오큰수(단조 스택) (순수 함수)
 * 실습과 본문 그림이 모두 이 함수들을 쓴다.
 */
import type { Step } from '../engine/step-lab';

/* ---------- 괄호 검사 ---------- */
export type BracketVariant = 'stack' | 'counter';
export const BRACKET_INPUTS = ['([])', '([)]', '(()', ')(', '{[()()]}'];
const PAIR: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

export type BracketState = { s: string; i: number; stack: string[]; count: number; mark: 'push' | 'pop' | 'bad' | 'none'; result: boolean | null };

/** 한 문자열에 대해 스택(또는 카운터)의 변화 기록. 그림·채점 공용. */
export function traceBracket(v: BracketVariant, s: string) {
  const frames: { ch: string; stack: string[]; count: number; mark: BracketState['mark'] }[] = [];
  const stack: string[] = []; let count = 0; let result: boolean | null = null;
  for (const ch of s) {
    if ('([{'.includes(ch)) {
      stack.push(ch); count++;
      frames.push({ ch, stack: [...stack], count, mark: 'push' });
    } else if (v === 'stack') {
      if (!stack.length || stack.at(-1) !== PAIR[ch]) { frames.push({ ch, stack: [...stack], count, mark: 'bad' }); result = false; break; }
      stack.pop(); count--;
      frames.push({ ch, stack: [...stack], count, mark: 'pop' });
    } else {
      count--;
      if (count < 0) { frames.push({ ch, stack: [], count, mark: 'bad' }); result = false; break; }
      frames.push({ ch, stack: [], count, mark: 'pop' });
    }
  }
  if (result === null) result = v === 'stack' ? stack.length === 0 : count === 0;
  return { frames, result };
}
export const bracketTruth = (s: string) => traceBracket('stack', s).result;

export function bracketCode(v: BracketVariant, s: string): string[] {
  return v === 'stack'
    ? [`s = "${s}"`, "pair = {')': '(', ']': '[', '}': '{'}", 'stack = []', 'for ch in s:', "    if ch in '([{':", '        stack.append(ch)', '    elif not stack or stack[-1] != pair[ch]:', '        print(False); break', '    else:', '        stack.pop()', 'else:', '    print(len(stack) == 0)']
    : [`s = "${s}"`, 'count = 0', 'for ch in s:', "    if ch in '([{':", '        count += 1', '    else:', '        count -= 1', '        if count < 0:', '            print(False); break', 'else:', '    print(count == 0)'];
}

export function simulateBracket(v: BracketVariant, s: string): Step<BracketState>[] {
  const steps: Step<BracketState>[] = [];
  const { frames, result } = traceBracket(v, s);
  const L = v === 'stack' ? { loop: 4, push: 6, bad: 8, pop: 10, end: 12 } : { loop: 3, push: 5, bad: 9, pop: 7, end: 11 };
  steps.push({ line: 1, code: 'main', phase: '준비', title: `"${s}" 검사 시작`, detail: v === 'stack' ? '여는 괄호는 쌓고, 닫는 괄호는 맨 위(가장 최근에 연 괄호)와 짝이 맞는지 봅니다.' : '여는 괄호면 +1, 닫는 괄호면 −1. 개수만 셉니다. 종류와 순서는 보지 않습니다.',
    state: { s, i: -1, stack: [], count: 0, mark: 'none', result: null } });
  frames.forEach((f, i) => {
    const last = i === frames.length - 1;
    const st: BracketState = { s, i, stack: f.stack, count: f.count, mark: f.mark, result: null };
    if (f.mark === 'push') steps.push({ line: L.push, code: 'main', phase: `${i + 1}번째 '${f.ch}'`, title: v === 'stack' ? `push('${f.ch}') → 스택 높이 ${f.stack.length}` : `count += 1 → ${f.count}`, detail: v === 'stack' ? '가장 최근에 연 괄호가 맨 위에 옵니다. 닫힐 때는 이것부터 닫혀야 합니다.' : '여는 괄호의 종류는 기록하지 않습니다.', state: st });
    else if (f.mark === 'pop') steps.push({ line: L.pop, code: 'main', phase: `${i + 1}번째 '${f.ch}'`, tone: 'ok', title: v === 'stack' ? `맨 위 '${PAIR[f.ch]}'와 짝 → pop` : `count −= 1 → ${f.count}`, detail: v === 'stack' ? '짝이 맞는 괄호 한 쌍이 사라졌습니다.' : (bracketTruth(s) === false && traceBracket('stack', s).frames[i]?.mark === 'bad' ? `실제로는 짝이 맞지 않는 '${f.ch}'입니다. 카운터는 이것을 알아채지 못합니다.` : '개수는 맞습니다.'), state: st });
    else {
      st.result = false;
      steps.push({ line: L.bad, code: 'main', phase: `${i + 1}번째 '${f.ch}'`, tone: 'err', title: v === 'stack' ? (f.stack.length ? `맨 위 '${f.stack.at(-1)}'는 '${f.ch}'의 짝이 아님 → False` : `스택이 비었는데 닫는 괄호 → False`) : `count가 음수 → False`, detail: '여기서 바로 실패로 끝납니다.', state: st });
    }
    void last;
  });
  if (frames.at(-1)?.mark !== 'bad') {
    const lastF = frames.at(-1);
    const truth = bracketTruth(s);
    const wrong = result !== truth;
    steps.push({ line: L.end, code: 'main', phase: '끝', tone: wrong ? 'err' : result ? 'ok' : 'warn',
      title: `print → ${result ? 'True' : 'False'}${wrong ? ' (오답! 정답은 ' + (truth ? 'True' : 'False') + ')' : ''}`,
      detail: v === 'stack' ? (result ? '스택이 비었습니다. 모든 괄호가 짝을 찾았습니다.' : `스택에 닫히지 않은 괄호 ${lastF?.stack.length}개가 남았습니다.`)
        : wrong ? '개수는 같지만 닫는 순서가 엉켰습니다. 카운터는 "무엇을 마지막에 열었는지"를 기억하지 못합니다. 그것을 기억하는 것이 스택입니다.' : '이 입력에서는 카운터도 맞혔습니다. 다른 입력을 골라 보세요.',
      state: { s, i: frames.length, stack: lastF?.stack ?? [], count: lastF?.count ?? 0, mark: 'none', result } });
  }
  return steps;
}

/* ---------- 오큰수 (Next Greater Element) ---------- */
export type NgeVariant = 'brute' | 'stack';
export type NgeState = { a: number[]; i: number; j: number | null; stack: number[]; res: number[]; popped: number[]; cmp: number; pushes: number; pops: number };

export function makeNge(kind: 'mix' | 'desc', n: number): number[] {
  if (kind === 'desc') return Array.from({ length: n }, (_, i) => n - i);
  const base = [3, 5, 2, 7, 4, 1, 6, 9, 8, 2, 5, 3];
  return base.slice(0, n);
}

export function ngeCode(v: NgeVariant, a: number[]): string[] {
  return v === 'brute'
    ? [`a = [${a.join(', ')}]`, 'n = len(a)', 'res = [-1] * n', 'for i in range(n):', '    for j in range(i + 1, n):', '        if a[j] > a[i]:', '            res[i] = a[j]', '            break', 'print(*res)']
    : [`a = [${a.join(', ')}]`, 'n = len(a)', 'res = [-1] * n', 'stack = []', 'for i in range(n):', '    while stack and a[stack[-1]] < a[i]:', '        res[stack.pop()] = a[i]', '    stack.append(i)', 'print(*res)'];
}

/** 비교 횟수 (그래프·예측용) */
export function ngeComparisons(v: NgeVariant, a: number[]): number {
  let c = 0; const n = a.length;
  if (v === 'brute') { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { c++; if (a[j] > a[i]) break; } return c; }
  const st: number[] = [];
  for (let i = 0; i < n; i++) { while (st.length) { c++; if (a[st.at(-1)!] < a[i]) st.pop(); else break; } st.push(i); }
  return c;
}

export function simulateNge(v: NgeVariant, a: number[]): Step<NgeState>[] {
  const steps: Step<NgeState>[] = []; const n = a.length;
  const st: NgeState = { a, i: -1, j: null, stack: [], res: a.map(() => -1), popped: [], cmp: 0, pushes: 0, pops: 0 };
  const snap = (s: Omit<Step<NgeState>, 'state' | 'code'>) => steps.push({ ...s, code: 'main', state: structuredClone(st) });
  snap({ line: 3, phase: '준비', title: `원소 ${n}개, 답은 모두 −1로 시작`, detail: v === 'brute' ? '각 원소마다 오른쪽을 처음부터 훑어 더 큰 수를 찾습니다.' : '스택에는 "아직 오큰수를 못 찾은 원소의 위치"를 쌓습니다. 스택 안의 값은 항상 위로 갈수록 작거나 같습니다(단조 감소).' });
  for (let i = 0; i < n; i++) {
    st.i = i; st.popped = []; st.j = null;
    if (v === 'brute') {
      let found = false, scanned = 0;
      for (let j = i + 1; j < n; j++) { st.cmp++; scanned++; if (a[j] > a[i]) { st.res[i] = a[j]; st.j = j; found = true; break; } }
      if (!found) st.j = n - 1;
      snap({ line: found ? 7 : 5, phase: `i = ${i} (값 ${a[i]})`, tone: found ? 'ok' : 'warn', title: found ? `오른쪽으로 ${scanned}칸 훑어 ${st.res[i]} 발견` : `오른쪽 ${scanned}칸을 끝까지 훑었지만 없음 → −1`,
        detail: found ? '찾으면 바로 멈춥니다.' : '더 큰 수가 없으면 끝까지 봐야 합니다. 내림차순 입력에서는 모든 i가 이렇게 됩니다.' });
    } else {
      while (st.stack.length) {
        st.cmp++;
        const top = st.stack.at(-1)!;
        if (a[top] < a[i]) { st.stack.pop(); st.pops++; st.res[top] = a[i]; st.popped.push(top); } else break;
      }
      const popped = [...st.popped];
      snap({ line: 6, phase: `i = ${i} (값 ${a[i]})`, tone: popped.length ? 'ok' : 'normal',
        title: popped.length ? `${a[i]}보다 작은 ${popped.length}개를 pop하며 답을 ${a[i]}로 확정` : `맨 위가 ${a[i]} 이상이거나 스택이 비어 pop 없음`,
        detail: popped.length ? `위치 ${popped.join(', ')}의 오큰수가 ${a[i]}입니다. 한 번 pop된 원소는 다시는 보지 않습니다.` : '아직 아무것도 확정되지 않습니다.' });
      st.stack.push(i); st.pushes++; st.popped = [];
      snap({ line: 8, phase: `i = ${i} (값 ${a[i]})`, title: `위치 ${i}(값 ${a[i]})를 push → 스택 높이 ${st.stack.length}`, detail: '이 원소의 오큰수는 아직 모릅니다. 더 큰 수가 오른쪽에서 나타나면 그때 pop됩니다.' });
    }
  }
  st.i = n; st.j = null; st.popped = [];
  snap({ line: 9, phase: '끝', tone: 'ok', title: `결과 ${st.res.join(' ')} · 비교 ${st.cmp}회`,
    detail: v === 'brute' ? `최악(내림차순)에서는 비교가 n(n−1)/2 = ${(n * (n - 1)) / 2}회, O(n²)입니다.`
      : `push ${st.pushes}회, pop ${st.pops}회. 원소마다 push 1번, pop 최대 1번이라 비교도 2n 이하, O(n)입니다. 스택에 남은 위치의 답은 −1 그대로입니다.` });
  return steps;
}
