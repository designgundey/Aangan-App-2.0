import { indicLineHeight, MAX_FONT_SCALE } from '../typography';

// Hindi, Nepali and Bengali lost the tops and bottoms of their letters on Android: the Latin type
// roles' line heights (as tight as 1.12x) were kept when the script's font was swapped in.
describe('indicLineHeight', () => {
  it('lifts a tight line height to 1.5x the font size', () => {
    expect(indicLineHeight(40, 46)).toBe(60);
    expect(indicLineHeight(15, 18)).toBe(23);
  });

  it('keeps a line height that is already roomy', () => {
    expect(indicLineHeight(13, 24)).toBe(24);
  });

  it('leaves text without a set line height alone', () => {
    expect(indicLineHeight(14, undefined)).toBeUndefined();
    expect(indicLineHeight(undefined, 20)).toBe(20);
  });
});

describe('MAX_FONT_SCALE', () => {
  it('honours large text without letting labels outgrow their boxes', () => {
    expect(MAX_FONT_SCALE).toBeGreaterThan(1);
    expect(MAX_FONT_SCALE).toBeLessThanOrEqual(1.4);
  });
});
