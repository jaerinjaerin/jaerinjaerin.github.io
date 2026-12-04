/**
 * 모델: 벽에 난 구멍 — 불변식과 참조 유출 (객체지향 2강, 실습 1)
 * 순수 함수. 실습(enc-wall.ts)과 본문 그림(OopFigure)이 같은 모델을 쓴다.
 * 재현 범위: 공개 필드 직접 대입, #비공개 필드, 내부 배열 참조를 그대로 돌려주는 getter(유출),
 * 복사본을 돌려주는 getter(안전). 출력은 같은 코드를 Node.js 22에서 실행한 결과와 같다.
 */
import type { Step } from '../engine/step-lab';
import type { Diagram, DNode, Row } from './object-diagram';

export type EncVariant = 'public' | 'leak' | 'safe';
type Ref = { ref: string } | { v: string; bad?: boolean };
type Field = { k: string; val: Ref; priv: boolean };
export type EncState = {
  names: [string, Ref][];
  frame: { fn: string; vars: [string, Ref][] } | null;
  acc: Field[] | null;
  arrays: { id: string; items: number[]; owner: boolean }[];
  out: string[];
  inv: { balance: number; sum: number } | null;
  hl: string[];
  hlRows: string[];
  hlProto: string[];
  badNames: string[];
};

export const showNums = (v: number[]) => (v.length ? `[ ${v.join(', ')} ]` : '[]');

export function encCode(v: EncVariant): string[] {
  const f = v === 'public' ? '' : '#';
  return [
    'class Account {',
    `  ${f}balance: number;`,
    `  ${f}history: number[];`,
    '  constructor(initial: number) {',
    `    this.${f}balance = initial;`,
    `    this.${f}history = [initial];`,
    '  }',
    '  deposit(amount: number) {',
    '    if (amount <= 0) throw new RangeError("양수만 입금");',
    `    this.${f}balance += amount;`,
    `    this.${f}history.push(amount);`,
    '  }',
    `  getBalance() { return this.${f}balance; }`,
    v === 'safe' ? `  getHistory() { return [...this.${f}history]; }` : `  getHistory() { return this.${f}history; }`,
    '}',
    '',
    'const acc = new Account(100);',
    'acc.deposit(50);',
    ...(v === 'public' ? ['acc.balance = -999;'] : ['const h = acc.getHistory();', 'h.push(1000000);']),
    'console.log(acc.getBalance(), acc.getHistory());',
  ];
}

