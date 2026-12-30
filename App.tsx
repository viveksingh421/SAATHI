import React, { useEffect } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { loadAsync } from 'expo-font';
import { fontAssets } from './src/theme/typography';
import { navigationTheme } from './src/navigation/theme';
import RootNavigator from './src/navigation/RootNavigator';
import { AuthProvider } from './src/hooks/useAuth';
import { colors } from './src/theme/colors';

export default function App() {
  const [fontsLoaded, setFontsLoaded] = React.useState(false);

  useEffect(() => {
    let mounted = true;
    loadAsync({
      'PlusJakartaSans-SemiBold': fontAssets.PlusJakartaSans_600SemiBold,
      'PlusJakartaSans-Bold': fontAssets.PlusJakartaSans_700Bold,
      'PlusJakartaSans-ExtraBold': fontAssets.PlusJakartaSans_800ExtraBold,
      'PlusJakartaSans-Medium': fontAssets.PlusJakartaSans_500Medium,
      'DMSans-Regular': fontAssets.DMSans_400Regular,
      'DMSans-Medium': fontAssets.DMSans_500Medium,
      'DMSans-SemiBold': fontAssets.DMSans_600SemiBold,
      'DMSans-Bold': fontAssets.DMSans_700Bold,
    })
      .then(() => mounted && setFontsLoaded(true))
      .catch(() => mounted && setFontsLoaded(true));
    return () => {
      mounted = false;
    };
  }, []);

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider style={styles.loading}>
        <ExpoStatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider style={styles.root}>
      <AuthProvider>
        <NavigationContainer theme={navigationTheme}>
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
