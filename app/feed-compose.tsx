import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';

/**
 * The old separate compose screen. Posts are now written and edited inline at the top of the Feed,
 * as on the website (pages/Feed.tsx), so this forwards there with the composer open: /feed-compose
 * to /feed?compose=1, and /feed-compose?id=<post> to /feed?compose=1&edit=<post>.
 */
export default function FeedCompose() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const edit = typeof id === 'string' && id.length > 0 ? `&edit=${encodeURIComponent(id)}` : '';
  return <Redirect href={`/feed?compose=1${edit}` as never} />;
}
