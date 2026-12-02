import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useAg, useAgStyles, type Ag } from '@/ag';
import { updateProfile } from '@/api/endpoints';
import { Avatar, Card, FilterPill, PrimaryButton, Screen, ScreenHeader, Slab, Touch, Txt, useToast } from '@/components';
import { DIETS, FOODS, GENDERS, PLACE_INTERESTS, TRAVELLER_TYPES, ageFromBirthYear } from '@/lib/travellerProfile';
import { EMPTY_TRAVEL } from '@/state/store';
import { useI18n } from '@/i18n';
import { hasRealName } from '@/lib/profile';
import { useProfilePhoto } from '@/media/useProfilePhoto';
import { useStore } from '@/state/store';
import { formMax, touch as touchSize } from '@/theme';
import { useNavClearance } from '@/components/useNavClearance';

/**
 * 14B · EDIT PROFILE — and, with ?setup=1, the first-time Profile Setup after signing up (board:
 * "As Traveller" -> "Profile Setup"), which can be skipped.
 *
 * Every board field: name, photo, phone (shown, not editable: it is the sign-in), WhatsApp,
 * gender, age, address + pincode, email (optional), places you love, foods you like, type of
 * traveller and veg / non-veg / vegan. Same fields as the website's /profile/edit.
 */
