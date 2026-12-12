import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AgSheet,
  AgText,
  Box,
  Button,
  Chip,
  Chips,
  Fold,
  Icon,
  IconButton,
  ICONS,
  MenuRow,
  Option,
  PageHead,
  PALETTES,
  Press,
  SecHead,
  SeeAll,
  Seg,
  SelectField,
  Status,
  StepBar,
  TextArea,
  TextField,
  useAg,
  useAgTheme,
  type IconName,
  type Mode,
} from '@/ag';

/**
 * Every primitive of the redesign (src/ag) on one page, in the picked colour and mode, to check them
 * against the website at phone width (docs/REDESIGN_PLAN_2026-12-01.md, Phase 0). Not linked from the
 * app: open aangan://dev/design.
 */
export default function DesignGallery() {
  const router = useRouter();
  const { c, dark } = useAg();
  const { theme, setTheme, mode, setMode } = useAgTheme();
  const insets = useSafeAreaInsets();
  const [chip, setChip] = useState('stays');
  const [opt, setOpt] = useState('a');
  const [kind, setKind] = useState<'' | 'homestay' | 'cafe'>('');
  const [sheet, setSheet] = useState(false);
  const [name, setName] = useState('');

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={c.page} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton label="Back" icon="back" small onPress={() => router.back()} />
          <AgText variant="small">Design system · Phase 0</AgText>
        </View>
        <PageHead eyebrow="Design system" title="aangan primitives" sub="Every piece, in your colour and mode." />

        <Seg<Mode> label="Mode" value={mode} onChange={setMode} options={[
          { value: 'light', label: 'Light', icon: 'sun', testID: 'mode-light' },
          { value: 'dark', label: 'Dark', icon: 'moon', testID: 'mode-dark' },
        ]} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PALETTES.map((p) => (
            <Press key={p.key} accessibilityRole="radio" accessibilityLabel={p.en} accessibilityState={{ checked: theme === p.key }}
              onPress={() => setTheme(p.key)} testID={`theme-${p.key}`}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.accent, borderWidth: 3, borderColor: theme === p.key ? c.inkStrong : 'transparent' }} />
          ))}
        </View>

        <SecHead eyebrow="Buttons (docs/BUTTONS.md)" title="Button" />
        {/* Styles, iOS names: Filled, Tinted, Gray, Plain, Destructive, and white for a coloured background. */}
        <Button variant="primary" go label="Reserve" onPress={() => {}} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="tonal" label="Tinted" />
          <Button label="Gray" />
          <Button variant="text" label="Plain" />
          <Button variant="stop" label="Destructive" />
          <Button variant="outline" label="Bordered" />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 16, backgroundColor: '#E60000' }}>
          <Button variant="inverse" size="sm" go label="Inverse" />
          <Button variant="outlineInverse" size="sm" label="Bordered" />
          <IconButton inverse label="Email" icon="mail" />
        </View>
        {/* Sizes: md 50 (large), sm 44 (medium), xs 34 (small). */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <Button variant="primary" label="Large 50" />
          <Button variant="primary" size="sm" label="Medium 44" />
          <Button variant="primary" size="xs" label="Small 34" />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="tonal" size="sm" icon="filter" label="Filters" />
          <Button size="sm" icon="share" label="Share" />
          <Button size="sm" label="Disabled" disabled />
        </View>
        <Button variant="primary" block center label="Continue" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton label="Search" icon="search" />
          <IconButton label="Notifications" icon="bell" badge={3} />
          <IconButton label="Saved" icon="heart" on />
          <IconButton label="Locate" icon="locate" tint />
          <IconButton label="Close" icon="close" small />
        </View>

        <SecHead eyebrow="Choices" title="Chips, Seg, Option" action={<SeeAll label="See all" onPress={() => {}} />} />
        <Chips scroll>
          {['stays', 'rides', 'guides', 'cafes', 'shops', 'events'].map((k) => (
            <Chip key={k} label={k[0].toUpperCase() + k.slice(1)} on={chip === k} onPress={() => setChip(k)} count={k === 'stays' ? 12 : undefined} />
          ))}
          <Chip label="Near me" icon="pin" dashed />
        </Chips>
        <StepBar total={5} at={1} label="Step 2 of 5" />
        <AgText variant="question">Who is coming along?</AgText>
        <View style={{ gap: 8 }}>
          <Option icon="home" title="A whole homestay" sub="The house is yours" on={opt === 'a'} onPress={() => setOpt('a')} />
          <Option icon="person" title="Rooms" sub="Share with other guests" on={opt === 'b'} onPress={() => setOpt('b')} />
        </View>

        <SecHead eyebrow="Fields" title="TextField, TextArea, SelectField" />
        <TextField label="Your name" hint="As on your ID" value={name} onChangeText={setName} placeholder="Pema Sherpa" />
        <TextField label="Phone" value="98" error="Enter a 10-digit number" keyboardType="phone-pad" onChangeText={() => {}} />
        <TextArea label="About your place" placeholder="Tell travellers what makes it special" />
        <SelectField label="Kind of business" value={kind} onChange={setKind} placeholder="Choose one"
          options={[{ value: '', label: 'Choose one' }, { value: 'homestay', label: 'Homestay' }, { value: 'cafe', label: 'Cafe' }]} />

        <SecHead eyebrow="Surfaces" title="Box, Status, Fold, menu" />
        <Box>
          <AgText variant="boxTitle">Creme box</AgText>
          <AgText variant="small">Warm card with the website's shadow.</AgText>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Status tone="ok">Confirmed</Status>
            <Status>Pending</Status>
            <Status tone="no">Declined</Status>
            <Status tone="info">New</Status>
          </View>
        </Box>
        <Box tone="blush" flat>
          <AgText variant="boxTitle">Blush box, flat</AgText>
          <AgText variant="body">Running text in ink, 15 on 22.</AgText>
        </Box>
        <Fold title="Rooms" summary="3 rooms · from ₹1,500" open>
          <AgText variant="small">A fold's body.</AgText>
        </Fold>
        <Box style={{ gap: 0, paddingVertical: 4 }}>
          <MenuRow icon="person" title="Edit profile" sub="Name, photo, languages" onPress={() => {}} />
          <MenuRow icon="bell" title="Notifications" onPress={() => {}} />
          <MenuRow icon="moon" title="Theme colour" sub="Mitti" onPress={() => {}} last />
        </Box>
        <Button label="Open a sheet" icon="down" onPress={() => setSheet(true)} />

        <SecHead eyebrow="Type" title="Roles" />
        <AgText variant="hero">aangan.</AgText>
        <AgText variant="pageTitle">Page title</AgText>
        <AgText variant="section">Section title</AgText>
        <AgText variant="lead">Lead · ₹1,500</AgText>
        <AgText variant="body">Body text that runs over more than one line to show the line height.</AgText>
        <AgText variant="small">Small, muted</AgText>
        <AgText variant="eyebrow">Eyebrow</AgText>

        <SecHead eyebrow="Icons" title={`${Object.keys(ICONS).length} line icons`} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {(Object.keys(ICONS) as IconName[]).map((n) => <Icon key={n} name={n} color={c.r} />)}
        </View>
      </ScrollView>

      <AgSheet visible={sheet} onClose={() => setSheet(false)} title="Filters" footer={<Button variant="primary" block center label="Show 12 stays" onPress={() => setSheet(false)} />}>
        <View style={{ gap: 8 }}>
          <Option title="Under ₹1,500" on />
          <Option title="Under ₹3,000" />
        </View>
      </AgSheet>
    </View>
  );
}
