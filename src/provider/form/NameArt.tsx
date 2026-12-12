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
  // Roughly 0.62 em per character in a semibold sans (a little wide, so names never touch the edge).
  const fit = (s: string, max: number) => Math.min(max, SIGN_TEXT_W / Math.max(1, s.length * 0.62));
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

/** Each business type's own picture. */
export type ArtScene = 'house' | 'cafe' | 'shop' | 'taxi' | 'trail';
export const sceneFor = (role: string | null | undefined): ArtScene =>
  role === 'driver' ? 'taxi' : role === 'guide' ? 'trail' : role === 'cafe' ? 'cafe' : role === 'shop' ? 'shop' : 'house';

/**
 * Where each scene's name goes: its middle (x, y), the room for the words, and whether a long name
 * may take two lines (only the homestay's big signboard). Viewbox units.
 */
const BOARD: Record<ArtScene, { x: number; y: number; w: number; max: number; two?: boolean; start?: boolean }> = {
  house: { x: SIGN_MID, y: 172, w: SIGN_TEXT_W, max: 40, two: true },
  taxi: { x: 360, y: 185, w: 350, max: 32 },
  trail: { x: 548, y: 226, w: 236, max: 34 },
  cafe: { x: 360, y: 118, w: 340, max: 38 },
  shop: { x: 360, y: 118, w: 340, max: 38 },
};

/** The driver's place step: the place's name above the milestone, from its left edge. */
const ROAD_BOARD = { x: 40, y: 156, w: 420, max: 30, start: true, two: false };

/** Where the location pin floats over each scene (viewBox units, the pin's tip). */
const PIN_AT: Record<ArtScene, [number, number]> = { house: [537, 52], cafe: [610, 76], shop: [610, 76], taxi: [440, 66], trail: [390, 94] };

/** One line of words sized to a board `w` wide, at most `max` (a scene without the two-line sign). */
function oneLine(text: string, w: number, max: number) {
  const t = text.trim().replace(/\s+/g, ' ');
  return { lines: [t], size: Math.round(Math.min(max, w / Math.max(1, t.length * 0.62))) };
}

/** The scalloped edge under a shop's awning, from x0 to x1 at y. */
function scallops(x0: number, x1: number, y: number, n: number) {
  const w = (x1 - x0) / n;
  let d = `M${x0} ${y}`;
  for (let i = 0; i < n; i++) d += `q${w / 2} 16 ${w} 0`;
  return d;
}

/** The homestay: hills, pines, the house with its ribbed roof and the big signboard in front. */
function HouseScene({ ink, wall, accent }: { ink: string; wall: string; accent: string }) {
  return (
    <>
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
      <Path stroke={accent} strokeDasharray="4 10" d="M565 224C536 256 458 234 468 278" />
      <Path d="M155 262h69m159 0h59m-271-1q-2-14-14-19m14 19q0-10 6-14m251 14q3-16 16-19m-16 19q7-7 16-8" />
      <G fill={ink} stroke="none">
        <Circle cx={159} cy={175} r={4} />
        <Circle cx={437} cy={175} r={4} />
      </G>
    </>
  );
}

/** The taxi itself (its body, windows, roof light, lamps and wheels), drawn 120 to 600 wide; `door` adds the name panel. */
function Car({ ink, wall, accent, door, flip, wheels = true }: { ink: string; wall: string; accent: string; door?: boolean; flip?: boolean; wheels?: boolean }) {
  return (
    <>
      <G fill={wall}>
        <Path d="M120 236V190Q120 174 136 170L214 156L282 98Q292 90 306 90H456Q472 90 482 102L536 156L580 164Q600 168 600 186V236Z" />
        <Path d="M232 152L290 104H372V152ZM386 104H450Q460 104 466 112L502 152H386Z" />
        {door ? <Rect x={168} y={162} width={384} height={46} rx={10} /> : <Path d="M379 156v72" />}
        <Path fill={ink} d="M330 74h62v16h-62z" />
      </G>
      {/* The headlamp at the front (the accent), the tail lamp behind; drawn mirrored (`flip`), the ends swap. */}
      <Circle cx={592} cy={192} r={6} fill={flip ? ink : accent} stroke={flip ? ink : accent} />
      <Circle cx={128} cy={198} r={flip ? 7 : 5} fill={flip ? accent : ink} stroke={flip ? accent : 'none'} />
      {wheels ? (
        <>
          <Circle cx={220} cy={246} r={28} fill={ink} />
          <Circle cx={500} cy={246} r={28} fill={ink} />
          <Circle cx={220} cy={246} r={10} fill={wall} />
          <Circle cx={500} cy={246} r={10} fill={wall} />
        </>
      ) : null}
    </>
  );
}

