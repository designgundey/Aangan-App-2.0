import { useCallback, useState } from 'react';
import { Alert, Image, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

import { updateProfile, uploadListingImage as uploadAvatarImage } from '@/api/endpoints';
import { useToast } from '@/components';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';

import { PickCancelled, pickImage } from './pick';

/**
 * Adding, changing and removing the profile photo.
 *
 * The image goes through the same authenticated upload as listing photos
 * (`POST /api/listings/upload`, open to any signed-in user), which files it in the public bucket
 * and answers with its URL; that URL is then written to the account with `PATCH /api/users/me`.
 * On the no-server demo there is no account to write to, so the photo lives on the device.
 */
export function useProfilePhoto() {
  const { t } = useI18n();
  const toast = useToast();
  const { state, setUser, refreshUser, usingApi } = useStore();
  const [busy, setBusy] = useState(false);

  const live = usingApi && state.signedIn;
  const hasPhoto = !!state.user.avatar;

  const fail = useCallback((err: unknown) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    toast.error((err as Error)?.message || 'Something went wrong. Try again.');
  }, [toast]);

  const choose = useCallback(async () => {
    let picked;
    try {
      picked = await pickImage({ aspect: [1, 1] });
    } catch (err) {
      if (!(err instanceof PickCancelled)) fail(err);
      return;
    }
    setBusy(true);
    try {
      if (live) {
        const url = await uploadAvatarImage(picked.dataUrl, picked.filename);
        // Don't save an address the phone can't load: that is a photo that "uploads" and never
        // appears. Prefetching also warms the cache, so the new picture shows instantly.
        const loadable = await Image.prefetch(url).catch(() => false);
        if (!loadable) throw new Error('The photo uploaded but could not be loaded. Please try again.');
        await updateProfile({ avatar: url });
        await refreshUser();
      } else {
        setUser({ avatar: picked.dataUrl });
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success('Profile photo updated');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }, [live, refreshUser, setUser, fail, toast]);

  const remove = useCallback(async () => {
    setBusy(true);
    try {
      if (live) {
        await updateProfile({ avatar: null });
        await refreshUser();
      } else {
        setUser({ avatar: null });
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success('Profile photo removed');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }, [live, refreshUser, setUser, fail, toast]);

  /** With no photo yet there is nothing to remove, so go straight to the library. */
  const edit = useCallback(() => {
    if (busy) return;
    // React Native's Alert has no dependable action-sheet implementation on web. Going straight
    // to the picker means an existing browser profile photo can still be replaced.
    if (!hasPhoto || Platform.OS === 'web') {
      void choose();
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(t('profilePhotoChange'), undefined, [
      { text: t('photoChoose'), onPress: () => void choose() },
      { text: t('photoRemove'), style: 'destructive', onPress: () => void remove() },
      { text: t('cancel'), style: 'cancel' },
    ]);
  }, [busy, hasPhoto, choose, remove, t]);

  return { edit, choose, busy };
}
