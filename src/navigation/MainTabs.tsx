import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MainTabParamList } from './types';
import { useResponsive } from '../hooks/useResponsive';
import { AppText } from '../components/ui/Text';
import { colors } from '../theme/colors';
import HomeScreen from '../screens/main/HomeScreen';
import DiscoverScreen from '../screens/main/DiscoverScreen';
import AIAssistantScreen from '../screens/main/AIAssistantScreen';
import ApplicationsScreen from '../screens/main/ApplicationsScreen';
import ProfileScreen from '../screens/main/ProfileScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

type TabName = keyof MainTabParamList;

const tabConfig: {
  name: TabName;
  title: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  component: React.ComponentType;
}[] = [
  { name: 'Home', title: 'Home', label: 'Home', icon: 'home-outline', activeIcon: 'home', component: HomeScreen },
  {
    name: 'Discover',
    title: 'Discover',
    label: 'Discover',
    icon: 'compass-outline',
    activeIcon: 'compass',
    component: DiscoverScreen,
  },
  {
    name: 'AIAssistant',
    title: 'AI Assistant',
    label: 'Assistant',
    icon: 'sparkles-outline',
    activeIcon: 'sparkles',
    component: AIAssistantScreen,
  },
  {
    name: 'Applications',
    title: 'Applications',
    label: 'Applications',
    icon: 'document-text-outline',
    activeIcon: 'document-text',
    component: ApplicationsScreen,
  },
  {
    name: 'Profile',
    title: 'Profile',
    label: 'Profile',
    icon: 'person-outline',
    activeIcon: 'person',
    component: ProfileScreen,
  },
];

/** Animated tab item: soft mint pill + lifted icon when selected. */
function TabItem({
  focused,
  color,
  icon,
  activeIcon,
  label,
  onPress,
  accessibilityLabel,
}: {
  focused: boolean;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const anim = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: focused ? 1 : 0,
      friction: 8,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [anim, focused]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      style={styles.item}
      hitSlop={4}
    >
      <View style={styles.iconWrap}>
        <Animated.View
          style={[
            styles.pill,
            {
              opacity: anim,
              transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
            },
          ]}
        />
        <Animated.View
          style={{
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }],
          }}
        >
          <Ionicons name={focused ? activeIcon : icon} size={21} color={color} />
        </Animated.View>
      </View>
      <AppText
        variant="caption"
        numberOfLines={1}
        allowFontScaling={false}
        style={[styles.label, { color }, focused && styles.labelActive]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

/** Primary bottom navigation: Home, Discover, AI Assistant, Applications, Profile. */
export default function MainTabs() {
  const insets = useSafeAreaInsets();
  const { isMobile, width } = useResponsive();
  const bottomPad = Math.max(insets.bottom, 8);

  // Desktop / tablet: a centred floating pill instead of an edge-to-edge phone bar.
  const floatingWidth = Math.min(720, width - 64);
  const desktopBar = !isMobile;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarShowLabel: false,
        tabBarStyle: [
          styles.tabBar,
          desktopBar
            ? {
                width: floatingWidth,
                left: (width - floatingWidth) / 2,
                bottom: 18,
                height: 66,
                paddingBottom: 0,
                borderRadius: 33,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderWidth: StyleSheet.hairlineWidth,
                ...styles.tabBarFloating,
              }
            : {
                paddingBottom: bottomPad,
                height: 62 + bottomPad,
              },
        ],
      }}
    >
      {tabConfig.map((tab) => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          options={{
            tabBarAccessibilityLabel: tab.title,
            tabBarButton: ({ onPress, accessibilityState }) => (
              <TabItem
                focused={Boolean(accessibilityState?.selected)}
                color={accessibilityState?.selected ? colors.primary : colors.textMuted}
                icon={tab.icon}
                activeIcon={tab.activeIcon}
                label={tab.label}
                accessibilityLabel={tab.title}
                onPress={() => onPress?.({} as never)}
              />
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
  tabBarFloating: {
    position: 'absolute',
    borderColor: colors.border,
    shadowColor: colors.secondary,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: Platform.OS === 'android' ? 10 : 0,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    elevation: Platform.OS === 'android' ? 8 : 0,
    shadowColor: colors.secondary,
    shadowOpacity: Platform.OS === 'ios' ? 0.06 : 0,
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 12,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 0,
    paddingHorizontal: 2,
  },
  iconWrap: {
    width: 44,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.1,
    textAlign: 'center',
  },
  labelActive: {
    fontFamily: 'DMSans-SemiBold',
  },
});
