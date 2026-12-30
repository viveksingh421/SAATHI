import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTabParamList } from './types';
import { colors } from '../theme/colors';
import HomeScreen from '../screens/main/HomeScreen';
import DiscoverScreen from '../screens/main/DiscoverScreen';
import AIAssistantScreen from '../screens/main/AIAssistantScreen';
import ApplicationsScreen from '../screens/main/ApplicationsScreen';
import ProfileScreen from '../screens/main/ProfileScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

const tabConfig: {
  name: keyof MainTabParamList;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  component: React.ComponentType;
}[] = [
  { name: 'Home', title: 'Home', icon: 'home-outline', activeIcon: 'home', component: HomeScreen },
  { name: 'Discover', title: 'Discover', icon: 'compass-outline', activeIcon: 'compass', component: DiscoverScreen },
  {
    name: 'AIAssistant',
    title: 'AI Assistant',
    icon: 'sparkles-outline',
    activeIcon: 'sparkles',
    component: AIAssistantScreen,
  },
  {
    name: 'Applications',
    title: 'Applications',
    icon: 'document-text-outline',
    activeIcon: 'document-text',
    component: ApplicationsScreen,
  },
  { name: 'Profile', title: 'Profile', icon: 'person-outline', activeIcon: 'person', component: ProfileScreen },
];

/** Primary bottom navigation: Home, Discover, AI Assistant, Applications, Profile. */
export default function MainTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const active = tabConfig.find((tab) => tab.name === route.name);
        return {
          headerShown: false,
          tabBarActiveColor: colors.primary,
          tabBarInactiveColor: colors.textMuted,
          tabBarStyle: [
            styles.tabBar,
            {
              paddingBottom: Math.max(insets.bottom, 8),
              height: 60 + Math.max(insets.bottom, 8),
            },
          ],
          tabBarLabelStyle: styles.labelStyle,
          tabBarItemStyle: styles.tabItem,
        };
      }}
    >
      {tabConfig.map((tab) => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          options={{
            tabBarLabel: tab.title,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? tab.activeIcon : tab.icon} size={size} color={color} />
            ),
          }}
        >
          {() => <tab.component />}
        </Tab.Screen>
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
    shadowColor: colors.secondary,
    shadowOpacity: 0,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 0,
  },
  tabItem: {
    borderRadius: 999,
  },
  labelStyle: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
    fontFamily: 'DMSans-SemiBold',
  },
});
