import { useRouter } from 'expo-router';
import { CaretRight, DeviceMobile, EnvelopeSimple } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { isApiEnabled } from '@/api/client';
import { listBlockedUsers, unblockUser, type BlockedPerson } from '@/api/endpoints';
import { Body, Card, Screen, ScreenHeader, Touch, Txt, useToast } from '@/components';
import { useI18n } from '@/i18n';
import { maskPhone } from '@/lib/profile';
import { useStore } from '@/state/store';
import { gutter, radius, touch } from '@/theme';

/**
 * 14C · ACCOUNT AND PRIVACY.
 *
 * How the account signs in, and the one place it can be deleted. Deletion asks first — it takes
 * the account's bookings, saved places and hosted listings with it — and the copy points to the
 * web deletion page, which Google Play requires an app with accounts to offer.
 *
 * The phone is the account's identity and changes only by signing in with another number, so its
 * row is read-only. Signing in is itself the WhatsApp OTP check, which is why it reads Verified.
 */
export default function AccountScreen() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const { state, deleteAccount } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const email = state.user.email?.trim();

  const onDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      setConfirm(false);
      router.replace('/(tourist)/home');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('accountTitle')} />
      <Body bottomPad={28} contentContainerStyle={{ paddingTop: 6 }}>
        <SectionTitle>{t('accountSignIn')}</SectionTitle>
        <Card style={styles.group}>
          <View style={[styles.row, styles.rowDivider]}>
            <IconBox>
              <DeviceMobile size={17} color={c.r} />
            </IconBox>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={13.5}>
                {t('accountPhone')}
              </Txt>
              <Txt size={11.5} color={c.inkMuted} style={{ marginTop: 1 }}>
                {maskPhone(state.user.phone)}
              </Txt>
            </View>
            {state.signedIn ? (
              <Txt font="bodyBold" size={12} color={c.r}>
                {t('phoneVerified')}
              </Txt>
            ) : null}
          </View>

          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('accountEmail')}
            onPress={() => router.push('/edit-profile')}
            style={styles.row}
          >
            <IconBox>
              <EnvelopeSimple size={17} color={c.r} />
            </IconBox>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={13.5}>
                {t('accountEmail')}
              </Txt>
              <Txt size={11.5} color={c.inkMuted} style={{ marginTop: 1 }} numberOfLines={1}>
                {email || t('accountEmailSub')}
              </Txt>
            </View>
            {email ? null : (
              <Txt font="bodyBold" size={12} color={c.r}>
                {t('accountAdd')}
              </Txt>
            )}
            <CaretRight size={14} color={c.inkFaint} />
          </Touch>
        </Card>

        {state.signedIn && isApiEnabled() ? <BlockedPeople /> : null}

        <SectionTitle>{t('accountDeleteSection')}</SectionTitle>
        <Card style={styles.danger}>
          <Txt font="bodyBold" size={14} color={c.fail}>
            {t('accountDeleteWarn')}
          </Txt>
          <Txt size={12.5} lineHeight={19} color={c.ink7} style={{ marginTop: 6 }}>
            {t('accountDeleteBody')}
          </Txt>
          <Txt size={12} lineHeight={18} color={c.inkMuted} style={{ marginTop: 8 }}>
            {t('accountDeleteWeb')}
          </Txt>
          <Touch
            accessibilityRole="button"
            onPress={() => setConfirm(true)}
            style={styles.deleteOutline}
          >
            <Txt font="bodyBold" size={13.5} color={c.fail} center>
              {t('accountDeleteCta')}
            </Txt>
          </Touch>
        </Card>
      </Body>

      <Modal visible={confirm} transparent animationType="fade" onRequestClose={() => setConfirm(false)}>
        <Pressable style={styles.backdrop} onPress={() => !busy && setConfirm(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Txt font="displayBold" size={17}>
              {t('deleteAccountTitle')}
            </Txt>
            <Txt size={13} lineHeight={20} color={c.ink7} style={{ marginTop: 8 }}>
              {t('deleteAccountBody')}
            </Txt>
            {error ? (
              <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 10 }}>
                {error}
              </Txt>
            ) : null}
            <View style={{ marginTop: 18, gap: 10 }}>
              <Touch accessibilityRole="button" onPress={onDelete} disabled={busy} style={styles.deleteBtn}>
                <Txt font="bodyBold" size={13.5} color={c.onR} center>
                  {busy ? t('deletingAccount') : t('deleteAccountConfirm')}
                </Txt>
              </Touch>
              <Touch accessibilityRole="button" onPress={() => setConfirm(false)} disabled={busy}>
                <Txt font="bodySemi" size={13} color={c.inkMuted} center>
                  {t('cancel')}
                </Txt>
              </Touch>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function SectionTitle({ children }: { children: string }) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  return (
    <Txt font="bodyBold" size={12.5} color={c.ink7} style={styles.sectionTitle}>
      {children}
    </Txt>
  );
}

function IconBox({ children }: { children: React.ReactNode }) {
  const styles = useAgStyles(makeStyles);
  return <View style={styles.iconBox}>{children}</View>;
}

/**
 * The people this account blocked from a review's Report sheet, each with Unblock. Hidden while
 * the list is empty, which it is for almost everyone.
 */
function BlockedPeople() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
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
    <>
      <SectionTitle>{t('blockedTitle')}</SectionTitle>
      <Txt size={12} lineHeight={17} color={c.inkMuted} style={{ marginBottom: 8, marginLeft: 2 }}>
        {t('blockedExplain')}
      </Txt>
      <Card style={styles.group}>
        {people.map((p, i) => (
          <View key={p.id} style={[styles.row, i < people.length - 1 && styles.rowDivider]}>
            <Txt font="bodyBold" size={13.5} style={{ flex: 1 }} numberOfLines={1}>
              {p.name || t('blockedSomeone')}
            </Txt>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={`${t('unblock')} ${p.name}`}
              disabled={busyId !== null}
              onPress={() => void unblock(p)}
              style={styles.unblockBtn}
            >
              <Txt font="bodyBold" size={12} color={c.inkStrong}>
                {busyId === p.id ? t('unblocking') : t('unblock')}
              </Txt>
            </Touch>
          </View>
        ))}
      </Card>
    </>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  unblockBtn: {
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: touch,
    justifyContent: 'center',
  },
  sectionTitle: { marginTop: 18, marginBottom: 8, marginLeft: 2 },
  group: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: c.hairline },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: c.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  danger: { padding: 16 },
  deleteOutline: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: c.fail,
    borderRadius: radius.pill,
    paddingVertical: 12,
    minHeight: touch,
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    // A dark scrim behind the dialog, the same in both modes.
    backgroundColor: 'rgba(23,33,27,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: gutter,
  },
  modalCard: {
    width: '100%',
    backgroundColor: c.page,
    borderRadius: radius.card,
    padding: 20,
  },
  deleteBtn: {
    backgroundColor: c.fail,
    borderRadius: radius.pill,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
});
