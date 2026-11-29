import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ActivityIndicator, I18nManager, Platform } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SettingsProvider, ThemeProvider, useTheme, useAppFonts, useSettings } from './theme';
import { tr } from './services/i18n';
import { ToastProvider, DialogProvider, TabBar } from './components/ui';
import { House, Leaf, Wallet, MessageCircle, CircleUserRound, Store, ShoppingBag } from './components/ui/icons';
import { SessionProvider, BadgesProvider, useSession, useBadges } from './services/session';
import { loadSession, usersApi } from './services/api';
import { registerForPushNotifications } from './services/notifications';
import { getLanguage } from './services/i18n';

import OnboardingScreen, { ONBOARDING_STORAGE_KEY } from './screens/OnboardingScreen';
import LoginScreen from './screens/LoginScreen';
import SignupScreen from './screens/SignupScreen';
import WelcomeScreen from './screens/WelcomeScreen';
import MyPlotsScreen from './screens/MyPlotsScreen';
import LandRegistrationScreen from './screens/LandRegistrationScreen';
import ProfileSetupScreen from './screens/ProfileSetupScreen';
import AdminQueueScreen from './screens/AdminQueueScreen';
import MyCreditsScreen from './screens/MyCreditsScreen';
import MarketplaceScreen from './screens/MarketplaceScreen';
import PurchaseHistoryScreen from './screens/PurchaseHistoryScreen';
import DisputeScreen from './screens/DisputeScreen';
import ProfileScreen from './screens/ProfileScreen';
import MessagesScreen from './screens/MessagesScreen';
import ConversationScreen from './screens/ConversationScreen';
import KYCScreen from './screens/KYCScreen';
import EarningsScreen from './screens/EarningsScreen';
import ReportsScreen from './screens/ReportsScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import SettingsScreen from './screens/SettingsScreen';
import PlotDetailScreen from './screens/PlotDetailScreen';

// Keep the branded splash up until fonts, saved settings and the session are ready,
// then fade straight into the first screen (no spinner in between).
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 300, fade: true });

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const welcomeKey = id => `greentrade_welcome_seen_${id}`;

// Screens read the session from context. These wrappers live at module level
// (never inline) so the navigator doesn't remount when the user object changes.
function connect(Component) {
  return function Connected(props) {
    const { user, setUser, logout } = useSession();
    return <Component {...props} user={user} onLoggedOut={logout} onProfileUpdated={setUser} onUserUpdated={setUser} />;
  };
}
const S = {
  Welcome: connect(WelcomeScreen),
  MyPlots: connect(MyPlotsScreen),
  MyCredits: connect(MyCreditsScreen),
  Earnings: connect(EarningsScreen),
  Messages: connect(MessagesScreen),
  Profile: connect(ProfileScreen),
  Marketplace: connect(MarketplaceScreen),
  PurchaseHistory: connect(PurchaseHistoryScreen),
  ProfileSetup: connect(ProfileSetupScreen),
  LandRegistration: connect(LandRegistrationScreen),
  Reports: connect(ReportsScreen),
  Notifications: connect(NotificationsScreen),
  Settings: connect(SettingsScreen),
  Admin: connect(AdminQueueScreen),
  Conversation: connect(ConversationScreen),
  KYC: connect(KYCScreen),
  Dispute: connect(DisputeScreen),
  PlotDetail: connect(PlotDetailScreen),
};
function OnboardingPreview({ navigation }) {
  return <OnboardingScreen onComplete={() => navigation.goBack()} />;
}

const stackOptions = {
  headerShown: false,
  // Pages slide in from the reading side: right in English, left in Urdu (RTL).
  animation: Platform.OS === 'android' ? (I18nManager.isRTL ? 'slide_from_left' : 'slide_from_right') : 'default',
  fullScreenGestureEnabled: true,
  gestureEnabled: true,
};

function renderTabBar(props) {
  return <TabBar {...props} />;
}