export function simulateEnc(v: EncVariant): Step<EncState>[] {
  const f = v === 'public' ? '' : '#';
  const priv = v !== 'public';
  const steps: Step<EncState>[] = [];
  const s: EncState = { names: [], frame: null, acc: null, arrays: [], out: [], inv: null, hl: [], hlRows: [], hlProto: [], badNames: [] };
  const snap = (): EncState => JSON.parse(JSON.stringify(s));
  const push = (line: number, phase: string, title: string, detail: string, tone: Step<EncState>['tone'] = 'normal') => {
    steps.push({ code: 'main', line, phase, title, detail, tone, state: snap() });
    s.hl = []; s.hlRows = []; s.hlProto = [];
  };
  const field = (k: string) => s.acc!.find((x) => x.k === f + k)!;
  const arr = (id: string) => s.arrays.find((a) => a.id === id)!;
  let balance = 100;
  const sumOf = () => arr('A0').items.reduce((a, b) => a + b, 0);
  const check = () => { s.inv = { balance, sum: sumOf() }; };

  s.names.push(['Account', { v: '클래스' }]);
  s.hl.push('Account.prototype');
  push(1, '클래스 정의', '공개 메서드는 prototype에, 칸은 인스턴스에',
    priv
      ? '#이 붙은 balance와 history는 클래스 안의 코드만 읽고 쓸 수 있는 비공개 칸이 됩니다. 바깥에 열린 문은 deposit, getBalance, getHistory 세 메서드뿐입니다.'
      : 'balance와 history 앞에 아무 표시가 없습니다. 바깥 코드도 이 칸을 직접 읽고 쓸 수 있습니다.');

  s.acc = [{ k: f + 'balance', val: { v: '100' }, priv }, { k: f + 'history', val: { ref: 'A0' }, priv }];
  s.arrays.push({ id: 'A0', items: [100], owner: true });
  s.names.push(['acc', { ref: 'C0' }]);
  s.hl.push('C0', 'A0'); s.hlProto.push('C0'); s.hlRows.push('names:acc');
  check();
  push(17, '객체 만들기', 'acc → C0, 칸 두 개가 채워짐',
    `생성자가 ${f}balance = 100, ${f}history = [100]을 만듭니다. 이 계좌가 지켜야 할 약속(불변식)은 "잔액은 0 이상이고, 기록의 합계와 같다"입니다. 지금은 100 = 100으로 지켜집니다.`, 'ok');

  s.frame = { fn: 'deposit', vars: [['this', { ref: 'C0' }], ['amount', { v: '50' }]] };
  s.hl.push('Account.prototype'); s.hlProto.push('C0'); s.hlRows.push('Account.prototype:deposit()');
  push(18, '문으로 들어가기', 'acc.deposit(50) — 공개 메서드라는 문을 통과',
    '바깥 코드는 deposit이라는 문으로 요청만 보냅니다. 문 안쪽에서 9번 줄이 "양수인가?"를 검사합니다. 50은 통과입니다.');
  balance = 150;
  field('balance').val = { v: '150' };
  arr('A0').items.push(50);
  s.hl.push('C0', 'A0'); s.hlRows.push(`C0:${f}balance`);
  check();
  push(10, '문으로 들어가기', '잔액과 기록이 함께 바뀜 → 불변식 유지',
    '잔액을 바꾸는 곳과 기록을 남기는 곳이 한 메서드 안에 붙어 있어서 둘이 어긋날 틈이 없습니다. 150 = 100 + 50.', 'ok');
  s.frame = null;

  if (v === 'public') {
    balance = -999;
    field('balance').val = { v: '-999', bad: true };
    s.hl.push('C0'); s.hlRows.push('C0:balance');
    check();
    push(19, '벽 넘기', 'acc.balance = -999 — 문을 거치지 않고 칸에 바로 씀',
      '칸이 공개되어 있으니 바깥 코드가 검사 없이 값을 바꿀 수 있습니다. 잔액이 음수가 되었고 기록 합계(150)와도 어긋납니다. 이 줄은 프로그램 어디에 있어도 되므로, 나중에 원인을 찾기도 어렵습니다.', 'error');
    s.out.push(`-999 ${showNums(arr('A0').items)}`);
    push(20, '출력', `console.log → -999 ${showNums(arr('A0').items)}`, '오류는 없었지만 객체가 깨진 상태입니다.', 'error');
    return steps;
  }

  s.frame = { fn: 'getHistory', vars: [['this', { ref: 'C0' }]] };
  if (v === 'leak') {
    s.names.push(['h', { ref: 'A0' }]);
    s.badNames.push('h');
    s.hl.push('A0'); s.hlRows.push('names:h');
    push(19, '참조 꺼내기', 'h가 비공개 배열 A0을 직접 가리킴',
      'getHistory는 #history 칸의 화살표를 그대로 돌려줍니다. 칸은 비공개지만, 칸이 가리키는 배열 A0으로 가는 화살표가 벽 밖으로 새어 나왔습니다(빨간 화살표).', 'warn');
    s.frame = null;
    arr('A0').items.push(1000000);
    s.hl.push('A0'); s.hlRows.push('names:h');
    check();
    push(20, '벽 넘기', 'h.push(1000000) — 문을 거치지 않고 기록을 바꿈',
      'deposit의 검사를 한 번도 거치지 않았는데 계좌 내부의 기록이 바뀌었습니다. 잔액은 150인데 기록 합계는 1000150입니다. #을 붙였는데도 캡슐화가 깨졌습니다.', 'error');
  } else {
    s.arrays.push({ id: 'A1', items: [...arr('A0').items], owner: false });
    s.names.push(['h', { ref: 'A1' }]);
    s.hl.push('A1'); s.hlRows.push('names:h');
    push(19, '참조 꺼내기', 'getHistory가 복사본 A1을 만들어 돌려줌',
      '[...this.#history]가 새 배열 A1을 만듭니다. 바깥은 A1을 받았고, 비공개 배열 A0으로 가는 화살표는 여전히 C0 안에만 있습니다.', 'ok');
    s.frame = null;
    arr('A1').items.push(1000000);
    s.hl.push('A1'); s.hlRows.push('names:h');
    check();
    push(20, '벽 넘기 시도', 'h.push(1000000) — 복사본만 바뀜',
      '바뀐 것은 바깥의 복사본 A1뿐입니다. 계좌 안의 A0은 그대로이고 불변식(150 = 100 + 50)도 지켜집니다.', 'ok');
  }
  s.out.push(`150 ${showNums(arr('A0').items)}`);
  s.hlRows.push(`C0:${f}history`);
  push(21, '출력', `console.log → 150 ${showNums(arr('A0').items)}`,
    v === 'leak' ? '잔액과 기록이 서로 다른 이야기를 합니다. 이 계좌는 이제 믿을 수 없습니다.' : '계좌의 약속이 지켜졌습니다.',
    v === 'leak' ? 'error' : 'ok');
  return steps;
}

export function encDiagram(s: EncState): Diagram {
  const row = (owner: string, k: string, r: Ref, extra: Partial<Row> = {}): Row =>
    'ref' in r ? { k, ref: r.ref, hl: s.hlRows.includes(`${owner}:${k}`), ...extra } : { k, v: r.v, bad: r.bad, hl: s.hlRows.includes(`${owner}:${k}`), ...extra };
  const nodes: DNode[] = [{ id: 'names', col: 0, kind: 'stack', title: '바깥 코드의 이름', rows: s.names.map(([k, r]) => row('names', k, r, { badRef: s.badNames.includes(k) })) }];
  if (s.frame) nodes.push({ id: 'frame', col: 0, kind: 'frame', title: `${s.frame.fn}() 실행`, rows: s.frame.vars.map(([k, r]) => row('frame', k, r)), hl: true });
  if (s.acc) nodes.push({ id: 'C0', col: 1, kind: 'inst', title: '계좌 C0', rows: s.acc.map((x) => row('C0', x.k, x.val, { priv: x.priv })), proto: 'Account.prototype', hl: s.hl.includes('C0') });
  nodes.push({ id: 'Account.prototype', col: 2, kind: 'proto', title: 'Account.prototype', rows: ['deposit()', 'getBalance()', 'getHistory()'].map((k) => ({ k, v: 'ƒ', hl: s.hlRows.includes(`Account.prototype:${k}`) })), hl: s.hl.includes('Account.prototype') });
  for (const a of s.arrays) nodes.push({ id: a.id, col: 2, kind: 'arr', title: `배열 ${a.id}${a.owner ? ' (기록)' : ' (복사본)'}`, rows: a.items.map((x, i) => ({ k: String(i), v: String(x) })), hl: s.hl.includes(a.id) });
  return { nodes, hlProto: s.hlProto, heads: ['바깥', '힙: 객체', '힙: 공유·내부'] };
}
