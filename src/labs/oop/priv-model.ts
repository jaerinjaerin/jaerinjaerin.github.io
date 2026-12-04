/**
 * 모델: private의 두 얼굴 — TypeScript private vs JavaScript #private (객체지향 2강, 실습 2)
 * 순수 함수. 재현 범위: 컴파일 시 private 표시가 지워지는 것(타입 소거), 실행 중 JSON 직렬화,
 * 타입 검사를 우회한 대입. 출력은 같은 코드를 Node.js 22에서 실행한 결과와 같다.
 */
import type { Step } from '../engine/step-lab';
import type { Diagram, DNode, Row } from './object-diagram';

export type PrivVariant = 'ts' | 'hash';
type Field = { k: string; v: string; priv: boolean; bad?: boolean };
export type PrivState = { names: [string, string | null][]; fields: Field[] | null; out: string[]; hl: string[]; hlRows: string[]; erased: boolean };

export function privTs(v: PrivVariant): string[] {
  const decl = v === 'ts' ? 'private balance: number;' : '#balance: number;';
  const f = v === 'ts' ? 'balance' : '#balance';
  return ['class Account {', `  ${decl}`, '  constructor(initial: number) {', `    this.${f} = initial;`, '  }', `  getBalance() { return this.${f}; }`, '}', '',
    'const acc = new Account(100);', 'console.log(JSON.stringify(acc));', '(acc as any).balance = -1;', 'console.log(acc.getBalance());', 'console.log(JSON.stringify(acc));'];
}
export function privJs(v: PrivVariant): string[] {
  const f = v === 'ts' ? 'balance' : '#balance';
  return ['class Account {', `  ${f};`, '  constructor(initial) {', `    this.${f} = initial;`, '  }', `  getBalance() { return this.${f}; }`, '}', '',
    'const acc = new Account(100);', 'console.log(JSON.stringify(acc));', 'acc.balance = -1;', 'console.log(acc.getBalance());', 'console.log(JSON.stringify(acc));'];
}

export function simulatePriv(v: PrivVariant): Step<PrivState>[] {
  const steps: Step<PrivState>[] = [];
  const s: PrivState = { names: [], fields: null, out: [], hl: [], hlRows: [], erased: false };
  const snap = (): PrivState => JSON.parse(JSON.stringify(s));
  const push = (code: 'ts' | 'js', line: number, phase: string, title: string, detail: string, tone: Step<PrivState>['tone'] = 'normal') => {
    steps.push({ code, line, phase, title, detail, tone, state: snap() });
    s.hl = []; s.hlRows = [];
  };
  const ts = v === 'ts';

  push('ts', 2, '타입 검사', ts ? 'private balance — 타입 검사기만 보는 표시' : '#balance — 언어 자체의 비공개 칸',
    ts
      ? '바깥에서 acc.balance를 쓰면 컴파일할 때 error TS2341: Property \'balance\' is private and only accessible within class \'Account\'. 가 납니다. 여기까지는 잘 막아 줍니다.'
      : '바깥에서 acc.#balance를 쓰면 컴파일할 때 error TS18013: Property \'#balance\' is not accessible outside class \'Account\' because it has a private identifier. 가 납니다. JavaScript 자체도 이 문법을 클래스 밖에서 허용하지 않습니다.');
  s.erased = true;
  push('js', 2, '컴파일', ts ? 'JavaScript로 바뀌며 private이 지워짐' : 'JavaScript로 바뀌어도 #은 남음',
    ts
      ? '타입 정보는 실행 파일에 남지 않습니다(타입 소거). 실행되는 코드에서 balance는 평범한 공개 칸입니다.'
      : '#balance는 TypeScript가 아니라 JavaScript 문법이라서 실행 코드에 그대로 남고, 엔진이 실행 중에도 지킵니다.', ts ? 'warn' : 'ok');

  s.fields = [{ k: ts ? 'balance' : '#balance', v: '100', priv: !ts }];
  s.names.push(['acc', 'C0']);
  s.hl.push('C0'); s.hlRows.push('names:acc');
  push('js', 9, '실행', 'new Account(100) → C0', ts ? 'C0에 공개 칸 balance가 생깁니다. 겉보기에는 공개 필드와 다를 게 없습니다.' : 'C0에 비공개 칸 #balance가 생깁니다. 이 칸은 객체의 보통 속성 목록에 나타나지 않습니다.');

  s.out.push(ts ? '{"balance":100}' : '{}');
  push('js', 10, '실행', `JSON.stringify(acc) → ${ts ? '{"balance":100}' : '{}'}`,
    ts ? '직렬화는 공개 칸을 모두 내보냅니다. "비공개"라고 적은 잔액이 서버 응답이나 로그에 그대로 실립니다.' : '#balance는 속성 목록에 없으므로 직렬화되지 않습니다.', ts ? 'warn' : 'ok');

  if (ts) {
    s.fields[0] = { k: 'balance', v: '-1', priv: false, bad: true };
    s.hl.push('C0'); s.hlRows.push('C0:balance');
    push('js', 11, '실행', 'acc.balance = -1 → 진짜 잔액이 바뀜', 'as any로 타입 검사를 피하거나, 타입 검사가 없는 JavaScript 코드에서 부르면 아무것도 막지 못합니다. 잔액이 -1이 되었습니다.', 'error');
  } else {
    s.fields.push({ k: 'balance', v: '-1', priv: false });
    s.hl.push('C0'); s.hlRows.push('C0:balance');
    push('js', 11, '실행', 'acc.balance = -1 → 이름만 같은 새 공개 칸이 생김', '"balance"와 "#balance"는 서로 다른 이름입니다. 대입은 C0에 공개 칸 balance를 새로 만들 뿐, 비공개 칸 #balance(100)에는 닿지 못합니다.', 'ok');
  }
  s.out.push(ts ? '-1' : '100');
  push('js', 12, '실행', `acc.getBalance() → ${ts ? -1 : 100}`, ts ? '메서드가 읽는 칸이 바로 바깥에서 바꾼 그 칸입니다.' : '메서드는 비공개 칸 #balance를 읽으므로 100 그대로입니다.', ts ? 'error' : 'ok');
  s.out.push('{"balance":-1}');
  push('js', 13, '실행', 'JSON.stringify(acc) → {"balance":-1}',
    ts ? '내부 값이 그대로 바깥에 노출됩니다.' : '직렬화에 나타난 것은 방금 생긴 공개 칸 balance뿐입니다. 진짜 잔액은 여전히 숨겨져 있습니다.', ts ? 'error' : 'ok');
  return steps;
}

export function privDiagram(s: PrivState): Diagram {
  const nodes: DNode[] = [{ id: 'names', col: 0, kind: 'stack', title: '바깥 코드의 이름', rows: s.names.map(([k, r]): Row => (r ? { k, ref: r, hl: s.hlRows.includes(`names:${k}`) } : { k, v: '' })) }];
  if (s.fields) nodes.push({ id: 'C0', col: 1, kind: 'inst', title: '계좌 C0', rows: s.fields.map((f) => ({ k: f.k, v: f.v, priv: f.priv, bad: f.bad, hl: s.hlRows.includes(`C0:${f.k}`) })), proto: 'Account.prototype', hl: s.hl.includes('C0') });
  nodes.push({ id: 'Account.prototype', col: 2, kind: 'proto', title: 'Account.prototype', rows: [{ k: 'getBalance()', v: 'ƒ' }] });
  return { nodes, heads: ['바깥', '힙: 객체', '힙: 공유'] };
}