/** The driver's name step: a big hill taxi on the road with the name on its door, speed lines and the road's dashes in the accent. */
function TaxiScene({ ink, wall, accent }: { ink: string; wall: string; accent: string }) {
  return (
    <>
      <Path d="M0 274H720" />
      <Path stroke={accent} strokeDasharray="22 18" d="M10 292H710" />
      {/* Mirrored so it faces right (the door panel is centred, so the name stays put). */}
      <G transform="translate(720 0) scale(-1 1)">
        <Car ink={ink} wall={wall} accent={accent} door flip />
      </G>
      {/* A hill milestone by the road. */}
      <Path fill={wall} d="M640 274V226Q640 208 660 208Q680 208 680 226V274Z" />
      <Path fill={accent} stroke={accent} d="M642 222Q646 210 660 210Q674 210 678 222Z" />
    </>
  );
}

/** The driver's place step, still part: hills along the top, and the road with its dashes (the traffic drives along it). */
function TaxiRoadScene({ ink, accent }: { ink: string; wall: string; accent: string }) {
  return (
    <>
      {/* Far ridges with snow on the high peak, and a nearer rolling hill line. */}
      <Path strokeWidth={2.5} d="M0 100L60 74L110 90L190 40L250 74L300 60L380 22L450 70L520 52L590 82L650 56L720 86" />
      <Path d="M366 36L380 22L396 38L386 34L380 40L373 34Z" fill={ink} strokeWidth={2} />
      <Path d="M178 50L190 40L201 51L194 48L190 52L185 48Z" fill={ink} strokeWidth={2} />
      <Path strokeWidth={2} d="M0 122Q120 98 240 116T480 110T720 118" />
      <Path d="M0 274H720" />
      <Path stroke={accent} strokeDasharray="22 18" d="M10 292H710" />
    </>
  );
}

/*
 * The driver's place step: hill traffic, an SUV, a sedan and a tempo traveller, each facing right and
 * driving left to right across the road in a loop, spaced apart. Still (each at its place) when
 * Reduce motion is on. Each vehicle is drawn 232 wide, wheels on y 80 (radius 18), then scaled 0.62.
 */
/** A vehicle drawn 232 wide; `flip` mirrors its body (not its headlamp) so it faces right. */
type Vehicle = { body: string; glass: string; wheels: [number, number]; roof?: string; flip?: boolean };
const wheelsOf = (v: Vehicle) => v.wheels.map((x) => (v.flip ? 232 - x : x));
const VEHICLES: Vehicle[] = [
  // SUV (Bolero): boxy, upright, a spare wheel on the back.
  {
    body: 'M8 80V40Q8 34 14 34H24L38 6Q40 2 46 2H172Q180 2 184 8L204 34Q222 36 228 46V80Z',
    glass: 'M48 12H100V34H40ZM110 12H168L184 34H110Z',
    wheels: [56, 184],
    roof: 'M0 44h8v26h-8z',
  },
  // Sedan: low, a long bonnet in front, a boot behind.
  {
    body: 'M0 80V56Q0 48 8 46L50 40L80 14Q86 8 96 8H150Q160 8 166 14L196 40L222 44Q232 46 232 58V80Z',
    glass: 'M92 18L68 40H122V18ZM132 18H152Q158 18 162 24L178 40H132Z',
    wheels: [52, 186],
    roof: 'M112 0h28v8h-28z',
    // Drawn with its boot to the right, so it is mirrored to drive forwards.
    flip: true,
  },
  // Tempo traveller: a long van with a row of windows.
  {
    body: 'M0 80V12Q0 4 8 4H190Q200 4 206 14L228 44Q232 50 232 58V80Z',
    glass: 'M14 14h30v22h-30zM54 14h30v22h-30zM94 14h30v22h-30zM134 14h30v22h-30zM176 14h20l16 26h-36z',
    wheels: [52, 188],
  },
];
/** Where each vehicle starts in the loop (a share of the way across), so they come spaced apart. */
const PHASES = [0, 0.36, 0.7];
const FROM = -160;
const TO = 740;

/** One wheel: tyre, hub and spokes, so its turning shows. */
function Wheel({ ink, wall }: { ink: string; wall: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="-20 -20 40 40">
      <Circle r={19} fill={ink} />
      <Circle r={8} fill={wall} />
      <Path d="M0-17V17M-17 0H17M-12-12L12 12M-12 12 12-12" stroke={wall} strokeWidth={2.5} />
      <Circle r={3.5} fill={ink} />
    </Svg>
  );
}

