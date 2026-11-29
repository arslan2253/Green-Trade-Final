import React, { useCallback, useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { BottomSheetModal, BottomSheetScrollView, BottomSheetBackdrop, BottomSheetView, BottomSheetTextInput } from '@gorhom/bottom-sheet';

/** Use as <TextField inputComponent={SheetInput} /> inside a Sheet so it rises with the keyboard. */
export const SheetInput = BottomSheetTextInput;
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Text from './Text';
import IconButton from './IconButton';
import { X } from './icons';
import { useTheme } from '../../theme';
import { tr } from '../../services/i18n';

/**
 * Draggable bottom sheet with a blurred/dimmed backdrop.
 *   <Sheet visible={open} onClose={() => setOpen(false)} title="Filters" footer={<Button …/>}>…</Sheet>
 * Content scrolls; `snapPoints` default to content height (dynamic sizing).
 */
export default function Sheet({ visible, onClose, title, subtitle, children, footer, snapPoints, scroll = true }) {
  const t = useTheme();
  const c = t.colors;
  const ref = useRef(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) ref.current?.present();
    else ref.current?.dismiss();
  }, [visible]);

  const renderBackdrop = useCallback(props => (
    <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" opacity={1} style={[props.style, { backgroundColor: c.overlay }]}>
      {Platform.OS === 'ios' && <BlurView intensity={14} tint={t.isDark ? 'dark' : 'light'} style={{ flex: 1 }} />}
    </BottomSheetBackdrop>
  ), [c.overlay, t.isDark]);

  const Body = scroll ? BottomSheetScrollView : BottomSheetView;

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      snapPoints={snapPoints}
      enableDynamicSizing={!snapPoints}
      maxDynamicContentSize={undefined}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: c.surface, borderRadius: t.radius.xxl }}
      handleIndicatorStyle={{ backgroundColor: c.borderStrong, width: 44, height: 5 }}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      animationConfigs={t.reducedMotion ? { duration: 1 } : undefined}
      accessibilityLabel={title}
    >
      <Body
        contentContainerStyle={{ paddingHorizontal: t.space.xl, paddingBottom: footer ? t.space.md : insets.bottom + t.space.xl }}
        keyboardShouldPersistTaps="handled"
      >
        {!!title && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.space.lg, marginTop: t.space.xs }}>
            <View style={{ flex: 1 }}>
              <Text variant="h2" accessibilityRole="header">{title}</Text>
              {!!subtitle && <Text variant="small" color="textSecondary" style={{ marginTop: 2 }}>{subtitle}</Text>}
            </View>
            <IconButton icon={X} onPress={onClose} variant="surface" size={40} iconSize={18} accessibilityLabel={tr('Close')} />
          </View>
        )}
        {children}
        {footer && <View style={{ paddingTop: t.space.lg, paddingBottom: insets.bottom + t.space.md }}>{footer}</View>}
      </Body>
    </BottomSheetModal>
  );
}
