import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Modal, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeInRight, ZoomIn } from 'react-native-reanimated';
import Svg, { Polygon as SvgPolygon, Circle, Line } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { plotsApi, landRecordsApi, uploadDocument, kycApi } from '../services/api';
import { notifyPlotStatusChange } from '../services/notifications';
import {
  Screen, Card, Text, Button, TextField, Steps, SkeletonCard, EmptyState, ErrorState, InfoRow, PressableScale,
  SuccessCheck, ConfettiBurst, Appear, SectionHeader, useToast, useDialog,
} from '../components/ui';
import {
  MapPin, Map, Pencil, Trash2, Camera, ImagePlus, FileText, X, Check, ArrowRight, Calendar, Sprout, TreePine, Trees, Leaf, Layers, CircleCheck, Clock, IdCard,
} from '../components/ui/icons';
import MapBoundaryPicker from '../components/greentrade/MapBoundaryPicker';
import { useTheme } from '../theme';
import { acres } from '../services/format';

import { tr, trp, k } from '../services/i18n';
const SPECIES = [
  { key: 'Moso', icon: TreePine, note: k('Fast-growing giant timber') },
  { key: 'Bambusa Vulgaris', icon: Trees, note: k('Common, hardy clumping') },
  { key: 'Guadua', icon: TreePine, note: k('Strong, high carbon') },
  { key: 'Dendrocalamus', icon: Trees, note: k('Large tropical clumping') },
  { key: 'Other', icon: Leaf, note: k('Another bamboo species') },
];
const MAX_FILES = 6;
const IMAGE_EXTS = /\.(jpg|jpeg|png|webp)(\?|$)/i;

// ── SVG boundary preview ────────────────────────────────────────────────────
function BoundaryPreview({ geojson, drawn }) {
  const t = useTheme();
  const points = geojson?.coordinates?.[0] || [];
  if (!Array.isArray(points) || points.length < 3) return null;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const dx = Math.max(...xs) - minX || 1;
  const dy = maxY - minY || 1;
  const scale = Math.min(260 / dx, 130 / dy);
  const pts = points.map(p => [30 + (260 - dx * scale) / 2 + (p[0] - minX) * scale, 20 + (130 - dy * scale) / 2 + (maxY - p[1]) * scale]);
  const stroke = drawn ? t.colors.accent : t.colors.primary;
  return (
    <Svg width="100%" height={170} viewBox="0 0 320 170" accessible accessibilityLabel={drawn ? tr('Your drawn bamboo area') : tr('Registered land boundary')}>
      {[40, 80, 120].map(y => <Line key={y} x1="0" x2="320" y1={y} y2={y} stroke={t.colors.border} strokeWidth="0.75" />)}
      <SvgPolygon
        points={pts.map(p => p.join(',')).join(' ')}
        fill={drawn ? t.colors.accentSoft : t.colors.primarySoft}
        stroke={stroke}
        strokeWidth="2.5"
        strokeDasharray={drawn ? '' : '6 4'}
      />
      {pts.map((p, i) => <Circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill={stroke} />)}
    </Svg>
  );
}

// ── Photos & documents ──────────────────────────────────────────────────────
function FileTile({ file, onRemove }) {
  const t = useTheme();
  const c = t.colors;
  const img = file.isImage || IMAGE_EXTS.test(file.name || '');
  return (
    <Animated.View entering={t.reducedMotion ? undefined : ZoomIn.duration(t.motion.base)} style={{ width: 96 }}>
      <View style={{ width: 96, height: 96, borderRadius: t.radius.md, overflow: 'hidden', backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border }}>
        {img ? (
          <Image source={{ uri: file.uri }} style={{ width: 96, height: 96 }} contentFit="cover" transition={t.motion.base} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6 }}>
            <FileText size={26} color={c.textSecondary} />
            <Text variant="caption" color="textSecondary" numberOfLines={2} align="center" style={{ fontSize: 10, marginTop: 4 }}>{file.name}</Text>
          </View>
        )}
        <View style={{ position: 'absolute', left: 6, bottom: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: file.url ? c.success : c.surface, alignItems: 'center', justifyContent: 'center' }}>
          {file.url ? <Check size={13} color={c.surface} strokeWidth={3} /> : <Clock size={13} color={c.warning} />}
        </View>
        {!!file.url && (
          <Pressable
            onPress={onRemove}
            accessibilityRole="button"
            accessibilityLabel={tr('Remove {{name}}', { name: file.name })}
            hitSlop={8}
            style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: c.overlay, alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={15} color={c.surface} strokeWidth={2.6} />
          </Pressable>
        )}
      </View>
      <Text variant="caption" color={file.url ? 'textSecondary' : 'warning'} style={{ marginTop: 4 }} numberOfLines={1}>
        {file.url ? tr('Uploaded') : tr('Uploading…')}
      </Text>
    </Animated.View>
  );
}

