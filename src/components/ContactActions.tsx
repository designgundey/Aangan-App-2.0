import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';
import { callProvider, canContact, openDirections, whatsappProvider } from '@/lib/contact';
import { button as buttonSize, radius } from '@/theme';

import { Touch } from './ui';
import { Txt } from './Txt';
import { useAgStyles, useAg, type Ag } from '@/ag';

/**
 * Call · WhatsApp · Directions — the three actions that make 1 Darjeeling worth its fee.
 *
 * Mirrors `frontend/src/components/listing-detail/ContactSection.tsx` so a provider is reached
 * the same way from either client. The number is never invented: when the listing carries no
 * `provider_phone` the two contact buttons are not rendered at all and a line says why, which
 * is what the website does.
 */

export type ContactActionsProps = {
  phone?: string | null;
  /** Named in the WhatsApp opener so the provider knows what the message is about. */
  subject: string;
  /** Appended to the WhatsApp message when this is about an existing booking. */
  bookingId?: string;
  /** Where "Directions" should go. Coordinates win over the label. */
  place?: { latitude?: number | null; longitude?: number | null; label?: string };
  /** The number exists but the server is holding it until a booking is confirmed. */
  locked?: boolean;
  /** Hide the directions button for a provider with no premises — a driver, say. */
  showDirections?: boolean;
  style?: ViewStyle;
};

export function ContactActions({
  phone,
  subject,
  bookingId,
  place,
  locked = false,
  showDirections = true,
  style,
}: ContactActionsProps) {
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();
  const { t } = useI18n();
  const reachable = canContact(phone);

  const labels = { unavailable: t('contactUnavailable'), failed: t('contactFailed') };

  const message = bookingId
    ? t('waMessageBooking', { title: subject, id: bookingId })
    : t('waMessageEnquiry', { title: subject });

  return (
    <View style={[styles.wrap, style]}>
      {reachable ? (
        <>
          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('callProvider')}
            haptic="medium"
            onPress={() => void callProvider(phone, labels)}
            style={[styles.btn, styles.call]}
          >
            <Txt font="bodyBold" size={buttonSize.main.font} color={c.onR} center>
              {t('callProvider')}
            </Txt>
          </Touch>

          <Touch
            accessibilityRole="button"
            accessibilityLabel={t('whatsappProvider')}
            haptic="medium"
            onPress={() => void whatsappProvider(phone, message, labels)}
            style={[styles.btn, styles.whatsapp]}
          >
            <Txt font="bodyBold" size={buttonSize.main.font} color="#FFFFFF" /* on WhatsApp green */ center>
              {t('whatsappProvider')}
            </Txt>
          </Touch>
        </>
      ) : (
        <Txt size={12.5} lineHeight={18} color={c.inkMuted}>
          {locked ? t('contactLocked') : t('contactUnavailable')}
        </Txt>
      )}

      {showDirections && place ? (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={t('getDirections')}
          onPress={() => void openDirections(place, labels)}
          style={[styles.btn, styles.directions]}
        >
          <Txt font="bodyBold" size={buttonSize.main.font} color="#174EA6" /* Google Maps blue, a third-party brand */ center>
            {t('getDirections')}
          </Txt>
        </Touch>
      ) : null}
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  wrap: { gap: 9 },
  // 48 minimum height: these are the buttons the product exists to offer, and 34px icon-sized
  // targets are below what either platform's guidelines accept.
  btn: {
    minHeight: buttonSize.main.height,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  call: { backgroundColor: c.r },
  whatsapp: { backgroundColor: '#25D366' }, // WhatsApp brand green
  // Google Maps' own blues (a third-party brand), the same in light and dark.
  directions: {
    backgroundColor: '#E8F0FF',
    borderWidth: 1.5,
    borderColor: '#1D4ED8',
  },
});
