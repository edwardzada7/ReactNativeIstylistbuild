import React, { useState } from 'react';
import { TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

/** A plain password TextInput with a show/hide eye. Pass the same style you would give TextInput. */
export function PasswordTextInput({ style, ...props }: TextInputProps) {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  return (
    <View style={{ justifyContent: 'center' }}>
      <TextInput {...props} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} style={[style, { paddingRight: 44 }]} />
      <TouchableOpacity
        onPress={() => setShow((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={show ? 'Hide password' : 'Show password'}
        style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' }}
        hitSlop={8}
      >
        <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  );
}
