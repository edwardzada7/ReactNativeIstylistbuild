import React from 'react';
import { Text, TouchableOpacity, Linking } from 'react-native';

/** Small credit line for the software company. */
export function BuiltBy({ color = '#8A8A99', style }: { color?: string; style?: object }) {
  return (
    <TouchableOpacity
      onPress={() => { Linking.openURL('https://electrony.xyz').catch(() => undefined); }}
      accessibilityRole="link"
      style={[{ alignItems: 'center', paddingVertical: 14 }, style]}
    >
      <Text style={{ color, fontSize: 12, textAlign: 'center' }}>Built by Electrony.xyz Technologies LTD</Text>
    </TouchableOpacity>
  );
}
