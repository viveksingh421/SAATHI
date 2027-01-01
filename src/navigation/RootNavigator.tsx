import React, { useCallback, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import MainTabs from './MainTabs';
import SplashScreen from '../screens/splash/SplashScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import SchemeDetailScreen from '../screens/main/SchemeDetailScreen';
import ApplicationDetailScreen from '../screens/main/ApplicationDetailScreen';
import DocumentVaultScreen from '../screens/main/DocumentVaultScreen';
import DocumentDetailScreen from '../screens/main/DocumentDetailScreen';
import DocumentUploadScreen from '../screens/main/DocumentUploadScreen';
import DocumentCheckerScreen from '../screens/main/DocumentCheckerScreen';
import ApplicationAutofillScreen from '../screens/main/ApplicationAutofillScreen';
import PortfolioScreen from '../screens/portfolio/PortfolioScreen';
import PortfolioWizardScreen from '../screens/portfolio/PortfolioWizardScreen';
import PortfolioConsentScreen from '../screens/portfolio/PortfolioConsentScreen';
import NotificationsScreen from '../screens/main/NotificationsScreen';
import SchemeChangesScreen from '../screens/main/SchemeChangesScreen';
import SettingsScreen from '../screens/main/SettingsScreen';
import HelpAndSupportScreen from '../screens/main/HelpAndSupportScreen';
import RejectionAnalysisScreen from '../screens/main/RejectionAnalysisScreen';
import GrievanceAssistanceScreen from '../screens/main/GrievanceAssistanceScreen';
import TrackedApplicationFormScreen from '../screens/main/TrackedApplicationFormScreen';
import PaymentLedgerScreen from '../screens/main/PaymentLedgerScreen';
import { useAuth } from '../hooks/useAuth';
import { colors } from '../theme/colors';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Routing is driven by the session state, so protected screens are never mounted for signed-out users:
 *   restoring session      → Splash
 *   signed out             → Welcome / Login / Register / password reset
 *   signed in, no intro    → Onboarding (skip allowed)
 *   signed in              → Main tabs and detail screens
 */
export default function RootNavigator() {
  const { status, user } = useAuth();
  const [splashDone, setSplashDone] = useState(false);
  const onSplashFinish = useCallback(() => setSplashDone(true), []);

  const showSplash = !splashDone || status === 'restoring';
  const signedIn = status === 'signedIn' && user !== null;

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        animationDuration: 220,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {showSplash ? (
        <Stack.Screen name="Splash">{() => <SplashScreen onFinish={onSplashFinish} />}</Stack.Screen>
      ) : !signedIn ? (
        <Stack.Group>
          <Stack.Screen name="Welcome">
            {({ navigation }) => (
              <WelcomeScreen
                onGetStarted={() => navigation.navigate('Register')}
                onSignIn={() => navigation.navigate('Login')}
                onSignUp={() => navigation.navigate('Register')}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Login">
            {({ navigation, route }) => (
              <LoginScreen
                onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Welcome'))}
                onSignUp={() => navigation.navigate('Register')}
                onForgotPassword={(identifier) => navigation.navigate('ForgotPassword', { identifier })}
                successMessage={route.params?.notice}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Register">
            {({ navigation }) => <RegisterScreen onBack={() => navigation.goBack()} />}
          </Stack.Screen>

          <Stack.Screen name="ForgotPassword">
            {({ navigation, route }) => (
              <ForgotPasswordScreen
                initialIdentifier={route.params?.identifier}
                onBack={() => navigation.goBack()}
                onCodeRequested={(identifier, devCode) =>
                  navigation.navigate('ResetPassword', { identifier, devCode })
                }
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="ResetPassword">
            {({ navigation, route }) => (
              <ResetPasswordScreen
                identifier={route.params.identifier}
                devCode={route.params.devCode}
                onBack={() => navigation.goBack()}
                onDone={(message) => navigation.navigate('Login', { notice: message })}
              />
            )}
          </Stack.Screen>
        </Stack.Group>
      ) : !user.onboardingCompleted ? (
        <Stack.Group>
          <Stack.Screen name="Onboarding">{() => <OnboardingScreen />}</Stack.Screen>
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen name="Main">{() => <MainTabs />}</Stack.Screen>

          <Stack.Screen name="SchemeDetail">
            {({ route }) => (
              <SchemeDetailScreen
                route={{ ...route, params: { schemeId: route.params?.schemeId ?? '' } } as any}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="ApplicationDetail">
            {({ route }) => (
              <ApplicationDetailScreen
                route={{ ...route, params: { applicationId: route.params?.applicationId ?? '' } } as any}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="DocumentVault">{() => <DocumentVaultScreen />}</Stack.Screen>

          <Stack.Screen name="DocumentDetail">
            {({ route }) => (
              <DocumentDetailScreen
                route={{ ...route, params: { documentId: route.params?.documentId ?? '' } } as any}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="DocumentUpload">{() => <DocumentUploadScreen />}</Stack.Screen>

          <Stack.Screen name="DocumentChecker">{() => <DocumentCheckerScreen />}</Stack.Screen>

          <Stack.Screen name="ApplicationAutofill">{() => <ApplicationAutofillScreen />}</Stack.Screen>

          <Stack.Screen name="Portfolio">
            {({ navigation }) => (
              <PortfolioScreen
                onBack={() => navigation.goBack()}
                onOpenSection={(section) => navigation.navigate('PortfolioSection', { section })}
                onManageConsent={(purpose) => navigation.navigate('PortfolioConsent', { purpose })}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="PortfolioSection">
            {({ navigation, route }) => (
              <PortfolioWizardScreen
                initialSection={route.params?.section}
                onBack={() => navigation.goBack()}
                onDone={() => navigation.goBack()}
                onReviewConsent={(purpose) => navigation.navigate('PortfolioConsent', { purpose })}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="PortfolioConsent">
            {({ navigation }) => <PortfolioConsentScreen onBack={() => navigation.goBack()} />}
          </Stack.Screen>

          <Stack.Screen name="Notifications">{() => <NotificationsScreen />}</Stack.Screen>
          <Stack.Screen name="SchemeChanges">{() => <SchemeChangesScreen />}</Stack.Screen>
          <Stack.Screen name="Settings">{() => <SettingsScreen />}</Stack.Screen>
          <Stack.Screen name="HelpAndSupport">{() => <HelpAndSupportScreen />}</Stack.Screen>
          <Stack.Screen name="RejectionAnalysis">{() => <RejectionAnalysisScreen />}</Stack.Screen>
          <Stack.Screen name="GrievanceAssistance">{() => <GrievanceAssistanceScreen />}</Stack.Screen>
          <Stack.Screen name="TrackedApplicationForm">{() => <TrackedApplicationFormScreen />}</Stack.Screen>
          <Stack.Screen name="PaymentLedger">{() => <PaymentLedgerScreen />}</Stack.Screen>
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}
