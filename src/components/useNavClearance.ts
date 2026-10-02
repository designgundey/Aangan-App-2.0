import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bottomNavH, useLayout } from '@/theme';

/**
 * How far the floating bottom nav reaches up from the bottom edge. The nav is an overlay, so
 * anything pinned to the bottom of a screen (a Continue bar, a sticky footer, the last list item)
 * has to add this to its own bottom padding or it sits underneath. Zero on wide layouts, which use
 * the site header instead.
 */
export function useNavClearance(): number {
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  return isWide ? 0 : bottomNavH + Math.max(insets.bottom, 10);
}
