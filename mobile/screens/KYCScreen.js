import React, { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { kycApi, uploadDocument } from '../services/api';
import {
  Screen, Card, Text, Button, Steps, SkeletonCard, SuccessCheck, StatusBadge, IconButton, useToast, useDialog, Appear,
} from '../components/ui';
import {
  Video, ScanFace, IdCard, Camera, Image as ImageIcon, RefreshCw, ShieldCheck, Lock, X, Check, ArrowRight, ArrowLeft, Play, CircleAlert, Clock,
} from '../components/ui/icons';
import { useTheme } from '../theme';

import { tr, k } from '../services/i18n';
const STEPS = [
  {
    key: 'selfie_video', short: k('Video'), title: k('Record a short selfie video'), icon: Video, isVideo: true,
    subtitle: k('A 3–5 second video of your face proves you are a real person.'),
    tips: [k('Hold the phone at eye level'), k('Look straight at the camera'), k('Say your name clearly'), k('Use bright, even light')],
  },
  {
    key: 'selfie', short: k('Selfie'), title: k('Take a clear face photo'), icon: ScanFace,
    subtitle: k('Our team compares this with the photo on your CNIC.'),
    tips: [k('Remove glasses and hats'), k('Face the camera straight on'), k('Avoid shadows on your face')],
  },
  {
    key: 'cnic_front', short: k('CNIC front'), title: k('Photograph your CNIC (front)'), icon: IdCard,
    subtitle: k('Lay the card flat and fit all four corners in the frame.'),
    tips: [k('Place it on a dark surface'), k('No glare or reflections'), k('All text sharp and readable')],
  },
  {
    key: 'cnic_back', short: k('CNIC back'), title: k('Now the back of your CNIC'), icon: IdCard,
    subtitle: k('Flip the card over and take one more photo.'),
    tips: [k('Place it on a dark surface'), k('No glare or reflections'), k('All text sharp and readable')],
  },
];
const REVIEW = STEPS.length;

// ── Fullscreen photo preview ─────────────────────────────────────────────────
function Preview({ media, onClose }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <Modal visible={!!media} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.colors.inverseSurface, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: insets.top + t.space.sm, right: t.space.lg, zIndex: 2 }}>
          <IconButton icon={X} variant="surface" accessibilityLabel={tr('Close preview')} onPress={onClose} />
        </View>
        {media?.isVideo ? (
          <View style={{ alignItems: 'center', padding: t.space['3xl'] }}>
            <Play size={56} color={t.colors.onInverse} />
            <Text variant="body" align="center" style={{ color: t.colors.onInverse, marginTop: t.space.lg }}>
              {tr('Your video was uploaded. Our team reviews it on their side.')}
            </Text>
          </View>
        ) : media ? (
          <Image source={{ uri: media.uri }} style={{ width: width - 32, height: width - 32, borderRadius: t.radius.xl }} contentFit="contain" />
        ) : null}
      </View>
    </Modal>
  );
}

// ── Capture card for one step ───────────────────────────────────────────────
function CaptureCard({ step, media, uploading, onCamera, onGallery, onRetake, onPreview }) {
  const t = useTheme();
  const c = t.colors;
  const IconCmp = step.icon;

  if (!media) {
    return (
      <Card padding="xl" style={{ alignItems: 'center' }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <IconCmp size={40} color={c.primary} strokeWidth={1.8} />
        </View>
        <View style={{ alignSelf: 'stretch', gap: t.space.sm, marginTop: t.space.xl }}>
          <Button title={step.isVideo ? tr('Record video') : tr('Take photo')} icon={step.isVideo ? Video : Camera} onPress={onCamera} />
          <Button title={tr('Choose from gallery')} icon={ImageIcon} variant="secondary" onPress={onGallery} />
        </View>
      </Card>
    );
  }

  return (
    <Card padding={0} style={{ overflow: 'hidden' }}>
      <Pressable onPress={onPreview} accessibilityRole="button" accessibilityLabel={tr('Preview {{item}}', { item: tr(step.short) })}>
        {step.isVideo ? (
          <View style={{ height: 180, backgroundColor: c.inverseSurface, alignItems: 'center', justifyContent: 'center' }}>
            <Play size={44} color={c.onInverse} />
            <Text variant="small" style={{ color: c.onInverse, marginTop: t.space.sm }}>{tr('Video recorded')}</Text>
          </View>
        ) : (
          <Image source={{ uri: media.uri }} style={{ height: 220, width: '100%' }} contentFit="cover" transition={t.motion.base} />
        )}
        <View style={{ position: 'absolute', left: t.space.md, bottom: t.space.md }}>
          {uploading ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.surface, borderRadius: t.radius.pill, paddingVertical: 5, paddingHorizontal: 10 }}>
              <Clock size={14} color={c.warning} />
              <Text variant="caption">{tr('Uploading…')}</Text>
            </View>
          ) : (
            <View style={{ backgroundColor: c.surface, borderRadius: t.radius.pill }}>
              <StatusBadge status="approved" label={tr('Uploaded')} />
            </View>
          )}
        </View>
      </Pressable>
      <View style={{ padding: t.space.md }}>
        <Button title={step.isVideo ? tr('Record again') : tr('Retake')} icon={RefreshCw} variant="ghost" size="sm" fullWidth={false} onPress={onRetake} disabled={uploading} />
      </View>
    </Card>
  );
}

