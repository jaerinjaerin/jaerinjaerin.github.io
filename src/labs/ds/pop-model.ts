/**
 * 실습 2 모델: list.pop(0) / list.pop() / deque.popleft() 가 메모리에서 하는 일 (순수 함수)
 * list: CPython의 PyListObject는 참조(포인터)를 연속으로 담은 배열(ob_item)을 가진다.
 * deque: CPython은 고정 크기 블록(실제 64칸)을 이중 연결한 구조. 여기서는 보이게 4칸으로 줄였다.
 */
import type { Step } from '../engine/step-lab';

export type PopVariant = 'pop0' | 'popend' | 'deque';
export const BLOCK = 4;

export type PopState = {
  slots: (number | null)[];      // list: ob_item / deque: 블록들을 이어 붙인 칸
  left: number;                  // deque: 맨 앞 원소 위치
  marks: Record<number, 'out' | 'moved'>;
  moves: number;                 // 누적 포인터 이동 횟수
  thisMoves: number;
  out: string[];
};

export function popValues(n: number) { return Array.from({ length: n }, (_, i) => (i + 1) * 10); }

export function popCode(v: PopVariant, n: number): string[] {
  const vals = popValues(n).join(', ');
  if (v === 'deque') return ['from collections import deque', `q = deque([${vals}])`, 'while q:', '    x = q.popleft()', '    print(x)'];
  return [`q = [${vals}]`, 'while q:', `    x = q.${v === 'pop0' ? 'pop(0)' : 'pop()'}`, '    print(x)'];
}

export function totalMoves(v: PopVariant, n: number) { return v === 'pop0' ? (n * (n - 1)) / 2 : 0; }

export function simulatePop(v: PopVariant, n: number): Step<PopState>[] {
  const steps: Step<PopState>[] = [];
  const vals = popValues(n);
  const st: PopState = { slots: [...vals], left: 0, marks: {}, moves: 0, thisMoves: 0, out: [] };
  if (v === 'deque') { const cap = Math.ceil(n / BLOCK) * BLOCK; while (st.slots.length < cap) st.slots.push(null); }
  const snap = (s: Omit<Step<PopState>, 'state' | 'code'>) => steps.push({ ...s, code: 'main', state: structuredClone(st) });
  const popLine = v === 'deque' ? 4 : 3;

  snap({ line: v === 'deque' ? 2 : 1, phase: '준비', title: v === 'deque' ? `deque: ${BLOCK}칸짜리 블록 ${Math.ceil(n / BLOCK)}개에 나눠 담음` : `리스트: 참조 ${n}개가 연속된 칸에`,
    detail: v === 'deque'
      ? '덱은 고정 크기 블록을 사슬처럼 이은 구조입니다. 맨 앞 위치(left)만 기억하면 됩니다. (CPython의 실제 블록은 64칸)'
      : '리스트의 칸에는 정수 자체가 아니라 정수 객체를 가리키는 참조(주소)가 들어 있습니다. 0번 칸은 항상 "맨 앞"이어야 하고, 칸 번호로 바로 접근(q[i])하려면 빈틈 없이 이어져 있어야 합니다.' });

  for (let k = 0; k < n; k++) {
    st.marks = {}; st.thisMoves = 0;
    if (v === 'pop0') {
      const x = st.slots[0]!;
      st.marks[0] = 'out'; st.out.push(String(x));
      snap({ line: popLine, phase: `pop ${k + 1}/${n}`, title: `pop(0) → ${x} 꺼냄`, detail: '0번 칸이 비었습니다. 그런데 리스트는 빈틈을 둘 수 없습니다. 다음 단계에서 무슨 일이 생길까요?' });
      st.slots.shift(); st.marks = {};
      const m = st.slots.length;
      for (let i = 0; i < m; i++) st.marks[i] = 'moved';
      st.thisMoves = m; st.moves += m;
      snap({ line: popLine, phase: `pop ${k + 1}/${n}`, tone: m > 0 ? 'warn' : 'normal', title: `남은 ${m}개를 한 칸씩 앞으로 (+${m}회 이동)`,
        detail: m > 0 ? `1번~${m}번 칸의 참조를 모두 한 칸씩 당겨야 0번이 다시 맨 앞이 됩니다(C의 memmove). 남은 원소가 많을수록 오래 걸립니다.` : '남은 원소가 없어 옮길 것이 없습니다.' });
    } else if (v === 'popend') {
      const last = st.slots.length - 1;
      const x = st.slots[last]!;
      st.marks[last] = 'out'; st.out.push(String(x));
      snap({ line: popLine, phase: `pop ${k + 1}/${n}`, tone: 'ok', title: `pop() → ${x} 꺼냄 (이동 0회)`,
        detail: '맨 끝 칸을 비우고 길이만 1 줄입니다. 다른 칸은 그대로입니다. 대신 꺼내는 순서가 거꾸로(나중에 넣은 것부터)입니다.' });
      st.slots.pop();
    } else {
      const x = st.slots[st.left]!;
      st.marks[st.left] = 'out'; st.out.push(String(x));
      const freed = (st.left + 1) % BLOCK === 0 || k === n - 1;
      snap({ line: popLine, phase: `popleft ${k + 1}/${n}`, tone: 'ok', title: `popleft() → ${x} 꺼냄 (이동 0회)`,
        detail: freed ? '이 블록이 비었으므로 블록을 통째로 떼어 냅니다. 나머지 원소는 움직이지 않습니다.' : '맨 앞 위치(left)를 한 칸 뒤로 옮기기만 합니다. 나머지 원소는 그대로입니다.' });
      st.slots[st.left] = null; st.left++;
    }
  }
  st.marks = {}; st.thisMoves = 0;
  snap({ line: v === 'deque' ? 3 : 2, phase: '끝', tone: v === 'pop0' ? 'warn' : 'ok', title: `끝: 총 이동 ${st.moves}회`,
    detail: v === 'pop0'
      ? `이동 횟수 = (n-1) + (n-2) + … + 0 = n(n-1)/2 = ${st.moves}. n이 2배가 되면 약 4배, 즉 O(n²)입니다.`
      : v === 'popend' ? '이동은 0회지만 출력 순서가 거꾸로입니다. 큐(먼저 넣은 것을 먼저)가 아니라 스택이 되었습니다.'
      : '이동 0회, 순서도 넣은 순서 그대로입니다. 큐가 필요하면 deque를 씁니다.' });
  return steps;
}
