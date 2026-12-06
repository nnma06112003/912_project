export interface BirthdayConfig {
  recipientName: string;
  senderName: string;
  headline: string;
  subtitle: string;
  cakeInscription: string;
  candleCount: number;
  blowDurationSeconds: number;
  letterTitle: string;
  letterParagraphs: string[];
  letterClosing: string;
  colors: {
    creamSponge: string;
    strawberryFrosting: string;
    dripGlaze: string;
    berryRed: string;
    goldAccent: string;
    platePorcelain: string;
    roomBackdrop: string;
    candleColors: string[];
  };
  audio: {
    enabledByDefault: boolean;
    masterVolume: number;
  };
  cv: {
    /** Normalized score [0..1] above which a frame counts as blowing */
    blowThreshold: number;
    /** Weight given to mic volume when optional mic assist is enabled */
    micAssistWeight: number;
  };
}

export const birthdayConfig: BirthdayConfig = {
  recipientName: 'My Love',
  senderName: 'Forever Yours',
  headline: 'Make a Wish',
  subtitle: 'Look at the cake, purse your lips, and blow softly to put out every candle.',
  cakeInscription: 'Happy Birthday',
  candleCount: 5,
  blowDurationSeconds: 1.5,
  letterTitle: 'Happy Birthday, My Love',
  letterParagraphs: [
    'Every year with you feels like my favorite season — warmer, brighter, and full of little moments I never want to forget.',
    'Thank you for bringing so much laughter, kindness, and magic into my days. Tonight is all about celebrating the wonderful person you are.',
    'Close your eyes, keep that wish close to your heart, and know that I am cheering for every dream you chase this year and always.',
  ],
  letterClosing: 'With all my love,',
  colors: {
    creamSponge: '#fff3e4',
    strawberryFrosting: '#f6b8c4',
    dripGlaze: '#ffdbe2',
    berryRed: '#d94862',
    goldAccent: '#e6b86a',
    platePorcelain: '#faf4ee',
    roomBackdrop: '#130b14',
    candleColors: ['#ffd6e0', '#fff0c2', '#e2d4ff', '#d4f0ec', '#ffdfba'],
  },
  audio: {
    enabledByDefault: true,
    masterVolume: 0.32,
  },
  cv: {
    blowThreshold: 0.42,
    micAssistWeight: 0.5,
  },
};
