export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'DEMO_TOUR';

export type Difficulty = 'RELAXED' | 'CLASSIC' | 'BRISK';

export type WallMode = 'FENCE' | 'WRAP';

export type BiomeId =
  | 'backyard'
  | 'beach'
  | 'autumn'
  | 'cavern'
  | 'nether'
  | 'cosmic';

export type ItemSpriteKey =
  // Backyard fruits
  | 'apple'
  | 'orange'
  | 'banana'
  | 'blueberry'
  | 'grape'
  | 'watermelon'
  | 'pear'
  | 'chestnut'
  // Beach treats
  | 'starfish'
  | 'coconut'
  | 'shell'
  | 'pearl'
  | 'pineapple'
  | 'coral'
  | 'melon_slice'
  | 'gold_conch'
  // Autumn forest loot
  | 'toadstool'
  | 'pumpkin'
  | 'honey'
  | 'blackberry'
  | 'maple'
  | 'moss_berry'
  | 'plum_fig'
  | 'gold_truffle'
  // Crystal cavern gems
  | 'ruby'
  | 'sapphire'
  | 'emerald'
  | 'amethyst'
  | 'topaz'
  | 'diamond'
  | 'rose_quartz'
  | 'gold_nugget'
  // Magma nether relics
  | 'blaze_orb'
  | 'lava_pepper'
  | 'nether_wart'
  | 'soul_gem'
  | 'magma_core'
  | 'obsidian_shard'
  | 'gold_ingot'
  | 'dragon_egg'
  // Cosmic arcade loot
  | 'plasma_berry'
  | 'star_coin'
  | 'comet_crystal'
  | 'nebula_orb'
  | 'ion_core'
  | 'moon_cheese'
  | 'alien_pod'
  | 'super_star';

export interface Point {
  x: number;
  y: number;
}

export interface SnakePalette {
  name: string;
  outline: string;
  dark: string;
  base: string;
  light: string;
  belly: string;
  spot: string;
  particle: string;
  particleAlt: string;
}

export interface CollectibleDef {
  id: ItemSpriteKey;
  label: string;
  points: number;
  weight: number;
  isBonusOnly?: boolean;
  pitchHz: number;
  palette: SnakePalette;
}

export interface LevelDef {
  level: number;
  biome: BiomeId;
  name: string;
  shortName: string;
  inspiration: string;
  collectibleTheme: string;
  minScore: number; // score needed to enter this level
  nextScore: number | null; // score needed to advance to next level (null = endless loop starts)
  pointMultiplier: number;
  speedBonus: number;
  // Theme colors for world backdrop, UI accents, and ambient particles
  backdropBg: string;
  backdropStripe: string;
  borderOuter: string;
  frameBg: string;
  frameBgDark: string;
  frameTrim: string;
  frameHighlight: string;
  accentColor: string;
  tileLight: string;
  tileDark: string;
  moteColor: string;
  shadowColor: string;
  wallName: string;
  iconItemId: ItemSpriteKey;
  starterPalette: SnakePalette;
  items: CollectibleDef[];
}

export interface ActiveFruit {
  id: number;
  def: CollectibleDef;
  x: number;
  y: number;
  spawnTime: number;
  ttl?: number;
  isBonus: boolean;
}

export interface SnakeSegment {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  palette: SnakePalette;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  baseSpeed: number; // calm, controllable cells per second
  maxSpeed: number;
  rampPerFruit: number;
}

export const GRID_COLS = 20;
export const GRID_ROWS = 14;
export const TILE_PX = 16;

export const SNAKE_BROWN_PALETTE: SnakePalette = {
  name: 'Classic Brown',
  outline: '#361B0A',
  dark: '#5E3012',
  base: '#8C4B20',
  light: '#B9733C',
  belly: '#E3C099',
  spot: '#6E3916',
  particle: '#B9733C',
  particleAlt: '#E3C099',
};

// Original responsive speeds matching the first version of the game
export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  RELAXED: {
    id: 'RELAXED',
    label: 'Relaxed',
    baseSpeed: 5.8,
    maxSpeed: 10.5,
    rampPerFruit: 0.14,
  },
  CLASSIC: {
    id: 'CLASSIC',
    label: 'Classic',
    baseSpeed: 7.4,
    maxSpeed: 13.5,
    rampPerFruit: 0.18,
  },
  BRISK: {
    id: 'BRISK',
    label: 'Brisk',
    baseSpeed: 9.4,
    maxSpeed: 16.0,
    rampPerFruit: 0.22,
  },
};

