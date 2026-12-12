import { Prohibit } from 'phosphor-react-native/src/icons/Prohibit';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AgText, Box, Button, MenuIcon, useAg } from '@/ag';
import { listBlockedUsers, unblockUser, type BlockedPerson } from '@/api/endpoints';
import { useI18n } from '@/i18n';

import { useToast } from './Toast';

/**
 * The people this account blocked from a review's Report sheet, each with Unblock, as the website's
 * components/BlockedPeople.tsx on the Profile page. Renders nothing until there is someone on the list.
 */
export function BlockedPeople() {
  const { t } = useI18n();
  const { c } = useAg();
  const toast = useToast();
  const [people, setPeople] = useState<BlockedPerson[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listBlockedUsers(controller.signal).then(setPeople).catch(() => {});
    return () => controller.abort();
  }, []);

  const unblock = async (p: BlockedPerson) => {
    setBusyId(p.id);
    try {
      await unblockUser(p.id);
      setPeople((list) => list.filter((x) => x.id !== p.id));
      toast.success(t('unblockDone', { name: p.name || t('blockedSomeone') }));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  if (people.length === 0) return null;

  return (
    <Box testID="blocked-people">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <MenuIcon icon={<Prohibit size={20} color={c.r} />} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AgText variant="boxTitle" accessibilityRole="header">{t('blockedTitle')}</AgText>
          <AgText variant="small">{t('blockedExplain')}</AgText>
        </View>
      </View>
      <View>
        {people.map((p, i) => (
          <View key={p.id} style={{
            flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10,
            borderTopWidth: i ? 1 : 0, borderTopColor: c.warmline,
          }}>
            <AgText variant="lead" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{p.name || t('blockedSomeone')}</AgText>
            <Button size="sm" label={busyId === p.id ? t('unblocking') : t('unblock')} accessibilityLabel={`${t('unblock')} ${p.name}`}
              disabled={busyId !== null} onPress={() => void unblock(p)} testID={`unblock-${p.id}`} />
          </View>
        ))}
      </View>
    </Box>
  );
}