function Tips({ tips }) {
  const t = useTheme();
  return (
    <Card variant="sunken" padding="lg">
      <Text variant="label" color="textSecondary" style={{ marginBottom: t.space.sm }}>{tr('Tips for a quick approval')}</Text>
      {tips.map(tip => (
        <View key={tip} style={{ flexDirection: 'row', gap: t.space.sm, alignItems: 'center', paddingVertical: 3 }}>
          <Check size={15} color={t.colors.success} strokeWidth={2.6} />
          <Text variant="small" style={{ flex: 1 }}>{tr(tip)}</Text>
        </View>
      ))}
    </Card>
  );
}

// ── Status view when already submitted ──────────────────────────────────────
function StatusView({ kyc, onResubmit, navigation }) {
  const t = useTheme();
  const c = t.colors;
  const approved = kyc.status === 'approved';
  const pending = kyc.status === 'pending';
  return (
    <Screen back title={approved ? tr("You're verified") : pending ? tr('Under review') : tr('Needs another try')}>
      <Appear index={0}>
        <Card padding="xl" style={{ alignItems: 'center' }}>
          {approved ? <SuccessCheck size={96} /> : (
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: pending ? c.warningSoft : c.errorSoft, alignItems: 'center', justifyContent: 'center' }}>
              {pending ? <Clock size={44} color={c.warning} /> : <CircleAlert size={44} color={c.error} />}
            </View>
          )}
          <Text variant="h2" align="center" style={{ marginTop: t.space.xl }}>
            {approved ? tr('Identity verified') : pending ? tr("Thanks — we're checking") : tr('Verification rejected')}
          </Text>
          <Text variant="body" color="textSecondary" align="center" style={{ marginTop: t.space.sm }}>
            {approved
              ? tr('You can now register land and submit plots for verification.')
              : pending
                ? tr("An admin will review your documents shortly. We'll notify you of the result.")
                : tr("Please resubmit with clearer photos so we can confirm it's you.")}
          </Text>
          <View style={{ marginTop: t.space.lg }}><StatusBadge status={kyc.status} /></View>
        </Card>
      </Appear>

      {!!kyc.admin_note && (
        <Appear index={1}>
          <Card variant="tinted" tone={approved ? 'success' : 'warning'}>
            <Text variant="label" style={{ color: approved ? c.onSuccessSoft : c.onWarningSoft }}>{tr('Note from our team')}</Text>
            <Text variant="body" style={{ marginTop: 4, color: approved ? c.onSuccessSoft : c.onWarningSoft }}>{kyc.admin_note}</Text>
          </Card>
        </Appear>
      )}

      <View style={{ marginTop: t.space.lg }}>
        {kyc.status === 'rejected' && <Button title={tr('Resubmit documents')} icon={RefreshCw} onPress={onResubmit} />}
        {approved && <Button title={tr('Register land')} iconRight={ArrowRight} onPress={() => navigation.replace('LandRegistration')} />}
        {pending && <Button title={tr('Back to my farm')} variant="secondary" onPress={() => navigation.goBack()} />}
      </View>
    </Screen>
  );
}

