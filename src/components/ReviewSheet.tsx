import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { deleteReview, MAX_REVIEW_PHOTOS, postReview, suggestionForAangan, uploadListingImage } from '@/api/endpoints';
import type { ReviewDTO } from '@/api/types';
import { PickCancelled, pickImages } from '@/media/pick';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { PrimaryButton, SecondaryButton, Touch } from './ui';
import { Button, IconButton, useAgStyles, useAg, type Ag } from '@/ag';

/**
 * Leaving a review.
 *
 * `postReview` and `deleteReview` were written months ago and called from no screen, so reviews
 * were read-only in the app while the website could write them — and reviewing is one of the
 * three things the ₹1 pass is actually sold on, alongside booking and saving.
 *
 * The server refuses a review from someone without the pass with a 402, so that case routes to
 * the pass screen instead of showing an error the traveller can do nothing about.
 */
const MAX_COMMENT = 500;

export function ReviewSheet({
  listingId,
  listingTitle,
  visible,
  onClose,
  onPosted,
  onNeedsPass,
  onNeedsAccount,
  bookingId,
  existing,
  onRemoved,
}: {
  listingId: string;
  listingTitle: string;
  visible: boolean;
  onClose: () => void;
  onPosted?: () => void;
  onNeedsPass?: () => void;
  onNeedsAccount?: () => void;
  /** After a finished trip: also ask for a suggestion for aangan, tied to this booking. */
  bookingId?: string;
  /** The reader's own review of this place: the sheet edits it and offers Remove (website). */
  existing?: ReviewDTO | null;
  onRemoved?: () => void;
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setRating(0);
    setComment('');
    setPhotos([]);
    setSuggestion('');
    setError(null);
  };

  // Opening on the reader's own review starts from it, as the website's form does.
  useEffect(() => {
    if (!visible || !existing) return;
    setRating(existing.rating);
    setComment(existing.comment ?? '');
    setPhotos(existing.photos ?? []);
    setError(null);
  }, [visible, existing]);

  /** Attach photos, up to MAX_REVIEW_PHOTOS (website handlePhotoUpload). */
  const addPhotos = async () => {
    if (uploading) return;
    const remaining = MAX_REVIEW_PHOTOS - photos.length;
    if (remaining <= 0) {
      setError(t('b3RevPhotoLimit', { count: MAX_REVIEW_PHOTOS }));
      return;
    }
    let picked: Awaited<ReturnType<typeof pickImages>>;
    try {
      picked = await pickImages(remaining);
    } catch (e) {
      if (!(e instanceof PickCancelled)) setError(t('b3RevUploadFailed'));
      return;
    }
    setUploading(true);
    setError(picked.skipped);
    try {
      const urls: string[] = [];
      for (const f of picked.files.slice(0, remaining)) urls.push(await uploadListingImage(f.dataUrl, f.filename));
      setPhotos((prev) => [...prev, ...urls].slice(0, MAX_REVIEW_PHOTOS));
    } catch (e) {
      setError(e instanceof ApiError && e.message ? e.message : t('b3RevUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const remove = async () => {
    if (!existing || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteReview(existing.id);
      reset();
      onClose();
      onRemoved?.();
    } catch (e) {
      setError((e as Error)?.message || t('b3RevRemoveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (rating < 1 || busy || uploading) return;
    setBusy(true);
    setError(null);
    try {
      await postReview({ listing_id: listingId, rating, comment: comment.trim() || undefined, photos });
      if (bookingId && suggestion.trim().length >= 5) {
        await suggestionForAangan(suggestion.trim(), bookingId).catch(() => {});
      }
      reset();
      onClose();
      onPosted?.();
    } catch (err) {
      // Both of these are a door the traveller can walk through, not an error to read.
      if (err instanceof ApiError && err.isSupportRequired) {
        onClose();
        onNeedsPass?.();
      } else if (err instanceof ApiError && err.isAuth) {
        onClose();
        onNeedsAccount?.();
      } else {
        setError((err as Error).message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={existing ? t('b3RevUpdateTitle') : t('writeReview')}
      footer={
        <View style={styles.footer}>
          <SecondaryButton label={t('cancel')} onPress={onClose} style={{ flex: 1 }} />
          <PrimaryButton
            label={busy ? t('postingReview') : existing ? t('b3RevUpdateCta') : t('postReview')}
            disabled={rating < 1 || busy || uploading}
            onPress={() => void submit()}
            style={{ flex: 1.3 }}
            haptic="success"
          />
        </View>
      }
    >
      <View style={{ paddingTop: 6 }}>
        <Txt font="bodyBold" size={14}>
          {listingTitle}
        </Txt>

        <Slab size={10} style={{ marginTop: 16 }}>
          {t('yourRating')}
        </Slab>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Touch
              key={n}
              accessibilityRole="button"
              accessibilityLabel={t('ratingOfFive', { count: n })}
              accessibilityState={{ selected: n <= rating }}
              haptic="light"
              onPress={() => setRating(n)}
              style={styles.star}
            >
              <Txt size={30}>{n <= rating ? '★' : '☆'}</Txt>
            </Touch>
          ))}
        </View>

        <Slab size={10} style={{ marginTop: 18 }}>
          {t('reviewCommentLabel')}
        </Slab>
        <TextInput
          value={comment}
          onChangeText={(v) => setComment(v.slice(0, MAX_COMMENT))}
          placeholder={t('reviewCommentHint')}
          placeholderTextColor={c.inkFaint}
          accessibilityLabel={t('reviewCommentLabel')}
          multiline
          style={styles.input}
        />
        <Txt size={11} color={c.inkFaint} style={{ marginTop: 4, textAlign: 'right' }}>
          {comment.length}/{MAX_COMMENT}
        </Txt>

        <View style={styles.photos}>
          {photos.map((p, idx) => (
            <View key={p} style={styles.photo}>
              <Image source={{ uri: p }} style={StyleSheet.absoluteFill} accessibilityLabel={t('b3RevAttachment')} />
              <View style={styles.photoX}>
                <IconButton icon="x" small label={t('b3RevRemove')} onPress={() => setPhotos(photos.filter((_, i) => i !== idx))} />
              </View>
            </View>
          ))}
          {photos.length < MAX_REVIEW_PHOTOS ? (
            <Button variant="tonal" size="sm" disabled={uploading || busy} testID="review-add-photo"
              icon={uploading ? <ActivityIndicator size="small" color={c.r} /> : 'download'}
              label={t('b3RevAddPhoto')} onPress={() => void addPhotos()} />
          ) : null}
        </View>

        {existing ? (
          <View style={styles.mine}>
            <Txt size={12} color={c.ink7} style={{ flex: 1 }}>{t('b3RevEditing')}</Txt>
            <Button variant="stop" size="sm" icon="close" label={t('b3RevRemove')} disabled={busy}
              onPress={() => void remove()} testID="review-delete" />
          </View>
        ) : null}

        {bookingId ? (
          <>
            <Slab size={10} style={{ marginTop: 14 }}>
              {t('afterTripSuggestion')}
            </Slab>
            <TextInput
              value={suggestion}
              onChangeText={(v) => setSuggestion(v.slice(0, 2000))}
              placeholder={t('afterTripSuggestionHint')}
              placeholderTextColor={c.inkFaint}
              accessibilityLabel={t('afterTripSuggestion')}
              multiline
              style={[styles.input, { minHeight: 64 }]}
              testID="rate-suggestion"
            />
          </>
        ) : null}

        {error ? (
          <Txt size={12} lineHeight={18} color={c.fail} style={{ marginTop: 8 }}>
            {error}
          </Txt>
        ) : null}
      </View>
    </Sheet>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 12 },
  photo: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden', backgroundColor: c.soft },
  photoX: { position: 'absolute', top: 2, right: 2 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  stars: { flexDirection: 'row', gap: 4, marginTop: 6 },
  // 48 square: a star is a target, not a glyph.
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  input: {
    fontFamily: 'NotoSans_500Medium',
    fontSize: 14,
    color: c.inkStrong,
    marginTop: 6,
    minHeight: 90,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: c.hairline,
    backgroundColor: c.page,
    borderRadius: radius.tile,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
});
