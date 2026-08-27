import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import {
  Body,
  Card,
  Monogram,
  Placeholder,
  Screen,
  ScreenHeader,
  Slab,
  Touch,
  Txt,
} from '@/components';
import { LANGUAGES, LANGUAGE_META, useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { colors, fontFor, fonts, gutter, radius } from '@/theme';

/** 14 · TOURIST PROFILE */
export default function ProfileScreen() {
  const router = useRouter();
  const { t, lang, setLang } = useI18n();
  const { state, setMode, signOut, deleteAccount, usingApi } = useStore();
  const [langOpen, setLangOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirmedTrips = state.bookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'ticket'
  ).length;

  const rows: { key: string; label: string; value: string; tone?: string }[] = [
    {
      key: 'refer',
      label: t('rowRefer'),
      value: `${state.referrals} ${t('joined')} ›`,
      tone: colors.orange,
    },
    { key: 'lang', label: t('rowLanguage'), value: `${LANGUAGE_META[lang].nativeName} ›`, tone: colors.green },
    // The count is the account's, not a number typed into the mock.
    { key: 'saved', label: t('rowSaved'), value: `${state.savedIds.length} ›` },
    { key: 'legal', label: t('legalTitle'), value: '›' },
  ];

  const onSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
      router.replace('/(tourist)/home');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      setConfirmDelete(false);
      router.replace('/(tourist)/home');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader />
      <Body bottomPad={34} contentContainerStyle={{ paddingTop: 6 }}>
        {/*
          Signed out, there is no identity to show — so the row offers the way in rather than
          inventing a name. Editing is hidden for the same reason: there is nothing to edit yet.
        */}
        {usingApi && !state.signedIn ? (
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('signIn')}
            onPress={() => router.push('/(onboarding)/login?next=%2Fprofile')}
          >
            <View style={styles.identity}>
              <Monogram letter="?" size={62} corner={22} fontSize={24} />
              <View style={{ flex: 1 }}>
                <Txt font="displayBlack" size={20} style={{ letterSpacing: -0.3 }}>
                  {t('notSignedIn')}
                </Txt>
                <Txt size={12} color={colors.textMuted}>
                  {t('signInPrompt')}
                </Txt>
              </View>
              <Txt font="bodyBold" size={13} color={colors.green}>
                {t('signIn')}
              </Txt>
            </View>
          </Touch>
        ) : (
          <View style={styles.identity}>
            <Monogram letter={state.user.monogram} size={62} corner={22} fontSize={24} />
            <View style={{ flex: 1 }}>
              <Txt font="displayBlack" size={20} style={{ letterSpacing: -0.3 }}>
                {state.user.name}
              </Txt>
              <Txt size={12} color={colors.textMuted}>
                {[state.user.phone, state.user.city].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            <Touch
              accessibilityRole="button"
              accessibilityLabel={t('editProfile')}
              onPress={() => router.push('/edit-profile')}
            >
              <Txt size={16} color={colors.textFaint}>
                ✎
              </Txt>
            </Touch>
          </View>
        )}

        {/* Pass card */}
        <Touch accessibilityRole="button" onPress={() => router.push('/pass')}>
          <View style={styles.passCard}>
            <View style={{ flex: 1 }}>
              <Slab color={colors.sage} letterSpacing={1}>
                {state.hasPass ? t('passActive') : t('passInactive')}
              </Slab>
              {state.hasPass ? (
                <>
                  <Txt font="displayBlack" size={16} color={colors.lime} style={{ marginTop: 4 }}>
                    {t('memberTill')} {state.passUntil}
                  </Txt>
                  {/* "+3 months from referrals" used to sit here on every pass, for the same
                      reason the literal "5" trips did below: nothing counts referrals. There is
                      no referral logic in the backend at all, `state.referrals` is always 0
                      against a server, and the expiry above is exactly one year out — so the
                      bonus was announced on a pass that had never received one, two rows above
                      a "Refer & earn · 0 joined" that said so. */}
                  <Txt size={11} color={colors.textOnDarkMuted} style={{ marginTop: 2 }}>
                    {t('passPerYear')}
                  </Txt>
                </>
              ) : (
                <>
                  <Txt font="displayBlack" size={16} color={colors.lime} style={{ marginTop: 4 }}>
                    {t('passGetIt')}
                  </Txt>
                  <Txt size={11} color={colors.textOnDarkMuted} style={{ marginTop: 2 }}>
                    {t('passBrowseFree')}
                  </Txt>
                </>
              )}
            </View>
            {state.hasPass ? <Placeholder label="QR" width={52} height={52} radius={12} /> : null}
          </View>
        </Touch>

        <View style={styles.stats}>
          {/* Trips is real. The other two were the literals "5" and "★ 5.0" on every profile,
              sitting beside it and borrowing its credibility. Nothing counts reviews or rates a
              traveller yet, so there is nothing honest to show. */}
          <Stat
            value={String(confirmedTrips)}
            label={t('statTrips')}
            onPress={() => router.push('/trips')}
          />
          <Stat
            value={String(state.savedIds.length)}
            label={t('rowSaved')}
            onPress={() => router.push('/saved')}
          />
        </View>

        <Card style={styles.rows}>
          {rows.map((row, i) => (
            <Touch
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={row.label}
              onPress={() => {
                if (row.key === 'refer') router.push('/refer');
                else if (row.key === 'lang') setLangOpen(true);
                else if (row.key === 'legal') router.push('/legal');
                else if (row.key === 'saved') router.push('/saved');
              }}
              style={[styles.row, i < rows.length - 1 && styles.rowDivider]}
            >
              <Txt font="bodySemi" size={13} style={{ flex: 1 }}>
                {row.label}
              </Txt>
              <Txt
                font={row.tone ? 'bodyBold' : 'body'}
                size={12.5}
                color={row.tone ?? colors.textFaint}
              >
                {row.value}
              </Txt>
            </Touch>
          ))}
        </Card>

        {/* Provider entry point */}
        <Touch
          accessibilityRole="button"
          onPress={() => {
            if (state.provider?.planActive) {
              setMode('provider');
              router.replace('/(provider)/dashboard');
            } else {
              router.push('/provider/join');
            }
          }}
        >
          <View style={styles.providerPrompt}>
            <Txt size={20}>🏔</Txt>
            <View style={{ flex: 1 }}>
              <Txt font="bodyBold" size={13} color={colors.green}>
                {state.provider?.planActive ? t('switchToProvider') : t('providerPromptTitle')}
              </Txt>
              <Txt size={11.5} color={colors.textBody}>
                {state.provider?.planActive
                  ? state.provider.businessName
                  : t('providerPromptBody')}
              </Txt>
            </View>
            <Txt font="displayBlack" size={15} color={colors.green}>
              →
            </Txt>
          </View>
        </Touch>

        {/* Account — only meaningful against a backend, so hidden on seed content. */}
        {usingApi && state.signedIn ? (
          <View style={styles.account}>
            <Touch accessibilityRole="button" onPress={onSignOut} disabled={busy}>
              <Txt font="bodyBold" size={13} color={colors.green} center>
                {t('signOut')}
              </Txt>
            </Touch>
            <Touch
              accessibilityRole="button"
              onPress={() => setConfirmDelete(true)}
              disabled={busy}
            >
              <Txt size={12} color={colors.textFaint} center>
                {t('deleteAccount')}
              </Txt>
            </Touch>
          </View>
        ) : null}
      </Body>

      {/* Deleting takes the account's listings, bookings and payments with it, so it asks. */}
      <Modal
        visible={confirmDelete}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDelete(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setConfirmDelete(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Txt font="displayBold" size={17}>
              {t('deleteAccountTitle')}
            </Txt>
            <Txt size={13} lineHeight={20} color={colors.textBody} style={{ marginTop: 8 }}>
              {t('deleteAccountBody')}
            </Txt>
            <View style={{ marginTop: 18, gap: 10 }}>
              <Touch
                accessibilityRole="button"
                onPress={onDelete}
                disabled={busy}
                style={styles.deleteBtn}
              >
                <Txt font="bodyBold" size={13.5} color={colors.surface} center>
                  {busy ? t('deletingAccount') : t('deleteAccountConfirm')}
                </Txt>
              </Touch>
              <Touch
                accessibilityRole="button"
                onPress={() => setConfirmDelete(false)}
                disabled={busy}
              >
                <Txt font="bodySemi" size={13} color={colors.textMuted} center>
                  {t('cancel')}
                </Txt>
              </Touch>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Language picker */}
      <Modal visible={langOpen} transparent animationType="fade" onRequestClose={() => setLangOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setLangOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Txt font="displayBold" size={17}>
              {t('rowLanguage')}
            </Txt>
            <View style={{ marginTop: 12, gap: 8 }}>
              {LANGUAGES.map((code) => {
                const meta = LANGUAGE_META[code];
                const active = code === lang;
                return (
                  <Touch
                    key={code}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setLang(code);
                      setLangOpen(false);
                    }}
                    style={[styles.langRow, active && styles.langRowActive]}
                  >
                    <Txt
                      size={15}
                      style={{ fontFamily: fontFor(fonts.bodyBold, meta.script), flex: 1 }}
                      color={active ? colors.green : colors.text}
                    >
                      {meta.nativeName}
                    </Txt>
                    {active ? (
                      <Txt size={13} color={colors.green}>
                        ✓
                      </Txt>
                    ) : null}
                  </Touch>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

/**
 * Both tiles are cards sitting above a list of navigable rows, so they read as tappable and
 * were not — the destinations they summarise already exist as screens.
 */
function Stat({ value, label, onPress }: { value: string; label: string; onPress?: () => void }) {
  const body = (
    <Card style={styles.stat}>
      <Txt font="displayBlack" size={17} color={colors.green}>
        {value}
      </Txt>
      <Txt size={10.5} color={colors.textMuted}>
        {label}
      </Txt>
    </Card>
  );

  if (!onPress) return body;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      {body}
    </Touch>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 10 },
  passCard: {
    marginTop: 14,
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    paddingHorizontal: 17,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stats: { flexDirection: 'row', gap: 10, marginTop: 11 },
  stat: { flex: 1, padding: 11, alignItems: 'center' },
  rows: { marginTop: 11, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  providerPrompt: {
    marginTop: 11,
    backgroundColor: colors.greenTint,
    borderRadius: radius.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23,33,27,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: gutter,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.bg,
    borderRadius: radius.card,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  langRowActive: { borderColor: colors.green, backgroundColor: colors.greenTint },
  account: { marginTop: 22, gap: 14, paddingBottom: 6 },
  deleteBtn: {
    backgroundColor: colors.danger,
    borderRadius: radius.tile,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
});
