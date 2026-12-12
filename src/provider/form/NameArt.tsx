import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText, TSpan } from 'react-native-svg';

import { useAg } from '@/ag';

/** The pine of the drawing; the two small ones are this, moved and scaled. */
const PINE = 'M83 243V94Q77 128 57 137Q70 139 81 133Q72 154 48 164Q67 167 81 159Q71 184 41 193Q61 198 83 188Q103 198 125 193Q95 182 85 159Q101 167 117 164Q95 154 85 133Q98 139 109 137Q89 127 83 94Z';

/** The signboard's text area: the board is 308 wide from x 144; its middle is x 298. */
const SIGN_MID = 298;
const SIGN_TEXT_W = 270;

/**
 * Split the name over one or two lines and size it to the board: short names large on one line,
 * longer ones on two lines at the nearest space to the middle, and the size shrinks with length.
 */
export function signLines(text: string): { lines: string[]; size: number } {
  const t = text.trim().replace(/\s+/g, ' ');
  // Roughly 0.56 em per character in a bold sans.
  const fit = (s: string, max: number) => Math.min(max, SIGN_TEXT_W / Math.max(1, s.length * 0.56));
  if (t.length <= 13) return { lines: [t], size: Math.round(fit(t, 40)) };
  const mid = t.length / 2;
  let cut = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  const lines = cut > 0 ? [t.slice(0, cut), t.slice(cut + 1)] : [t];
  const longest = lines.reduce((a, b) => (b.length > a.length ? b : a), '');
  return { lines, size: Math.round(fit(longest, lines.length > 1 ? 34 : 40)) };
}

/** A mild blink (full to 65% and back, slowly) while `on`; steady when off or when Reduce motion is on. */
function useBlink(on: boolean) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!on) {
      v.setValue(1);
      return undefined;
    }
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live || still) return;
      const native = Platform.OS !== 'web';
      const ease = Easing.inOut(Easing.quad);
      loop = Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 0.65, duration: 1400, easing: ease, useNativeDriver: native }),
        Animated.timing(v, { toValue: 1, duration: 1400, easing: ease, useNativeDriver: native }),
      ]));
      loop.start();
    });
    return () => {
      live = false;
      loop?.stop();
      v.setValue(1);
    };
  }, [on, v]);
  return v;
}

/**
 * The host onboarding's name picture: a homestay on a hill with a signboard in front, and the sign
 * shows the name as it is typed (else "Your Homestay Name"). All SVG, in the theme: lines and the
 * sign in the ink colour, walls in the page colour, so it reads in light and dark.
 */
export function NameArt({ name, placeholder }: { name: string; placeholder: string }) {
  const { c } = useAg();
  const ink = c.inkStrong;
  const wall = c.page;
  const typed = !!name.trim();
  const { lines, size } = signLines(name.trim() || placeholder);
  const glow = useBlink(!typed);
  // The text block, centred on the board (its middle is about y 172).
  const lineH = size * 1.12;
  const firstY = 172 - ((lines.length - 1) * lineH) / 2 + size * 0.35;

  return (
    <View style={s.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="wz-name-art">
      <Svg width="100%" height="100%" viewBox="0 0 720 300">
        <G fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
          <Path strokeWidth={2.5} d="M22 168Q62 163 122 126T209 107Q233 111 293 69T389 67Q431 92 502 110T593 125Q633 124 698 162" />
          <Path d="M160 61q13 0 19 10q4-11 17-14m12-23q10 0 14 7q4-8 12-9" />
          <G fill={ink}>
            <Path d={PINE} />
            <G transform="translate(77 75) scale(.65)"><Path d={PINE} /></G>
            <G transform="translate(596 66) scale(.68)"><Path d={PINE} /></G>
          </G>
          <G fill={wall}>
            <Path d="M395 206V126H478L537 71L595 126V206Z" />
            <Path d="M374 130L436 65H538L604 130H591L537 78L484 130Z" />
            <Path strokeWidth={3} d="M390 128l57-61m-43 61 57-61m-43 61 57-61m-43 61 57-61m-43 61 57-61m-43 61 57-61" />
            <Path d="M487 131v74M502 145h30v31h-30zM517 145v31m-15-16h30M548 205v-60h29v60" />
            <Path fill={ink} d="M550 148h25v56h-25z" />
            <Path d="M541 206h43v8h-43z" />
            <Path d="M14 260Q107 223 198 237Q301 252 392 221Q465 198 541 206M584 206Q630 212 706 249" />
            <Path d="M181 261V111l9-6 9 6v150zm222 0V111l9-6 9 6v150z" fill={ink} />
            <Rect x={147} y={121} width={308} height={119} rx={9} fill={ink} />
            <Rect x={144} y={116} width={308} height={118} rx={9} />
            <Path strokeWidth={2} d="M157 129h56m-41 6h16m202 85h47m-28-6h17" />
          </G>
          {/* The path to the door, in the accent. */}
          <Path stroke={c.r} strokeDasharray="4 10" d="M565 224C536 256 458 234 468 278" />
          <Path d="M155 262h69m159 0h59m-271-1q-2-14-14-19m14 19q0-10 6-14m251 14q3-16 16-19m-16 19q7-7 16-8" />
          <G fill={ink} stroke="none">
            <Circle cx={159} cy={175} r={4} />
            <Circle cx={437} cy={175} r={4} />
          </G>
        </G>
      </Svg>
      {/* The sign's words on their own layer, so the placeholder can blink softly until a name is typed. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: typed ? 1 : glow }]}>
        <Svg width="100%" height="100%" viewBox="0 0 720 300">
          <SvgText x={SIGN_MID} textAnchor="middle" fontFamily="NotoSans_600SemiBold" fontWeight="600" fontSize={size} fill={ink}>
            {lines.map((l, i) => <TSpan key={i} x={SIGN_MID} y={firstY + i * lineH}>{l}</TSpan>)}
          </SvgText>
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 420, alignSelf: 'center', aspectRatio: 720 / 300 },
});
