/**
 * Reactions on host posts (board: more than a single heart). The same four as the website
 * (frontend/src/lib/posts.ts) and the server (backend routes/posts.ts POST_REACTIONS).
 */
export const REACTIONS = [
  { kind: 'heart', emoji: '❤️' },
  { kind: 'wow', emoji: '😮' },
  { kind: 'clap', emoji: '👏' },
  { kind: 'yum', emoji: '😋' },
] as const;
export type ReactionKind = (typeof REACTIONS)[number]['kind'];

export type ReactionState = {
  like_count: number;
  liked_by_me: boolean;
  reactions?: Partial<Record<ReactionKind, number>>;
  my_reaction?: ReactionKind | null;
};

/** The counts after the viewer picks a reaction (null takes theirs back), before the server answers. */
export function applyReaction<T extends ReactionState>(e: T, kind: ReactionKind | null): T {
  const reactions = { ...(e.reactions || {}) };
  const prev = e.my_reaction ?? (e.liked_by_me ? 'heart' : null);
  if (prev) reactions[prev] = Math.max(0, (reactions[prev] || 0) - 1);
  if (kind) reactions[kind] = (reactions[kind] || 0) + 1;
  const like_count = Math.max(0, e.like_count - (prev ? 1 : 0) + (kind ? 1 : 0));
  return { ...e, reactions, my_reaction: kind, liked_by_me: !!kind, like_count };
}

/** The most used reactions, most first, for the summary next to the count. */
export function topReactions(e: ReactionState, max = 3): string[] {
  return REACTIONS.map((r) => ({ emoji: r.emoji as string, n: e.reactions?.[r.kind] || 0 }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map((r) => r.emoji);
}
