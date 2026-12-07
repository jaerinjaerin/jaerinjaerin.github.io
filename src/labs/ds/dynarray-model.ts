/**
 * 2강 모델: 동적 배열(Dynamic Array)의 append와 재할당 (순수 함수)
 * 비용 = 칸에 쓰기 1 + 재할당 때 옮긴 원소 수. 실습·본문 그림이 모두 이 함수를 쓴다.
 */
import type { Step } from '../engine/step-lab';

export type Growth = 'double' | 'plus1' | 'cpython';

/** 가득 찬 배열(용량 cap)에 newsize번째 원소를 넣을 때 새 용량 */
export function grow(g: Growth, cap: number, newsize: number): number {
  if (g === 'double') return Math.max(1, cap * 2);
  if (g === 'plus1') return cap + 1;
  // CPython 3.13 Objects/listobject.c list_resize: (newsize + (newsize >> 3) + 6) & ~3
  return (newsize + (newsize >> 3) + 6) & ~3;
}

export type OpCost = { i: number; write: 1; copy: number; capAfter: number };

/** n번 append의 연산별 비용 (그래프·예측용) */
export function appendCosts(g: Growth, n: number): OpCost[] {
  let cap = 0; const out: OpCost[] = [];
  for (let i = 1; i <= n; i++) {
    let copy = 0;
    if (i - 1 === cap) { copy = i - 1; cap = grow(g, cap, i); }
    out.push({ i, write: 1, copy, capAfter: cap });
  }
  return out;
}
export const totalCost = (g: Growth, n: number) => appendCosts(g, n).reduce((s, c) => s + 1 + c.copy, 0);
export const totalCopies = (g: Growth, n: number) => appendCosts(g, n).reduce((s, c) => s + c.copy, 0);

export type DynState = {
  cap: number;
  items: number[];              // 현재 배열에 든 값
  newCap: number | null;        // 재할당 중일 때 새 배열 용량
  newItems: number[];           // 새 배열에 복사된 값
  hl: { old?: number[]; neu?: number[] };
  history: number[];            // 연산별 비용 (지금까지)
  writes: number; copies: number;
};

export function dynCode(g: Growth, n: number): string[] {
  return [`a = []`, `for x in range(1, ${n + 1}):`, `    a.append(x)`, `print(len(a))`];
}

export function simulateDyn(g: Growth, n: number): Step<DynState>[] {
  const steps: Step<DynState>[] = [];
  const st: DynState = { cap: 0, items: [], newCap: null, newItems: [], hl: {}, history: [], writes: 0, copies: 0 };
  const snap = (s: Omit<Step<DynState>, 'state' | 'code'>) => steps.push({ ...s, code: 'main', state: structuredClone(st) });
  const rule = g === 'double' ? '2배로' : g === 'plus1' ? '1칸만 더' : 'CPython 규칙(약 1.125배 + 6, 4의 배수)으로';
  snap({ line: 1, phase: '준비', title: '빈 리스트: 길이 0, 용량 0', detail: `용량(capacity)은 확보해 둔 칸 수, 길이(size)는 실제로 쓴 칸 수입니다. 이번 정책: 꽉 차면 ${rule} 늘린다.` });

  for (let x = 1; x <= n; x++) {
    st.hl = {};
    if (st.items.length === st.cap) {
      const nc = grow(g, st.cap, x);
      st.newCap = nc; st.newItems = [];
      snap({ line: 3, phase: `append(${x})`, tone: 'warn', title: `꽉 참 (${st.cap}/${st.cap}) → 새 배열 ${nc}칸 확보`,
        detail: '연속된 칸을 그 자리에서 늘릴 수 없으므로, 메모리의 다른 곳에 더 큰 연속 공간을 새로 받습니다.' });
      if (st.items.length) {
        st.newItems = [...st.items]; st.copies += st.items.length;
        st.hl = { old: st.items.map((_, i) => i), neu: st.items.map((_, i) => i) };
        snap({ line: 3, phase: `append(${x})`, tone: 'warn', title: `기존 ${st.items.length}개를 새 배열로 복사 (+${st.items.length})`,
          detail: `이번 append 한 번이 ${st.items.length + 1}의 비용을 냅니다. 원소가 많을수록 이 순간이 비쌉니다.` });
      }
      st.history.push(1 + st.items.length);
      st.cap = nc; st.items = st.newItems; st.newCap = null; st.newItems = [];
    } else st.history.push(1);
    st.items.push(x); st.writes++;
    st.hl = { old: [st.items.length - 1] };
    const last = st.history.at(-1)!;
    snap({ line: 3, phase: `append(${x})`, tone: last > 1 ? 'normal' : 'ok',
      title: last > 1 ? `옛 배열 해제, ${x}을(를) ${x - 1}번 칸에 쓰기 (이번 비용 ${last})` : `빈 칸에 쓰기 (비용 1)`,
      detail: last > 1 ? `이제 용량 ${st.cap}. 다음 ${st.cap - st.items.length}번은 빈 칸이 있어 비용 1로 끝납니다.` : `남은 빈 칸 ${st.cap - st.items.length}개.` });
  }
  const total = st.writes + st.copies;
  snap({ line: 4, phase: '끝', tone: g === 'plus1' ? 'warn' : 'ok', title: `쓰기 ${st.writes} + 복사 ${st.copies} = 총 ${total}, 평균 ${(total / n).toFixed(2)}`,
    detail: g === 'plus1'
      ? `매번 꽉 차서 매번 전부 복사했습니다. 복사 = 0+1+…+${n - 1} = n(n−1)/2, 평균이 n에 비례해 커집니다.`
      : `가끔 비싼 append가 있어도, 총합이 n의 몇 배(상수배)로 묶입니다. 그래서 append 한 번의 상환 비용은 O(1)입니다.` });
  return steps;
}

