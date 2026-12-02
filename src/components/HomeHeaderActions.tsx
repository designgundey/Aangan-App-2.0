import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useStore } from '@/state/store';
import { useAg, useAgStyles, type Ag } from '@/ag';
import { touch } from '@/theme';

import { Txt } from './Txt';
import { Monogram, Touch } from './ui';

/**
 * Header cluster on Home: notifications, trips and profile.
 * The design swaps these into the tab bar per screen; a real tab bar has one
 * fixed set, so the account destinations live here instead.
 */
export function HomeHeaderActions() {
  const router = useRouter();
  const { state, unreadCount } = useStore();
  const styles = useAgStyles(makeStyles);
  const { c } = useAg();

  return (
    <View style={styles.row}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        onPress={() => router.push('/notifications')}
        style={styles.iconBtn}
      >
        <Txt size={17}>🔔</Txt>
        {unreadCount > 0 ? (
          <View style={styles.dot}>
            <Txt font="bodyBold" size={9} color={c.rPress}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </Txt>
          </View>
        ) : null}
      </Touch>

      <Touch
        accessibilityRole="button"
        accessibilityLabel="My trips"
        onPress={() => router.push('/trips')}
        style={styles.iconBtn}
      >
        <Txt size={17}>🎒</Txt>
      </Touch>

      <Touch
        accessibilityRole="button"
        accessibilityLabel="Profile"
        onPress={() => router.push('/profile')}
      >
        <Monogram letter={state.user.monogram} size={44} corner={16} fontSize={15} />
      </Touch>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: touch,
    height: touch,
    borderRadius: touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 2,
    right: 1,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: c.rTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
