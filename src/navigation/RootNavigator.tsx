import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import MainTabs from './MainTabs';
import SplashScreen from '../screens/splash/SplashScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import SchemeDetailScreen from '../screens/main/SchemeDetailScreen';
import ApplicationDetailScreen from '../screens/main/ApplicationDetailScreen';
import DocumentVaultScreen from '../screens/main/DocumentVaultScreen';
import DocumentDetailScreen from '../screens/main/DocumentDetailScreen';
import ProfileEditScreen from '../screens/main/ProfileEditScreen';
import NotificationsScreen from '../screens/main/NotificationsScreen';
import SettingsScreen from '../screens/main/SettingsScreen';
import HelpAndSupportScreen from '../screens/main/HelpAndSupportScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Onboarding/auth entry flow, then the authenticated app with bottom navigation. */
export default function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Splash" options={{ headerShown: false }}>
        {({ navigation }) => (
          <SplashScreen
            onFinish={() => navigation.replace('Welcome')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="Welcome">
        {({ navigation }) => (
          <WelcomeScreen
            onGetStarted={() => navigation.navigate('Onboarding')}
            onSignIn={() => navigation.navigate('Login')}
            onSignUp={() => navigation.navigate('Register')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="Onboarding">
        {({ navigation }) => (
          <OnboardingScreen
            onSkip={() => navigation.replace('Main')}
            onComplete={() => navigation.replace('Main')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="Login">
        {({ navigation }) => (
          <LoginScreen
            onBack={() => navigation.goBack()}
            onSignUp={() => navigation.navigate('Register')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="Register">
        {({ navigation }) => <RegisterScreen onBack={() => navigation.goBack()} />}
      </Stack.Screen>

      <Stack.Screen name="Main" options={{ headerShown: false }}>
        {() => <MainTabs />}
      </Stack.Screen>

      <Stack.Screen name="SchemeDetail" options={{ headerShown: false }}>
        {({ navigation, route }) => (
          <SchemeDetailScreen
            route={{ ...route, params: { schemeId: route.params?.schemeId ?? '' } } as any}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ApplicationDetail" options={{ headerShown: false }}>
        {({ route }) => (
          <ApplicationDetailScreen
            route={{ ...route, params: { applicationId: route.params?.applicationId ?? '' } } as any}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="DocumentVault" options={{ headerShown: false }}>
        {() => <DocumentVaultScreen />}
      </Stack.Screen>

      <Stack.Screen name="DocumentDetail" options={{ headerShown: false }}>
        {({ route }) => (
          <DocumentDetailScreen
            route={{ ...route, params: { documentId: route.params?.documentId ?? '' } } as any}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ProfileEdit" options={{ headerShown: false }}>
        {({ navigation }) => <ProfileEditScreen onSaved={() => navigation.goBack()} />}
      </Stack.Screen>

      <Stack.Screen name="Notifications" options={{ headerShown: false }}>
        {() => <NotificationsScreen />}
      </Stack.Screen>

      <Stack.Screen name="Settings" options={{ headerShown: false }}>
        {() => <SettingsScreen />}
      </Stack.Screen>

      <Stack.Screen name="HelpAndSupport" options={{ headerShown: false }}>
        {() => <HelpAndSupportScreen />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

