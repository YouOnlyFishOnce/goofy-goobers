import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

/** Four-point compass star used as the app's mark. */
export function StarMark({ size = 28, color = colors.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M50 0 L57 43 L100 50 L57 57 L50 100 L43 57 L0 50 L43 43 Z" fill={color} />
      <Path d="M50 30 L53 47 L70 50 L53 53 L50 70 L47 53 L30 50 L47 47 Z" fill={color} transform="rotate(45 50 50)" />
    </Svg>
  );
}
