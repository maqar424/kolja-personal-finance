// Own, simplified colours inspired by the Euro series (no original banknote images).

export const NOTE_COLORS: Record<number, { base: string; dark: string; light: string }> = {
  500: { base: '#a184bf', dark: '#6d4f8c', light: '#d9cbe8' },
  200: { base: '#d9b65c', dark: '#9c7a1f', light: '#f2e3b8' },
  100: { base: '#7fb685', dark: '#3f7d4a', light: '#cfe6d1' },
  50: { base: '#ec9d55', dark: '#b0611c', light: '#f8d7b6' },
  20: { base: '#6f97cf', dark: '#355f9a', light: '#c9daf0' },
  10: { base: '#e07b6e', dark: '#a3433a', light: '#f4cbc4' },
  5: { base: '#a8aeaa', dark: '#5f6762', light: '#dde1de' },
};

export type CoinMetal = 'copper' | 'gold' | 'one' | 'two';

export function coinMetal(cents: number): CoinMetal {
  if (cents === 200) return 'two';
  if (cents === 100) return 'one';
  if (cents >= 10) return 'gold';
  return 'copper';
}

export const METAL = {
  copper: { fill: '#c97c4b', rim: '#94512b', text: '#5a2e14' },
  gold: { fill: '#e6c55e', rim: '#b08a24', text: '#5e4810' },
  silver: { fill: '#d5d9dd', rim: '#8f979e', text: '#3c4349' },
} as const;
