export type PerformanceTier = 'mobile' | 'desktop';

export interface ViewportSize {
  width: number;
  height: number;
}

/**
 * Detects whether the current device/viewport should use mobile-optimized
 * layout and WebGL performance settings.
 */
export function detectIsMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;

  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isCompactViewport = Math.min(window.innerWidth, window.innerHeight) <= 768;
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const isMobileUA =
    typeof nav?.userAgent === 'string' &&
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(nav.userAgent);

  return hasCoarsePointer || isMobileUA || isCompactViewport;
}

export function getPerformanceTier(): PerformanceTier {
  if (typeof window === 'undefined') return 'desktop';

  if (detectIsMobileDevice()) return 'mobile';

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  if (typeof nav?.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) {
    return 'mobile';
  }
  if (typeof nav?.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return 'mobile';
  }

  return 'desktop';
}

/**
 * Computes a responsive vertical FOV (in degrees) so the full cake and
 * surrounding scene remain comfortably framed even on narrow portrait screens.
 */
export function computeResponsiveFov(
  aspect: number,
  baseFov = 40,
  minAspectBeforeWiden = 0.95,
  maxFov = 62
): number {
  if (!Number.isFinite(aspect) || aspect <= 0) return baseFov;
  if (aspect >= minAspectBeforeWiden) return baseFov;

  const baseHalfRad = (baseFov * Math.PI) / 360;
  const scaledHalfRad = Math.atan((Math.tan(baseHalfRad) * minAspectBeforeWiden) / Math.max(aspect, 0.42));
  const scaledFov = (scaledHalfRad * 360) / Math.PI;
  return Math.min(maxFov, Math.max(baseFov, scaledFov));
}

/**
 * Computes responsive OrbitControls distance bounds for the viewport aspect ratio.
 */
export function computeOrbitBounds(aspect: number): {
  minDistance: number;
  maxDistance: number;
  targetY: number;
} {
  if (aspect < 0.85) {
    // Portrait phone: allow pulling slightly further back and center cake between HUD bars
    return {
      minDistance: 3.8,
      maxDistance: 11.2,
      targetY: 0.36,
    };
  }
  return {
    minDistance: 3.4,
    maxDistance: 9.5,
    targetY: 0.45,
  };
}
