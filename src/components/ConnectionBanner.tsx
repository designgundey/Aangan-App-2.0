import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { isApiEnabled } from '@/api/client';
import { health } from '@/api/endpoints';
import { useAg, useAgStyles, type Ag } from '@/ag';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Txt } from './Txt';

/**
 * Says out loud where the content on screen came from.
 *
 * The app falls back to bundled seed content when no backend is configured, which is the right
 * behaviour for a demo and the wrong behaviour to leave unmarked: a tester looking at fixtures
 * they believe are production inventory files bugs nobody can reproduce. This is the banner the
 * `health()` helper was written for and never got.
 *
 * Silent in the only case that needs no explanation — a configured backend that answers.
 */

type Status = 'checking' | 'live' | 'unreachable' | 'seed';

export function ConnectionBanner() {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const [status, setStatus] = useState<Status>(isApiEnabled() ? 'checking' : 'seed');

  useEffect(() => {
    if (!isApiEnabled()) return;
    const controller = new AbortController();
    let cancelled = false;

    health(controller.signal)
      .then(() => !cancelled && setStatus('live'))
      // A 503 from /api/health is a degraded stack, not a missing one — either way the app
      // cannot trust what it reads, so both land here.
      .catch(() => !cancelled && !controller.signal.aborted && setStatus('unreachable'));

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  if (status === 'live' || status === 'checking') return null;

  const seed = status === 'seed';
  return (
    <View style={[styles.banner, seed ? styles.seed : styles.down]}>
      <Txt size={13}>{seed ? '🧪' : '⚠️'}</Txt>
      <Txt size={11.5} lineHeight={16} color={c.fail} style={{ flex: 1 }}>
        {seed ? t('bannerSeedContent') : t('bannerServerDown')}
      </Txt>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: radius.cardSm,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  seed: { backgroundColor: c.failBg, borderColor: c.outline },
  down: { backgroundColor: c.surface, borderColor: c.fail },
});