export const LEVEL_DEFS: LevelDef[] = [
  {
    level: 1,
    biome: 'backyard',
    name: 'Backyard Lawn',
    shortName: 'Backyard',
    inspiration: 'Classic Retro Meadow',
    collectibleTheme: 'Orchard Fruits',
    minScore: 0,
    nextScore: 300,
    pointMultiplier: 1,
    speedBonus: 0,
    backdropBg: '#2E5420',
    backdropStripe: '#2A4D1D',
    borderOuter: '#331C0B',
    frameBg: '#5E381B',
    frameBgDark: '#3B210E',
    frameTrim: '#8A5B32',
    frameHighlight: '#FFE082',
    accentColor: '#8CE04B',
    tileLight: '#65B03B',
    tileDark: '#5CA336',
    moteColor: '255, 250, 198',
    shadowColor: 'rgba(22, 54, 15, 0.36)',
    wallName: 'picket fence',
    iconItemId: 'apple',
    starterPalette: SNAKE_BROWN_PALETTE,
    items: [
      {
        id: 'apple',
        label: 'Apple',
        points: 10,
        weight: 22,
        pitchHz: 523.25,
        palette: {
          name: 'Crimson Apple',
          outline: '#4A0F0E',
          dark: '#9E1E19',
          base: '#D9352B',
          light: '#FF6B5E',
          belly: '#FFD4CC',
          spot: '#B3241D',
          particle: '#E84237',
          particleAlt: '#FF8E82',
        },
      },
      {
        id: 'orange',
        label: 'Orange',
        points: 15,
        weight: 18,
        pitchHz: 587.33,
        palette: {
          name: 'Tangerine',
          outline: '#4D2207',
          dark: '#B34D0D',
          base: '#E8761A',
          light: '#FFA94D',
          belly: '#FFE1B8',
          spot: '#C95E12',
          particle: '#F08324',
          particleAlt: '#FFC170',
        },
      },
      {
        id: 'banana',
        label: 'Banana',
        points: 15,
        weight: 16,
        pitchHz: 659.25,
        palette: {
          name: 'Sunny Yellow',
          outline: '#4F3B05',
          dark: '#B88C0B',
          base: '#E8C11F',
          light: '#FFEE6E',
          belly: '#FFF8C4',
          spot: '#CCA110',
          particle: '#F2CC24',
          particleAlt: '#FFF38F',
        },
      },
      {
        id: 'pear',
        label: 'Pear',
        points: 15,
        weight: 15,
        pitchHz: 554.37,
        palette: {
          name: 'Fresh Lime',
          outline: '#243B09',
          dark: '#4D8017',
          base: '#75B828',
          light: '#AEE854',
          belly: '#E3F7B5',
          spot: '#5B961C',
          particle: '#84CC33',
          particleAlt: '#C9F578',
        },
      },
      {
        id: 'blueberry',
        label: 'Blueberry',
        points: 20,
        weight: 14,
        pitchHz: 698.46,
        palette: {
          name: 'Cobalt Berry',
          outline: '#121D4A',
          dark: '#223D94',
          base: '#3B64DB',
          light: '#78A2FF',
          belly: '#CFE0FF',
          spot: '#2D4DB5',
          particle: '#4D78F0',
          particleAlt: '#96BAFF',
        },
      },
      {
        id: 'grape',
        label: 'Grape',
        points: 20,
        weight: 12,
        pitchHz: 783.99,
        palette: {
          name: 'Royal Plum',
          outline: '#2E1047',
          dark: '#5E2491',
          base: '#8D3ECF',
          light: '#C482FF',
          belly: '#EBD1FF',
          spot: '#732FB0',
          particle: '#9F54E0',
          particleAlt: '#D5A3FF',
        },
      },
      {
        id: 'watermelon',
        label: 'Watermelon',
        points: 25,
        weight: 8,
        pitchHz: 880.0,
        palette: {
          name: 'Melon Pink',
          outline: '#4A0F24',
          dark: '#9E244D',
          base: '#E04173',
          light: '#FF85AB',
          belly: '#FFD4E2',
          spot: '#357D32',
          particle: '#E84F7F',
          particleAlt: '#4DB346',
        },
      },
      {
        id: 'chestnut',
        label: 'Acorn',
        points: 35,
        weight: 10,
        isBonusOnly: true,
        pitchHz: 493.88,
        palette: SNAKE_BROWN_PALETTE,
      },
    ],
  },
  {
    level: 2,
    biome: 'beach',
    name: 'Sunset Cove',
    shortName: 'Beach',
    inspiration: 'Coastal Island Shores',
    collectibleTheme: 'Ocean Treasures',
    minScore: 300,
    nextScore: 700,
    pointMultiplier: 1.25,
    speedBonus: 0.4,
    backdropBg: '#17627A',
    backdropStripe: '#14586E',
    borderOuter: '#4A311D',
    frameBg: '#6B492C',
    frameBgDark: '#3E2917',
    frameTrim: '#B58958',
    frameHighlight: '#7CE8FF',
    accentColor: '#3ED6E0',
    tileLight: '#E8C984',
    tileDark: '#DEC078',
    moteColor: '255, 245, 210',
    shadowColor: 'rgba(110, 74, 24, 0.30)',
    wallName: 'driftwood pier',
    iconItemId: 'starfish',
    starterPalette: SNAKE_BROWN_PALETTE,
    items: [
      {
        id: 'starfish',
        label: 'Starfish',
        points: 15,
        weight: 22,
        pitchHz: 587.33,
        palette: {
          name: 'Coral Star',
          outline: '#4F1810',
          dark: '#B83A26',
          base: '#F06343',
          light: '#FF9A80',
          belly: '#FFDCD1',
          spot: '#D44A2C',
          particle: '#FF7857',
          particleAlt: '#FFC4B0',
        },
      },
      {
        id: 'shell',
        label: 'Seashell',
        points: 15,
        weight: 18,
        pitchHz: 659.25,
        palette: {
          name: 'Shell Pink',
          outline: '#4A1B33',
          dark: '#A84273',
          base: '#E873AA',
          light: '#FFB3D8',
          belly: '#FFE6F2',
          spot: '#C7588C',
          particle: '#F088B8',
          particleAlt: '#FFD1E6',
        },
      },
      {
        id: 'pineapple',
        label: 'Pineapple',
        points: 20,
        weight: 16,
        pitchHz: 698.46,
        palette: {
          name: 'Golden Pine',
          outline: '#4D3305',
          dark: '#B57B0E',
          base: '#F0B323',
          light: '#FFE073',
          belly: '#FFF6C9',
          spot: '#408C34',
          particle: '#F7C23B',
          particleAlt: '#6AC754',
        },
      },
      {
        id: 'coral',
        label: 'Sea Coral',
        points: 20,
        weight: 15,
        pitchHz: 739.99,
        palette: {
          name: 'Lagoon Teal',
          outline: '#0A3B3D',
          dark: '#147A7F',
          base: '#24B5B8',
          light: '#70E8E8',
          belly: '#CCF9F9',
          spot: '#199499',
          particle: '#38CCCF',
          particleAlt: '#9CF5F5',
        },
      },
      {
        id: 'pearl',
        label: 'Sea Pearl',
        points: 25,
        weight: 12,
        pitchHz: 880.0,
        palette: {
          name: 'Sky Pearl',
          outline: '#1B2F4A',
          dark: '#4F77A3',
          base: '#9BC0E8',
          light: '#DCEEFF',
          belly: '#FFFFFF',
          spot: '#6F98C4',
          particle: '#B5D4F7',
          particleAlt: '#FFFFFF',
        },
      },
      {
        id: 'coconut',
        label: 'Coconut',
        points: 20,
        weight: 14,
        pitchHz: 523.25,
        palette: SNAKE_BROWN_PALETTE,
      },
      {
        id: 'melon_slice',
        label: 'Tide Berry',
        points: 25,
        weight: 10,
        pitchHz: 783.99,
        palette: {
          name: 'Ocean Indigo',
          outline: '#10244D',
          dark: '#1E4C9C',
          base: '#337EE0',
          light: '#7ABAFF',
          belly: '#D6EBFF',
          spot: '#2864BD',
          particle: '#4D94F0',
          particleAlt: '#99CCFF',
        },
      },
      {
        id: 'gold_conch',
        label: 'Golden Conch',
        points: 45,
        weight: 10,
        isBonusOnly: true,
        pitchHz: 987.77,
        palette: {
          name: 'Sunlit Gold',
          outline: '#4D3205',
          dark: '#B87A0B',
          base: '#F5B822',
          light: '#FFF085',
          belly: '#FFF9D1',
          spot: '#D99614',
          particle: '#FFD04D',
          particleAlt: '#FFF5B3',
        },
      },
    ],
  },
  {
    level: 3,
    biome: 'autumn',
    name: 'Autumn Woods',
    shortName: 'Forest',
    inspiration: 'Amber Woodland Trail',
    collectibleTheme: 'Forest Foraging',
    minScore: 700,
    nextScore: 1200,
    pointMultiplier: 1.5,
    speedBonus: 0.8,
    backdropBg: '#4A2B18',
    backdropStripe: '#422514',
    borderOuter: '#29150A',
    frameBg: '#5C3116',
    frameBgDark: '#361B0A',
    frameTrim: '#B86B2B',
    frameHighlight: '#FFAE5C',
    accentColor: '#F08324',
    tileLight: '#7A6B32',
    tileDark: '#6E602B',
    moteColor: '255, 198, 120',
    shadowColor: 'rgba(38, 22, 10, 0.40)',
    wallName: 'cedar logs',
    iconItemId: 'pumpkin',
    starterPalette: SNAKE_BROWN_PALETTE,
    items: [
      {
        id: 'pumpkin',
        label: 'Pumpkin',
        points: 20,
        weight: 22,
        pitchHz: 493.88,
        palette: {
          name: 'Harvest Orange',
          outline: '#451C06',
          dark: '#A6460C',
          base: '#E86F1A',
          light: '#FFAB5E',
          belly: '#FFE1C2',
          spot: '#BF5411',
          particle: '#F07D2B',
          particleAlt: '#FFC480',
        },
      },
      {
        id: 'toadstool',
        label: 'Toadstool',
        points: 20,
        weight: 18,
        pitchHz: 587.33,
        palette: {
          name: 'Scarlet Cap',
          outline: '#400E0E',
          dark: '#941E1E',
          base: '#D93434',
          light: '#FF7D7D',
          belly: '#FFF0E6',
          spot: '#FFF7ED',
          particle: '#E84D4D',
          particleAlt: '#FFF2E6',
        },
      },
      {
        id: 'honey',
        label: 'Honey Jar',
        points: 25,
        weight: 16,
        pitchHz: 659.25,
        palette: {
          name: 'Amber Honey',
          outline: '#4A2D05',
          dark: '#AD6B0A',
          base: '#E89B17',
          light: '#FFD25E',
          belly: '#FFF2C2',
          spot: '#CC800C',
          particle: '#F2AE2E',
          particleAlt: '#FFE38A',
        },
      },
      {
        id: 'maple',
        label: 'Maple Leaf',
        points: 20,
        weight: 15,
        pitchHz: 554.37,
        palette: {
          name: 'Maple Rust',
          outline: '#47150A',
          dark: '#9E3116',
          base: '#D44E24',
          light: '#FF8A5C',
          belly: '#FFD9C7',
          spot: '#B53B19',
          particle: '#E36034',
          particleAlt: '#FFA87D',
        },
      },
      {
        id: 'blackberry',
        label: 'Blackberry',
        points: 25,
        weight: 14,
        pitchHz: 739.99,
        palette: {
          name: 'Berry Violet',
          outline: '#210F33',
          dark: '#48226E',
          base: '#7138A6',
          light: '#AC73E0',
          belly: '#E3CCF7',
          spot: '#5B2B8A',
          particle: '#874EC2',
          particleAlt: '#C79CF0',
        },
      },
      {
        id: 'moss_berry',
        label: 'Fern Berry',
        points: 20,
        weight: 12,
        pitchHz: 622.25,
        palette: {
          name: 'Sage Moss',
          outline: '#1A3014',
          dark: '#3D6B2A',
          base: '#64A340',
          light: '#9ED971',
          belly: '#DCF5C4',
          spot: '#4E8733',
          particle: '#79BD51',
          particleAlt: '#BCE897',
        },
      },
      {
        id: 'plum_fig',
        label: 'Wild Chestnut',
        points: 25,
        weight: 10,
        pitchHz: 440.0,
        palette: SNAKE_BROWN_PALETTE,
      },
      {
        id: 'gold_truffle',
        label: 'Gold Truffle',
        points: 55,
        weight: 10,
        isBonusOnly: true,
        pitchHz: 932.33,
        palette: {
          name: 'Truffle Gold',
          outline: '#3D2705',
          dark: '#8C6211',
          base: '#D9A129',
          light: '#FFE078',
          belly: '#FFF6D1',
          spot: '#AD7C17',
          particle: '#F0BC43',
          particleAlt: '#FFF0A8',
        },
      },
    ],
  },
  {
    level: 4,
    biome: 'cavern',
    name: 'Crystal Cavern',
    shortName: 'Cavern',
    inspiration: 'Subterranean Gem Mines',
    collectibleTheme: 'Gems & Ores',
    minScore: 1200,
    nextScore: 1800,
    pointMultiplier: 1.75,
    speedBonus: 1.15,
    backdropBg: '#181E2E',
    backdropStripe: '#141926',
    borderOuter: '#0F131F',
    frameBg: '#2D354A',
    frameBgDark: '#1A202E',
    frameTrim: '#5C6C91',
    frameHighlight: '#7CE8FF',
    accentColor: '#54C5FF',
    tileLight: '#363E52',
    tileDark: '#2E3547',
    moteColor: '130, 232, 255',
    shadowColor: 'rgba(8, 11, 20, 0.50)',
    wallName: 'cavern stone',
    iconItemId: 'diamond',
    starterPalette: SNAKE_BROWN_PALETTE,
    items: [
      {
        id: 'ruby',
        label: 'Ruby',
        points: 25,
        weight: 20,
        pitchHz: 659.25,
        palette: {
          name: 'Ruby Red',
          outline: '#420B18',
          dark: '#991636',
          base: '#E02854',
          light: '#FF789B',
          belly: '#FFD6E0',
          spot: '#B81D42',
          particle: '#F2446F',
          particleAlt: '#FF9CB5',
        },
      },
      {
        id: 'emerald',
        label: 'Emerald',
        points: 25,
        weight: 20,
        pitchHz: 739.99,
        palette: {
          name: 'Emerald Green',
          outline: '#093822',
          dark: '#147A4B',
          base: '#24C276',
          light: '#75F2B5',
          belly: '#D4FCE8',
          spot: '#199E5F',
          particle: '#3BDB8C',
          particleAlt: '#9CFAD0',
        },
      },
      {
        id: 'sapphire',
        label: 'Sapphire',
        points: 25,
        weight: 18,
        pitchHz: 783.99,
        palette: {
          name: 'Sapphire Blue',
          outline: '#0D1E4D',
          dark: '#1A40A8',
          base: '#316BF0',
          light: '#85AEFF',
          belly: '#D6E4FF',
          spot: '#2452CC',
          particle: '#4D84FF',
          particleAlt: '#A6C6FF',
        },
      },
      {
        id: 'amethyst',
        label: 'Amethyst',
        points: 30,
        weight: 16,
        pitchHz: 880.0,
        palette: {
          name: 'Amethyst',
          outline: '#2E1147',
          dark: '#632699',
          base: '#9D44EB',
          light: '#D294FF',
          belly: '#F0D9FF',
          spot: '#7B32BD',
          particle: '#B563FF',
          particleAlt: '#E0B5FF',
        },
      },
      {
        id: 'topaz',
        label: 'Topaz',
        points: 25,
        weight: 14,
        pitchHz: 622.25,
        palette: {
          name: 'Topaz Amber',
          outline: '#4A2B05',
          dark: '#A8670C',
          base: '#ED9F1F',
          light: '#FFD573',
          belly: '#FFF5CC',
          spot: '#C98012',
          particle: '#F5B53B',
          particleAlt: '#FFE69C',
        },
      },
      {
        id: 'diamond',
        label: 'Diamond',
        points: 35,
        weight: 10,
        pitchHz: 1046.5,
        palette: {
          name: 'Crystal Cyan',
          outline: '#0E3342',
          dark: '#1E7A99',
          base: '#40CBE8',
          light: '#A8F5FF',
          belly: '#E8FDFF',
          spot: '#299EB8',
          particle: '#61E0FA',
          particleAlt: '#FFFFFF',
        },
      },
      {
        id: 'rose_quartz',
        label: 'Copper Ore',
        points: 25,
        weight: 10,
        pitchHz: 523.25,
        palette: SNAKE_BROWN_PALETTE,
      },
      {
        id: 'gold_nugget',
        label: 'Gold Nugget',
        points: 65,
        weight: 10,
        isBonusOnly: true,
        pitchHz: 1174.66,
        palette: {
          name: 'Mine Gold',
          outline: '#4D3205',
          dark: '#B57B0B',
          base: '#F7C223',
          light: '#FFF38F',
          belly: '#FFFAD6',
          spot: '#D99E14',
          particle: '#FFD74D',
          particleAlt: '#FFF8BF',
        },
      },
    ],
  },
  {
    level: 5,
    biome: 'nether',
    name: 'Magma Nether',
    shortName: 'Nether',
    inspiration: 'Lava Fortress Depths',
    collectibleTheme: 'Fire Relics',
    minScore: 1800,
    nextScore: 2500,
    pointMultiplier: 2.0,
    speedBonus: 1.5,
    backdropBg: '#2B0D0F',
    backdropStripe: '#240A0C',
    borderOuter: '#1C0809',
    frameBg: '#4A181B',
    frameBgDark: '#2B0C0E',
    frameTrim: '#8A302B',
    frameHighlight: '#FF9442',
    accentColor: '#FF6B2B',
    tileLight: '#4A2424',
    tileDark: '#3E1D1D',
    moteColor: '255, 138, 56',
    shadowColor: 'rgba(18, 4, 4, 0.55)',
    wallName: 'nether bricks',
    iconItemId: 'blaze_orb',
    starterPalette: SNAKE_BROWN_PALETTE,
    items: [
      {
        id: 'blaze_orb',
        label: 'Blaze Orb',
        points: 30,
        weight: 22,
        pitchHz: 587.33,
        palette: {
          name: 'Blaze Flame',
          outline: '#4A1A05',
          dark: '#B8470A',
          base: '#FF7D1A',
          light: '#FFD25E',
          belly: '#FFF3C4',
          spot: '#D95D10',
          particle: '#FF9633',
          particleAlt: '#FFE680',
        },
      },
      {
        id: 'nether_wart',
        label: 'Nether Wart',
        points: 30,
        weight: 18,
        pitchHz: 493.88,
        palette: {
          name: 'Crimson Wart',
          outline: '#3B0810',
          dark: '#821426',
          base: '#C4233C',
          light: '#FF6B81',
          belly: '#FFD1D9',
          spot: '#9E1A2F',
          particle: '#E03B54',
          particleAlt: '#FF8FA0',
        },
      },
      {
        id: 'soul_gem',
        label: 'Soul Gem',
        points: 35,
        weight: 16,
        pitchHz: 880.0,
        palette: {
          name: 'Soul Teal',
          outline: '#0A2E33',
          dark: '#146E78',
          base: '#24BFC9',
          light: '#85FAFF',
          belly: '#D9FEFF',
          spot: '#19949E',
          particle: '#3BDCE6',
          particleAlt: '#B3FDFF',
        },
      },
      {
        id: 'lava_pepper',
        label: 'Lava Pepper',
        points: 30,
        weight: 15,
        pitchHz: 659.25,
        palette: {
          name: 'Ember Red',
          outline: '#470F07',
          dark: '#AD280E',
          base: '#EB4A1C',
          light: '#FF946B',
          belly: '#FFD9CC',
          spot: '#CC3414',
          particle: '#FF6233',
          particleAlt: '#FFB899',
        },
      },
      {
        id: 'obsidian_shard',
        label: 'Obsidian',
        points: 35,
        weight: 12,
        pitchHz: 739.99,
        palette: {
          name: 'Crying Violet',
          outline: '#1B0D2B',
          dark: '#411F6E',
          base: '#7538C4',
          light: '#B87FFF',
          belly: '#EBD9FF',
          spot: '#592A99',
          particle: '#9052E0',
          particleAlt: '#CFA8FF',
        },
      },
      {
        id: 'gold_ingot',
        label: 'Gold Ingot',
        points: 35,
        weight: 12,
        pitchHz: 783.99,
        palette: {
          name: 'Nether Gold',
          outline: '#4D3205',
          dark: '#B57B0B',
          base: '#F5BD22',
          light: '#FFF085',
          belly: '#FFF9D1',
          spot: '#D99914',
          particle: '#FFD04D',
          particleAlt: '#FFF5B3',
        },
      },
      {
        id: 'magma_core',
        label: 'Ancient Bark',
        points: 30,
        weight: 10,
        pitchHz: 440.0,
        palette: SNAKE_BROWN_PALETTE,
      },
      {
        id: 'dragon_egg',
        label: 'Dragon Egg',
        points: 80,
        weight: 10,
        isBonusOnly: true,
        pitchHz: 1108.73,
        palette: {
          name: 'Magenta Pulse',
          outline: '#300A33',
          dark: '#75187A',
          base: '#C432CC',
          light: '#FF85FF',
          belly: '#FFD6FF',
          spot: '#9921A1',
          particle: '#E357EB',
          particleAlt: '#FFB3FF',
        },
      },
    ],
  },
  {
    level: 6,
    biome: 'cosmic',
    name: 'Cosmic Arcade',
    shortName: 'Cosmos',
    inspiration: 'Starfield Retro Galaxy',
    collectibleTheme: 'Space Relics',
    minScore: 2500,
    nextScore: 3400,
    pointMultiplier: 2.5,
    speedBonus: 1.85,
    backdropBg: '#0B1024',
    backdropStripe: '#080C1C',
    borderOuter: '#1C224A',
    frameBg: '#1C2347',
    frameBgDark: '#10142B',
    frameTrim: '#5B68C4',
    frameHighlight: '#FFE36E',
    accentColor: '#A87BFF',
    tileLight: '#1B2242',
    tileDark: '#151B36',
    moteColor: '220, 232, 255',
    shadowColor: 'rgba(4, 6, 18, 0.55)',
    wallName: 'starlight barrier',
    iconItemId: 'super_star',
    starterPalette: SNAKE_BROWN_PALETTE,
    items: [
      {
        id: 'star_coin',
        label: 'Star Coin',
        points: 35,
        weight: 20,
        pitchHz: 880.0,
        palette: {
          name: 'Starlight Gold',
          outline: '#4D3205',
          dark: '#B57B0B',
          base: '#F7C623',
          light: '#FFF38F',
          belly: '#FFFBD9',
          spot: '#D99E14',
          particle: '#FFD74D',
          particleAlt: '#FFFFFF',
        },
      },
      {
        id: 'plasma_berry',
        label: 'Plasma Berry',
        points: 35,
        weight: 18,
        pitchHz: 932.33,
        palette: {
          name: 'Hyper Pink',
          outline: '#470D2C',
          dark: '#A81E68',
          base: '#F03EA0',
          light: '#FF8FD0',
          belly: '#FFD9F0',
          spot: '#CC2B81',
          particle: '#FF5CB5',
          particleAlt: '#FFB3DF',
        },
      },
      {
        id: 'comet_crystal',
        label: 'Comet Shard',
        points: 40,
        weight: 16,
        pitchHz: 1046.5,
        palette: {
          name: 'Comet Aqua',
          outline: '#0A2E47',
          dark: '#1472A8',
          base: '#2CC2F5',
          light: '#8FF0FF',
          belly: '#DCF9FF',
          spot: '#1F99D1',
          particle: '#4FD6FF',
          particleAlt: '#FFFFFF',
        },
      },
      {
        id: 'nebula_orb',
        label: 'Nebula Orb',
        points: 40,
        weight: 16,
        pitchHz: 783.99,
        palette: {
          name: 'Nebula Violet',
          outline: '#220E4A',
          dark: '#5122A8',
          base: '#8A48F5',
          light: '#C69EFF',
          belly: '#EDE0FF',
          spot: '#6C32CC',
          particle: '#A36BFF',
          particleAlt: '#DBC2FF',
        },
      },
      {
        id: 'alien_pod',
        label: 'Alien Pod',
        points: 40,
        weight: 14,
        pitchHz: 698.46,
        palette: {
          name: 'Neon Lime',
          outline: '#163809',
          dark: '#338016',
          base: '#5DD92B',
          light: '#A8FF78',
          belly: '#E0FFCC',
          spot: '#45AD1D',
          particle: '#7BF046',
          particleAlt: '#C9FFA8',
        },
      },
      {
        id: 'ion_core',
        label: 'Ion Core',
        points: 45,
        weight: 10,
        pitchHz: 1174.66,
        palette: {
          name: 'Ion Blue',
          outline: '#0E1C4D',
          dark: '#1D42B5',
          base: '#407BFF',
          light: '#94BAFF',
          belly: '#DCE8FF',
          spot: '#2D5CE0',
          particle: '#6193FF',
          particleAlt: '#C2D9FF',
        },
      },
      {
        id: 'moon_cheese',
        label: 'Meteor Core',
        points: 35,
        weight: 10,
        pitchHz: 523.25,
        palette: SNAKE_BROWN_PALETTE,
      },
      {
        id: 'super_star',
        label: 'Super Star',
        points: 100,
        weight: 10,
        isBonusOnly: true,
        pitchHz: 1318.5,
        palette: {
          name: 'Nova Gold',
          outline: '#4D2B05',
          dark: '#BA6D0B',
          base: '#FFD22B',
          light: '#FFFF9E',
          belly: '#FFFFFF',
          spot: '#E09A14',
          particle: '#FFE359',
          particleAlt: '#FFFFFF',
        },
      },
    ],
  },
];

