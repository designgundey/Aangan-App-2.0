import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';

import { AgText, Press, useAg } from '@/ag';

import { MONTHS } from './festDate';

/** One stop on the ruler: All, or a month (0-11) of a given year. */
export type MonthStop = { key: string; month: number | null; year?: number; label: string };

/** Each stop's width on the ruler; the minor ticks sit between stops. */
const STOP = 58;
const MINOR = 3;
const KNOB = 30;
/** Where the ruler line runs, from the top of the strip (room above for the bubble). */
const LINE_Y = 52;

/**
 * All, then the next twelve months from this one ("Dec, Jan, … Nov"), so the year is plain in the
 * bubble ("Dec 2026", "Jan 2027").
 */
export function monthStops(now: Date, allLabel: string): MonthStop[] {
  const stops: MonthStop[] = [{ key: 'all', month: null, label: allLabel }];
  for (let i = 0; i < 12; i++) {
    const m = (now.getMonth() + i) % 12;
    const year = now.getFullYear() + Math.floor((now.getMonth() + i) / 12);
    stops.push({ key: `${year}-${m}`, month: m, year, label: MONTHS[m].slice(0, 3) });
  }
  return stops;
}

/**
 * The festival month picker as a timeline: a ruler with a tick per month and small ticks between,
 * filled in the accent up to the chosen stop, a knob on it, and a bubble over the knob naming the
 * month and how many festivals it has. Tap a month (or All) and the knob springs there; the strip
 * scrolls sideways and keeps the chosen month in view.
 */
export function MonthTimeline({ stops, selected, onSelect, countFor, countText }: {
  stops: MonthStop[];
  selected: number;
  onSelect: (index: number) => void;
  countFor: (stop: MonthStop) => number;
  countText: (n: number) => string;
}) {
  const { c } = useAg();
  const width = stops.length * STOP;
  const centre = (i: number) => i * STOP + STOP / 2;

  // The knob, the bubble and the filled ruler spring to the chosen stop (width animates, so not native).
  const x = useRef(new Animated.Value(centre(selected))).current;
  const scroller = useRef<ScrollViewInstance>(null);
  // The bubble's width, to keep it from running off the strip at the first and last stops.
  const [bw, setBw] = useState(140);
  const half = Math.min(bw / 2, width / 2);
  const bubbleX = x.interpolate({ inputRange: [0, half, width - half, width], outputRange: [0, 0, width - 2 * half, width - 2 * half] });
  useEffect(() => {
    Animated.spring(x, { toValue: centre(selected), useNativeDriver: false, speed: 16, bounciness: 8 }).start();
    scroller.current?.scrollTo({ x: Math.max(0, centre(selected) - 120), animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the choice changes
  }, [selected]);

  const stop = stops[selected];
  const bubble = `${stop.month == null ? stop.label : `${MONTHS[stop.month].slice(0, 3)} ${stop.year}`}`;

  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} testID="fest-timeline"
      contentContainerStyle={{ paddingRight: 16 }}>
      <View style={{ width, height: LINE_Y + 50 }}>
        {/* The ruler: the line, filled in the accent up to the knob. */}
        <View style={[s.line, { width, backgroundColor: c.warmline }]} />
        <Animated.View style={[s.line, { width: x, backgroundColor: c.r }]} />

        {/* Ticks: a tall one per stop, small ones between. */}
        {stops.map((st, i) => (
          <React.Fragment key={st.key}>
            <View style={[s.tick, { left: centre(i) - 1, height: 14, top: LINE_Y - 7, backgroundColor: i <= selected ? c.r : c.outline }]} />
            {i < stops.length - 1
              ? Array.from({ length: MINOR }, (_, k) => (
                <View key={k} style={[s.tick, { left: centre(i) + ((k + 1) * STOP) / (MINOR + 1) - 0.5, width: 1, height: 7, top: LINE_Y - 3.5, backgroundColor: i < selected ? c.r : c.outline }]} />
              ))
              : null}
          </React.Fragment>
        ))}

        {/* The bubble: centred over the knob, but kept inside the strip at either end. */}
        <Animated.View pointerEvents="none" onLayout={(e) => setBw(e.nativeEvent.layout.width)}
          style={[s.bubble, { backgroundColor: c.r, transform: [{ translateX: bubbleX }] }]}>
          <AgText style={[s.bubbleB, { color: c.onR }]} numberOfLines={1}>{bubble}</AgText>
          <AgText style={[s.bubbleS, { color: c.onR }]} numberOfLines={1}>{countText(countFor(stop))}</AgText>
        </Animated.View>
        {/* The knob. */}
        <Animated.View pointerEvents="none" style={[s.knobAt, { transform: [{ translateX: x }] }]}>
          <View style={[s.knob, { backgroundColor: c.r, borderColor: c.page }]}>
            <View style={[s.knobDot, { backgroundColor: c.onR }]} />
          </View>
        </Animated.View>

        {/* The month names, each a tap target over its whole stop. */}
        {stops.map((st, i) => {
          const on = i === selected;
          return (
            <Press key={st.key} scale={false} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={st.month == null ? st.label : `${MONTHS[st.month]} ${st.year}`}
              onPress={() => onSelect(i)} style={[s.hit, { left: i * STOP }]} testID={st.month == null ? 'fest-month-all' : `fest-month-${st.month}`}>
              <AgText style={[s.label, { color: on ? c.rInk : c.inkMuted, fontFamily: on ? 'NotoSans_600SemiBold' : 'NotoSans_400Regular' }]}>{st.label}</AgText>
              {on ? <View style={[s.dot, { backgroundColor: c.r }]} /> : null}
            </Press>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  line: { position: 'absolute', left: 0, top: LINE_Y - 1.5, height: 3, borderRadius: 2 },
  tick: { position: 'absolute', width: 2, borderRadius: 1 },
  knobAt: { position: 'absolute', left: 0, top: 0, width: 0, alignItems: 'center' },
  bubble: { position: 'absolute', left: 0, top: 0, flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: 12, height: 28, borderRadius: 14 },
  bubbleB: { fontSize: 13, lineHeight: 28, fontFamily: 'NotoSans_600SemiBold' },
  bubbleS: { fontSize: 12, lineHeight: 28, opacity: 0.9 },
  knob: { position: 'absolute', top: LINE_Y - KNOB / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.25)' },
  knobDot: { width: 9, height: 9, borderRadius: 5 },
  hit: { position: 'absolute', top: LINE_Y + 14, width: STOP, height: 36, alignItems: 'center', paddingTop: 4 },
  label: { fontSize: 14, lineHeight: 18 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 3 },
});
