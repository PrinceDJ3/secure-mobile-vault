import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';

interface AppCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: number;
  borderRadius?: number;
}

export const AppCard = ({ 
  children, 
  style, 
  padding = 24, 
  borderRadius = 16 
}: AppCardProps) => {
  return (
    <View style={[
      styles.card, 
      { padding, borderRadius },
      style
    ]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1C1C1E',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
});
