import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { TOUR_COLORS, TOUR_SCENES } from '../../content/tourContent';

const col = (c?: string) => (!c || c === 'none' ? 'none' : TOUR_COLORS[c] || c);

export default function TourScene({ scene, height = 150 }: { scene: string; height?: number }) {
  const shapes = TOUR_SCENES[scene] || TOUR_SCENES.welcome;
  return (
    <Svg viewBox="0 0 200 140" width="100%" height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shapes.map((s, i) => {
        const common = { fill: col(s.f), stroke: s.s ? col(s.s) : undefined, strokeWidth: s.sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
        if (s.t === 'rect') return <Rect key={i} {...common} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} />;
        if (s.t === 'circle') return <Circle key={i} {...common} cx={s.cx} cy={s.cy} r={s.r} />;
        return <Path key={i} {...common} d={s.d} />;
      })}
    </Svg>
  );
}
