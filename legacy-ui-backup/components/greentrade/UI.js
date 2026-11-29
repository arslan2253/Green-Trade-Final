import React from 'react';
import { View, Text, Pressable, ScrollView, TextInput, ActivityIndicator, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark, BotanicalBackground, Icon, Sprout } from '../greentrade-auth/AuthArt';
export const C = {
  cream: '#f4f0e7',
  paper: '#fcfaf5',
  green: '#244b29',
  ink: '#19382d',
  muted: '#72796a',
  line: '#e4dfd1',
  pale: '#e8eddf',
  gold: '#a39360'
};
export const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: C.ink,
    letterSpacing: -.8
  },
  heading: {
    fontSize: 18,
    fontWeight: '700',
    color: C.ink
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
    color: C.muted
  },
  small: {
    fontSize: 12,
    lineHeight: 18,
    color: C.muted
  },
  card: {
    backgroundColor: C.paper,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#574b2c',
    shadowOpacity: .07,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 4
    },
    elevation: 2
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.ink,
    backgroundColor: '#fffdf8',
    fontSize: 15
  },
  label: {
    color: C.green,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8
  },
  section: {
    marginTop: 22,
    marginBottom: 12
  }
});
export function Button({
  title,
  onPress,
  busy,
  disabled,
  secondary = false,
  arrow = true
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{
    disabled: !!(disabled || busy)
  }} onPress={onPress} disabled={disabled || busy} style={({
    pressed
  }) => ({
    minHeight: 56,
    width: '100%',
    borderRadius: 14,
    padding: 16,
    backgroundColor: secondary ? C.pale : C.green,
    opacity: disabled ? .45 : pressed ? .8 : 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginVertical: 6
  })}>{busy ? <ActivityIndicator color={secondary ? C.green : '#fff'} /> : <><Text style={{
        color: secondary ? C.green : '#fff',
        fontSize: 15,
        fontWeight: '600',
        flex: 1,
        textAlign: 'center'
      }}>{title}</Text>{arrow && <Icon name="arrow" color={secondary ? C.green : '#fff'} />}</>}</Pressable>;
}
export function Card({
  children,
  style
}) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function Field({
  label,
  ...props
}) {
  return <View style={{
    marginBottom: 16
  }}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor="#939789" style={s.input} {...props} /></View>;
}
export function Heading({
  eyebrow,
  title,
  subtitle
}) {
  return <View style={{
    marginTop: 20,
    marginBottom: 24
  }}>{eyebrow && <Text style={[s.label, {
      marginBottom: 10
    }]}>{eyebrow}  ❧</Text>}<Text style={s.title}>{title}</Text>{subtitle && <Text style={[s.body, {
      marginTop: 10
    }]}>{subtitle}</Text>}</View>;
}
export function Badge({
  status
}) {
  const warn = ['flagged', 'disputed', 'revoked', 'rejected'].includes(status);
  return <View style={{
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: warn ? '#f6e6df' : status === 'pending' ? '#f6edce' : C.pale
  }}><Text style={{
      color: warn ? '#a34e35' : C.green,
      fontSize: 11,
      fontWeight: '600'
    }}>{String(status || 'pending').replace(/_/g, ' ')}</Text></View>;
}
export function Empty({
  title = 'Nothing here yet',
  text,
  action,
  onPress
}) {
  return <Card style={{
    alignItems: 'center',
    paddingVertical: 32
  }}><Sprout size={42} /><Text style={[s.heading, {
      marginTop: 16,
      textAlign: 'center'
    }]}>{title}</Text><Text style={[s.body, {
      textAlign: 'center',
      marginVertical: 12
    }]}>{text}</Text>{action && <Button title={action} onPress={onPress} />}</Card>;
}
export function ErrorNotice({
  error,
  onRetry
}) {
  return error ? <Card><Text style={{
      color: '#a34e35',
      lineHeight: 21
    }}>{error}</Text>{onRetry && <Button title="Try again" secondary onPress={onRetry} />}</Card> : null;
}
export function Screen({
  children,
  navigation,
  title,
  footer,
  refreshControl,
  back = true,
  bellButton,
}) {
  return <SafeAreaView style={{
    flex: 1,
    backgroundColor: C.cream
  }}><BotanicalBackground /><View style={{
      width: '100%',
      maxWidth: 620,
      alignSelf: 'center',
      flex: 1
    }}><View style={[s.between, {
        paddingHorizontal: 20,
        minHeight: 60
      }]}><Pressable accessibilityLabel={back ? 'Go back' : 'Open profile'} accessibilityRole="button" onPress={() => back ? navigation?.goBack() : navigation?.navigate('Profile')} style={{
          padding: 12
        }}><Icon name={back ? 'back' : 'user'} size={21} /></Pressable><View style={s.row}><BrandMark size={30} /><Text style={{
            fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
            fontSize: 19,
            color: C.green
          }}>{title || 'GreenTrade'}</Text></View>{bellButton ? bellButton : <Sprout size={24} />}</View><KeyboardAvoidingView style={{
        flex: 1
      }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" refreshControl={refreshControl} contentContainerStyle={{
          padding: 20,
          paddingTop: 0,
          paddingBottom: 24,
          flexGrow: 1
        }}>{children}</ScrollView></KeyboardAvoidingView>{footer && <View style={{
        paddingHorizontal: 20,
        paddingBottom: 8
      }}>{footer}</View>}</View></SafeAreaView>;
}
// LEGACY (pending removal): the real bottom tab bar now lives in App.js.
// Screens not yet migrated still render <Tabs/> as a footer — reserve the
// space the floating tab bar occupies instead of drawing a second bar.
export function Tabs() {
  return <View style={{ height: 76 }} />;
}
export function Stats({
  items
}) {
  return <View style={{
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18
  }}>{items.map(([label, value]) => <Card key={label} style={{
      flex: 1,
      padding: 14,
      marginBottom: 0
    }}><Text style={{
        fontSize: 22,
        fontWeight: '700',
        color: C.green
      }}>{value}</Text><Text style={[s.small, {
        marginTop: 5
      }]}>{label}</Text></Card>)}</View>;
}

// ─── BellButton ───────────────────────────────────────────────────────────────
// Drop this anywhere in a top bar. Pass navigation + unreadCount.
// Shows a red badge when unreadCount > 0.
export function BellButton({ navigation, unreadCount = 0 }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
      onPress={() => navigation.navigate('Notifications')}
      style={{ padding: 8, position: 'relative' }}
    >
      {/* Bell SVG drawn with Text fallback — works without any icon library */}
      <Text style={{ fontSize: 22 }}>🔔</Text>
      {unreadCount > 0 && (
        <View style={{
          position: 'absolute', top: 4, right: 4,
          backgroundColor: '#e74c3c',
          borderRadius: 9, minWidth: 18, height: 18,
          alignItems: 'center', justifyContent: 'center',
          paddingHorizontal: 3,
          borderWidth: 1.5, borderColor: C.cream,
        }}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
