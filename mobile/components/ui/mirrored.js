import React, { forwardRef } from 'react';
import { I18nManager } from 'react-native';

/**
 * Wraps a directional icon (arrow, chevron, send…) so it points the right way
 * in right-to-left layouts. Direction only changes on app restart, so reading
 * I18nManager at render time is enough.
 */
export default function mirrored(Icon) {
  const Mirrored = forwardRef(function Mirrored(props, ref) {
    if (!I18nManager.isRTL) return <Icon ref={ref} {...props} />;
    return <Icon ref={ref} {...props} style={[{ transform: [{ scaleX: -1 }] }, props.style]} />;
  });
  return Mirrored;
}
