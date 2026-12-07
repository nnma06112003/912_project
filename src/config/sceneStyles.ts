export type CakeStyleId =
  | 'classic-strawberry'
  | 'floral-buttercream'
  | 'ocean-whale'
  | 'midnight-whale';

export type BackgroundStyleId =
  | 'velvet-plum'
  | 'deep-ocean'
  | 'starlight-cosmos'
  | 'botanical-sage'
  | 'warm-candlelight'
  | 'blush-daylight';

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
export const DEFAULT_BACKGROUND_STYLE: BackgroundStyleId = 'velvet-plum';

export const CAKE_STYLES: readonly CakeStyleOption[] = [
  {
    id: 'classic-strawberry',
    name: 'Strawberry Macaron',
    subtitle: 'Two-tier sponge, berries & gold plaque',
    swatches: ['#fff3e4', '#f6b8c4', '#d94862'],
    recommendedBackground: 'velvet-plum',
  },
  {
    id: 'floral-buttercream',
    name: 'Floral Buttercream',
    subtitle: 'Piped blossoms on a glass stand',
    swatches: ['#ffeec2', '#e27387', '#adcd8c'],
    recommendedBackground: 'botanical-sage',
  },
  {
    id: 'ocean-whale',
    name: 'Ocean Whale',
    subtitle: 'Sky-blue fondant, whales & sugar pearls',
    swatches: ['#a9c3e2', '#4a7bb9', '#4eb3c6'],
    recommendedBackground: 'deep-ocean',
  },
  {
    id: 'midnight-whale',
    name: 'Midnight Whale',
    subtitle: 'Deep-sea ombre with luminous waves',
    swatches: ['#9db8d8', '#1d4686', '#e6f3fb'],
    recommendedBackground: 'starlight-cosmos',
  },
] as const;

