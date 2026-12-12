import * as Haptics from 'expo-haptics';
import { Camera } from 'phosphor-react-native/src/icons/Camera';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AgText, Box, Button, FieldError, Icon, IconButton, Press, SelectField, TextArea, useAg, useAgStyles, type Ag, type IconName } from '@/ag';
import {
  createPost,
  MAX_POST_LEN,
  MAX_POST_PHOTOS,
  POST_KINDS,
  updatePost,
  uploadListingImage,
  type HostPostDTO,
  type PostKind,
} from '@/api/endpoints';
import { Photo } from '@/components/Photo';
import { useToast } from '@/components/Toast';
import { useMyListings } from '@/data/useMyListings';
import { useI18n, type StringKey } from '@/i18n';
import { fixMediaUrl } from '@/lib/mediaUrl';
import { PickCancelled, pickImages } from '@/media/pick';

/** The post kinds with their icons, names and lines (website lib/posts.ts POST_KINDS, PostComposer KIND_EN). */
const KIND: Record<PostKind, { icon: IconName; title: StringKey; sub: StringKey }> = {
  update: { icon: 'news', title: 'fpKindUpdate', sub: 'fpKindUpdateS' },
  offer: { icon: 'bag', title: 'fpKindOffer', sub: 'fpKindOfferS' },
  event: { icon: 'flag', title: 'fpKindEvent', sub: 'fpKindEventS' },
  photo: { icon: 'mountain', title: 'fpKindPhoto', sub: 'fpKindPhotoS' },
};

/**
 * Write or edit a post, inline at the top of the Feed (website components/feed/PostComposer.tsx):
 * what kind of post it is (an update, an offer, an event or a photo; the card shows it as a tag),
 * the words, up to four photos (picked several at once and uploaded as soon as they are picked, the
 * same way listing photos are), and optionally which of the host's own listings it is about.
 */