function UploadButton({ icon: IconCmp, label, onPress }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      style={{ flex: 1, minHeight: 76, borderRadius: t.radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: c.surface }}
    >
      <IconCmp size={22} color={c.primary} />
      <Text variant="caption">{label}</Text>
    </PressableScale>
  );
}

// ── Main screen ─────────────────────────────────────────────────────────────
export default function LandRegistrationScreen({ navigation, user }) {
  const t = useTheme();
  const c = t.colors;
  const toast = useToast();
  const dialog = useDialog();
  const [step, setStep] = useState(0);
  const [searching, setSearching] = useState(true);
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [species, setSpecies] = useState(SPECIES[0].key);
  const [density, setDensity] = useState('');
  const [age, setAge] = useState('');
  // Each file has a stable id so concurrent uploads never overwrite each other.
  const [files, setFiles] = useState([]); // { id, uri, name, mimeType, isImage, url|null }
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const [drawnGeojson, setDrawnGeojson] = useState(null);
  const [celebrate, setCelebrate] = useState(false);

  const lock = useRef(false), alive = useRef(true), fileSeq = useRef(0);
  const record = matches.find(r => r.id === selected);
  const uploading = files.some(f => !f.url);
  const uploadedUrls = files.map(f => f.url).filter(Boolean);

  function getBoundary(rec) {
    if (!rec) return null;
    let raw = rec.boundary_geojson || rec.geometry || rec.boundary;
    try { if (typeof raw === 'string') raw = JSON.parse(raw); } catch { return null; }
    return raw?.geometry || raw || null;
  }

  async function search() {
    setSearching(true); setError('');
    try {
      const [{ land_records = [] }, { plots = [] }] = await Promise.all([landRecordsApi.byCnic(user.cnic), plotsApi.mine()]);
      if (!alive.current) return;
      const activeIds = new Set(plots.filter(p => ['pending', 'flagged', 'verified'].includes(p.status)).map(p => p.land_record_id));
      const available = land_records.filter(r => !activeIds.has(r.id));
      setMatches(available);
      if (available.length === 1) setSelected(available[0].id);
      if (available.length === 0 && land_records.length > 0) setError(tr('All your registered land records already have active submissions.'));
      setStep(1);
    } catch (e) {
      if (alive.current) setError(e.message);
    } finally {
      if (alive.current) setSearching(false);
    }
  }

  useEffect(() => {
    alive.current = true;
    async function init() {
      if (!user.cnic) {
        setSearching(false);
        setError(tr('Add your CNIC to your profile before registering land.'));
        return;
      }
      try {
        const { kyc } = await kycApi.myStatus();
        if (!alive.current) return;
        if (!kyc || kyc.status !== 'approved') {
          setSearching(false);
          const pending = kyc?.status === 'pending';
          const go = await dialog.confirm({
            title: tr('Verify your identity first'),
            message: !kyc
              ? tr("Before registering land, we need to confirm it's really you. It takes about 2 minutes.")
              : pending
                ? tr("Your identity check is still being reviewed. You can register land once it's approved.")
                : tr('Your last identity check was rejected. Please resubmit your documents.'),
            confirmLabel: pending ? tr('Check status') : tr('Verify now'),
            cancelLabel: tr('Not now'),
            icon: IdCard,
          });
          if (!alive.current) return;
          if (go) navigation.replace('KYC');
          else navigation.goBack();
          return;
        }
      } catch {
        // KYC check failed (network/server) — don't block on an infra error
        if (!alive.current) return;
      }
      search();
    }
    init();
    return () => { alive.current = false; };
  }, [user.cnic]);

  const back = () => {
    if (busy) return;
    if (showMap) { setShowMap(false); return; }
    if (step > 1 && step < 4) setStep(step - 1);
    else if (step === 4) navigation.navigate('Tabs', { screen: 'MyPlots' });
    else navigation.goBack();
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy || step > 1 || showMap) { back(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [step, busy, showMap]);

  // ── Uploads (concurrency-safe) ────────────────────────────────
  async function addFile(picked) {
    const id = `f${++fileSeq.current}`;
    setFiles(prev => [...prev, { ...picked, id, url: null }]);
    setFieldErrors(e => ({ ...e, files: undefined }));
    try {
      const { url } = await uploadDocument(picked.uri, picked.name, picked.mimeType);
      if (alive.current) setFiles(prev => prev.map(f => (f.id === id ? { ...f, url } : f)));
    } catch (e) {
      if (alive.current) {
        toast.error(tr("Couldn't upload {{name}}", { name: picked.name }), tr(e.message));
        setFiles(prev => prev.filter(f => f.id !== id));
      }
    }
  }
  const removeFile = id => setFiles(prev => prev.filter(f => f.id !== id));

  async function permissionDenied(what) {
    const open = await dialog.confirm({
      title: what === 'Camera' ? tr('Camera access needed') : tr('Photo access needed'),
      message: what === 'Camera'
        ? tr('Allow GreenTrade to use your camera to add photos of your land.')
        : tr('Allow GreenTrade to use your photos to add photos of your land.'),
      confirmLabel: tr('Open settings'),
      cancelLabel: tr('Not now'),
      icon: Camera,
    });
    if (open) Linking.openSettings();
  }

  async function pickImages() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return permissionDenied('Photo');
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8, selectionLimit: MAX_FILES - files.length,
    });
    if (!res.canceled && res.assets?.length) {
      res.assets.slice(0, MAX_FILES - files.length).forEach((a, i) =>
        addFile({ uri: a.uri, name: a.fileName || `photo_${Date.now()}_${i}.jpg`, mimeType: 'image/jpeg', isImage: true }));
    }
  }
  async function pickCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') return permissionDenied('Camera');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets?.[0]) addFile({ uri: res.assets[0].uri, name: `camera_${Date.now()}.jpg`, mimeType: 'image/jpeg', isImage: true });
  }
  async function pickDocument() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf'], copyToCacheDirectory: true, multiple: false });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      addFile({ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/pdf', isImage: false });
    }
  }

  // ── Validation ────────────────────────────────────────────────
  function validateDetails() {
    const e = {};
    const d = Number(density);
    if (!density.trim()) e.density = tr('Enter how many plants grow per acre.');
    else if (!Number.isInteger(d)) e.density = tr('Use a whole number.');
    else if (d < 50 || d > 5000) e.density = tr('Must be between 50 and 5,000 plants per acre.');
    const a = Number(age);
    if (!age.trim()) e.age = tr('Enter the age of your bamboo in years.');
    else if (!Number.isFinite(a) || a <= 0) e.age = tr('Age must be more than 0.');
    else if (a > 50) e.age = tr('Age must be 50 years or less.');
    if (files.length === 0) e.files = tr('Add at least one photo or document.');
    setFieldErrors(e);
    if (Object.keys(e).length) return false;
    if (uploading) { toast.info(tr('Still uploading'), tr('Wait a moment for your files to finish.')); return false; }
    return true;
  }

  async function submit() {
    if (lock.current || !record || !confirmed) return;
    if (!validateDetails()) { setStep(2); return; }
    lock.current = true; setBusy(true);
    try {
      const boundary = drawnGeojson || getBoundary(record) || { type: 'Polygon', coordinates: [] };
      const { plot } = await plotsApi.create({
        land_record_id: selected,
        claimed_cnic: user.cnic,
        bamboo_species: species,
        density_per_acre: density.trim() ? Number(density) : null,
        age_years: age.trim() ? Number(age) : null,
        document_url: uploadedUrls[0] || null,
        document_urls: uploadedUrls,
        claimed_boundary_geojson: boundary,
      });
      if (alive.current) {
        setResult(plot);
        setStep(4);
        setCelebrate(true);
        await notifyPlotStatusChange(record.record_ref, plot.status || 'pending').catch(() => {});
      }
    } catch (e) {
      toast.error(tr('Submission failed'), tr(e.message));
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  const boundary = getBoundary(record);
  const stepLabels = [tr('Find'), tr('Select'), tr('Details'), tr('Review')];
  const titles = [tr('Finding your land'), tr('Choose your land'), tr('About your bamboo'), tr('Review & submit'), tr('Submitted!')];
  const subs = [
    tr("We're searching for land records linked to your CNIC."),
    tr('Pick a record, then optionally draw the exact area where bamboo grows.'),
    tr("Tell us what you're growing and add photos of the plantation."),
    tr('Check everything before sending it for verification.'),
    tr("We're verifying your land. Track progress on your Home tab."),
  ];

  const footer =
    step === 1 && record ? <Button title={tr('Use this land')} iconRight={ArrowRight} onPress={() => setStep(2)} />
      : step === 2 ? <Button title={uploading ? tr('Uploading files…') : tr('Continue')} iconRight={ArrowRight} loading={uploading} onPress={() => { if (validateDetails()) setStep(3); }} />
        : step === 3 ? <Button title={tr('Submit for verification')} iconRight={ArrowRight} onPress={submit} loading={busy} disabled={!confirmed} />
          : step === 4 ? <Button title={tr('Go to my plots')} onPress={() => navigation.navigate('Tabs', { screen: 'MyPlots' })} />
            : null;

  return (
    <>
      <Modal visible={showMap} animationType="slide" onRequestClose={() => setShowMap(false)}>
        <MapBoundaryPicker
          boundaryGeoJson={boundary}
          onConfirm={g => { setDrawnGeojson(g); setShowMap(false); toast.success(tr('Bamboo area saved')); }}
          onCancel={() => setShowMap(false)}
          existingPolygon={drawnGeojson?.coordinates?.[0] ? drawnGeojson.coordinates[0].map(([lng, lat]) => [lat, lng]) : null}
        />
      </Modal>

      <Screen
        back={step !== 4}
        onBack={back}
        eyebrow={step < 4 ? tr('Register land') : undefined}
        title={titles[step]}
        subtitle={subs[step]}
        footer={footer}
        overlay={celebrate ? <ConfettiBurst onDone={() => setCelebrate(false)} /> : null}
      >
        {step < 4 && <Steps steps={stepLabels} current={step} style={{ marginBottom: t.space.xl }} />}
        <ErrorState error={error} inline onRetry={user.cnic ? search : undefined} />
        {!user.cnic && (
          <Button title={tr('Add CNIC to my profile')} variant="secondary" onPress={() => navigation.replace('ProfileSetup')} />
        )}

        {searching && (<><SkeletonCard lines={2} /><SkeletonCard lines={2} /></>)}

        {/* Step 1 — choose land record */}
        {step === 1 && (
          <Animated.View entering={t.reducedMotion ? undefined : FadeInRight.duration(t.motion.base)}>
            <View accessibilityRole="radiogroup">
              {matches.map((r, i) => {
                const active = selected === r.id;
                return (
                  <Appear key={r.id} index={i}>
                    <Card
                      onPress={() => { setSelected(r.id); setDrawnGeojson(null); }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      accessibilityLabel={`${r.record_ref}, ${r.region}, ${acres(r.registered_area_acres)}`}
                      style={{ borderWidth: active ? 2 : 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.surface }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
                        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: active ? 0 : 2, borderColor: c.borderStrong, backgroundColor: active ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          {active && <Check size={15} color={c.onPrimary} strokeWidth={3} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text variant="title">{r.record_ref}</Text>
                          {!!r.owner_name_on_file && <Text variant="small" color="textSecondary">Owner on file: {r.owner_name_on_file}</Text>}
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                            <MapPin size={13} color={c.textSecondary} />
                            <Text variant="small" color="textSecondary">{r.region} · {acres(r.registered_area_acres)}</Text>
                          </View>
                        </View>
                      </View>
                    </Card>
                  </Appear>
                );
              })}
            </View>

            {!matches.length && !searching && !error && (
              <EmptyState
                scene="field"
                title={tr('No land records found')}
                message={tr("We couldn't find land registered to your CNIC. Check your CNIC in your profile, or contact your local land office.")}
                actionLabel={tr('Check my profile')}
                onAction={() => navigation.navigate('ProfileSetup', { editOnly: true })}
              />
            )}

            {record && boundary && (
              <Card padding={0} style={{ overflow: 'hidden', marginTop: t.space.sm }}>
                <View style={{ padding: t.space.lg, paddingBottom: 0, flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
                  <Layers size={18} color={drawnGeojson ? c.accent : c.primary} />
                  <Text variant="title">{drawnGeojson ? tr('Your bamboo area') : tr('Registered boundary')}</Text>
                </View>
                <BoundaryPreview geojson={drawnGeojson || boundary} drawn={!!drawnGeojson} />
                <View style={{ padding: t.space.lg, paddingTop: 0, gap: t.space.sm }}>
                  <Text variant="small" color="textSecondary">
                    {drawnGeojson
                      ? tr('You marked the exact part of this land where bamboo grows.')
                      : tr('Optional: mark only the part of this land where bamboo grows for a more accurate estimate.')}
                  </Text>
                  <Button title={drawnGeojson ? tr('Edit area on map') : tr('Draw area on map')} icon={drawnGeojson ? Pencil : Map} variant={drawnGeojson ? 'secondary' : 'primary'} size="md" onPress={() => setShowMap(true)} />
                  {drawnGeojson && <Button title={tr('Use the full boundary instead')} icon={Trash2} variant="ghost" size="sm" onPress={() => setDrawnGeojson(null)} />}
                </View>
              </Card>
            )}
          </Animated.View>
        )}

        {/* Step 2 — species, density, age, files */}
        {step === 2 && (
          <Animated.View entering={t.reducedMotion ? undefined : FadeInRight.duration(t.motion.base)}>
            <SectionHeader title={tr('What are you growing?')} style={{ marginTop: 0 }} />
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md }}>
              {SPECIES.map(s => {
                const active = species === s.key;
                const IconCmp = s.icon;
                return (
                  <PressableScale
                    key={s.key}
                    onPress={() => setSpecies(s.key)}
                    haptic="select"
                    scaleTo={0.97}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`${s.key === 'Other' ? tr('Other') : s.key}. ${tr(s.note)}`}
                    style={{ width: '47.8%', minHeight: 104, padding: t.space.md, borderRadius: t.radius.lg, borderWidth: active ? 2 : 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.surface }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <IconCmp size={24} color={active ? c.primary : c.textSecondary} />
                      {active && <CircleCheck size={20} color={c.primary} />}
                    </View>
                    <Text variant="title" style={{ marginTop: t.space.sm }}>{s.key === 'Other' ? tr('Other') : s.key}</Text>
                    <Text variant="caption" color="textSecondary">{tr(s.note)}</Text>
                  </PressableScale>
                );
              })}
            </View>

            <SectionHeader title={tr('Plantation details')} />
            <TextField
              label={tr('Plants per acre')}
              icon={Sprout}
              keyboardType="number-pad"
              value={density}
              onChangeText={v => { setDensity(v.replace(/[^0-9]/g, '')); setFieldErrors(e => ({ ...e, density: undefined })); }}
              helper={tr('Between 50 and 5,000')}
              error={fieldErrors.density}
            />
            <TextField
              label={tr('Bamboo age (years)')}
              icon={Calendar}
              keyboardType="decimal-pad"
              value={age}
              onChangeText={v => { setAge(v.replace(/[^0-9.]/g, '')); setFieldErrors(e => ({ ...e, age: undefined })); }}
              helper={tr('Up to 50 years')}
              error={fieldErrors.age}
            />

            <SectionHeader title={tr('Photos & documents')} subtitle={tr('Add up to {{n}} photos of your land, plus an optional ownership PDF.', { n: MAX_FILES })} />
            {files.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md, marginBottom: t.space.lg }}>
                {files.map(f => <FileTile key={f.id} file={f} onRemove={() => removeFile(f.id)} />)}
              </View>
            )}
            {files.length < MAX_FILES ? (
              <View style={{ flexDirection: 'row', gap: t.space.sm }}>
                <UploadButton icon={Camera} label={tr('Camera')} onPress={pickCamera} />
                <UploadButton icon={ImagePlus} label={tr('Gallery')} onPress={pickImages} />
                <UploadButton icon={FileText} label={tr('PDF')} onPress={pickDocument} />
              </View>
            ) : (
              <Text variant="small" color="textSecondary">{tr("You've added the maximum of {{n}} files. Remove one to add another.", { n: MAX_FILES })}</Text>
            )}
            {!!fieldErrors.files && <Text variant="caption" color="error" style={{ marginTop: t.space.sm }} accessibilityRole="alert">{fieldErrors.files}</Text>}
          </Animated.View>
        )}

        {/* Step 3 — review, Step 4 — success */}
        {(step === 3 || step === 4) && record && (
          <Animated.View entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.base)}>
            {step === 4 && (
              <Card padding="xl" style={{ alignItems: 'center' }}>
                <SuccessCheck size={88} />
                <Text variant="h3" align="center" style={{ marginTop: t.space.lg }}>
                  {result?.status === 'flagged' ? tr('Sent for a closer look') : tr('Thank you for growing change')}
                </Text>
                <Text variant="body" color="textSecondary" align="center" style={{ marginTop: t.space.xs }}>
                  {result?.status === 'flagged'
                    ? tr("An administrator will review a few details. We'll notify you when it's done.")
                    : tr('Satellite verification results will appear on your Home tab.')}
                </Text>
              </Card>
            )}

            {step === 3 && boundary && (
              <Card padding={0} style={{ overflow: 'hidden' }}>
                <BoundaryPreview geojson={drawnGeojson || boundary} drawn={!!drawnGeojson} />
                <View style={{ paddingHorizontal: t.space.lg, paddingBottom: t.space.md }}>
                  <Button title={tr('Edit land or area')} icon={Pencil} variant="ghost" size="sm" fullWidth={false} onPress={() => setStep(1)} />
                </View>
              </Card>
            )}

            <Card>
              <Text variant="title" style={{ marginBottom: t.space.xs }}>{step === 4 ? tr('Submission summary') : tr('Your land')}</Text>
              <InfoRow label={tr('Record')} value={record.record_ref} />
              <InfoRow label={tr('Location')} value={record.region} />
              <InfoRow label={tr('Area')} value={acres(record.registered_area_acres)} />
              <InfoRow label={tr('Bamboo area')} value={drawnGeojson ? tr('Custom area drawn') : tr('Full boundary')} />
              <InfoRow label={tr('Species')} value={species === 'Other' ? tr('Other') : species} />
              <InfoRow label={tr('Plants per acre')} value={density || tr('Not provided')} />
              <InfoRow label={tr('Bamboo age')} value={age ? trp(Number(age), '{{count}} year', '{{count}} years') : tr('Not provided')} />
              <InfoRow label={tr('Files')} value={tr('{{n}} uploaded', { n: uploadedUrls.length })} last />
              {step === 3 && <Button title={tr('Edit details')} icon={Pencil} variant="ghost" size="sm" fullWidth={false} onPress={() => setStep(2)} />}
            </Card>

            {step === 3 && (
              <PressableScale
                onPress={() => setConfirmed(v => !v)}
                haptic="select"
                scaleTo={0.98}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: confirmed }}
                style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'center', padding: t.space.lg, backgroundColor: c.surfaceAlt, borderRadius: t.radius.lg }}
              >
                <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: confirmed ? 0 : 2, borderColor: c.borderStrong, backgroundColor: confirmed ? c.primary : c.surface, alignItems: 'center', justifyContent: 'center' }}>
                  {confirmed && <Check size={17} color={c.onPrimary} strokeWidth={3} />}
                </View>
                <Text variant="small" style={{ flex: 1 }}>{tr('I confirm this information is accurate to the best of my knowledge.')}</Text>
              </PressableScale>
            )}
          </Animated.View>
        )}
      </Screen>
    </>
  );
}