export const BACKGROUND_STYLES: readonly BackgroundStyleOption[] = [
  {
    id: 'velvet-plum',
    name: 'Velvet Plum',
    subtitle: 'Signature rose-gold candlelight',
    isLight: false,
    swatchGradient: 'radial-gradient(circle at 35% 30%, #5b2c60, #130b14)',
    pageBackground: 'radial-gradient(circle at 50% 42%, #29162b 0%, #130b14 68%, #0a050b 100%)',
    fogColor: '#130b14',
    lighting: {
      ambientColor: '#ffdce6',
      ambientIntensity: [0.34, 0.92],
      hemisphereSky: '#ffe8ef',
      hemisphereGround: '#221126',
      hemisphereIntensity: 0.38,
      keyColor: '#fff0dc',
      keyIntensity: [0.62, 1.55],
      rimColor: '#f7b8c6',
      rimIntensity: [0.95, 1.8],
    },
    atmosphere: {
      sparkleColor: '#f5d08a',
      sparkleCount: 48,
      sparkleOpacity: 0.48,
      showStars: false,
    },
    hud: {
      headingColor: '#fff6ec',
      headingAccent: '#f7b8c6',
      subtitleColor: 'rgba(255, 246, 236, 0.78)',
      eyebrowBg: 'rgba(255, 224, 232, 0.1)',
      eyebrowBorder: 'rgba(255, 224, 232, 0.2)',
      eyebrowText: '#f7b8c6',
    },
  },
  {
    id: 'deep-ocean',
    name: 'Deep Ocean',
    subtitle: 'Bioluminescent sea-blue shimmer',
    isLight: false,
    swatchGradient: 'radial-gradient(circle at 35% 30%, #2a78be, #071529)',
    pageBackground: 'radial-gradient(circle at 50% 40%, #143c6b 0%, #091b36 62%, #040b18 100%)',
    fogColor: '#091b36',
    lighting: {
      ambientColor: '#cfe8ff',
      ambientIntensity: [0.38, 0.95],
      hemisphereSky: '#dff2ff',
      hemisphereGround: '#0a1e38',
      hemisphereIntensity: 0.44,
      keyColor: '#eef6ff',
      keyIntensity: [0.68, 1.55],
      rimColor: '#7ed2ff',
      rimIntensity: [1.05, 1.85],
    },
    atmosphere: {
      sparkleColor: '#a8ebff',
      sparkleCount: 58,
      sparkleOpacity: 0.52,
      showStars: false,
    },
    hud: {
      headingColor: '#f2f8ff',
      headingAccent: '#8cd6ff',
      subtitleColor: 'rgba(226, 241, 255, 0.8)',
      eyebrowBg: 'rgba(140, 214, 255, 0.12)',
      eyebrowBorder: 'rgba(140, 214, 255, 0.26)',
      eyebrowText: '#9ce0ff',
    },
  },
  {
    id: 'starlight-cosmos',
    name: 'Starlight Night',
    subtitle: 'Twinkling indigo cosmos',
    isLight: false,
    swatchGradient: 'radial-gradient(circle at 35% 30%, #4349a8, #07081a)',
    pageBackground: 'radial-gradient(circle at 50% 38%, #1e2354 0%, #0b0e26 65%, #040511 100%)',
    fogColor: '#0b0e26',
    lighting: {
      ambientColor: '#dce2ff',
      ambientIntensity: [0.36, 0.92],
      hemisphereSky: '#e8ecff',
      hemisphereGround: '#101433',
      hemisphereIntensity: 0.4,
      keyColor: '#fff6e8',
      keyIntensity: [0.65, 1.55],
      rimColor: '#9eb2ff',
      rimIntensity: [1.05, 1.85],
    },
    atmosphere: {
      sparkleColor: '#e6ecff',
      sparkleCount: 44,
      sparkleOpacity: 0.46,
      showStars: true,
    },
    hud: {
      headingColor: '#f5f6ff',
      headingAccent: '#b8c6ff',
      subtitleColor: 'rgba(232, 236, 255, 0.8)',
      eyebrowBg: 'rgba(184, 198, 255, 0.12)',
      eyebrowBorder: 'rgba(184, 198, 255, 0.25)',
      eyebrowText: '#c4d0ff',
    },
  },
  {
    id: 'botanical-sage',
    name: 'Botanical Sage',
    subtitle: 'Emerald evening & golden fireflies',
    isLight: false,
    swatchGradient: 'radial-gradient(circle at 35% 30%, #347861, #081713)',
    pageBackground: 'radial-gradient(circle at 50% 42%, #1a4035 0%, #0c211b 65%, #050f0c 100%)',
    fogColor: '#0c211b',
    lighting: {
      ambientColor: '#e8f5e3',
      ambientIntensity: [0.38, 0.95],
      hemisphereSky: '#f5fae8',
      hemisphereGround: '#0d2119',
      hemisphereIntensity: 0.44,
      keyColor: '#fff5e0',
      keyIntensity: [0.68, 1.58],
      rimColor: '#b8df9e',
      rimIntensity: [0.95, 1.78],
    },
    atmosphere: {
      sparkleColor: '#efe8a8',
      sparkleCount: 46,
      sparkleOpacity: 0.48,
      showStars: false,
    },
    hud: {
      headingColor: '#f4faee',
      headingAccent: '#c4e3a8',
      subtitleColor: 'rgba(236, 248, 230, 0.8)',
      eyebrowBg: 'rgba(196, 227, 168, 0.12)',
      eyebrowBorder: 'rgba(196, 227, 168, 0.25)',
      eyebrowText: '#cbe8b0',
    },
  },
  {
    id: 'warm-candlelight',
    name: 'Warm Hearth',
    subtitle: 'Cozy amber & honey ember glow',
    isLight: false,
    swatchGradient: 'radial-gradient(circle at 35% 30%, #924926, #160905)',
    pageBackground: 'radial-gradient(circle at 50% 42%, #3d1f12 0%, #1c0d07 65%, #0b0503 100%)',
    fogColor: '#1c0d07',
    lighting: {
      ambientColor: '#ffe0c2',
      ambientIntensity: [0.34, 0.92],
      hemisphereSky: '#ffe8d1',
      hemisphereGround: '#241008',
      hemisphereIntensity: 0.4,
      keyColor: '#ffe7c4',
      keyIntensity: [0.66, 1.58],
      rimColor: '#ffba7a',
      rimIntensity: [1.0, 1.8],
    },
    atmosphere: {
      sparkleColor: '#ffc978',
      sparkleCount: 52,
      sparkleOpacity: 0.54,
      showStars: false,
    },
    hud: {
      headingColor: '#fff6ec',
      headingAccent: '#f5c284',
      subtitleColor: 'rgba(255, 240, 224, 0.8)',
      eyebrowBg: 'rgba(245, 194, 132, 0.12)',
      eyebrowBorder: 'rgba(245, 194, 132, 0.25)',
      eyebrowText: '#f5c88e',
    },
  },
  {
    id: 'blush-daylight',
    name: 'Sunlit Blush',
    subtitle: 'Airy champagne & pastel rose studio',
    isLight: true,
    swatchGradient: 'radial-gradient(circle at 35% 30%, #fff4ec, #d8b5b9)',
    pageBackground: 'radial-gradient(circle at 50% 40%, #f8ebe4 0%, #e7cfc9 64%, #cfb0ac 100%)',
    fogColor: '#e7cfc9',
    lighting: {
      ambientColor: '#fff6f2',
      ambientIntensity: [0.55, 0.98],
      hemisphereSky: '#ffffff',
      hemisphereGround: '#d4b2ad',
      hemisphereIntensity: 0.58,
      keyColor: '#fff8ee',
      keyIntensity: [0.88, 1.5],
      rimColor: '#f29eb3',
      rimIntensity: [0.85, 1.45],
    },
    atmosphere: {
      sparkleColor: '#fff8eb',
      sparkleCount: 36,
      sparkleOpacity: 0.65,
      showStars: false,
    },
    hud: {
      headingColor: '#321824',
      headingAccent: '#b84463',
      subtitleColor: 'rgba(50, 24, 36, 0.78)',
      eyebrowBg: 'rgba(50, 24, 36, 0.08)',
      eyebrowBorder: 'rgba(50, 24, 36, 0.18)',
      eyebrowText: '#7d2e45',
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