// ── Main screen ─────────────────────────────────────────────────────────────
export default function KYCScreen({ navigation }) {
  const t = useTheme();
  const c = t.colors;
  const toast = useToast();
  const dialog = useDialog();
  const [currentStep, setCurrentStep] = useState(0);
  const [media, setMedia] = useState({});             // key → { uri, name, mimeType }
  const [uploadedUrls, setUploadedUrls] = useState({}); // key → url
  const [uploadingKey, setUploadingKey] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [existingKyc, setExistingKyc] = useState(undefined);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [preview, setPreview] = useState(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    kycApi.myStatus()
      .then(res => { if (alive.current) setExistingKyc(res.kyc); })
      .catch(() => { if (alive.current) setExistingKyc(null); })
      .finally(() => { if (alive.current) setCheckingStatus(false); });
    return () => { alive.current = false; };
  }, []);

  async function askPermission(useCamera) {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status === 'granted') return true;
    const open = await dialog.confirm({
      title: useCamera ? tr('Camera access needed') : tr('Photo access needed'),
      message: useCamera
        ? tr('Allow GreenTrade to use your camera so you can capture your documents.')
        : tr('Allow GreenTrade to access your photos so you can choose a document.'),
      confirmLabel: tr('Open settings'),
      cancelLabel: tr('Not now'),
      icon: Camera,
    });
    if (open) Linking.openSettings();
    return false;
  }

  async function uploadMedia(key, asset, mimeType) {
    const ext = mimeType.startsWith('video') ? 'mp4' : 'jpg';
    const picked = { uri: asset.uri, name: `kyc_${key}_${Date.now()}.${ext}`, mimeType };
    setMedia(prev => ({ ...prev, [key]: picked }));
    setUploadedUrls(prev => ({ ...prev, [key]: null }));
    setUploadingKey(key);
    try {
      const { url } = await uploadDocument(picked.uri, picked.name, picked.mimeType);
      if (alive.current) setUploadedUrls(prev => ({ ...prev, [key]: url }));
    } catch (e) {
      if (alive.current) {
        toast.error(tr('Upload failed'), tr(e.message));
        setMedia(prev => { const n = { ...prev }; delete n[key]; return n; });
      }
    } finally {
      if (alive.current) setUploadingKey(null);
    }
  }

  async function capture(step, useCamera) {
    if (!(await askPermission(useCamera))) return;
    try {
      let result;
      if (step.isVideo) {
        result = useCamera
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['videos'], videoMaxDuration: 10, videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium, allowsEditing: false })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
      } else {
        const opts = { mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: step.key === 'selfie' ? [1, 1] : [4, 3] };
        result = useCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      }
      if (result.canceled || !result.assets?.[0]) return;
      await uploadMedia(step.key, result.assets[0], step.isVideo ? 'video/mp4' : 'image/jpeg');
    } catch (e) {
      toast.error(step.isVideo ? tr('Recording failed') : tr("Couldn't open the camera"), e.message);
    }
  }

  function retake(key) {
    setMedia(prev => { const n = { ...prev }; delete n[key]; return n; });
    setUploadedUrls(prev => ({ ...prev, [key]: null }));
  }

  const allUploaded = STEPS.every(s => uploadedUrls[s.key]);

  async function handleSubmit() {
    if (!allUploaded || submitting) return;
    setSubmitting(true);
    try {
      const res = await kycApi.submit(uploadedUrls.selfie, uploadedUrls.cnic_front, uploadedUrls.cnic_back, uploadedUrls.selfie_video);
      if (alive.current) {
        setExistingKyc(res.kyc);
        toast.success(tr('Documents submitted'), tr("We'll let you know as soon as they're reviewed."));
      }
    } catch (e) {
      toast.error(tr('Submission failed'), tr(e.message));
    } finally {
      if (alive.current) setSubmitting(false);
    }
  }

  function handleResubmit() {
    setExistingKyc(null);
    setMedia({});
    setUploadedUrls({});
    setCurrentStep(0);
  }

  if (checkingStatus) {
    return (
      <Screen back title={tr('Identity verification')}>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={2} />
      </Screen>
    );
  }

  if (existingKyc && ['approved', 'pending', 'rejected'].includes(existingKyc.status)) {
    return <StatusView kyc={existingKyc} onResubmit={handleResubmit} navigation={navigation} />;
  }

  const onReview = currentStep === REVIEW;
  const step = STEPS[currentStep];
  const currentDone = !onReview && !!uploadedUrls[step.key];
  const stepLabels = [...STEPS.map(s => tr(s.short)), tr('Review')];

  const footer = (
    <View style={{ flexDirection: 'row', gap: t.space.md }}>
      {currentStep > 0 && (
        <Button title={tr('Back')} icon={ArrowLeft} variant="secondary" fullWidth={false} style={{ paddingHorizontal: t.space.xl }} onPress={() => setCurrentStep(p => p - 1)} />
      )}
      <View style={{ flex: 1 }}>
        {onReview ? (
          <Button title={tr('Submit for review')} icon={ShieldCheck} loading={submitting} disabled={!allUploaded || uploadingKey !== null} onPress={handleSubmit} />
        ) : (
          <Button
            title={currentStep === STEPS.length - 1 ? tr('Review') : tr('Next')}
            iconRight={ArrowRight}
            disabled={!currentDone || uploadingKey !== null}
            loading={uploadingKey === step.key}
            onPress={() => setCurrentStep(p => p + 1)}
          />
        )}
      </View>
    </View>
  );

  return (
    <>
      <Preview media={preview} onClose={() => setPreview(null)} />
      <Screen
        back
        eyebrow={onReview ? tr('Last step') : tr('Step {{n}} of {{total}}', { n: currentStep + 1, total: STEPS.length })}
        title={onReview ? tr('Check your documents') : tr(step.title)}
        subtitle={onReview ? tr('Make sure everything is clear and readable before you submit.') : tr(step.subtitle)}
        footer={footer}
      >
        <Steps steps={stepLabels} current={currentStep} style={{ marginBottom: t.space.xl }} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, marginBottom: t.space.lg }}>
          <Lock size={14} color={c.textSecondary} />
          <Text variant="caption" color="textSecondary" style={{ flex: 1 }}>
            {tr('Your documents are only visible to GreenTrade admins for identity checks.')}
          </Text>
        </View>

        {onReview ? (
          <Animated.View entering={t.reducedMotion ? undefined : FadeIn.duration(t.motion.base)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md }}>
            {STEPS.map((s, i) => {
              const m = media[s.key];
              const done = !!uploadedUrls[s.key];
              const IconCmp = s.icon;
              return (
                <Pressable
                  key={s.key}
                  onPress={() => (m ? setPreview({ ...m, isVideo: !!s.isVideo }) : setCurrentStep(i))}
                  accessibilityRole="button"
                  accessibilityLabel={`${tr(s.short)}: ${done ? tr('uploaded') : tr('missing')}. ${m ? tr('Preview') : tr('Add')}`}
                  style={{ width: '47.5%', borderRadius: t.radius.lg, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: done ? c.border : c.error }}
                >
                  {m && !s.isVideo ? (
                    <Image source={{ uri: m.uri }} style={{ height: 110, width: '100%' }} contentFit="cover" />
                  ) : (
                    <View style={{ height: 110, backgroundColor: m ? c.inverseSurface : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                      {m ? <Play size={30} color={c.onInverse} /> : <IconCmp size={30} color={c.textTertiary} />}
                    </View>
                  )}
                  <View style={{ padding: t.space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text variant="label" numberOfLines={1}>{tr(s.short)}</Text>
                    <Pressable onPress={() => { retake(s.key); setCurrentStep(i); }} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Redo {{item}}', { item: tr(s.short) })}>
                      <RefreshCw size={16} color={c.primary} />
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </Animated.View>
        ) : (
          <Animated.View key={step.key} entering={t.reducedMotion ? undefined : FadeInRight.duration(t.motion.base)}>
            <CaptureCard
              step={step}
              media={media[step.key]}
              uploading={uploadingKey === step.key}
              onCamera={() => capture(step, true)}
              onGallery={() => capture(step, false)}
              onRetake={() => retake(step.key)}
              onPreview={() => setPreview({ ...media[step.key], isVideo: !!step.isVideo })}
            />
            <Tips tips={step.tips} />
          </Animated.View>
        )}
      </Screen>
    </>
  );
}