/** The scale the vehicles are drawn at, and where their wheels sit (viewBox units). */
const CAR_SCALE = 0.62;
const CAR_Y = 213;
const WHEEL_CY = CAR_Y + 80 * CAR_SCALE;
const WHEEL_R = 19 * CAR_SCALE;

function VehicleArt({ v, ink, wall, accent }: { v: Vehicle; ink: string; wall: string; accent: string }) {
  return (
    <G fill="none" stroke={ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
      <G transform={v.flip ? 'translate(232 0) scale(-1 1)' : undefined}>
        <Path d={v.body} fill={wall} />
        <Path d={v.glass} fill={wall} />
        {v.roof ? <Path d={v.roof} fill={ink} /> : null}
      </G>
      {/* The headlamp in front (the accent). */}
      <Circle cx={224} cy={62} r={6} fill={accent} stroke={accent} />
    </G>
  );
}

/** Location pins above the road between the cars, small and big (x, tip y, size). */
// Low, just over the cars, so even the biggest stays clear of the hill lines above (which end by y 126).
const POP_PINS: [number, number, number][] = [[96, 206, 0.75], [232, 202, 1.15], [392, 207, 0.85], [530, 200, 1.3], [660, 205, 0.8]];

/** One pin: blinks mildly (full to 45% and back) and rises a touch, on its own random timing. */
function PopPin({ x, y, size, k, accent, wall }: { x: number; y: number; size: number; k: number; accent: string; wall: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live || still) return;
      const native = Platform.OS !== 'web';
      const ease = Easing.inOut(Easing.quad);
      // Random pace and start, so the pins never blink together.
      const up = 900 + Math.random() * 900;
      loop = Animated.loop(Animated.sequence([
        Animated.delay(Math.random() * 1400),
        Animated.timing(v, { toValue: 1, duration: up, easing: ease, useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: up, easing: ease, useNativeDriver: native }),
      ]));
      loop.start();
    });
    return () => {
      live = false;
      loop?.stop();
    };
  }, [v]);
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] });
  const lift = v.interpolate({ inputRange: [0, 1], outputRange: [0, -5 * k] });
  const h = 31 * size;
  const r = 18 * size;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ translateY: lift }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 720 300">
        <Path d={`M${x} ${y}c${-r / 2} ${-h * 0.45} ${-r} ${-h * 0.65} ${-r} ${-h}a${r} ${r} 0 0 1 ${2 * r} 0c0 ${h * 0.35} ${-r / 2} ${h * 0.55} ${-r} ${h}z`} fill={accent} />
        <Circle cx={x} cy={y - h} r={6.5 * size} fill={wall} />
      </Svg>
    </Animated.View>
  );
}

function PoppingPins({ accent, wall }: { accent: string; wall: string }) {
  const [w, setW] = React.useState(0);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {POP_PINS.map(([x, y, size]) => <PopPin key={x} x={x} y={y} size={size} k={w / 720} accent={accent} wall={wall} />)}
    </View>
  );
}

function DrivingCars({ ink, wall, accent }: { ink: string; wall: string; accent: string }) {
  const [w, setW] = React.useState(0);
  const run = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loops: Animated.CompositeAnimation[] = [];
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live || still) return;
      const native = Platform.OS !== 'web';
      loops.push(
        Animated.loop(Animated.timing(run, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: native })),
        Animated.loop(Animated.timing(spin, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: native })),
      );
      loops.forEach((l) => l.start());
    });
    return () => {
      live = false;
      loops.forEach((l) => l.stop());
    };
  }, [run, spin]);
  const turn = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const k = w / 720;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {k > 0
        ? VEHICLES.map((v, i) => {
            const p = PHASES[i];
            const start = FROM + (TO - FROM) * p;
            // Across to the right edge, then round again from off the left.
            const x = run.interpolate({
              inputRange: p > 0 ? [0, 1 - p, 1 - p + 0.0001, 1] : [0, 1],
              outputRange: (p > 0 ? [start, TO, FROM, start] : [FROM, TO]).map((u) => u * k),
            });
            return (
              <Animated.View key={i} style={[StyleSheet.absoluteFill, { transform: [{ translateX: x }] }]}>
                <Svg width="100%" height="100%" viewBox="0 0 720 300">
                  <G transform={`translate(0 ${CAR_Y}) scale(${CAR_SCALE})`}>
                    <VehicleArt v={v} ink={ink} wall={wall} accent={accent} />
                  </G>
                </Svg>
                {wheelsOf(v).map((wx) => (
                  <Animated.View key={wx} style={{ position: 'absolute', left: (wx * CAR_SCALE - WHEEL_R) * k, top: (WHEEL_CY - WHEEL_R) * k, width: 2 * WHEEL_R * k, height: 2 * WHEEL_R * k, transform: [{ rotate: turn }] }}>
                    <Wheel ink={ink} wall={wall} />
                  </Animated.View>
                ))}
              </Animated.View>
            );
          })
        : null}
    </View>
  );
}