/* ---------- 실습 2: 회계 방법(동전) ---------- */
export type CoinState = { cap: number; size: number; bank: number; history: number[]; minBank: number; lastCharge: number; lastSpend: number };

export function simulateCoins(charge: number, n: number): Step<CoinState>[] {
  const steps: Step<CoinState>[] = [];
  const st: CoinState = { cap: 0, size: 0, bank: 0, history: [], minBank: 0, lastCharge: 0, lastSpend: 0 };
  const snap = (s: Omit<Step<CoinState>, 'state' | 'code'>) => steps.push({ ...s, code: 'main', state: structuredClone(st) });
  snap({ line: 1, phase: '준비', title: `append마다 동전 ${charge}개를 받는다`, detail: '받은 동전으로 실제 비용(쓰기 1 + 복사한 원소 수)을 내고, 남으면 은행에 저축합니다. 은행이 한 번도 음수가 되지 않으면, 실제 총비용 ≤ 받은 동전 = ' + charge + 'n 입니다.' });
  for (let x = 1; x <= n; x++) {
    let copy = 0;
    if (st.size === st.cap) { copy = st.size; st.cap = Math.max(1, st.cap * 2); }
    st.size++;
    const spend = 1 + copy;
    st.bank += charge - spend; st.history.push(st.bank); st.minBank = Math.min(st.minBank, st.bank);
    st.lastCharge = charge; st.lastSpend = spend;
    const neg = st.bank < 0;
    snap({ line: 3, phase: `append(${x})`, tone: neg ? 'err' : copy ? 'warn' : 'ok',
      title: `+${charge} 받고 −${spend} 지출 → 잔고 ${st.bank}`,
      detail: neg ? `잔고가 음수입니다! 저축이 복사 비용 ${copy}을(를) 감당하지 못했습니다. 이 요금으로는 "총비용 ≤ ${charge}n"을 보장할 수 없습니다.`
        : copy ? `용량을 ${st.cap}(으)로 늘리며 ${copy}개를 복사했습니다. 저축해 둔 동전으로 냈습니다.` : `비용 1만 내고 ${charge - 1}개를 저축했습니다.` });
  }
  snap({ line: 4, phase: '끝', tone: st.minBank < 0 ? 'err' : 'ok', title: st.minBank < 0 ? `최저 잔고 ${st.minBank}: 요금 ${charge}로는 부족` : `잔고가 한 번도 음수가 아님 (최저 ${st.minBank})`,
    detail: st.minBank < 0 ? '복사 직전까지 모은 저축이 복사할 원소 수보다 적습니다. 2배 정책에서는 원소 하나가 자기 쓰기 1 + 자기 복사 1 + 이미 있던 원소 하나의 복사 1을 미리 내야 합니다.'
      : `총비용 ≤ ${charge}n이 증명되었습니다. append 한 번의 상환 비용 ≤ ${charge}, 즉 O(1).` });
  return steps;
}
export function firstNegative(charge: number, n: number): number {
  let cap = 0, size = 0, bank = 0;
  for (let x = 1; x <= n; x++) { let c = 0; if (size === cap) { c = size; cap = Math.max(1, cap * 2); } size++; bank += charge - 1 - c; if (bank < 0) return x; }
  return 0;
}
