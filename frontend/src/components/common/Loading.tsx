import React from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { Colors, FontSizes, Spacing } from '../../constants/theme';
import { BrandLogo } from '../branding/BrandLogo';

interface LoadingProps {
  text?: string;
  fullScreen?: boolean;
}

export const Loading: React.FC<LoadingProps> = ({ text, fullScreen = true }) => {
  return (
    <View style={[styles.container, fullScreen && styles.fullScreen]}>
      <BrandLogo size={120} containerStyle={styles.logo} />
      <ActivityIndicator size="large" color={Colors.primary} />
      {text ? <Text style={styles.text}>{text}</Text> : <Text style={styles.text}>Loading iStylist</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  fullScreen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  logo: {
    marginBottom: 16,
  },
  text: {
    marginTop: 16,
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
  },
});