import { useLocalSearchParams, useRouter } from 'expo-router';
import { X } from 'phosphor-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import {
  createPost,
  fetchMyPosts,
  MAX_POST_LEN,
  MAX_POST_PHOTOS,
  updatePost,
  uploadListingImage,
} from '@/api/endpoints';
import { type Ag, useAg, useAgStyles } from '@/ag';
import { FilterPill, Photo, PrimaryButton, Screen, ScreenHeader, Slab, Touch, Txt, useToast } from '@/components';
import { useMyListings } from '@/data/useMyListings';
import { useI18n } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { PickCancelled, pickImage } from '@/media/pick';
import { formMax, radius } from '@/theme';

/**
 * Write or edit a feed post. Photos upload the moment they are picked (as listing photos do), so
 * the save only sends URLs. The optional listing chips are the host's own listings.
 */
export default function FeedCompose() {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = typeof id === 'string' && id.length > 0;
  const { listings } = useMyListings();

  const [loading, setLoading] = useState(editing);
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [listingId, setListingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) return;
    fetchMyPosts()
      .then((mine) => {
        const post = mine.posts.find((p) => p.id === id);
        if (!post) {
          setError(t('feedPostMissing'));
          return;
        }
        setBody(post.body);
        setPhotos(post.photos ?? []);
        setListingId(post.listing?.id ?? null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [editing, id, t]);

  const addPhoto = async () => {
    if (photos.length >= MAX_POST_PHOTOS || uploading) return;
    setError(null);
    try {
      const file = await pickImage();
      setUploading(true);
      const url = await uploadListingImage(file.dataUrl, file.filename);
      setPhotos((p) => [...p, url].slice(0, MAX_POST_PHOTOS));
    } catch (err) {
      if (!(err instanceof PickCancelled)) setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!body.trim() || saving || uploading) return;
    setSaving(true);
    setError(null);
    try {
      const input = { body: body.trim(), photos, listing_id: listingId };
      if (editing) await updatePost(id as string, input);
      else await createPost(input);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(editing ? t('feedUpdated') : t('feedPosted'));
      router.back();
    } catch (err) {
      setError((err as Error).message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t('feedEditTitle')} />
        <View style={styles.centre}>
          <ActivityIndicator color={c.r} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={editing ? t('feedEditTitle') : t('feedCompose')} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <TextInput
            value={body}
            onChangeText={(v) => setBody(v.slice(0, MAX_POST_LEN))}
            placeholder={t('feedComposePlaceholder')}
            placeholderTextColor={c.inkFaint}
            accessibilityLabel={t('feedCompose')}
            multiline
            autoFocus={!editing}
            style={styles.input}
          />
          <Txt size={11} color={c.inkFaint} style={{ marginTop: 4, textAlign: 'right' }}>
            {body.length}/{MAX_POST_LEN}
          </Txt>

          <Slab style={{ marginTop: 14 }}>{t('feedPhotos', { count: MAX_POST_PHOTOS })}</Slab>
          <View style={styles.photos}>
            {photos.map((p, i) => (
              <View key={p + i}>
                <Photo uri={fixMediaUrl(p) ?? p} width={76} height={76} radius={12} />
                <Touch
                  accessibilityRole="button"
                  accessibilityLabel={t('feedRemovePhoto')}
                  hitSlop={6}
                  onPress={() => setPhotos(photos.filter((_, j) => j !== i))}
                  style={styles.remove}
                >
                  <X size={12} color="#FFFFFF" /* on the dark scrim over the photo */ />
                </Touch>
              </View>
            ))}
            {photos.length < MAX_POST_PHOTOS ? (
              <Touch accessibilityRole="button" accessibilityLabel={t('addPhoto')} onPress={() => void addPhoto()} disabled={uploading} style={styles.add}>
                {uploading ? (
                  <ActivityIndicator color={c.r} />
                ) : (
                  <Txt font="bodyBold" size={11} color={c.inkMuted} center>
                    + {t('addPhoto')}
                  </Txt>
                )}
              </Touch>
            ) : null}
          </View>

          {listings.length > 0 ? (
            <>
              <Slab style={{ marginTop: 16 }}>{t('feedAboutWhich')}</Slab>
              <View style={styles.chips}>
                <FilterPill label={t('feedAboutNone')} active={listingId === null} onPress={() => setListingId(null)} />
                {listings.map((l) =>
                  l.id ? (
                    <FilterPill key={l.id} label={l.title ?? ''} active={listingId === l.id} onPress={() => setListingId(l.id as string)} />
                  ) : null
                )}
              </View>
            </>
          ) : null}

          {error ? (
            <Txt size={12.5} lineHeight={18} color={c.fail} style={{ marginTop: 12 }}>
              {error}
            </Txt>
          ) : null}

          <PrimaryButton
            label={saving ? t('feedSaving') : editing ? t('feedSave') : t('feedPost')}
            onPress={() => void save()}
            disabled={!body.trim() || saving || uploading}
            style={{ marginTop: 20 }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 40, width: '100%', maxWidth: formMax, alignSelf: 'center' },
  input: {
    fontFamily: 'NotoSans_500Medium',
    fontSize: 15,
    lineHeight: 22,
    color: c.inkStrong,
    minHeight: 150,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.surface,
    borderRadius: radius.tile,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: 76,
    height: 76,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: c.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
