import { useLocalSearchParams, useRouter } from 'expo-router';
import { CaretDown } from 'phosphor-react-native/src/icons/CaretDown';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { Phone } from 'phosphor-react-native/src/icons/Phone';
import { SignOut } from 'phosphor-react-native/src/icons/SignOut';
import { Trash } from 'phosphor-react-native/src/icons/Trash';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, Chip, Chips, FieldError, PageHead, Press, TextField, useAg, useAgStyles, type Ag } from '@/ag';
import { saveBusinessProfile, updateProfile, uploadListingImage } from '@/api/endpoints';
import { Avatar, Screen, ScreenHeader, useToast } from '@/components';
import { BlockedPeople } from '@/components/BlockedPeople';
import { DIETS, FOODS, GENDERS, PLACE_INTERESTS, TRAVELLER_TYPES, ageFromBirthYear } from '@/lib/travellerProfile';
import { EMPTY_TRAVEL } from '@/state/store';
import { useI18n } from '@/i18n';
import { hasRealName } from '@/lib/profile';
import { PickCancelled, pickImage } from '@/media/pick';
import { useStore } from '@/state/store';
import { formMax, touch as touchSize } from '@/theme';
import { useNavClearance } from '@/components/useNavClearance';

/**
 * 14B · PROFILE — and, with ?setup=1, the first-time Profile Setup after signing up, which can be
 * skipped. As the website's pages/EditProfile.tsx: who you are (photo and name), Your details (name,
 * phone, email), then everything else folded under "More about you". The photo goes up when it is
 * picked and is saved with the rest on Save details; the server keeps a main owner's business photo
 * the same as this one. Under the form: blocked people, then Log out and Delete account side by side.
 */