export const ALL_COLLECTIBLES: Record<ItemSpriteKey, CollectibleDef> = LEVEL_DEFS.reduce(
  (acc, lvl) => {
    for (const item of lvl.items) {
      acc[item.id] = item;
    }
    return acc;
  },
  {} as Record<ItemSpriteKey, CollectibleDef>,
);

/**
 * Resolves any level number (1..6+) including Endless+ loops beyond Level 6!
 */
export function getLevelDef(levelNum: number): LevelDef {
  const safeIdx = ((Math.max(1, levelNum) - 1) % LEVEL_DEFS.length);
  const base = LEVEL_DEFS[safeIdx];
  const loop = Math.floor((Math.max(1, levelNum) - 1) / LEVEL_DEFS.length);
  if (loop === 0) return base;
  return {
    ...base,
    level: levelNum,
    name: `${base.name} +${loop}`,
    shortName: `${base.shortName}+`,
    pointMultiplier: base.pointMultiplier + loop * 0.75,
    speedBonus: Math.min(3.5, base.speedBonus + loop * 0.45),
  };
}

/**
 * Score needed to reach a given level number (supports infinite Endless+ levels!)
 */
export function getScoreThresholdForLevel(levelNum: number): number {
  if (levelNum <= 1) return 0;
  if (levelNum <= LEVEL_DEFS.length) return LEVEL_DEFS[levelNum - 1].minScore;
  const extra = levelNum - LEVEL_DEFS.length;
  return 2500 + extra * 900 + Math.floor((extra * (extra - 1)) / 2) * 200;
}

export interface LevelUpBanner {
  level: number;
  name: string;
  collectibleTheme: string;
  isEndless: boolean;
}

export interface HudSnapshot {
  state: GameState;
  score: number;
  highScore: number;
  length: number;
  fruitsEaten: number;
  currentLevel: number;
  maxUnlockedLevel: number;
  levelName: string;
  levelShortName: string;
  levelTheme: string;
  levelStartScore: number;
  levelNextScore: number;
  nextLevelName: string;
  biome: BiomeId;
  frameBg: string;
  frameTrim: string;
  frameHighlight: string;
  accentColor: string;
  backdropBg: string;
  backdropStripe: string;
  borderOuter: string;
  currentPaletteName: string;
  currentPaletteBase: string;
  currentPaletteLight: string;
  currentItemId: ItemSpriteKey | null;
  difficulty: Difficulty;
  wallMode: WallMode;
  muted: boolean;
  gameOverReason: 'WALL' | 'SELF' | null;
  isNewHighScore: boolean;
  wallName: string;
  itemCounts: Partial<Record<ItemSpriteKey, number>>;
  levelUpBanner: LevelUpBanner | null;
  tourWorldIndex: number;
  tourProgress: number;
}
