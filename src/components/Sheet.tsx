import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, gutter, radius, shadow, useLayout, touch } from '@/theme';

import { Txt } from './Txt';
import { Touch } from './ui';

/**
 * One overlay, two personalities: a bottom sheet on a phone and a centred
 * dialog from the tablet breakpoint up. Every picker in the booking funnel
 * uses it, so a flow written once behaves natively on both.
 */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
  /** Dialog width on wide screens. */
  width = 460,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  const insets = useSafeAreaInsets();
  const { isWide } = useLayout();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWide ? 'fade' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.backdrop, isWide && styles.backdropWide]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View
          style={[
            isWide ? [styles.dialog, { width, maxWidth: '92%' }] : styles.sheet,
            shadow.sheet,
            !isWide && { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          {isWide ? null : <View style={styles.grabber} />}

          {title ? (
            <View style={styles.head}>
              <Txt font="displayBold" size={17} style={{ flex: 1 }}>
                {title}
              </Txt>
              <Touch
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                style={styles.close}
              >
                <Txt size={15} color={colors.textMuted}>
                  ✕
                </Txt>
              </Touch>
            </View>
          ) : null}

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
          >
            {children}
          </ScrollView>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23,33,27,0.55)', justifyContent: 'flex-end' },
  backdropWide: { justifyContent: 'center', alignItems: 'center' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: gutter,
    paddingTop: 10,
  },
  dialog: {
    maxHeight: '86%',
    backgroundColor: colors.bg,
    borderRadius: radius.card,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
  },
  grabber: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingBottom: 4 },
  close: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 0 },
  footer: { paddingTop: 12 },
});
