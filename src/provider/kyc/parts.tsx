/**
 * Pieces of the Documents (KYC) screen, as the website draws them in
 * frontend/src/components/provider/dashboard/KycSection.tsx: the review banner over the list, the
 * thumbnail tile at the start of each document row, and the thin progress bar with its figure.
 */
import { FilePdf } from 'phosphor-react-native/src/icons/FilePdf';
import { FileText } from 'phosphor-react-native/src/icons/FileText';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AgText, Box, Icon, Status, useAg, useAgStyles, type Ag } from '@/ag';
import { fetchKycFile } from '@/api/endpoints';
import type { KycDocDTO } from '@/api/types';
import { useI18n } from '@/i18n';

/** What the host just picked, shown at once, before (and after) the upload, without a refetch. */
export type LocalFile = { uri: string; kind: 'image' | 'pdf' | 'video' };

/** `data:<mime>;base64,…` → what kind of tile to draw. */
export function localKind(dataUrl: string): LocalFile['kind'] {
  return dataUrl.startsWith('data:application/pdf') ? 'pdf' : 'image';
}

/**
 * Where the team's check is, above the documents (the website's ReviewBanner): a green tick once
 * everything is verified, what to redo when a document is turned down, under review once sent.
 */
export function ReviewBanner({ status, allDone }: { status?: string; allDone: boolean }) {
  const { t } = useI18n();
  const { c } = useAg();
  const styles = useAgStyles(makeStyles);
  if (status === 'approved' || allDone) {
    return <Status tone="ok" testID="kyc-review-verified">{`✓ ${t('kvAllVerified')}`}</Status>;
  }
  if (status === 'changes_requested') {
    return (
      <Box tone="blush" flat style={styles.banner} testID="kyc-review-changes">
        <AgText variant="lead">{t('verifyTitleChanges')}</AgText>
        <AgText variant="small">{t('verifyBodyChanges')}</AgText>
      </Box>
    );
  }
  if (status === 'submitted' || status === 'in_review') {
    return (
      <Box tone="blush" flat style={[styles.banner, styles.bannerRow]} testID="kyc-review-pending">
        <View style={styles.ic40}>
          <Icon name="hourglass" size={20} color={c.r} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <AgText variant="lead">{t('kvReviewTitle')}</AgText>
          <AgText variant="small">{t('kvReviewBody')}</AgText>
        </View>
      </Box>
    );
  }
  return null;
}

/**
 * .ag-host-docthumb: the picked photo, or the photo already on the server (fetched with the
 * owner's login, as the website's DocThumb: the file is private), a PDF or video mark, the file
 * type while a photo loads, or a dashed empty slot; a green tick in the corner once verified.
 */
export function DocThumb({ doc, local, video, verified, label }: {
  doc?: KycDocDTO;
  local?: LocalFile;
  video: boolean;
  verified: boolean;
  label: string;
}) {
  const { t } = useI18n();
  const { c } = useAg();
  const styles = useAgStyles(makeStyles);
  const [remote, setRemote] = useState<string | null>(null);
  const serverImage = !local && !!doc && !!doc.content_type?.startsWith('image/');
  const docId = doc?.id;
  useEffect(() => {
    if (!serverImage || !docId) {
      setRemote(null);
      return undefined;
    }
    let alive = true;
    let release: (() => void) | null = null;
    fetchKycFile(docId)
      .then((file) => {
        if (!alive) { file.release(); return; }
        release = file.release;
        setRemote(file.uri);
      })
      .catch(() => { /* the tile stays plain; the status still says where the check is */ });
    return () => {
      alive = false;
      setRemote(null);
      release?.();
    };
  }, [serverImage, docId]);

  const type = doc?.content_type ?? '';
  const empty = !doc && !local;
  let inner: React.ReactNode;
  if (empty) inner = <Icon name="plus" size={22} color={c.inkMuted} />;
  else if (local?.kind === 'image') {
    inner = <Image source={{ uri: local.uri }} style={styles.thumbImg} accessibilityLabel={t('kvThumbAlt', { label })} />;
  } else if (!local && remote) {
    inner = <Image source={{ uri: remote }} style={styles.thumbImg} accessibilityLabel={t('kvThumbAlt', { label })} testID="kyc-doc-thumb-image" />;
  } else if (local?.kind === 'pdf' || (!local && type === 'application/pdf')) {
    inner = (
      <>
        <FilePdf size={24} color={c.inkMuted} />
        <AgText variant="tag" color={c.inkMuted}>PDF</AgText>
      </>
    );
  } else if (video || local?.kind === 'video' || type.startsWith('video/')) inner = <Icon name="play" size={22} color={c.inkMuted} />;
  // A photo still loading, or one this login may not open (a co-owner): its file type, not a blank tile.
  else if (type.startsWith('image/')) inner = <AgText variant="tag" color={c.inkMuted}>{type === 'image/png' ? 'PNG' : 'JPG'}</AgText>;
  else inner = <FileText size={24} color={c.inkMuted} />;
  return (
    <View style={[styles.thumb, empty && styles.thumbEmpty]} testID="kyc-doc-thumb">
      {inner}
      {verified ? (
        <View style={styles.tick}>
          <Icon name="check" size={13} color={c.ok} />
        </View>
      ) : null}
    </View>
  );
}

/** .ag-host-pct: a 6 high bar and its figure. */
export function PctBar({ pct, label, testID }: { pct: number; label: string; testID?: string }) {
  const styles = useAgStyles(makeStyles);
  const value = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <View style={styles.pct} testID={testID}>
      <View style={styles.bar} accessibilityRole="progressbar" accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: value }}>
        <View style={[styles.barFill, { width: `${value}%` }]} />
      </View>
      <AgText variant="body" style={styles.pctFig}>{`${value}%`}</AgText>
    </View>
  );
}

const makeStyles = ({ c }: Ag) => StyleSheet.create({
  banner: { gap: 4, padding: 14 },
  bannerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ic40: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.rTint },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.warmline,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmpty: { borderStyle: 'dashed' },
  thumbImg: { width: '100%', height: '100%', borderRadius: 11 },
  tick: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.okBg,
    borderWidth: 2,
    borderColor: c.surface,
  },
  pct: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: c.hairline, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: c.r },
  pctFig: { color: c.inkStrong, fontVariant: ['tabular-nums'] },
});
