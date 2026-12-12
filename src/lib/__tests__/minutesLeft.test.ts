import { minutesLeft } from '../minutesLeft';

describe('minutesLeft', () => {
  it('counts six steps down as 2, 2, 2, 1, 1, then the last step', () => {
    const total = 6;
    expect(Array.from({ length: total }, (_, at) => minutesLeft(total - at - 1))).toEqual([2, 2, 2, 1, 1, 0]);
  });

  it('never says zero minutes while a step is still to come', () => {
    expect(minutesLeft(1)).toBe(1);
  });
});
