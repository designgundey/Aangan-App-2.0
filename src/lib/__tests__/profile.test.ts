import { hasRealName, maskPhone, profileCompletion } from '../profile';

describe('hasRealName', () => {
  it('treats the login placeholder as no name', () => {
    expect(hasRealName('Guest')).toBe(false);
    expect(hasRealName(' guest ')).toBe(false);
  });

  it('treats empty and missing as no name', () => {
    expect(hasRealName('')).toBe(false);
    expect(hasRealName('   ')).toBe(false);
    expect(hasRealName(null)).toBe(false);
  });

  it('accepts a real name', () => {
    expect(hasRealName('Aarav Gurung')).toBe(true);
  });
});

describe('maskPhone', () => {
  it('masks an E.164 Indian number down to its last three digits', () => {
    expect(maskPhone('+919883241067')).toBe('+91 ••••• ••067');
  });

  it('reads through the punctuation people type', () => {
    expect(maskPhone('+91 98832 41067')).toBe('+91 ••••• ••067');
  });

  it('masks a bare subscriber number without inventing a country code', () => {
    expect(maskPhone('9883241067')).toBe('••••• ••067');
  });

  it('leaves something too short to mask alone', () => {
    expect(maskPhone('')).toBe('');
    expect(maskPhone('12')).toBe('12');
  });
});

describe('profileCompletion', () => {
  it('counts only the phone for a fresh account', () => {
    expect(profileCompletion({ name: 'Guest', avatar: null, email: null })).toEqual({
      done: 1,
      total: 5,
      missing: ['name', 'photo', 'details', 'email'],
    });
  });

  it('is complete with a name, photo, travel details and email', () => {
    expect(
      profileCompletion({ name: 'Asha', avatar: 'https://x/y.jpg', email: 'asha@example.com', travel: { gender: 'female', birthYear: 1995, address: 'Ghum Road', pincode: '734102', likedFoods: ['momo'], travellerType: 'solo', diet: 'veg' } }),
    ).toEqual({ done: 5, total: 5, missing: [] });
  });

  it('asks for the travel details until every one is filled in', () => {
    expect(profileCompletion({ name: 'Asha', avatar: 'u', email: 'a@b.co', travel: { gender: 'female' } }).missing).toEqual(['details']);
  });

  it('does not count a blank email', () => {
    expect(profileCompletion({ name: 'Asha', avatar: 'u', email: '  ', travel: { gender: 'female', birthYear: 1995, address: 'Ghum Road', pincode: '734102', likedFoods: ['momo'], travellerType: 'solo', diet: 'veg' } }).missing).toEqual(['email']);
  });
});
