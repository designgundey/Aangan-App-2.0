import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { postReview, suggestionForAangan } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { radius } from '@/theme';

import { Sheet } from './Sheet';
import { Slab, Txt } from './Txt';
import { PrimaryButton, SecondaryButton, Touch } from './ui';
import { useAgStyles, useAg, type Ag } from '@/ag';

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
}) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setRating(0);
    setComment('');
    setSuggestion('');
    setError(null);
  };

  const submit = async () => {
    if (rating < 1 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await postReview({ listing_id: listingId, rating, comment: comment.trim() || undefined });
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
      title={t('writeReview')}
      footer={
        <View style={styles.footer}>
          <SecondaryButton label={t('cancel')} onPress={onClose} style={{ flex: 1 }} />
          <PrimaryButton
            label={busy ? t('postingReview') : t('postReview')}
            disabled={rating < 1 || busy}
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
