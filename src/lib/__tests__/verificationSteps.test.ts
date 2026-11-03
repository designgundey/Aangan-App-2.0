import { verificationSteps } from '../verificationSteps';

const states = (r: ReturnType<typeof verificationSteps>) => r.steps.map((s) => s.state).join(' ');

describe('verificationSteps', () => {
  it('starts at paying for the plan', () => {
    const r = verificationSteps('not_ready', false);
    expect(states(r)).toBe('current todo todo todo');
    expect(r.headline).toBe('pay');
    expect(r.done).toBe(0);
  });

  it('asks for documents once paid', () => {
    const r = verificationSteps('not_ready', true);
    expect(states(r)).toBe('done current todo todo');
    expect(r.headline).toBe('send');
  });

  it('waits for the team, then shows them reviewing', () => {
    expect(states(verificationSteps('submitted', true))).toBe('done done current todo');
    expect(verificationSteps('submitted', true).headline).toBe('waiting');
    expect(verificationSteps('in_review', true).headline).toBe('reviewing');
  });

  it('sends the host back to documents when one needs changing', () => {
    const r = verificationSteps('changes_requested', true);
    expect(states(r)).toBe('done attention todo todo');
    expect(r.headline).toBe('changes');
  });

  it('ends live with every step done', () => {
    const r = verificationSteps('approved', true);
    expect(states(r)).toBe('done done done done');
    expect(r.done).toBe(r.total);
  });

  it('treats an unknown status as nothing sent yet', () => {
    expect(verificationSteps(undefined, true).headline).toBe('send');
  });
});