export default function EditProfile() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const navClearance = useNavClearance();
  const { state, setUser, refreshUser, syncProvider, signOut, usingApi } = useStore();
  const toast = useToast();
  const live = usingApi && state.signedIn;

  const { setup, next } = useLocalSearchParams<{ setup?: string; next?: string }>();
  const isSetup = setup === '1';
  const travel = state.user.travel ?? EMPTY_TRAVEL;
  // The login placeholder is not a name to edit; start the field empty instead.
  const [name, setName] = useState(hasRealName(state.user.name) ? state.user.name : '');
  const [email, setEmail] = useState(state.user.email ?? '');
  const [avatar, setAvatar] = useState(state.user.avatar ?? '');
  const [sameWhatsapp, setSameWhatsapp] = useState(!travel.whatsapp || travel.whatsapp === state.user.phone);
  const [whatsapp, setWhatsapp] = useState(travel.whatsapp && travel.whatsapp !== state.user.phone ? travel.whatsapp : '');
  const [gender, setGender] = useState(travel.gender ?? '');
  const [age, setAge] = useState(travel.birthYear ? String(ageFromBirthYear(travel.birthYear)) : '');
  const [address, setAddress] = useState(travel.address ?? '');
  const [pincode, setPincode] = useState(travel.pincode ?? '');
  const [interests, setInterests] = useState<string[]>(state.user.interests ?? []);
  const [foods, setFoods] = useState<string[]>(travel.likedFoods ?? []);
  const [travellerType, setTravellerType] = useState(travel.travellerType ?? '');
  const [diet, setDiet] = useState(travel.diet ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  // A new photo is only on the account once the details are saved; say so until then (website c43c1e0).
  const [photoPending, setPhotoPending] = useState(false);
  const [error, setError] = useState('');
  const [moreOpen, setMoreOpen] = useState(isSetup);

  // The account can arrive after this screen opens (a fresh start, a slow network). Fill the
  // fields from it then, unless the person has already started editing.
  const touched = useRef(false);
  const touch = <T,>(fn: (v: T) => void) => (v: T) => {
    touched.current = true;
    fn(v);
  };
  useEffect(() => {
    if (touched.current) return;
    const tr = state.user.travel ?? EMPTY_TRAVEL;
    setName(hasRealName(state.user.name) ? state.user.name : '');
    setEmail(state.user.email ?? '');
    setAvatar(state.user.avatar ?? '');
    setSameWhatsapp(!tr.whatsapp || tr.whatsapp === state.user.phone);
    setWhatsapp(tr.whatsapp && tr.whatsapp !== state.user.phone ? tr.whatsapp : '');
    setGender(tr.gender ?? '');
    setAge(tr.birthYear ? String(ageFromBirthYear(tr.birthYear)) : '');
    setAddress(tr.address ?? '');
    setPincode(tr.pincode ?? '');
    setInterests(state.user.interests ?? []);
    setFoods(tr.likedFoods ?? []);
    setTravellerType(tr.travellerType ?? '');
    setDiet(tr.diet ?? '');
    setPhotoPending(false);
  }, [state.user]);

  const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  // Shown next to the field before saving; the server checks the same rules.
  const pinBad = !!pincode && !/^[1-9]\d{5}$/.test(pincode);
  const ageNum = Number(age);
  const ageBad = !!age && (!Number.isInteger(ageNum) || ageNum < 13 || ageNum > 100);
  const waDigits = whatsapp.replace(/\D/g, '');
  const waBad = !sameWhatsapp && !!whatsapp && (waDigits.length < 10 || waDigits.length > 15);
  const emailBad = !!email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const nameBad = name.trim().length < 2;
  const invalid = pinBad || ageBad || waBad || emailBad || nameBad;
  // A field with an error inside the fold opens it, as the website's <details open>.
  const foldOpen = moreOpen || pinBad || ageBad || waBad;

  const leave = () => {
    if (next && next.startsWith('/')) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  /** Puts the picked photo up now and shows it; it is written to the account with Save details. */
  const pickPhoto = async () => {
    let picked;
    try {
      picked = await pickImage({ aspect: [1, 1] });
    } catch (err) {
      if (!(err instanceof PickCancelled)) toast.error((err as Error)?.message || t('acUploadFailed'));
      return;
    }
    setUploading(true);
    try {
      if (live) {
        const url = await uploadListingImage(picked.dataUrl, picked.filename);
        // Don't keep an address the phone can't load: that is a photo that "uploads" and never appears.
        const loadable = await Image.prefetch(url).catch(() => false);
        if (!loadable) throw new Error(t('acUploadFailed'));
        touched.current = true;
        setAvatar(url);
        setPhotoPending(true);
      } else {
        touched.current = true;
        setAvatar(picked.dataUrl);
        setPhotoPending(true);
      }
    } catch (err) {
      toast.error((err as Error)?.message || t('acUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (saving || uploading) return;
    if (invalid) {
      setError(t('acFixFields'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (live) {
        const saved = await updateProfile({
          name: name.trim(),
          // Cleared, it is removed (null), as the website sends it.
          email: email.trim() || null,
          avatar: avatar || null,
          whatsapp: sameWhatsapp ? state.user.phone || null : whatsapp || null,
          gender: gender || null,
          age: age ? ageNum : null,
          address: address.trim() || null,
          pincode: pincode || null,
          interests,
          liked_foods: foods,
          traveller_type: travellerType || null,
          diet: diet || null,
        });
        // The host website reads this dedicated business field. Keep it synchronized with the
        // account DP instead of depending on a backend-side mirror.
        if (saved?.role === 'provider' || state.provider) {
          await saveBusinessProfile({ profile: { host_avatar: avatar || '' } });
        }
        await refreshUser();
        // Reload the business copy used by the public host page and business-mode navigation.
        if (saved?.role === 'provider' || state.provider) await syncProvider().catch(() => {});
      } else {
        setUser({ name: name.trim(), email: email.trim() || null, avatar: avatar || null, interests });
      }
      toast.success(t('acSaved'));
      setPhotoPending(false);
      leave();
    } catch (err) {
      setError((err as Error)?.message || t('acSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const onLogout = async () => {
    await signOut();
    router.replace('/(tourist)/home');
  };

  const phone = state.user.phone || '';
  const shownPhone = /^\+91\d{10}$/.test(phone) ? `+91 ${phone.slice(3)}` : phone;
  const shownName = name.trim();

  const group = (label: string, children: React.ReactNode) => (
    <View style={{ gap: 8 }} accessibilityLabel={label}>
      <AgText variant="label">{label}</AgText>
      <Chips>{children}</Chips>
    </View>
  );

  return (
    <Screen>
      <ScreenHeader />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          // The bottom nav floats over the screen, so the end of the form has to clear it.
          contentContainerStyle={[styles.content, { paddingBottom: 40 + navClearance }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          testID="edit-profile"
        >
          <PageHead eyebrow={isSetup ? t('acStep2of2') : t('agYourAccount')}
            title={isSetup ? t('profileSetupTitle') : t('acProfile')}
            sub={isSetup ? t('profileSetupLead') : undefined} />

          <Box>
            {/* Who you are */}
            <View style={styles.who}>
              <View style={styles.avatar}>
                <Avatar uri={avatar || null} letter={shownName ? shownName.charAt(0).toUpperCase() : undefined} size={72} />
                {uploading ? (
                  <View style={styles.avatarBusy} testID="edit-photo-uploading">
                    <ActivityIndicator color={c.onR} />
                  </View>
                ) : null}
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <AgText variant="boxTitle" numberOfLines={1}>{shownName || t('profileTraveller')}</AgText>
                <Button variant="text" size="sm" icon="download" disabled={uploading} onPress={() => void pickPhoto()} testID="edit-photo"
                  label={uploading ? t('acUploading') : avatar ? t('acChangePhoto') : t('acAddPhoto')} />
                {photoPending ? (
                  <AgText variant="small" color={c.r} testID="edit-photo-pending">{t('axPhotoPending')}</AgText>
                ) : null}
              </View>
            </View>

            <View style={{ gap: 2 }}>
              <AgText variant="boxTitle" accessibilityRole="header">{t('acYourDetails')}</AgText>
              <AgText variant="small" testID="edit-signed-via">{state.user.phone ? t('acSignedWa') : t('acSignedGg')}</AgText>
            </View>

            <TextField label={t('acName')} value={name} onChangeText={touch(setName)} maxLength={100} autoComplete="name"
              testID="edit-name" error={nameBad ? t('acNameError') : undefined} />

            <View style={{ gap: 6 }}>
              <AgText variant="label">{t('acPhone')}</AgText>
              <View style={[styles.readOnly, { backgroundColor: c.soft, borderColor: c.outline }]}>
                <Phone size={16} color={c.inkMuted} />
                <AgText variant="input">{shownPhone}</AgText>
              </View>
              <AgText variant="hint">{t('profilePhoneNote')}</AgText>
            </View>

            <TextField label={`${t('acEmail')} ${t('acOptional')}`} value={email} onChangeText={touch(setEmail)}
              keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com"
              testID="edit-email" error={emailBad ? t('acEmailError') : undefined} />

            {/* Everything else, optional and folded away, as on the website. */}
            <Press accessibilityRole="button" accessibilityState={{ expanded: foldOpen }} onPress={() => setMoreOpen(!foldOpen)}
              style={styles.foldHead} testID="edit-more">
              <AgText variant="label" color={c.r} style={{ flex: 1 }}>
                {t('acMore')} <AgText variant="small">{t('acOptional')}</AgText>
              </AgText>
              <View style={{ transform: [{ rotate: foldOpen ? '180deg' : '0deg' }] }}>
                <CaretDown size={14} weight="bold" color={c.r} />
              </View>
            </Press>
            {foldOpen ? (
              <View style={{ gap: 16 }}>
                <View style={{ gap: 8 }}>
                  <AgText variant="label">{t('fieldWhatsapp')}</AgText>
                  <Press accessibilityRole="checkbox" accessibilityState={{ checked: sameWhatsapp }}
                    onPress={() => touch(setSameWhatsapp)(!sameWhatsapp)} style={styles.checkRow} testID="edit-same-whatsapp">
                    <View style={[styles.check, { borderColor: sameWhatsapp ? c.r : c.controlOff, backgroundColor: sameWhatsapp ? c.r : 'transparent' }]}>
                      {sameWhatsapp ? <Check size={13} weight="bold" color={c.onR} /> : null}
                    </View>
                    <AgText variant="body" color={c.ink7}>{t('whatsappSame')}</AgText>
                  </Press>
                  {!sameWhatsapp ? (
                    <TextField accessibilityLabel={t('fieldWhatsapp')} value={whatsapp} keyboardType="phone-pad" placeholder="98765 43210"
                      onChangeText={(v) => touch(setWhatsapp)(v.replace(/[^\d+\s-]/g, ''))} testID="edit-whatsapp"
                      error={waBad ? t('acWhatsappError') : undefined} />
                  ) : null}
                </View>

                {group(t('fieldGender'), GENDERS.map((g) => (
                  <Chip key={g.id} label={g.label} on={gender === g.id} onPress={() => touch(setGender)(gender === g.id ? '' : g.id)} testID={`edit-gender-${g.id}`} />
                )))}

                <TextField label={t('fieldAge')} value={age} keyboardType="number-pad" placeholder="e.g. 28"
                  onChangeText={(v) => touch(setAge)(v.replace(/\D/g, '').slice(0, 3))} testID="edit-age"
                  error={ageBad ? t('ageRange') : undefined} />

                <TextField label={t('fieldAddress')} value={address} onChangeText={touch(setAddress)} maxLength={300}
                  placeholder={t('addressPlaceholder')} testID="edit-address" />

                <TextField label={t('fieldPincode')} value={pincode} keyboardType="number-pad" placeholder="734101"
                  onChangeText={(v) => touch(setPincode)(v.replace(/\D/g, '').slice(0, 6))} testID="edit-pincode"
                  error={pinBad ? t('acPincodeError') : undefined} />

                <AgText variant="lead" accessibilityRole="header">{t('howYouTravel')}</AgText>
                {group(t('fieldPlaces'), PLACE_INTERESTS.map((i) => (
                  <Chip key={i.id} label={i.label} on={interests.includes(i.id)} onPress={() => touch(setInterests)(toggleIn(interests, i.id))} testID={`edit-interest-${i.id}`} />
                )))}
                {group(t('fieldFoods'), FOODS.map((f) => (
                  <Chip key={f.id} label={f.label} on={foods.includes(f.id)} onPress={() => touch(setFoods)(toggleIn(foods, f.id))} testID={`edit-food-${f.id}`} />
                )))}
                {group(t('fieldTravellerType'), TRAVELLER_TYPES.map((x) => (
                  <Chip key={x.id} label={x.label} on={travellerType === x.id} onPress={() => touch(setTravellerType)(travellerType === x.id ? '' : x.id)} testID={`edit-type-${x.id}`} />
                )))}
                {group(t('fieldDiet'), DIETS.map((d) => (
                  <Chip key={d.id} label={d.label} on={diet === d.id} onPress={() => touch(setDiet)(diet === d.id ? '' : d.id)} testID={`edit-diet-${d.id}`} />
                )))}
              </View>
            ) : null}

            <FieldError testID="edit-error">{error}</FieldError>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button variant="primary" go label={saving ? t('savingListing') : photoPending ? t('axSavePhoto') : t('acSaveDetails')} onPress={() => void save()}
                disabled={saving || uploading} testID="edit-save" />
              {isSetup ? <Button variant="text" label={t('skipForNow')} onPress={leave} testID="edit-skip" /> : null}
            </View>
          </Box>

          {!isSetup && live ? <BlockedPeople /> : null}
          {/* Log out and Delete account, side by side at the foot (the website's SignOutButton). */}
          {!isSetup && live ? (
            <View style={styles.footRow}>
              <Button size="sm" center icon={<SignOut size={18} color={c.r} />} label={t('acLogout')} onPress={() => void onLogout()}
                style={{ flex: 1 }} block testID="account-sign-out" />
              <Button size="sm" center icon={<Trash size={18} color={c.r} />} label={t('acDeleteAccount')} onPress={() => router.push('/account' as never)}
                style={{ flex: 1 }} block testID="account-delete" />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = (_ag: Ag) => StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 16,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 72, height: 72, borderRadius: 36, overflow: 'hidden' },
  avatarBusy: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    // A dark scrim over the photo while it uploads, the same in both modes.
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  readOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 20,
  },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touchSize },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touchSize },
  check: { width: 20, height: 20, borderRadius: 5, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  footRow: { flexDirection: 'row', gap: 8 },
});
