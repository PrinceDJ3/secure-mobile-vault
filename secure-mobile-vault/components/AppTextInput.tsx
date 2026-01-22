import React from 'react';
import { TextInput, StyleSheet, TextInputProps } from 'react-native';

export const AppTextInput = (props: TextInputProps) => {
  return (
    <TextInput 
      style={styles.input} 
      placeholderTextColor="#999"
      {...props} 
    />
  );
};

const styles = StyleSheet.create({
  input: {
    width: '100%',
    backgroundColor: '#2a2a2a',
    borderWidth: 1,
    borderColor: '#444',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 16,
    color: '#ffffff',
  },
});