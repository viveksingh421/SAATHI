import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

import { breakpoints, layout, viewportFor, type Viewport } from '../theme/responsive';

export type Responsive = {
  width: number;
  height: number;
  viewport: Viewport;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  /** Page gutter for the current class. */
  gutter: number;
  /** Max width for the main content column. */
  contentMaxWidth: number;
  /** Card columns for a standard list. */
  cardColumns: 1 | 2 | 3;
  /** Columns for a dashboard-style section. */
  panelColumns: 1 | 2;
  /** Compact flag rows / chips switch to a horizontal scroller on wide screens. */
  horizontalChips: boolean;
};

/** Window-size aware layout values. Re-computes on rotation and browser resize. */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  const viewport = viewportFor(width);

  return useMemo(() => {
    const isMobile = viewport === 'mobile';
    const isTablet = viewport === 'tablet';
    const isDesktop = viewport === 'desktop';

    return {
      width,
      height,
      viewport,
      isMobile,
      isTablet,
      isDesktop,
      isWide: width >= breakpoints.wide,
      gutter: isDesktop ? layout.gutter.desktop : isTablet ? layout.gutter.tablet : layout.gutter.mobile,
      contentMaxWidth: layout.contentMaxWidth,
      cardColumns: isDesktop ? 3 : isTablet ? 2 : 1,
      panelColumns: isDesktop ? 2 : 1,
      horizontalChips: !isMobile,
    };
  }, [viewport, width, height]);
}
