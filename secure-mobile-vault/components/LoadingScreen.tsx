import React from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';

interface LoadingScreenProps {
  message?: string;
  showSpinner?: boolean;
}

export const LoadingScreen = ({ 
  message, 
  showSpinner = true 
}: LoadingScreenProps) => {
  return (
    <View style={styles.container}>
      {showSpinner && <ActivityIndicator size="large" color="#0A84FF" />}
      {message && <Text style={styles.loadingText}>{message}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
  },
});
