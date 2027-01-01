import type { ParamListBase } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type MainTabParamList = {
  Home: undefined;
  Discover: undefined;
  AIAssistant: undefined;
  Applications: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  // Shown while the session is being restored
  Splash: undefined;
  // Signed-out flow
  Welcome: undefined;
  Login: { notice?: string } | undefined;
  Register: undefined;
  ForgotPassword: { identifier?: string } | undefined;
  ResetPassword: { identifier: string; devCode?: string | null };
  // Signed-in, onboarding not yet dismissed/completed
  Onboarding: undefined;
  // Protected application routes (signed in only)
  Main: undefined;
  SchemeDetail: { schemeId: string };
  DocumentVault: undefined;
  DocumentDetail: { documentId: string };
  DocumentUpload: { category?: string } | undefined;
  DocumentChecker: { schemeId?: string } | undefined;
  ApplicationAutofill: { schemeId?: string } | undefined;
  ApplicationDetail: { applicationId: string };
  AssistantDetail: undefined;
  Portfolio: undefined;
  PortfolioSection: { section?: 'personal' | 'education' | 'financial' | 'family' | 'additional' } | undefined;
  PortfolioConsent: { purpose?: string } | undefined;
  Notifications: undefined;
  SchemeChanges: undefined;
  Settings: undefined;
  HelpAndSupport: undefined;
  RejectionAnalysis: { schemeId?: string } | undefined;
  GrievanceAssistance:
    | { schemeId?: string; applicationReference?: string; submittedOn?: string; stage?: string }
    | undefined;
  TrackedApplicationForm: { applicationId?: string } | undefined;
  PaymentLedger: { schemeId?: string; amountInr?: number } | undefined;
};

export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;
export type MainNavigation = BottomTabNavigationProp<MainTabParamList>;
export type TabScreen = keyof MainTabParamList;
export type RootParamList = RootStackParamList & ParamListBase;