/** The guide: a mountain range with snow on the peaks, a flag on the top, the trail up in the accent, and an arrow trail marker with the name. */
function TrailScene({ ink, wall, accent }: { ink: string; wall: string; accent: string }) {
  return (
    <>
      <Circle cx={640} cy={60} r={20} stroke={accent} />
      <Path d="M150 40q12 0 18 9q4-10 16-12" />
      <G fill={wall}>
        <Path d="M0 260L110 150L160 186L270 60L336 138L390 98L470 196L560 120L720 262Z" />
      </G>
      <G fill={ink}>
        <Path d="M248 86L270 60L294 86L282 80L270 94L258 82Z" />
        <Path d="M374 116L390 98L406 116L396 112L390 118L384 112Z" />
        <Path d="M544 136L560 120L577 137L566 132L560 138L553 132Z" />
        <Path d="M96 164L110 150L124 164L116 160L110 166L104 160Z" />
      </G>
      <Path d="M270 60V30" />
      <Path fill={accent} stroke={accent} d="M270 30l24 8-24 8z" />
      <Path stroke={accent} strokeDasharray="4 10" d="M40 292C130 276 110 248 190 238S300 206 268 160S300 110 274 74" />
      <Path d="M0 292H720" />
      <G fill={wall}>
        <Path fill={ink} d="M540 292V250h14v42z" />
        <Path d="M412 196H660L694 226L660 256H412Z" />
      </G>
      <G fill={ink} stroke="none">
        <Circle cx={426} cy={226} r={4} />
      </G>
    </>
  );
}

/** The cafe: a cafe front with a striped awning, a window with a steaming cup, a dark door, a menu board outside. */
function CafeScene({ ink, wall, accent }: { ink: string; wall: string; accent: string }) {
  return (
    <>
      <Path strokeWidth={2.5} d="M0 120Q90 80 150 96M570 92Q640 70 720 104" />
      <Path d="M0 290H720" />
      <G fill={wall}>
        <Path d="M150 290V70H570V290Z" />
        <Rect x={170} y={86} width={380} height={64} rx={8} />
        <Path d="M150 160H570L556 192H164Z" />
        <Path fill={accent} stroke={accent} strokeWidth={0} d="M164 160h30l-4 32h-26zM224 160h30l-2 32h-28zM284 160h30v32h-30zM346 160h30v32h-30zM406 160h30l2 32h-28zM466 160h30l4 32h-30zM526 160h30l-2 32h-24z" />
        <Path d={scallops(164, 556, 192, 13)} />
        <Path d="M180 214h200v62h-200z" />
        <Path fill={ink} d="M420 214h62v76h-62z" />
        {/* The menu board outside. */}
        <Path d="M522 290l18-62h36l18 62M532 256h52" />
      </G>
      <Path d="M238 266h42v-22h-42zM280 248q14 0 14 9t-14 9M230 268h58" />
      <Path stroke={accent} d="M250 236q-6-8 0-14t0-14M268 236q-6-8 0-14t0-14" />
      <Path strokeWidth={2} d="M326 270v-30m-14 0h28" />
      <Path strokeWidth={2} d="M540 244h34m-30 6h26" />
    </>
  );
}

/** The shop: a shopfront with its awning, shelves of jars in the window, a dark door, and crates of fruit outside. */
function ShopScene({ ink, wall, accent }: { ink: string; wall: string; accent: string }) {
  return (
    <>
      <Path strokeWidth={2.5} d="M0 120Q90 80 150 96M570 92Q640 70 720 104" />
      <Path d="M0 290H720" />
      <G fill={wall}>
        <Path d="M150 290V70H570V290Z" />
        <Rect x={170} y={86} width={380} height={64} rx={8} />
        <Path d="M150 160H570L556 192H164Z" />
        <Path strokeWidth={3} d="M194 160l-3 32m34-32-2 32m33-32-1 32m33-32v32m33-32v32m33-32 1 32m33-32 2 32m33-32 3 32m33-32 3 32m33-32 4 32" />
        <Path d={scallops(164, 556, 192, 13)} />
        <Path d="M180 210h200v66h-200zM180 232h200M180 254h200" />
        <Path fill={ink} d="M420 214h62v76h-62z" />
      </G>
      {/* Jars and boxes on the shelves. */}
      <Path strokeWidth={2.5} d="M194 232v-12h14v12M222 232v-16h18v16M256 232v-10h22v10M296 232v-14h14v14M330 232v-12h20v12M200 254v-14h20v14M236 254v-10h16v10M272 254v-16h14v16M306 254v-12h24v12M346 254v-14h16v14" />
      {/* Crates of fruit outside. */}
      <G fill={wall}>
        <Path d="M500 290v-34h82v34zM500 272h82" />
      </G>
      <G fill={accent} stroke={accent}>
        <Circle cx={514} cy={248} r={8} />
        <Circle cx={532} cy={246} r={8} />
        <Circle cx={550} cy={248} r={8} />
        <Circle cx={568} cy={246} r={8} />
      </G>
    </>
  );
}

