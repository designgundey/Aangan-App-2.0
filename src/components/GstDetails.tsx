import { Receipt } from 'phosphor-react-native/src/icons/Receipt';
import React from 'react';
import { View } from 'react-native';

import { AgText, Option, TextField, useAg } from '@/ag';
import { useI18n } from '@/i18n';
import { gstDraftError, normaliseGstin, type GstDraft } from '@/lib/gstin';

/**
 * The optional GST step before a host pays for their plan (the website's
 * components/provider/GstDetails.tsx): a GST-registered business gives its GSTIN and legal name,
 * and the plan is invoiced to it. Saved on the business, so the next renewal starts filled in.
 * `showErrors` turns on once Pay is pressed.
 */
export function GstDetails({ value, onChange, showErrors }: {
  value: GstDraft;
  onChange: (next: GstDraft) => void;
  showErrors?: boolean;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const problem = showErrors ? gstDraftError(value) : null;
  return (
    <View style={{ gap: 12 }} testID="gst-details">
      <Option
        multi
        on={value.on}
        icon={<Receipt size={22} color={c.r} />}
        title={t('gstHave')}
        sub={t('gstHaveSub')}
        onPress={() => onChange({ ...value, on: !value.on })}
        testID="gst-toggle"
      />
      {value.on ? (
        <>
          <TextField
            label={t('gstGstin')}
            value={value.gstin}
            maxLength={18}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect={false}
            placeholder="19ABCDE1234F1Z5"
            onChangeText={(text) => onChange({ ...value, gstin: normaliseGstin(text).slice(0, 15) })}
            error={problem === 'gstin' ? t('gstGstinBad') : undefined}
            testID="gst-gstin"
          />
          <TextField
            label={t('gstLegalName')}
            value={value.legalName}
            maxLength={120}
            autoComplete="organization"
            onChangeText={(text) => onChange({ ...value, legalName: text })}
            error={problem === 'name' ? t('gstLegalNameBad') : undefined}
            testID="gst-legal-name"
          />
          <AgText variant="small">{t('gstSavedNote')}</AgText>
        </>
      ) : null}
    </View>
  );
}
