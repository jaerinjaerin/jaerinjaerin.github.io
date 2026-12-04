/** 실습: 벽에 난 구멍 — 불변식과 참조 유출 (교육용 시뮬레이션) */
import { mountStepLab, h, type Step } from '../engine/step-lab';
import { renderDiagram, legendPriv } from './object-diagram';
import { encCode, encDiagram, simulateEnc, type EncState, type EncVariant } from './enc-model';

export function invBox(inv: { balance: number; sum: number }) {
  const nonNeg = inv.balance >= 0, same = inv.balance === inv.sum;
  const item = (label: string, ok: boolean, detail: string) => h('div', { class: 'row' },
    h('span', { text: `${label} (${detail})` }), h('span', { class: ok ? 'ok' : 'no', text: ok ? '지켜짐' : '깨짐' }));
  return h('div', { class: 'sv-box od-inv' },
    h('div', { class: 'sv-label' }, h('span', { text: '불변식 검사' }), h('span', { text: nonNeg && same ? '정상' : '객체가 깨짐' })),
    item('잔액 ≥ 0', nonNeg, `잔액 ${inv.balance}`),
    item('잔액 = 기록의 합계', same, `${inv.balance} vs ${inv.sum}`));
}
export function diagramBoxPriv(svg: string) {
  const box = h('div', { class: 'sv-box od-wrap' });
  box.innerHTML = svg + legendPriv;
  return box;
}

export function mountEncWallLab(root: HTMLElement) {
  mountStepLab<EncState>(root, {
    title: '벽에 난 구멍 찾기',
    mode: 'simulation',
    modeNote: '공개 필드, #비공개 필드, getter가 돌려주는 참조가 객체의 약속(불변식)을 어떻게 지키거나 깨는지 그림으로 재현합니다. 출력은 같은 코드를 Node.js 22에서 실행한 결과와 같습니다.',
    variants: [
      { id: 'public', label: '공개 필드', buggy: true, note: '흔한 실수 1: 칸을 공개해 두고 "알아서 메서드로만 바꾸겠지"라고 믿는다.' },
      { id: 'leak', label: '#비공개 + 참조 유출', buggy: true, note: '흔한 실수 2: 칸은 #으로 숨겼지만 getter가 내부 배열의 화살표를 그대로 돌려준다.' },
      { id: 'safe', label: '#비공개 + 복사본 반환 (정답)', note: '올바른 방식: 칸은 숨기고, 바깥에 줄 때는 복사본을 준다.' },
    ],
    codeBlocks: (v) => [{ id: 'main', title: 'account.ts', code: encCode(v as EncVariant).join('\n') }],
    build: (v) => simulateEnc(v as EncVariant),
    renderState(host, step: Step<EncState>) {
      host.append(diagramBoxPriv(renderDiagram(encDiagram(step.state), `${step.title} 상태의 객체 다이어그램`)));
      if (step.state.inv) host.append(invBox(step.state.inv));
      host.append(h('div', {}, h('div', { class: 'small muted', text: '출력' }), h('div', { class: 'sv-log od-out', text: step.state.out.join('\n') || ' ' })));
    },
    predict: (v) => ({
      prompt: '끝까지 실행했을 때 계좌의 약속(잔액 ≥ 0, 잔액 = 기록 합계)은?',
      kind: 'choice',
      choices: [
        { value: 'ok', label: '둘 다 지켜진다' },
        { value: 'neg', label: '잔액이 음수가 되어 깨진다' },
        { value: 'sum', label: '잔액은 양수지만 기록 합계와 어긋난다' },
        { value: 'err', label: '오류로 멈춘다' },
      ],
      answer: v === 'public' ? 'neg' : v === 'leak' ? 'sum' : 'ok',
      explain: () => v === 'public'
        ? '공개 칸에 바깥 코드가 -999를 직접 썼습니다. deposit의 검사를 한 번도 거치지 않았습니다.'
        : v === 'leak' ? '칸은 비공개였지만 그 칸이 가리키는 배열로 가는 화살표가 바깥에 새어 나가, 바깥에서 기록을 바꿨습니다.'
        : '바깥은 복사본만 받았으므로 계좌 내부에 닿을 길이 없었습니다.',
    }),
    onFinish(last, v, host) {
      host.append(h('div', { class: 'sv-box' },
        h('div', { class: 'sv-label' }, h('span', { text: '관찰 기록' })),
        h('p', { style: 'margin:0', text: v === 'public'
          ? '구멍: 칸 자체가 열려 있었습니다. 고치려면 칸을 비공개로 만드세요. 다음 모드에서 #만 붙이면 충분한지 확인해 보세요.'
          : v === 'leak' ? '구멍: 비공개 칸이 가리키는 객체로 가는 빨간 화살표. 칸을 숨기는 것만으로는 부족하고, 내부 객체로 가는 화살표가 밖으로 나가지 않게 해야 합니다.'
          : '바깥에서 닿을 수 있는 화살표는 복사본 A1로만 갑니다. 이것이 캡슐화가 지켜진 그림입니다.' }),
      ));
    },
  });
}
