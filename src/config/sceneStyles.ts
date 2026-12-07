export type CakeStyleId = 'floral-buttercream' | 'midnight-whale';

export type BackgroundStyleId = 'wildflower-meadow' | 'coral-reef';

export interface CakeStyleOption {
  id: CakeStyleId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
  recommendedBackground: BackgroundStyleId;
}

export interface BackgroundStyleOption {
  id: BackgroundStyleId;
  name: string;
  subtitle: string;
  isLight: boolean;
  swatchGradient: string;
  pageBackground: string;
  fogColor: string;
  fogRange?: [number, number];
  lighting: {
    ambientColor: string;
    ambientIntensity: [number, number];
    hemisphereSky: string;
    hemisphereGround: string;
    hemisphereIntensity: number;
    keyColor: string;
    keyIntensity: [number, number];
    rimColor: string;
    rimIntensity: [number, number];
  };
  atmosphere: {
    sparkleColor: string;
    sparkleCount: number;
    sparkleOpacity: number;
    showStars: boolean;
  };
  hud: {
    headingColor: string;
    headingAccent: string;
    subtitleColor: string;
    eyebrowBg: string;
    eyebrowBorder: string;
    eyebrowText: string;
  };
}

export const DEFAULT_CAKE_STYLE: CakeStyleId = 'midnight-whale';
export const DEFAULT_BACKGROUND_STYLE: BackgroundStyleId = 'coral-reef';

export const CAKE_STYLES: readonly CakeStyleOption[] = [
  {
    id: 'floral-buttercream',
    name: 'Floral Buttercream',
    subtitle: 'Piped blossoms on a glass stand',
    swatches: ['#ffeec2', '#e27387', '#adcd8c'],
    recommendedBackground: 'wildflower-meadow',
  },
  {
    id: 'midnight-whale',
    name: 'Midnight Whale',
    subtitle: 'Deep-sea ombre with luminous waves',
    swatches: ['#9db8d8', '#1d4686', '#e6f3fb'],
    recommendedBackground: 'coral-reef',
  },
] as const;

export const BACKGROUND_STYLES: readonly BackgroundStyleOption[] = [
  {
    id: 'wildflower-meadow',
    name: 'Wildflower Meadow',
    subtitle: 'Sunlit poppies, lupines & flowing breeze',
    isLight: true,
    swatchGradient:
      'radial-gradient(circle at 30% 28%, #c7e681 0%, #7d86dc 46%, #f97316 80%, #3d6b22 100%)',
    pageBackground:
      'linear-gradient(180deg, #b5dcf7 0%, #d8ecfa 28%, #eef4db 54%, #82b84a 78%, #4b7a28 100%)',
    fogColor: '#d9ebd3',
    fogRange: [15, 36],
    lighting: {
      ambientColor: '#f7fbe8',
      ambientIntensity: [0.62, 0.98],
      hemisphereSky: '#e8f4ff',
      hemisphereGround: '#598834',
      hemisphereIntensity: 0.68,
      keyColor: '#fff7df',
      keyIntensity: [1.05, 1.52],
      rimColor: '#ffe2a6',
      rimIntensity: [0.75, 1.32],
    },
    atmosphere: {
      sparkleColor: '#fff7c2',
      sparkleCount: 24,
      sparkleOpacity: 0.42,
      showStars: false,
    },
    hud: {
      headingColor: '#192e1a',
      headingAccent: '#d45815',
      subtitleColor: 'rgba(24, 46, 26, 0.84)',
      eyebrowBg: 'rgba(255, 255, 255, 0.56)',
      eyebrowBorder: 'rgba(34, 68, 30, 0.24)',
      eyebrowText: '#234721',
    },
  },
  {
    id: 'coral-reef',
    name: 'Coral Reef',
    subtitle: 'Sunlit ocean caustics, corals & reef fish',
    isLight: false,
    swatchGradient:
      'radial-gradient(circle at 35% 25%, #7ce8f5 0%, #0d94b8 48%, #fb7185 80%, #063952 100%)',
    pageBackground:
      'linear-gradient(180deg, #43b5d6 0%, #107b9e 35%, #074663 72%, #052b3f 100%)',
    fogColor: '#0c7896',
    fogRange: [11, 31],
    lighting: {
      ambientColor: '#bceeff',
      ambientIntensity: [0.54, 0.96],
      hemisphereSky: '#aef2ff',
      hemisphereGround: '#246670',
      hemisphereIntensity: 0.64,
      keyColor: '#e9fbff',
      keyIntensity: [0.95, 1.5],
      rimColor: '#ff9c7a',
      rimIntensity: [0.85, 1.48],
    },
    atmosphere: {
      sparkleColor: '#cffafe',
      sparkleCount: 34,
      sparkleOpacity: 0.46,
      showStars: false,
    },
    hud: {
      headingColor: '#f4fcff',
      headingAccent: '#ff9e7d',
      subtitleColor: 'rgba(232, 250, 255, 0.88)',
      eyebrowBg: 'rgba(5, 42, 62, 0.52)',
      eyebrowBorder: 'rgba(154, 236, 255, 0.34)',
      eyebrowText: '#b5f3ff',
    },
  },
] as const;

export function isCakeStyleId(value: unknown): value is CakeStyleId {
  return typeof value === 'string' && CAKE_STYLES.some((item) => item.id === value);
}

export function isBackgroundStyleId(value: unknown): value is BackgroundStyleId {
  return typeof value === 'string' && BACKGROUND_STYLES.some((item) => item.id === value);
}

export function getCakeStyleById(id: CakeStyleId): CakeStyleOption {
  return CAKE_STYLES.find((item) => item.id === id) ?? CAKE_STYLES[0];
}

export function getBackgroundStyleById(id: BackgroundStyleId): BackgroundStyleOption {
  return BACKGROUND_STYLES.find((item) => item.id === id) ?? BACKGROUND_STYLES[0];
}
