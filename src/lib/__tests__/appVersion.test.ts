import { compareVersions, updateStatus } from '../appVersion';

describe('compareVersions', () => {
  it('compares numerically, not as text', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.0', '1.0.1')).toBe(-1);
  });
});

describe('updateStatus', () => {
  it('blocks a build below the minimum', () => {
    expect(updateStatus('1.0.0', { min_version: '1.1.0', latest_version: '1.1.0' })).toBe('required');
  });

  it('only suggests an update between the minimum and the latest', () => {
    expect(updateStatus('1.1.0', { min_version: '1.0.0', latest_version: '1.2.0' })).toBe('available');
  });

  it('leaves a current build alone', () => {
    expect(updateStatus('1.1.0', { min_version: '1.1.0', latest_version: '1.1.0' })).toBe('ok');
  });

  it('fails open when the server or the build says nothing', () => {
    expect(updateStatus('1.0.0', null)).toBe('ok');
    expect(updateStatus(null, { min_version: '9.0.0' })).toBe('ok');
    expect(updateStatus('1.0.0', {})).toBe('ok');
  });
});