/**
 * The host onboarding's picture: each business type its own scene (the homestay with its signboard,
 * a cafe or shop front with its name board, a taxi with the name on its door, a mountain trail with
 * the name on the trail marker). The name shows as it is typed (else the placeholder, blinking
 * mildly). With `pin`, a location pin blinks over the scene (the place step). All SVG, in the theme:
 * lines in the ink colour, walls in the page colour, details in the accent, so it reads in light and dark.
 */
export function NameArt({ name, placeholder, scene = 'house', pin }: { name: string; placeholder: string; scene?: ArtScene; pin?: boolean }) {
  const { c } = useAg();
  const ink = c.inkStrong;
  const wall = c.page;
  const typed = !!name.trim();
  // The driver's place step: the road with a milestone, the place named above it, the taxi driving by.
  const road = scene === 'taxi' && !!pin;
  const board = road ? ROAD_BOARD : BOARD[scene];
  const words = name.trim() || placeholder;
  const { lines, size } = board.two ? signLines(words) : oneLine(words, board.w, board.max);
  const glow = useBlink(!typed);
  const pinGlow = useBlink(!!pin);
  // On the driver's road a small pin sits inside the milestone.
  const [px, py] = road ? [70, 260] : PIN_AT[scene];
  // The text block, centred on the board.
  const lineH = size * 1.12;
  const firstY = board.y - ((lines.length - 1) * lineH) / 2 + size * 0.35;
  const Drawing = road ? TaxiRoadScene : { house: HouseScene, taxi: TaxiScene, trail: TrailScene, cafe: CafeScene, shop: ShopScene }[scene];

  return (
    <View style={[s.wrap, road && s.bleed]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="wz-name-art">
      <Svg width="100%" height="100%" viewBox="0 0 720 300">
        <G fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
          <Drawing ink={ink} wall={wall} accent={c.r} />
        </G>
      </Svg>
      {road ? <DrivingCars ink={ink} wall={wall} accent={c.r} /> : null}
      {road ? <PoppingPins accent={c.r} wall={wall} /> : null}
      {/* The words on their own layer, so the placeholder can blink softly until a name is typed
          (none on the driver's road: its milestone carries the pin instead). */}
      {road ? null : <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: typed ? 1 : glow }]}>
        <Svg width="100%" height="100%" viewBox="0 0 720 300">
          <SvgText x={board.x} textAnchor={board.start ? 'start' : 'middle'} fontFamily="NotoSans_600SemiBold" fontWeight="600" fontSize={size} fill={ink}>
            {lines.map((l, i) => <TSpan key={i} x={board.x} y={firstY + i * lineH}>{l}</TSpan>)}
          </SvgText>
        </Svg>
      </Animated.View>}
      {pin && !road ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: pinGlow }]} testID="wz-art-pin">
          <Svg width="100%" height="100%" viewBox="0 0 720 300">
            {road ? (
              <>
                <Path d={`M${px} ${py}c-7-11-14-16-14-25a14 14 0 0 1 28 0c0 9-7 14-14 25z`} fill={c.r} />
                <Circle cx={px} cy={py - 25} r={5} fill={wall} />
              </>
            ) : (
              <>
                <Path d={`M${px} ${py}c-10-16-20-24-20-36a20 20 0 0 1 40 0c0 12-10 20-20 36z`} fill={c.r} />
                <Circle cx={px} cy={py - 36} r={7} fill={wall} />
              </>
            )}
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 420, alignSelf: 'center', aspectRatio: 720 / 300 },
  // The driver's road runs to the screen edges: out past the wizard's 22-point side padding.
  bleed: { width: 'auto', maxWidth: 2000, alignSelf: 'stretch', marginHorizontal: -22 },
});
