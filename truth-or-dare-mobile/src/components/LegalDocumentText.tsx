/**
 * LegalDocumentText — the privacy policy or the terms, shown inside the Rules dialog.
 * The text is the web's (src/shared/data/legalText.ts), so both say the same.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LEGAL_DRAFT, LEGAL_UPDATED, type LegalDocument } from '@/shared/data/legalText';
import { FONTS } from '@/theme';

export const LegalDocumentText: React.FC<{ document: LegalDocument }> = ({ document }) => (
  <View style={styles.root} testID={`legal-${document.id}`}>
    <Text style={styles.title} accessibilityRole="header">{document.title}</Text>
    <Text style={styles.updated}>Cập nhật {LEGAL_UPDATED}</Text>
    {LEGAL_DRAFT && <Text style={styles.draft}>Bản nháp, đang được rà soát.</Text>}
    <Text style={styles.paragraph}>{document.intro}</Text>
    {document.sections.map((section) => (
      <View key={section.heading} style={styles.section}>
        <Text style={styles.heading} accessibilityRole="header">{section.heading}</Text>
        {section.paragraphs?.map((paragraph) => <Text key={paragraph} style={styles.paragraph}>{paragraph}</Text>)}
        {section.bullets?.map((bullet) => (
          <View key={bullet} style={styles.bulletRow}>
            <Text style={styles.bulletDot}>•</Text>
            <Text style={[styles.paragraph, styles.bulletText]}>{bullet}</Text>
          </View>
        ))}
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  root: { gap: 4 },
  title: { fontFamily: FONTS.serifBold, fontSize: 22, color: '#fff1f2' },
  updated: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: '#a3a3a3' },
  draft: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.3)',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: '#fef3c7',
  },
  section: { marginTop: 12, gap: 4 },
  heading: { fontFamily: FONTS.bodyBold, fontSize: 14, color: '#ffe4e6' },
  paragraph: { fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 21, color: '#d4d4d4' },
  bulletRow: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
  bulletDot: { fontFamily: FONTS.bodyBold, fontSize: 14, lineHeight: 21, color: 'rgba(253, 164, 175, 0.8)' },
  bulletText: { flex: 1 },
});