export function PostComposer({
  editing,
  onSaved,
  onCancelEdit,
}: {
  editing?: HostPostDTO | null;
  onSaved: (post: HostPostDTO) => void;
  onCancelEdit?: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const toast = useToast();
  const { listings } = useMyListings();

  const [kind, setKind] = useState<PostKind>('update');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [listingId, setListingId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setKind(editing?.kind ?? 'update');
    setBody(editing?.body ?? '');
    setPhotos(editing?.photos ?? []);
    setListingId(editing?.listing?.id ?? '');
    setError('');
  }, [editing]);

  const addPhotos = async () => {
    const room = MAX_POST_PHOTOS - photos.length;
    if (room <= 0 || uploading || saving) return;
    setError('');
    let picked;
    try {
      picked = await pickImages(room);
    } catch (err) {
      if (!(err instanceof PickCancelled)) setError((err as Error).message || t('fpUploadFailed'));
      return;
    }
    const files = picked.files.slice(0, room);
    if (picked.skipped) setError(picked.skipped);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const f of files) {
        const url = await uploadListingImage(f.dataUrl, f.filename);
        setPhotos((p) => [...p, url].slice(0, MAX_POST_PHOTOS));
      }
    } catch (err) {
      setError((err as Error).message || t('fpUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!body.trim() || saving || uploading) return;
    setSaving(true);
    setError('');
    try {
      const input = { body: body.trim(), photos, listing_id: listingId || null, kind };
      const saved = editing ? await updatePost(editing.id, input) : await createPost(input);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(editing ? t('feedUpdated') : t('feedPosted'));
      if (!editing) {
        setKind('update');
        setBody('');
        setPhotos([]);
        setListingId('');
      }
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message || t('fpPostFailed'));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSaving(false);
    }
  };

  const listingOptions = [
    { value: '', label: t('feedAboutNone') },
    ...listings.filter((l) => !!l.id).map((l) => ({ value: l.id as string, label: l.title ?? '' })),
  ];

  return (
    <Box testID="post-composer">
      <AgText variant="section" accessibilityRole="header">{editing ? t('feedEditTitle') : t('feedCompose')}</AgText>

      <View style={styles.kinds} accessibilityRole="radiogroup" accessibilityLabel={t('fpKindQ')} testID="post-kinds">
        <AgText variant="small" style={styles.legend}>{t('fpKindQ')}</AgText>
        {POST_KINDS.map((key) => {
          const on = kind === key;
          return (
            <Press key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setKind(key)} testID={`post-kind-${key}`}
              style={[styles.kind, { borderColor: on ? c.r : c.outline, backgroundColor: on ? c.rTint : c.surface }]}>
              <Icon name={KIND[key].icon} size={26} color={c.r} />
              <AgText variant="lead">{t(KIND[key].title)}</AgText>
              <AgText variant="small" style={{ fontSize: 13, lineHeight: 18 }}>{t(KIND[key].sub)}</AgText>
              <View style={[styles.dot, { borderColor: on ? c.r : c.controlOff, backgroundColor: on ? c.r : 'transparent' }]}>
                {on ? <Icon name="check" size={13} color={c.onR} /> : null}
              </View>
            </Press>
          );
        })}
      </View>

      <View style={{ gap: 4 }}>
        <TextArea
          value={body}
          onChangeText={(v) => setBody(v.slice(0, MAX_POST_LEN))}
          placeholder={t('feedComposePlaceholder')}
          accessibilityLabel={t('feedCompose')}
          numberOfLines={4}
          testID="post-body"
        />
        <AgText variant="hint" style={{ textAlign: 'right', fontVariant: ['tabular-nums'] }}>{body.length}/{MAX_POST_LEN}</AgText>
      </View>

      <View style={styles.photos}>
        {photos.map((p, i) => (
          <View key={p + i} style={[styles.thumb, { borderColor: c.warmline }]}>
            <Photo uri={fixMediaUrl(p) ?? p} width={80} height={80} />
            <View style={styles.remove}>
              <IconButton small label={t('feedRemovePhoto')} icon="close" onPress={() => setPhotos(photos.filter((_, j) => j !== i))} />
            </View>
          </View>
        ))}
        {photos.length < MAX_POST_PHOTOS ? (
          <Button size="sm" label={t('fpAddPhoto')} disabled={uploading || saving} onPress={() => void addPhotos()} testID="post-photo-input"
            icon={uploading ? <ActivityIndicator size="small" color={c.r} /> : <Camera size={18} color={c.r} />} />
        ) : null}
      </View>

      {listings.length > 0 ? (
        <SelectField label={t('fpAboutWhich')} value={listingId} options={listingOptions} onChange={(v) => setListingId(v)} testID="post-listing" />
      ) : null}

      <FieldError testID="post-error">{error || null}</FieldError>

      <View style={styles.actions}>
        {editing ? <Button variant="stop" label={t('cancel')} onPress={onCancelEdit} /> : null}
        <Button
          variant="primary"
          label={editing ? t('feedSave') : t('feedPost')}
          onPress={() => void submit()}
          disabled={!body.trim() || saving || uploading}
          icon={saving ? <ActivityIndicator size="small" color={c.onR} /> : undefined}
          testID="post-submit"
        />
      </View>
    </Box>
  );
}

const makeStyles = ({ c }: Ag) =>
  StyleSheet.create({
    // .ag-feed-kinds: two by two, each a tall .ag-option with its icon on top and the dot in the corner.
    kinds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
    legend: { width: '100%', marginBottom: 4 },
    kind: { width: '48.5%', minHeight: 112, gap: 6, paddingTop: 16, paddingBottom: 16, paddingLeft: 16, paddingRight: 40, borderRadius: 18, borderWidth: 1, backgroundColor: c.surface },
    dot: { position: 'absolute', top: 12, right: 12, width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    photos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    thumb: { width: 80, height: 80, borderRadius: 18, overflow: 'hidden', borderWidth: 1 },
    remove: { position: 'absolute', top: 4, right: 4 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  });
