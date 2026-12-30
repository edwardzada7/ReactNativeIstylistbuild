import React, { useState } from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';
import { Mascot } from './Mascot';
import { SERVICE_CATALOG } from '../../constants/serviceCatalog';
import { MascotExpression } from '../../constants/mascot';

const BASE = 'https://app.istylist.online/service-art';

// Until a service has its own mascot picture, the mascot for its category is used.
const CATEGORY_EXPRESSION: Record<string, MascotExpression> = {
  'beauty-grooming': 'beauty',
  'body-aesthetics': 'beauty',
  'wellness-care': 'waiting',
  'fashion-bridal': 'shopping',
  'events-entertainment': 'celebrate',
  'content-creators': 'wave',
  'classes-learning': 'wave',
};

export function expressionForService(slug?: string | null): MascotExpression {
  if (slug) {
    for (const [catId, cat] of Object.entries(SERVICE_CATALOG)) {
      if ((cat as any).services?.[slug]) return CATEGORY_EXPRESSION[catId] || 'wave';
    }
  }
  return 'wave';
}

/** Picture for a service with no photo: its mascot illustration (hosted), or the category mascot until that exists. */
export function ServiceArt({ slug, expression, size = 84, style }: { slug?: string | null; expression?: MascotExpression; size?: number; style?: StyleProp<ViewStyle> }) {
  const [missing, setMissing] = useState(!slug);
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
      {!missing && slug ? (
        <Image source={{ uri: `${BASE}/${encodeURIComponent(slug)}.webp` }} style={{ width: size, height: size }} resizeMode="contain" onError={() => setMissing(true)} />
      ) : (
        <Mascot expression={expression || expressionForService(slug)} size={size} />
      )}
    </View>
  );
}