export default function EditProfile() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const navClearance = useNavClearance();
  const { state, setUser, refreshUser, usingApi } = useStore();
  const photo = useProfilePhoto();
  const toast = useToast();

  // The login placeholder is not a name to edit; start the field empty instead.
  const { setup, next } = useLocalSearchParams<{ setup?: string; next?: string }>();
  const isSetup = setup === '1';
  const travel = state.user.travel ?? EMPTY_TRAVEL;
  const [name, setName] = useState(hasRealName(state.user.name) ? state.user.name : '');
  const [email, setEmail] = useState(state.user.email ?? '');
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
  const [error, setError] = useState<string | null>(null);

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
  }, [state.user]);

  const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const ageNum = Number(age);
  const ageBad = !!age && (!Number.isInteger(ageNum) || ageNum < 13 || ageNum > 100);
  const pinBad = !!pincode && !/^[1-9]\d{5}$/.test(pincode);
  const waDigits = whatsapp.replace(/\D/g, '');
  const waBad = !sameWhatsapp && !!whatsapp && (waDigits.length < 10 || waDigits.length > 15);
  const emailBad = !!email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const valid = name.trim().length >= 2 && !ageBad && !pinBad && !waBad && !emailBad;

  const leave = () => {
    if (next && next.startsWith('/')) router.replace(next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const save = async () => {
    setError(null);
    if (!valid || saving) return;
    setSaving(true);
    try {
      if (usingApi && state.signedIn) {
        await updateProfile({
          name: name.trim(),
          email: email.trim() || undefined,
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
        await refreshUser();
      } else {
        setUser({ name: name.trim(), email: email.trim() || null, interests });
      }
      toast.success('Profile saved');
      leave();
    } catch (err) {
      setError((err as Error).message);
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={isSetup ? t('profileSetupTitle') : t('editProfile')} />
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        <ScrollView
          // The bottom nav floats over the screen, so the end of the form has to clear it or
          // "Save profile" sits underneath and cannot be tapped (audit 2026-11-08).
          contentContainerStyle={[styles.content, { paddingBottom: 40 + navClearance }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isSetup ? null : (
            <Txt size={13} lineHeight={19} color={c.inkMuted} style={{ marginBottom: 12 }}>
              {t('profileEditLead')}
            </Txt>
          )}
          <Touch
            accessibilityRole="button"
            accessibilityLabel={state.user.avatar ? t('profilePhotoChange') : t('profilePhotoAdd')}
            onPress={photo.edit}
            disabled={photo.busy}
            style={styles.photo}
          >
            <View>
              <Avatar
                uri={state.user.avatar}
                letter={hasRealName(state.user.name) ? state.user.monogram : undefined}
                size={88}
              />
              {photo.busy ? (
                <View style={styles.photoBusy}>
                  <ActivityIndicator color={c.onR} />
                </View>
              ) : null}
            </View>
            <Txt font="bodyBold" size={13} color={c.r} style={{ marginTop: 10 }}>
              {photo.busy ? t('photoUploading') : state.user.avatar ? t('profilePhotoChange') : t('profilePhotoAdd')}
            </Txt>
          </Touch>

          <Card style={styles.field}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('profileFieldName')}</Slab>
              <TextInput
                value={name}
                onChangeText={touch(setName)}
                accessibilityLabel={t('profileFieldName')}
                style={styles.input}
              />
            </View>
          </Card>

          <Card style={[styles.field, styles.readOnly]}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('profileFieldPhone')}</Slab>
              <Txt font="bodyBold" size={14} color={c.inkMuted} style={{ marginTop: 3 }}>
                {state.user.phone}
              </Txt>
            </View>
            <Txt size={11} color={c.inkFaint}>
              {t('profilePhoneNote')}
            </Txt>
          </Card>

          {isSetup ? (
            <Txt size={13} lineHeight={19} color={c.inkMuted} style={{ marginTop: 4 }}>
              {t('profileSetupLead')}
            </Txt>
          ) : null}

          <Card style={styles.block}>
            <Slab size={10}>{t('fieldWhatsapp')}</Slab>
            <Touch
              accessibilityRole="checkbox"
              accessibilityState={{ checked: sameWhatsapp }}
              onPress={() => touch(setSameWhatsapp)((v) => !v)}
              style={styles.checkRow}
              testID="edit-same-whatsapp"
            >
              <View style={[styles.check, sameWhatsapp && styles.checkOn]}>
                {sameWhatsapp ? <Txt font="bodyBold" size={12} color={c.onR}>✓</Txt> : null}
              </View>
              <Txt size={13.5}>{t('whatsappSame')}</Txt>
            </Touch>
            {!sameWhatsapp ? (
              <TextInput
                value={whatsapp}
                onChangeText={(v) => touch(setWhatsapp)(v.replace(/[^\d+\s-]/g, ''))}
                keyboardType="phone-pad"
                placeholder="98765 43210"
                placeholderTextColor={c.inkFaint}
                accessibilityLabel={t('fieldWhatsapp')}
                style={[styles.input, styles.boxed, waBad && styles.bad]}
                testID="edit-whatsapp"
              />
            ) : null}
          </Card>

          <Card style={styles.block}>
            <Slab size={10}>{t('fieldGender')}</Slab>
            <View style={styles.pills}>
              {GENDERS.map((g) => (
                <FilterPill key={g.id} label={g.label} active={gender === g.id}
                  activeBackground={c.r} onPress={() => touch(setGender)(gender === g.id ? '' : g.id)} />
              ))}
            </View>
            <Slab size={10} style={{ marginTop: 14 }}>{t('fieldAge')}</Slab>
            <TextInput
              value={age}
              onChangeText={(v) => touch(setAge)(v.replace(/\D/g, '').slice(0, 3))}
              keyboardType="number-pad"
              placeholder="e.g. 28"
              placeholderTextColor={c.inkFaint}
              accessibilityLabel={t('fieldAge')}
              style={[styles.input, styles.boxed, ageBad && styles.bad]}
              testID="edit-age"
            />
            {ageBad ? <Txt size={11.5} color={c.fail} style={{ marginTop: 4 }}>{t('ageRange')}</Txt> : null}
          </Card>

          <Card style={styles.block}>
            <Slab size={10}>{t('fieldAddress')}</Slab>
            <TextInput
              value={address}
              onChangeText={touch(setAddress)}
              maxLength={300}
              placeholder={t('addressPlaceholder')}
              placeholderTextColor={c.inkFaint}
              accessibilityLabel={t('fieldAddress')}
              style={[styles.input, styles.boxed]}
              testID="edit-address"
            />
            <Slab size={10} style={{ marginTop: 12 }}>{t('fieldPincode')}</Slab>
            <TextInput
              value={pincode}
              onChangeText={(v) => touch(setPincode)(v.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              placeholder="734101"
              placeholderTextColor={c.inkFaint}
              accessibilityLabel={t('fieldPincode')}
              style={[styles.input, styles.boxed, pinBad && styles.bad]}
              testID="edit-pincode"
            />
            {pinBad ? <Txt size={11.5} color={c.fail} style={{ marginTop: 4 }}>{t('pincodeSix')}</Txt> : null}
          </Card>

          <Card style={styles.field}>
            <View style={{ flex: 1 }}>
              <Slab size={10}>{t('profileFieldEmail')}</Slab>
              <TextInput
                value={email}
                onChangeText={touch(setEmail)}
                accessibilityLabel={t('profileFieldEmail')}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
                placeholderTextColor={c.inkFaint}
                style={styles.input}
              />
            </View>
          </Card>

          <Txt font="displayBold" size={16} style={{ marginTop: 22 }}>
            {t('howYouTravel')}
          </Txt>
          <Card style={styles.block}>
            <Slab size={10}>{t('fieldPlaces')}</Slab>
            <View style={styles.pills}>
              {PLACE_INTERESTS.map((i) => (
                <FilterPill key={i.id} label={i.label} active={interests.includes(i.id)}
                  activeBackground={c.r} onPress={() => touch(setInterests)((list) => toggleIn(list, i.id))} />
              ))}
            </View>
            <Slab size={10} style={{ marginTop: 14 }}>{t('fieldFoods')}</Slab>
            <View style={styles.pills}>
              {FOODS.map((f) => (
                <FilterPill key={f.id} label={f.label} active={foods.includes(f.id)}
                  activeBackground={c.r} onPress={() => touch(setFoods)((list) => toggleIn(list, f.id))} />
              ))}
            </View>
            <Slab size={10} style={{ marginTop: 14 }}>{t('fieldTravellerType')}</Slab>
            <View style={styles.pills}>
              {TRAVELLER_TYPES.map((x) => (
                <FilterPill key={x.id} label={x.label} active={travellerType === x.id}
                  activeBackground={c.r} onPress={() => touch(setTravellerType)(travellerType === x.id ? '' : x.id)} />
              ))}
            </View>
            <Slab size={10} style={{ marginTop: 14 }}>{t('fieldDiet')}</Slab>
            <View style={styles.pills}>
              {DIETS.map((d) => (
                <FilterPill key={d.id} label={d.label} active={diet === d.id}
                  activeBackground={c.r} onPress={() => touch(setDiet)(diet === d.id ? '' : d.id)} />
              ))}
            </View>
          </Card>

          {error ? (
            <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <View style={{ marginTop: 20 }}>
            <PrimaryButton
              label={saving ? t('savingListing') : t('profileSave')}
              onPress={save}
              disabled={!valid || saving}
              haptic="success"
            />
            {isSetup ? (
              <Touch accessibilityRole="button" onPress={leave} style={{ marginTop: 12, alignSelf: 'center', padding: 8 }} testID="edit-skip">
                <Txt font="bodyBold" size={14} color={c.inkMuted}>
                  {t('skipForNow')} →
                </Txt>
              </Touch>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 40,
    width: '100%',
    maxWidth: formMax,
    alignSelf: 'center',
  },
  field: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  readOnly: { backgroundColor: c.page },
  block: { marginTop: 10, paddingHorizontal: 14, paddingVertical: 13 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  boxed: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bad: { borderColor: c.fail },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, minHeight: touchSize },
  check: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: c.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: c.r, borderColor: c.r },
  photo: { alignItems: 'center', marginTop: 6, marginBottom: 10 },
  photoBusy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 44,
    // A dark scrim over the photo while it uploads, the same in both modes.
    backgroundColor: 'rgba(20,32,26,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    fontFamily: 'NotoSans_600SemiBold',
    fontSize: 14,
    color: c.inkStrong,
    marginTop: 3,
    padding: 0,
  },
});
