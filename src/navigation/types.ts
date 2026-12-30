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
  Splash: undefined;
  Welcome: undefined;
  Onboarding: undefined;
  Login: undefined;
  Register: undefined;
  Main: undefined;
  SchemeDetail: { schemeId: string };
  DocumentVault: undefined;
  DocumentDetail: { documentId: string };
  ApplicationDetail: { applicationId: string };
  AssistantDetail: undefined;
  ProfileEdit: undefined;
  Notifications: undefined;
  Settings: undefined;
  HelpAndSupport: undefined;
};

export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;
export type MainNavigation = BottomTabNavigationProp<MainTabParamList>;
export type TabScreen = keyof MainTabParamList;
export type RootParamList = RootStackParamList & ParamListBase;
