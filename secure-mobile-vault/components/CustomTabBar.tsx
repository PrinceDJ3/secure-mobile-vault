import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export const CustomTabBar = () => {
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (route: string) => pathname.includes(route);

  const navigateTo = (routeName: string, routePath: string) => {
    if (!pathname.includes(routeName)) {
      router.replace(routePath as any);
    }
  };

  return (
    <View style={styles.tabBar}>
      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => navigateTo('home', '/(home)')}
        activeOpacity={0.7}
      >
        <Ionicons 
          name="home" 
          size={24} 
          color={isActive('home') ? '#0A84FF' : '#8E8E93'} 
        />
        <Text style={[
          styles.tabLabel,
          { color: isActive('home') ? '#0A84FF' : '#8E8E93' }
        ]}>
          Home
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => navigateTo('vault', '/(vault)')}
        activeOpacity={0.7}
      >
        <Ionicons 
          name="lock-closed" 
          size={24} 
          color={isActive('vault') ? '#0A84FF' : '#8E8E93'} 
        />
        <Text style={[
          styles.tabLabel,
          { color: isActive('vault') ? '#0A84FF' : '#8E8E93' }
        ]}>
          Vault
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.tabItem}
        onPress={() => navigateTo('settings', '/(settings)')}
        activeOpacity={0.7}
      >
        <Ionicons 
          name="settings" 
          size={24} 
          color={isActive('settings') ? '#0A84FF' : '#8E8E93'} 
        />
        <Text style={[
          styles.tabLabel,
          { color: isActive('settings') ? '#0A84FF' : '#8E8E93' }
        ]}>
          Settings
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    borderTopColor: '#2C2C2E',
    borderTopWidth: 1,
    paddingBottom: 24,
    paddingTop: 8,
    height: 76,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
});