function FarmerTabs() {
  const { messages } = useBadges();
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, freezeOnBlur: true }} tabBar={renderTabBar}>
      <Tab.Screen name="MyPlots" component={S.MyPlots} options={{ title: tr('Home'), tabBarIconComponent: House }} />
      <Tab.Screen name="MyCredits" component={S.MyCredits} options={{ title: tr('Credits'), tabBarIconComponent: Leaf }} />
      <Tab.Screen name="Earnings" component={S.Earnings} options={{ title: tr('Earnings'), tabBarIconComponent: Wallet }} />
      <Tab.Screen name="Messages" component={S.Messages} options={{ title: tr('Messages'), tabBarIconComponent: MessageCircle, tabBarBadge: messages || undefined }} />
      <Tab.Screen name="Profile" component={S.Profile} options={{ title: tr('Profile'), tabBarIconComponent: CircleUserRound }} />
    </Tab.Navigator>
  );
}

function BuyerTabs() {
  const { messages } = useBadges();
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, freezeOnBlur: true }} tabBar={renderTabBar}>
      <Tab.Screen name="Marketplace" component={S.Marketplace} options={{ title: tr('Market'), tabBarIconComponent: Store }} />
      <Tab.Screen name="PurchaseHistory" component={S.PurchaseHistory} options={{ title: tr('Purchases'), tabBarIconComponent: ShoppingBag }} />
      <Tab.Screen name="Messages" component={S.Messages} options={{ title: tr('Messages'), tabBarIconComponent: MessageCircle, tabBarBadge: messages || undefined }} />
      <Tab.Screen name="Profile" component={S.Profile} options={{ title: tr('Profile'), tabBarIconComponent: CircleUserRound }} />
    </Tab.Navigator>
  );
}

function SharedStackScreens() {
  return [
    <Stack.Screen key="Conversation" name="Conversation" component={S.Conversation} />,
    <Stack.Screen key="Notifications" name="Notifications" component={S.Notifications} />,
    <Stack.Screen key="Settings" name="Settings" component={S.Settings} />,
    <Stack.Screen key="OnboardingPreview" name="OnboardingPreview" component={OnboardingPreview} options={{ animation: 'fade', gestureEnabled: false }} />,
  ];
}

function FarmerApp({ showWelcome }) {
  return (
    <Stack.Navigator initialRouteName={showWelcome ? 'Welcome' : 'Tabs'} screenOptions={stackOptions}>
      <Stack.Screen name="Tabs" component={FarmerTabs} />
      <Stack.Screen name="Welcome" component={S.Welcome} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="ProfileSetup" component={S.ProfileSetup} />
      <Stack.Screen name="LandRegistration" component={S.LandRegistration} />
      <Stack.Screen name="KYC" component={S.KYC} />
      <Stack.Screen name="Reports" component={S.Reports} />
      {/* Transparent so the plot list stays visible while the photo expands from its card */}
      <Stack.Screen name="PlotDetail" component={S.PlotDetail} options={{ presentation: 'transparentModal', animation: 'none', gestureEnabled: false }} />
      {SharedStackScreens()}
    </Stack.Navigator>
  );
}

function BuyerApp({ showWelcome }) {
  return (
    <Stack.Navigator initialRouteName={showWelcome ? 'Welcome' : 'Tabs'} screenOptions={stackOptions}>
      <Stack.Screen name="Tabs" component={BuyerTabs} />
      <Stack.Screen name="Welcome" component={S.Welcome} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="Dispute" component={S.Dispute} options={{ animation: Platform.OS === 'android' ? 'slide_from_bottom' : 'default', presentation: 'modal' }} />
      {SharedStackScreens()}
    </Stack.Navigator>
  );
}

function AdminApp() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="AdminHome" component={S.Admin} />
      <Stack.Screen name="Settings" component={S.Settings} />
    </Stack.Navigator>
  );
}

