import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Text, useToast, useDialog } from '../ui';
import { Mic, Square } from '../ui/icons';
import { useTheme } from '../../theme';
import { voiceApi } from '../../services/api';
import { feedback } from '../../services/feedback';
import { tr } from '../../services/i18n';

// Speech only needs mono 16 kHz — what Whisper uses internally — so uploads stay small.
const SPEECH_PRESET = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 32000 };
const MAX_SECONDS = 60;
const MIN_SECONDS = 1;

const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Tap to speak, tap again to stop. The recording is turned into text on the
 * server (Urdu or English, following the app language) and handed to `onText`.
 * Stops on its own after a minute.
 */
export default function VoiceButton({ onText, size = 44, disabled = false, language, inModal = false }) {
  const t = useTheme();
  const c = t.colors;
  const toast = useToast();
  const dialog = useDialog();
  const recorder = useAudioRecorder(SPEECH_PRESET);
  const [mode, setMode] = useState('idle'); // idle | recording | transcribing
  const [seconds, setSeconds] = useState(0);
  const timer = useRef(null);
  const startedAt = useRef(0);
  const modeRef = useRef('idle');
  modeRef.current = mode;
  const lang = language || t.lang;
  // Inside a native Modal the app's toasts and dialogs render behind it, so use system alerts there.
  const notify = (kind, title, message) => (inModal ? Alert.alert(title, message) : toast[kind](title, message));
  const askOpenSettings = async () => {
    const title = tr('Microphone access needed');
    const message = tr('Allow GreenTrade to use the microphone so you can speak instead of typing.');
    if (inModal) {
      Alert.alert(title, message, [
        { text: tr('Not now'), style: 'cancel' },
        { text: tr('Open settings'), onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    const open = await dialog.confirm({ title, message, confirmLabel: tr('Open settings'), cancelLabel: tr('Not now'), icon: Mic });
    if (open) Linking.openSettings();
  };

  const pulse = useSharedValue(0);
  useEffect(() => {
    if (mode === 'recording' && !t.reducedMotion) {
      pulse.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false);
    } else {
      cancelAnimation(pulse);
      pulse.value = 0;
    }
  }, [mode, t.reducedMotion]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 0.7 }] }));

  // Never leave the microphone on if the screen goes away mid-recording.
  useEffect(() => () => {
    clearInterval(timer.current);
    if (modeRef.current === 'recording') {
      recorder.stop().catch(() => {});
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false }).catch(() => {});
    }
  }, []);

  async function start() {
    const perm = await requestRecordingPermissionsAsync().catch(() => ({ granted: false }));
    if (!perm.granted) {
      await askOpenSettings();
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      feedback.tap();
      startedAt.current = Date.now();
      setSeconds(0);
      setMode('recording');
      timer.current = setInterval(() => {
        const s = Math.floor((Date.now() - startedAt.current) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS) stop();
      }, 250);
    } catch (e) {
      setMode('idle');
      notify('error', tr("Couldn't start recording"), tr(e.message));
    }
  }

  async function stop() {
    if (modeRef.current !== 'recording') return;
    clearInterval(timer.current);
    modeRef.current = 'transcribing';
    setMode('transcribing');
    const length = (Date.now() - startedAt.current) / 1000;
    try {
      await recorder.stop();
    } catch {}
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false }).catch(() => {});
    const uri = recorder.uri;
    if (!uri || length < MIN_SECONDS) {
      setMode('idle');
      notify('info', tr('Too short'), tr('Tap the microphone, speak, then tap again to stop.'));
      return;
    }
    try {
      const { text } = await voiceApi.transcribe(uri, 'audio/m4a', lang);
      feedback.success();
      onText?.(text);
    } catch (e) {
      feedback.error();
      notify('error', tr('Voice input'), tr(e.message));
    } finally {
      setMode('idle');
    }
  }

  const recording = mode === 'recording';
  const busy = mode === 'transcribing';
  const label = recording ? tr('Stop recording') : busy ? tr('Turning your voice into text') : tr('Speak instead of typing');

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      {recording && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', bottom: size + 6, backgroundColor: c.inverseSurface, borderRadius: t.radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}
        >
          <Text variant="caption" style={{ color: c.onInverse }} maxFontSizeMultiplier={1.2}>{fmt(seconds)}</Text>
        </View>
      )}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: c.error }, ring]} />
      <Pressable
        onPress={recording ? stop : start}
        disabled={disabled || busy}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: disabled || busy, busy }}
        hitSlop={6}
        style={({ pressed }) => ({
          width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
          backgroundColor: recording ? c.error : c.primarySoft,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        })}
      >
        {busy
          ? <ActivityIndicator size="small" color={c.onPrimarySoft} />
          : recording
            ? <Square size={16} color={c.surface} fill={c.surface} />
            : <Mic size={20} color={c.onPrimarySoft} />}
      </Pressable>
    </View>
  );
}
