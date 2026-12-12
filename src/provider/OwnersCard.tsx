import { Clock } from 'phosphor-react-native/src/icons/Clock';
import { Crown } from 'phosphor-react-native/src/icons/Crown';
import { Trash } from 'phosphor-react-native/src/icons/Trash';
import { UserPlus } from 'phosphor-react-native/src/icons/UserPlus';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { addOwner, listOwners, removeOwner, type OwnerDTO } from '@/api/endpoints';
import { Touch, Txt } from '@/components';
import { useI18n } from '@/i18n';
import { prettyPhone } from '@/lib/prettyPhone';
import { radius, touch } from '@/theme';

/**
 * The board's "Multiple Owners" — the website's OwnersSection (components/provider/OwnersSection.tsx)
 * for the app. The main owner adds a co-owner by WhatsApp number; that person signs in with their
 * own code and runs the same business. Only the main owner adds or removes owners and pays for the
 * plan; a co-owner can leave.
 */
export function OwnersCard({ onLeft }: { onLeft?: () => void }) {
  const { t } = useI18n();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const [owners, setOwners] = useState<OwnerDTO[]>([]);
  const [access, setAccess] = useState<'owner' | 'co_owner'>('owner');
  const [max, setMax] = useState(5);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listOwners()
      .then((r) => {
        if (cancelled) return;
        setOwners(r.owners);
        setAccess(r.access);
        setMax(r.max_co_owners);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const isMain = access === 'owner';
  const coOwners = owners.filter((o) => o.role === 'co_owner');

  const add = async () => {
    if (!phone.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setOwners(await addOwner(phone.trim(), name.trim()));
      setPhone('');
      setName('');
    } catch (err) {
      setError((err as Error).message || t('ownersAddFailed'));
    } finally {
      setBusy(false);
    }
  };

  const remove = (o: OwnerDTO) => {
    const self = !!o.you;
    Alert.alert(self ? t('ownersLeave') : t('ownersRemove'), self ? t('ownersLeaveConfirm') : t('ownersRemoveConfirm', { name: o.name || o.phone }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: self ? t('ownersLeave') : t('ownersRemove'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError(null);
          try {
            const next = await removeOwner(o.id);
            if (self) onLeft?.();
            else setOwners(next);
          } catch (err) {
            setError((err as Error).message || t('ownersRemoveFailed'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.card} testID="profile-owners">
      <Txt font="displayBlack" size={20} color={c.inkStrong}>
        {t('ownersTitle')}
      </Txt>
      <Txt size={13} lineHeight={19} color={c.ink7} style={{ marginTop: 4 }}>
        {isMain ? t('ownersNoteOwner') : t('ownersNoteCoOwner')}
      </Txt>

      <View style={{ gap: 8, marginTop: 14 }}>
        {owners.map((o) => (
          <View key={o.id} style={styles.row} testID="owner-row">
            <View style={styles.initial}>
              <Txt font="bodyBold" size={15} color={c.r}>
                {(o.name || '?').trim().charAt(0).toUpperCase()}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={15} color={c.inkStrong} numberOfLines={1}>
                {o.name || o.phone}
                {o.you ? ` · ${t('ownersYou')}` : ''}
              </Txt>
              <View style={[styles.inline, { marginTop: 2 }]}>
                {o.role === 'owner' ? <Crown size={13} color={c.r} /> : !o.joined ? <Clock size={13} color={c.ink7} /> : null}
                <Txt size={12} color={c.ink7} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {o.role === 'owner' ? t('ownersMain') : o.joined ? t('ownersCoOwner') : t('ownersInvited', { phone: prettyPhone(o.phone) })}
                </Txt>
              </View>
            </View>
            {o.role === 'co_owner' && isMain ? (
              <Touch accessibilityRole="button" accessibilityLabel={t('ownersRemove')} onPress={() => remove(o)} disabled={busy} style={styles.iconBtn}>
                <Trash size={18} color={c.ink7} />
              </Touch>
            ) : null}
          </View>
        ))}
      </View>

      {isMain ? (
        coOwners.length < max ? (
          <View style={{ gap: 8, marginTop: 14 }} testID="owner-add">
            <TextInput value={name} onChangeText={setName} placeholder={t('ownersNamePh')} placeholderTextColor={c.inkFaint} style={styles.input} />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder={t('ownersPhonePh')}
              placeholderTextColor={c.inkFaint}
              keyboardType="phone-pad"
              style={styles.input}
              testID="owner-phone"
            />
            <Touch
              accessibilityRole="button"
              onPress={() => void add()}
              disabled={busy || !phone.trim()}
              style={[styles.addBtn, (busy || !phone.trim()) && { opacity: 0.6 }]}
              testID="owner-add-btn"
            >
              <Txt font="bodyBold" size={13} color={c.onR}>
                {t('ownersAdd')}
              </Txt>
              <UserPlus size={16} color={c.onR} />
            </Touch>
            <Txt size={12} lineHeight={17} color={c.ink7}>
              {t('ownersHow')}
            </Txt>
          </View>
        ) : (
          <Txt size={12} color={c.ink7} style={{ marginTop: 12 }}>
            {t('ownersFull', { count: max })}
          </Txt>
        )
      ) : (
        <Touch
          accessibilityRole="button"
          onPress={() => {
            const me = owners.find((o) => o.you);
            if (me) remove(me);
          }}
          disabled={busy}
          style={[styles.leaveBtn]}
          testID="owner-leave"
        >
          <Txt font="bodyBold" size={13} color={c.fail}>
            {t('ownersLeave')}
          </Txt>
        </Touch>
      )}
      {error ? (
        <Txt size={13} color={c.fail} style={{ marginTop: 8 }} testID="owner-error">
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  card: { padding: 18, borderRadius: radius.panel, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.soft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
  initial: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.rTint, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  iconBtn: { width: touch, height: touch, borderRadius: touch / 2, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderColor: c.hairline, borderRadius: radius.input, backgroundColor: c.surface, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: c.inkStrong },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: touch, borderRadius: touch / 2, backgroundColor: c.r },
  leaveBtn: { marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 16, height: touch, justifyContent: 'center', borderRadius: touch / 2, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.surface },
});