export default function App() {
  const { fontsLoaded, done: fontsDone } = useAppFonts();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SettingsProvider>
          <ThemeProvider fontsLoaded={fontsLoaded}>
            <BottomSheetModalProvider>
              <ToastProvider>
                <DialogProvider>
                  <AppRoot fontsDone={fontsDone} />
                </DialogProvider>
              </ToastProvider>
            </BottomSheetModalProvider>
          </ThemeProvider>
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppRoot({ fontsDone }) {
  const theme = useTheme();
  // Wait for saved settings so the first frame is already in the chosen language.
  const { ready: settingsReady } = useSettings();
  const navTheme = useMemo(() => {
    const base = theme.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        notification: theme.colors.error,
      },
    };
  }, [theme]);

  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [authEntry, setAuthEntry] = useState('Login');
  const [welcomeSeen, setWelcomeSeen] = useState(null); // null = still checking

  useEffect(() => {
    let active = true;
    (async () => {
      const [session, seen] = await Promise.all([
        loadSession().catch(() => ({ user: null })),
        AsyncStorage.getItem(ONBOARDING_STORAGE_KEY).catch(() => null),
      ]);
      if (!active) return;
      if (session.user) setUser(session.user);
      setNeedsOnboarding(!session.user && seen !== 'done');
      setCheckingSession(false);
    })();
    return () => { active = false; };
  }, []);

  // The welcome screen greets each user once, not on every launch.
  useEffect(() => {
    if (!user?.id) { setWelcomeSeen(null); return; }
    let active = true;
    AsyncStorage.getItem(welcomeKey(user.id))
      .then(v => {
        if (active) setWelcomeSeen(v === 'done');
        if (v !== 'done') AsyncStorage.setItem(welcomeKey(user.id), 'done').catch(() => {});
      })
      .catch(() => { if (active) setWelcomeSeen(true); });
    return () => { active = false; };
  }, [user?.id]);

  const handleLoggedOut = useCallback(() => {
    setAuthEntry('Login');
    setUser(null);
  }, []);

  // Register for push notifications once the user is logged in
  useEffect(() => {
    if (user) registerForPushNotifications().catch(() => {});
  }, [user?.id]);

  // Save the app language to the user's profile on login and on every startup
  // while logged in, so the server sends push notifications in that language.
  useEffect(() => {
    if (user?.id) usersApi.setLanguage(getLanguage());
  }, [user?.id]);

  async function completeOnboarding(route) {
    try {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'done');
    } catch {
      // Storage failure must not block login or signup.
      console.warn('Onboarding progress could not be saved on this device.');
    }
    setAuthEntry(route === 'Signup' ? 'Signup' : 'Login');
    setNeedsOnboarding(false);
  }

  const appReady = !(checkingSession || !fontsDone || !settingsReady || (user && welcomeSeen === null));
  useEffect(() => {
    if (appReady) SplashScreen.hideAsync().catch(() => {});
  }, [appReady]);
  // Safety net: never leave the splash up if something hangs.
  useEffect(() => {
    const id = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 8000);
    return () => clearTimeout(id);
  }, []);

  if (!appReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  let content;
  if (user) {
    const showWelcome = welcomeSeen === false;
    content = user.role === 'farmer'
      ? <FarmerApp showWelcome={showWelcome} />
      : user.role === 'admin'
        ? <AdminApp />
        : <BuyerApp showWelcome={showWelcome} />;
  } else if (needsOnboarding) {
    content = <OnboardingScreen onComplete={completeOnboarding} />;
  } else {
    content = (
      <Stack.Navigator initialRouteName={authEntry} screenOptions={{ ...stackOptions, animation: 'fade' }}>
        <Stack.Screen name="Login">{props => <LoginScreen {...props} onLoggedIn={setUser} />}</Stack.Screen>
        <Stack.Screen name="Signup">{props => <SignupScreen {...props} onLoggedIn={setUser} />}</Stack.Screen>
      </Stack.Navigator>
    );
  }

  return (
    <SessionProvider user={user} setUser={setUser} onLoggedOut={handleLoggedOut}>
      <BadgesProvider enabled={!!user}>
        <NavigationContainer theme={navTheme}>
          <StatusBar style={theme.isDark ? 'light' : 'dark'} />
          {content}
        </NavigationContainer>
      </BadgesProvider>
    </SessionProvider>
  );
}
