import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, RefreshControl, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { WebView } from 'react-native-webview';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { kycApi } from '../services/api';
import {
  Card, Text, Button, TextField, IconButton, StatusBadge, ChipGroup, InfoRow, Avatar, SkeletonList, EmptyState, ErrorState, Appear, useDialog, useToast,
} from '../components/ui';
import { X, Play, ChevronDown, ChevronUp, Check, IdCard, Video, ArrowRight } from '../components/ui/icons';
import { useTheme } from '../theme';
import { date } from '../services/format';
import { tr } from '../services/i18n';
import { statusLabel } from '../components/ui';

// Older uploads were stored with relative paths
const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://192.168.100.3:4000';
function resolveUrl(url) {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

function videoHtml(uri, bg) {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>*{margin:0;padding:0;box-sizing:border-box}body{background:${bg};display:flex;align-items:center;justify-content:center;height:100vh}video{width:100vw;max-height:100vh;outline:none}</style>
</head><body><video controls autoplay playsinline webkit-playsinline src="${uri}"></video></body></html>`;
}

function Viewer({ media, onClose }) {
  const t = useTheme();
  const c = t.colors;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [imgLoading, setImgLoading] = useState(true);
  const uri = resolveUrl(media?.url);
  return (
    <Modal visible={!!media} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: c.inverseSurface }}>
        <View style={{ paddingTop: insets.top, flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.space.lg, height: 56 + insets.top, gap: t.space.md }}>
          <Text variant="title" style={{ flex: 1, color: c.onInverse }} numberOfLines={1}>{media?.label}</Text>
          <IconButton icon={X} variant="surface" accessibilityLabel={tr('Close')} onPress={onClose} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {!uri ? (
            <Text variant="body" style={{ color: c.onInverse }}>{media?.isVideo ? tr('Video not available') : tr('Image not available')}</Text>
          ) : media.isVideo ? (
            <WebView
              source={{ html: videoHtml(uri, c.inverseSurface) }}
              style={{ width, flex: 1, backgroundColor: c.inverseSurface }}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              javaScriptEnabled
              originWhitelist={['*']}
            />
          ) : (
            <>
              {imgLoading && <ActivityIndicator size="large" color={c.onInverse} style={{ position: 'absolute' }} />}
              <Image
                source={{ uri }}
                style={{ width: width - 24, height: height * 0.7 }}
                contentFit="contain"
                onLoadEnd={() => setImgLoading(false)}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Thumb({ label, url, isVideo, onPress, large }) {
  const t = useTheme();
  const c = t.colors;
  const [failed, setFailed] = useState(false);
  const uri = resolveUrl(url);
  const h = large ? 150 : 96;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={tr('View {{label}}', { label: tr(label) })} style={{ flex: 1, minWidth: large ? 0 : 96 }}>
      <View style={{ height: h, borderRadius: t.radius.md, overflow: 'hidden', backgroundColor: isVideo ? c.inverseSurface : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
        {isVideo ? <Play size={30} color={c.onInverse} />
          : uri && !failed ? <Image source={{ uri }} style={{ width: '100%', height: h }} contentFit="cover" onError={() => setFailed(true)} transition={t.motion.base} />
            : <IdCard size={26} color={c.textTertiary} />}
      </View>
      <Text variant="caption" color="textSecondary" style={{ marginTop: 4 }} numberOfLines={1}>{tr(label)}</Text>
    </Pressable>
  );
}

function KYCCard({ item, onReview }) {
  const t = useTheme();
  const c = t.colors;
  const dialog = useDialog();
  const [open, setOpen] = useState(item.status === 'pending');
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [busy, setBusy] = useState(null);
  const [viewer, setViewer] = useState(null);
  const hasVideo = !!item.selfie_video_url;

  const media = {
    selfie_video: { url: item.selfie_video_url, label: tr('Selfie video'), isVideo: true },
    selfie: { url: item.selfie_url, label: tr('Selfie photo') },
    cnic_front: { url: item.cnic_front_url, label: tr('CNIC — front') },
    cnic_back: { url: item.cnic_back_url, label: tr('CNIC — back') },
  };

  async function act(action) {
    if (action === 'reject' && !note.trim()) { setNoteError(tr('Explain why, so the farmer can fix it and resubmit.')); return; }
    const approve = action === 'approve';
    const ok = await dialog.confirm({
      title: approve ? tr('Verify {{name}}?', { name: item.farmer_name }) : tr('Reject this submission?'),
      message: approve ? tr('They will be able to register land and submit plots.') : tr('Reason: “{{reason}}”', { reason: note.trim() }),
      confirmLabel: approve ? tr('Approve identity') : tr('Reject'),
      destructive: !approve,
      icon: approve ? Check : X,
    });
    if (!ok) return;
    setBusy(action);
    try { await onReview(item.id, action, note.trim() || null); }
    finally { setBusy(null); }
  }

  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      <Viewer media={viewer} onClose={() => setViewer(null)} />
      <Pressable
        onPress={() => setOpen(v => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${item.farmer_name}, ${statusLabel(item.status)}. ${tr(open ? 'Collapse' : 'Expand')}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, padding: t.space.lg }}
      >
        <Avatar name={item.farmer_name} size={44} />
        <View style={{ flex: 1 }}>
          <Text variant="title" numberOfLines={1}>{item.farmer_name}</Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {tr('Submitted {{date}}', { date: date(item.created_at) })}{hasVideo ? ` · ${tr('with video')}` : ''}
          </Text>
        </View>
        <StatusBadge status={item.status} size="sm" />
        {open ? <ChevronUp size={20} color={c.textSecondary} /> : <ChevronDown size={20} color={c.textSecondary} />}
      </Pressable>

      {open && (
        <Animated.View entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.base)} style={{ paddingHorizontal: t.space.lg, paddingBottom: t.space.lg }}>
          <InfoRow label={tr('CNIC')} value={item.farmer_cnic} />
          <InfoRow label={tr('Phone')} value={item.farmer_phone} />
          <InfoRow label={tr('Email')} value={item.farmer_email} last />

          <Text variant="label" style={{ marginTop: t.space.lg, marginBottom: t.space.sm }}>{tr('Does the face match the CNIC?')}</Text>
          <View style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'center' }}>
            <Thumb large label={tr('Selfie')} url={item.selfie_url} onPress={() => setViewer(media.selfie)} />
            <ArrowRight size={18} color={c.textTertiary} />
            <Thumb large label={tr('CNIC photo')} url={item.cnic_front_url} onPress={() => setViewer(media.cnic_front)} />
          </View>

          <Text variant="label" style={{ marginTop: t.space.lg, marginBottom: t.space.sm }}>{tr('All documents')}</Text>
          <View style={{ flexDirection: 'row', gap: t.space.sm }}>
            {hasVideo && <Thumb label={tr('Video')} url={item.selfie_video_url} isVideo onPress={() => setViewer(media.selfie_video)} />}
            <Thumb label={tr('Selfie')} url={item.selfie_url} onPress={() => setViewer(media.selfie)} />
            <Thumb label={tr('Front')} url={item.cnic_front_url} onPress={() => setViewer(media.cnic_front)} />
            <Thumb label={tr('Back')} url={item.cnic_back_url} onPress={() => setViewer(media.cnic_back)} />
          </View>

          {!!item.admin_note && (
            <View style={{ marginTop: t.space.lg, backgroundColor: c.surfaceAlt, borderRadius: t.radius.md, padding: t.space.md }}>
              <Text variant="label" color="textSecondary">{tr('Note from our team')}</Text>
              <Text variant="small" style={{ marginTop: 2 }}>{item.admin_note}</Text>
            </View>
          )}

          {item.status === 'pending' ? (
            <View style={{ marginTop: t.space.lg }}>
              <Card variant="sunken" padding="md">
                {[tr('Face in selfie matches the CNIC photo'), tr('Video shows a live person'), tr('CNIC is readable and not expired'), tr('Name matches the farmer on record')].map(x => (
                  <View key={x} style={{ flexDirection: 'row', gap: t.space.sm, alignItems: 'center', paddingVertical: 2 }}>
                    <Check size={14} color={c.success} strokeWidth={2.6} />
                    <Text variant="small" style={{ flex: 1 }}>{x}</Text>
                  </View>
                ))}
              </Card>
              <TextField
                label={tr('Note to farmer (required to reject)')}
                helper={tr('Write simply — farmers may read this in Urdu.')}
                multiline
                maxLength={300}
                value={note}
                onChangeText={v => { setNote(v); if (noteError) setNoteError(''); }}
                error={noteError}
              />
              <View style={{ flexDirection: 'row', gap: t.space.sm }}>
                <View style={{ flex: 1 }}><Button title={tr('Reject')} icon={X} variant="destructiveSoft" size="md" loading={busy === 'reject'} disabled={!!busy} onPress={() => act('reject')} /></View>
                <View style={{ flex: 1 }}><Button title={tr('Approve')} icon={Check} size="md" loading={busy === 'approve'} disabled={!!busy} onPress={() => act('approve')} /></View>
              </View>
            </View>
          ) : item.reviewed_at ? (
            <Text variant="caption" color="textSecondary" style={{ marginTop: t.space.md }}>{tr('Reviewed {{date}}', { date: date(item.reviewed_at) })}</Text>
          ) : null}
        </Animated.View>
      )}
    </Card>
  );
}

export default function AdminKYCScreen() {
  const t = useTheme();
  const toast = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('pending');

  const load = useCallback(async (mode) => {
    if (mode === 'refresh') setRefreshing(true);
    try { const res = await kycApi.adminList(); setSubmissions(res.submissions ?? []); setError(''); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function review(id, action, note) {
    try {
      await kycApi.review(id, action, note);
      toast.success(action === 'approve' ? tr('Farmer verified') : tr('Submission rejected'), tr('The farmer has been notified.'));
      load();
    } catch (e) {
      toast.error(tr('Review failed'), e.message);
    }
  }

  const count = s => submissions.filter(x => x.status === s).length;
  const visible = filter === 'all' ? submissions : submissions.filter(x => x.status === filter);

  return (
    <FlatList
      data={loading ? [] : visible}
      keyExtractor={i => String(i.id)}
      renderItem={({ item, index }) => <Appear index={index}><KYCCard item={item} onReview={review} /></Appear>}
      contentContainerStyle={{ padding: t.space.xl, paddingBottom: t.space['3xl'], flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={t.colors.primary} colors={[t.colors.primary]} />}
      ListHeaderComponent={(
        <>
          <ChipGroup
            options={[
              { key: 'pending', label: tr('Pending'), count: count('pending') },
              { key: 'approved', label: tr('Approved'), count: count('approved') },
              { key: 'rejected', label: tr('Rejected'), count: count('rejected') },
              { key: 'all', label: tr('All'), count: submissions.length },
            ]}
            value={filter}
            onChange={setFilter}
            style={{ marginBottom: t.space.lg }}
          />
          <ErrorState error={error} onRetry={() => load('refresh')} inline />
          {loading && <SkeletonList count={3} lines={1} />}
        </>
      )}
      ListEmptyComponent={!loading && !error ? (
        <EmptyState
          compact
          scene={filter === 'pending' ? 'calm' : 'docs'}
          title={filter === 'pending' ? tr('No one waiting') : tr('Nothing here')}
          message={tr('Farmer identity submissions appear here for review.')}
        />
      ) : null}
    />
  );
}
