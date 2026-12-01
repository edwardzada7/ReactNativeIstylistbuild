import React from 'react';
import { Image, ImageStyle, StyleProp, Text, View, ViewStyle } from 'react-native';
import { BrandAssets } from '../../constants/brand';
import { useSeasonTheme } from '../../contexts/SeasonThemeContext';

interface BrandLogoProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

/** The iStylist logo. During a season (Christmas, Valentine's...) it wears that season's icon and a soft glow. */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 96, style, containerStyle }) => {
  const { theme } = useSeasonTheme();
  const glow = theme?.primary?.['500'] || theme?.primary?.['600'];
  return (
    <View style={[{ width: size, height: size }, containerStyle]}>
      {theme && glow ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: size * 0.08, left: size * 0.08, right: size * 0.08, bottom: size * 0.08, borderRadius: size * 0.3, backgroundColor: glow, opacity: 0.18 }}
        />
      ) : null}
      <Image source={BrandAssets.logo} style={[{ width: size, height: size }, style]} resizeMode="contain" />
      {theme?.emoji ? (
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ position: 'absolute', top: -size * 0.06, right: -size * 0.04, fontSize: Math.max(16, size * 0.34) }}
        >
          {theme.emoji}
        </Text>
      ) : null}
    </View>
  );
};
