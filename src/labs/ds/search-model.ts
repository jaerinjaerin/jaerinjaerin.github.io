/**
 * 실습 1 모델: 리스트 `in` 과 집합 `in` 의 연산 횟수 (순수 함수)
 * 비교 1번, 집합에 넣기 1번, 집합 조회 1번을 각각 "기본 연산 1회"로 센다.
 */
import type { Step } from '../engine/step-lab';

export type SearchVariant = 'list' | 'set';

export type SearchState = {
  nums: number[];
  marks: ('idle' | 'scan' | 'hit')[];   // 리스트 칸 표시
  setBuilt: number;                     // 집합에 넣은 원소 수
  setHit: number | null;                // 집합 조회 시 바로 찾아간 원소 (없으면 -1)
  query: number | null;
  qi: number;                           // 처리한 질의 수
  thisOps: number;
  ops: number;                          // 누적 기본 연산
  found: number;
  out: string[];
};

const BASE = [7, 3, 9, 1, 8, 5, 2, 10, 6, 4, 12, 11];

export function makeData(n: number) {
  const nums = BASE.slice(0, n);
  const queries: number[] = [];
  for (let i = 0; i < n; i++) queries.push(i % 3 === 2 ? nums[(i * 5) % n] : 20 + i);
  return { nums, queries };
}

export function searchCode(v: SearchVariant, n: number): string[] {
  const { nums, queries } = makeData(n);
  const head = [`nums = [${nums.join(', ')}]`, `queries = [${queries.join(', ')}]`];
  return v === 'list'
    ? [...head, 'found = 0', 'for q in queries:', '    if q in nums:', '        found += 1', 'print(found)']
    : [...head, 'seen = set(nums)', 'found = 0', 'for q in queries:', '    if q in seen:', '        found += 1', 'print(found)'];
}

/** 총 연산 횟수만 계산 (그래프용) */
export function totalOps(v: SearchVariant, n: number): number {
  const { nums, queries } = makeData(n);
  if (v === 'set') return n + n;
  return queries.reduce((s, q) => { const i = nums.indexOf(q); return s + (i >= 0 ? i + 1 : n); }, 0);
}

export function simulateSearch(v: SearchVariant, n: number): Step<SearchState>[] {
  const { nums, queries } = makeData(n);
  const steps: Step<SearchState>[] = [];
  const st: SearchState = { nums, marks: nums.map(() => 'idle'), setBuilt: 0, setHit: null, query: null, qi: 0, thisOps: 0, ops: 0, found: 0, out: [] };
  const snap = (s: Omit<Step<SearchState>, 'state' | 'code'>) => steps.push({ ...s, code: 'main', state: structuredClone(st) });

  snap({ line: 1, phase: '준비', title: `리스트 nums에 ${n}개, 질의 ${n}개`, detail: '리스트는 칸이 한 줄로 이어진 배열입니다. 칸 번호(인덱스)로는 바로 갈 수 있지만, "값이 어디 있는지"는 알 수 없습니다.' });

  let loopLine = 4, testLine = 5;
  if (v === 'set') {
    st.setBuilt = n; st.ops += n; st.thisOps = n;
    snap({ line: 3, phase: '집합 만들기', title: `set(nums): 원소 ${n}개를 하나씩 넣음 (+${n}회)`, detail: `집합을 만드는 데도 원소 수만큼 일을 합니다. 이 비용은 처음 한 번만 냅니다. 값마다 해시(hash)로 자리를 정하는 원리는 4단원(해시)에서 배웁니다.` });
    loopLine = 5; testLine = 6;
  }

  queries.forEach((q, qi) => {
    st.query = q; st.qi = qi + 1;
    if (v === 'list') {
      const idx = nums.indexOf(q);
      const cmp = idx >= 0 ? idx + 1 : n;
      st.marks = nums.map((_, i) => (i === idx ? 'hit' : i < cmp ? 'scan' : 'idle'));
      st.thisOps = cmp; st.ops += cmp;
      if (idx >= 0) st.found++;
      snap({ line: testLine, phase: `질의 ${qi + 1}/${n}`, tone: idx >= 0 ? 'ok' : 'warn',
        title: idx >= 0 ? `${q} in nums → True (${cmp}번 비교)` : `${q} in nums → False (${cmp}번 비교, 끝까지)`,
        detail: idx >= 0
          ? `앞에서부터 하나씩 비교하다가 ${idx}번 칸에서 찾았습니다. 앞쪽에 있을수록 빨리 끝납니다.`
          : `없다는 것을 확신하려면 모든 칸을 봐야 합니다. 리스트 길이가 n이면 n번입니다. 이것이 최악의 경우입니다.` });
    } else {
      const has = nums.includes(q);
      st.setHit = has ? q : -1; st.thisOps = 1; st.ops += 1;
      if (has) st.found++;
      snap({ line: testLine, phase: `질의 ${qi + 1}/${n}`, tone: has ? 'ok' : 'normal',
        title: `${q} in seen → ${has ? 'True' : 'False'} (1회)`,
        detail: has ? '값에서 자리를 계산해 바로 그 자리만 확인했습니다. 리스트 길이와 상관없습니다.' : '계산한 자리에 그 값이 없으므로 바로 False입니다. 다른 원소는 보지 않습니다.' });
    }
  });

  st.marks = nums.map(() => 'idle'); st.query = null; st.setHit = null; st.thisOps = 0;
  st.out.push(String(st.found));
  snap({ line: loopLine + 3, phase: '끝', tone: 'ok', title: `print(found) → ${st.found}, 총 ${st.ops}회`,
    detail: v === 'list'
      ? `질의마다 최대 n번 비교했으니 총합은 최대 n × n = ${n * n}회입니다. 결과 그래프에서 n이 커질 때 모양을 보세요.`
      : `집합 만들기 n회 + 질의 n × 1회 = ${2 * n}회. n에 비례하는 직선입니다.` });
  return steps;
}
