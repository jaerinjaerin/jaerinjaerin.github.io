/** 실습: private의 두 얼굴 — 타입 검사의 private과 언어의 #private (교육용 시뮬레이션) */
import { mountStepLab, h, type Step } from '../engine/step-lab';
import { renderDiagram } from './object-diagram';
import { diagramBoxPriv } from './enc-wall';
import { privDiagram, privJs, privTs, simulatePriv, type PrivState, type PrivVariant } from './priv-model';

export function mountPrivFacesLab(root: HTMLElement) {
  mountStepLab<PrivState>(root, {
    title: 'private의 두 얼굴',
    mode: 'simulation',
    modeNote: 'TypeScript 코드가 JavaScript로 바뀐 뒤 실제로 실행되는 모습을 재현합니다. 컴파일 오류 문구는 TypeScript 5, 출력은 Node.js 22 실행 결과와 같습니다.',
    variants: [
      { id: 'ts', label: 'TypeScript private', buggy: true, note: '함정: private은 타입 검사기만 지키는 약속이다. 실행 중에는 사라진다.' },
      { id: 'hash', label: 'JavaScript #private (정답)', note: '실행 중에도 엔진이 지키는 비공개 칸. 바깥에서는 이름조차 쓸 수 없다.' },
    ],
    codeBlocks: (v) => [
      { id: 'ts', title: '내가 쓴 TypeScript', code: privTs(v as PrivVariant).join('\n') },
      { id: 'js', title: '실제로 실행되는 JavaScript', code: privJs(v as PrivVariant).join('\n') },
    ],
    build: (v) => simulatePriv(v as PrivVariant),
    renderState(host, step: Step<PrivState>) {
      host.append(diagramBoxPriv(renderDiagram(privDiagram(step.state), `${step.title} 상태의 객체 다이어그램`)));
      host.append(h('div', {}, h('div', { class: 'small muted', text: '출력' }), h('div', { class: 'sv-log od-out', text: step.state.out.join('\n') || ' ' })));
    },
    predict: (v) => ({
      prompt: '가운데 console.log(acc.getBalance())의 출력은?',
      kind: 'choice',
      choices: [
        { value: '100', label: '100' },
        { value: '-1', label: '-1' },
        { value: 'err', label: 'TypeError' },
        { value: 'undef', label: 'undefined' },
      ],
      answer: v === 'ts' ? '-1' : '100',
      explain: () => v === 'ts'
        ? 'private은 컴파일하면 지워집니다. 실행 중의 balance는 평범한 공개 칸이라 바깥 대입이 진짜 잔액을 바꿨습니다.'
        : 'balance와 #balance는 다른 이름입니다. 바깥 대입은 새 공개 칸을 만들었을 뿐, 메서드가 읽는 #balance는 100 그대로입니다.',
    }),
  });
}
