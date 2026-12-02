import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AgText, Box, PageHead, useAg } from '@/ag';
import { brand, COMPANY, LEGAL_LABELS, type LegalBlock, type LegalDoc } from '@/content/pages';

/**
 * A policy document as the website draws it (frontend/src/components/LegalDocument.tsx): title and
 * updated stamp, the intro paragraphs, numbered sections with bullets, closing notes, indented
 * sub-sections and the contact card. 16 body text on 26 lines, 500-weight headings.
 */
function Paragraph({ children }: { children: string }) {
  return <AgText variant="body" style={styles.text}>{brand(children)}</AgText>;
}

function BlockBody({ block }: { block: LegalBlock }) {
  const { c } = useAg();
  return (
    <>
      {block.p ? <Paragraph>{block.p}</Paragraph> : null}
      {block.items && block.items.length > 0 ? (
        <View style={{ gap: 8 }}>
          {block.items.map((it, i) => (
            <View key={i} style={styles.bullet}>
              <View style={[styles.dot, { backgroundColor: c.r }]} />
              <AgText variant="body" style={[styles.text, { flex: 1 }]}>{brand(it)}</AgText>
            </View>
          ))}
        </View>
      ) : null}
      {block.note ? <Paragraph>{block.note}</Paragraph> : null}
    </>
  );
}

function ContactCard({ contact }: { contact: NonNullable<LegalBlock['contact']> }) {
  const { c } = useAg();
  const link = { color: c.r, fontFamily: 'NotoSans_500Medium' } as const;
  return (
    <Box style={{ gap: 4 }}>
      <AgText variant="body" color={c.inkStrong} style={[styles.text, { fontFamily: 'NotoSans_500Medium' }]}>{brand(contact.name)}</AgText>
      {contact.officer && COMPANY.grievanceOfficer ? (
        <AgText variant="body" style={styles.text} testID="grievance-officer">
          {LEGAL_LABELS.officer} {COMPANY.grievanceOfficer}{COMPANY.grievanceDesignation ? `, ${COMPANY.grievanceDesignation}` : ''}
        </AgText>
      ) : null}
      <AgText variant="body" style={styles.text}>
        {LEGAL_LABELS.email}{' '}
        <AgText variant="body" style={[styles.text, link]} accessibilityRole="link" onPress={() => void Linking.openURL(`mailto:${COMPANY.email}`)}>
          {COMPANY.email}
        </AgText>
      </AgText>
      {contact.phone ? (
        <AgText variant="body" style={styles.text}>
          {LEGAL_LABELS.phone}{' '}
          <AgText variant="body" style={[styles.text, link]} accessibilityRole="link"
            onPress={() => void Linking.openURL(`tel:${contact.phone!.replace(/\s/g, '')}`)}>
            {contact.phone}
          </AgText>
        </AgText>
      ) : null}
      <AgText variant="body" style={styles.text}>{LEGAL_LABELS.address} {contact.address}</AgText>
    </Box>
  );
}

export function LegalDocView({ doc, testID }: { doc: LegalDoc; testID?: string }) {
  const { c } = useAg();
  return (
    <View style={{ gap: 16 }} testID={testID}>
      <PageHead eyebrow={LEGAL_LABELS.eyebrow} title={doc.title} sub={doc.updated} />
      {doc.intro.map((p, i) => <Paragraph key={i}>{p}</Paragraph>)}
      {doc.sections.map((s, i) => (
        <View key={i} style={styles.section}>
          <AgText variant="section" accessibilityRole="header" style={styles.h2}>{brand(s.h)}</AgText>
          <BlockBody block={s} />
          {s.sub?.map((sub, j) => (
            <View key={j} style={[styles.sub, { borderLeftColor: c.warmline }]}>
              <AgText variant="boxTitle">{brand(sub.h)}</AgText>
              <BlockBody block={sub} />
            </View>
          ))}
          {s.contact ? <ContactCard contact={s.contact} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 16, lineHeight: 26 },
  h2: { fontSize: 20, lineHeight: 28 },
  section: { gap: 12, paddingTop: 8 },
  sub: { gap: 8, paddingLeft: 16, borderLeftWidth: 2 },
  bullet: { flexDirection: 'row', gap: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 10 },
});
