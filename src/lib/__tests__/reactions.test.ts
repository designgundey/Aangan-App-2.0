import { applyReaction, topReactions } from '../reactions';

const base = { like_count: 3, liked_by_me: false, reactions: { heart: 2, wow: 1 }, my_reaction: null };

describe('post reactions', () => {
  it('adds, switches and takes back without double counting', () => {
    const yum = applyReaction(base, 'yum');
    expect(yum).toMatchObject({ like_count: 4, my_reaction: 'yum', reactions: { heart: 2, wow: 1, yum: 1 } });
    const heart = applyReaction(yum, 'heart');
    expect(heart).toMatchObject({ like_count: 4, reactions: { heart: 3, yum: 0 } });
    expect(applyReaction(heart, null)).toMatchObject({ like_count: 3, liked_by_me: false, my_reaction: null });
  });
  it('treats an older heart-only like as a heart', () => {
    expect(applyReaction({ like_count: 1, liked_by_me: true }, null)).toMatchObject({ like_count: 0 });
  });
  it('summarises the most used first', () => {
    expect(topReactions({ ...base, reactions: { heart: 1, wow: 5 } })).toEqual(['😮', '❤️']);
  });
});
