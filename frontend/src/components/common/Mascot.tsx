import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { MascotExpression, MascotGender, mascotSource, pickMascotGender } from '../../constants/mascot';

/** iStylist mascot emoji. gender defaults to the user's (or a stable pick). */
export function Mascot({ expression, gender, size = 96, style }: { expression: MascotExpression; gender?: MascotGender; size?: number; style?: StyleProp<ImageStyle> }) {
  const { user } = useAuth();
  const g = gender || pickMascotGender(user as any);
  return <Image source={mascotSource(expression, g)} style={[{ width: size, height: size }, style]} resizeMode="contain" accessibilityIgnoresInvertColors />;
}
