import { BiomeId, ItemSpriteKey, TILE_PX } from './types';

function createOffscreen(w = TILE_PX, h = TILE_PX): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function drawMatrix(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>,
  ox = 0,
  oy = 0,
): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

// ---------- SHARED 16x16 PIXEL SILHOUETTES ----------
const M_APPLE = [
  '................',
  '........bbg.....',
  '.......bgllg....',
  '......bb.gg.....',
  '....ooorrroo....',
  '...orrlrrrrro...',
  '..orrlrrrrrrro..',
  '..orrllrrrrrro..',
  '..orrrrrrrrrdo..',
  '..orrrrrrrrrdo..',
  '...orrrrrrrdo...',
  '...odrrrrrdo....',
  '....odddoddo....',
  '.....oo..oo.....',
  '................',
  '................',
];

const M_ORB = [
  '................',
  '................',
  '......oooo......',
  '....ooOOOOoo....',
  '...oOllOOOOOo...',
  '..oOlOOOOOOOdo..',
  '..oOlOOOOOOOdo..',
  '..oOOOOOOOOOdo..',
  '..oOOOOOOdOOdo..',
  '...oOOOOOdddo...',
  '...odOOOOddo....',
  '....odddddo.....',
  '......oooo......',
  '................',
  '................',
  '................',
];

const M_BANANA = [
  '................',
  '..........bb....',
  '..........byo...',
  '.........oyyo...',
  '.........oylo...',
  '........oyylo...',
  '.......oyyloo...',
  '......oyyylo....',
  '....ooyyyloo....',
  '...oyyylooo.....',
  '..bdyydoo.......',
  '..bdooo.........',
  '...o............',
  '................',
  '................',
  '................',
];

const M_PEAR = [
  '................',
  '........bb......',
  '.......bgll.....',
  '.......bgg......',
  '......ooooo.....',
  '.....oGllGGo....',
  '.....oGlGGdo....',
  '....oGGGGGGdo...',
  '...oGlGGGGGGdo..',
  '...oGGGGGGGGdo..',
  '...oGGGGGGGddo..',
  '....odGGGGddo...',
  '.....odddddo....',
  '......ooooo.....',
  '................',
  '................',
];

const M_BERRY = [
  '................',
  '................',
  '......ooo.......',
  '....oBBBBBoo....',
  '...oBlBBBBddo...',
  '..oBllBBBBBBdo..',
  '..oBlBBoBBoBdo..',
  '..oBBBBooooBdo..',
  '..oBBBBBBddBdo..',
  '...oBBBBBBddo...',
  '....oBBBBddo....',
  '....oBBddoo.....',
  '.....oooo.......',
  '................',
  '................',
  '................',
];

const M_CLUSTER = [
  '................',
  '.......bbg......',
  '......ggllg.....',
  '.....ooooooo....',
  '....opLpdpLpo...',
  '...oppppdpLppo..',
  '...opdppoppddo..',
  '....ooptLppoo...',
  '....opLppppdo...',
  '.....odppppdo...',
  '.....oopppoo....',
  '......opLdo.....',
  '......oodo......',
  '.......oo.......',
  '................',
  '................',
];

const M_SLICE = [
  '................',
  '................',
  '................',
  '......o..o......',
  '.....orooro.....',
  '....orrsrsro....',
  '...orllrrrrro...',
  '..orlrsrrrrsro..',
  '..orrrrrsrrrro..',
  '..oowwrrrrwwoo..',
  '...oggwwwwggo...',
  '....odggggdo....',
  '.....oooooo.....',
  '................',
  '................',
  '................',
];

const M_ACORN = [
  '................',
  '.......bb.......',
  '......bBBb......',
  '....ooMMMMoo....',
  '...oMcMcMcMco...',
  '...oMMcMcMcMo...',
  '...ocMcMcMcMo...',
  '....oOOOOOOo....',
  '...oOllOOOOdo...',
  '...oOlOOOOOdo...',
  '....oOOOOOdo....',
  '.....oOOddo.....',
  '......oddo......',
  '.......oo.......',
  '................',
  '................',
];

const M_STAR = [
  '................',
  '.......oo.......',
  '......oOlo......',
  '......oOOo......',
  '..oooooOOooooo..',
  '.oOlOOOOOOOOdOo.',
  '..oOOlOOOOOOdo..',
  '...oOOOOOOOOo...',
  '...oOOOdOOOOo...',
  '..oOOOooooOOdo..',
  '..oOOdo..odOdo..',
  '..odoo....oodo..',
  '...oo......oo...',
  '................',
  '................',
  '................',
];

const M_SHELL = [
  '................',
  '................',
  '.....oooooo.....',
  '...ooOllOlOoo...',
  '..oOOlOdoOlOOo..',
  '..oOOOdOOdOOdo..',
  '.oOllOdOOdOOGdo.',
  '.oOOOdOOOOdOOdo.',
  '..oOodOOOOdoOo..',
  '...ooodOOdooo...',
  '....ooddddoo....',
  '.....oooooo.....',
  '................',
  '................',
  '................',
  '................',
];

const M_PINEAPPLE = [
  '................',
  '.....g.gg.g.....',
  '....glgglggg....',
  '.....ggllgg.....',
  '.....oooooo.....',
  '....oOllOodo....',
  '...oOloOloOdo...',
  '...oOdOloOodo...',
  '...oOloOloOdo...',
  '...oOdOdoOodo...',
  '....odOdoOdo....',
  '....oodddooo....',
  '.....oooooo.....',
  '................',
  '................',
  '................',
];

const M_CORAL = [
  '................',
  '...oo......oo...',
  '..oOlo.oo.oOlo..',
  '..oOOooOloOOOdo.',
  '..odOoOOOoOOdo..',
  '...oOoOOOOoOo...',
  '....oOOlOOdo....',
  '....oOOOOOdo....',
  '.....oOOddo.....',
  '.....oOOddo.....',
  '....ooOOddoo....',
  '...oooooooooo...',
  '................',
  '................',
  '................',
  '................',
];

const M_PUMPKIN = [
  '................',
  '.......bb.......',
  '......bbgg......',
  '....oooooooo....',
  '...oOlOdoOOoo...',
  '..oOlOOdoOOdOo..',
  '..oOOOOdoOOOdo..',
  '..oOOOOdoOOOdo..',
  '..oOOOOdoOOOdo..',
  '..oOdOOdoOOddo..',
  '...odOOdoOddo...',
  '....oooooooo....',
  '................',
  '................',
  '................',
  '................',
];

const M_TOADSTOOL = [
  '................',
  '.....oooooo.....',
  '...ooOllOOOoo...',
  '..oOOllOllOOOo..',
  '..oOOllOOOlOdo..',
  '.oOOOOOOOllOOdo.',
  '.oOllOOdOOOOOdo.',
  '..oodddddddddo..',
  '.....owwlwo.....',
  '.....owwwwo.....',
  '.....owwwwo.....',
  '.....owwddo.....',
  '......oooo......',
  '................',
  '................',
  '................',
];

const M_JAR = [
  '................',
  '.....oooooo.....',
  '....obbbbbbo....',
  '....obMMMMbo....',
  '.....oooooo.....',
  '....oOllOOOo....',
  '...oOlOOOOOdo...',
  '...oOOOOOOOdo...',
  '...oOllOOOOdo...',
  '...oOOOOOdddo...',
  '...odOOOOddo....',
  '....odddddo.....',
  '.....oooooo.....',
  '................',
  '................',
  '................',
];

const M_MAPLE = [
  '................',
  '.......oo.......',
  '......oOlo......',
  '..oo.oOOOOo.oo..',
  '.oOoooOlOOoooOo.',
  '..oOOlOOOOOOdo..',
  '.oOOlOOOOOOOdo..',
  '..ooOOOOOOOOoo..',
  '....oOOddOOo....',
  '.....ooOOoo.....',
  '.......bb.......',
  '.......bb.......',
  '................',
  '................',
  '................',
  '................',
];

const M_GEM = [
  '................',
  '................',
  '.....oooooo.....',
  '....oOllOOOo....',
  '...oOllOOOOdo...',
  '..oOlOOllOOOdo..',
  '..oOOOOllOOOdo..',
  '...oOOOOOOddo...',
  '....oOOOOddo....',
  '.....oOOddo.....',
  '......oddo......',
  '.......oo.......',
  '................',
  '................',
  '................',
  '................',
];

const M_DIAMOND = [
  '................',
  '................',
  '....oooooooo....',
  '...oOllOOllOo...',
  '..oOllOllOOdOo..',
  '..oooooooooooo..',
  '...oOlOOdOOdo...',
  '....oOOddOdo....',
  '.....oOdddo.....',
  '......oddo......',
  '.......oo.......',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const M_INGOT = [
  '................',
  '................',
  '................',
  '......ooooooo...',
  '....ooOllllOOo..',
  '...oOllOOOOOOdo.',
  '..oOOOOOOOOOddo.',
  '..oOdddOOOOddo..',
  '..odddddddddo...',
  '...ooooooooo....',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const M_EGG = [
  '................',
  '......oooo......',
  '.....oOllOo.....',
  '....oOllOOOo....',
  '...oOOOOdOOOo...',
  '...oOdoOOOOdo...',
  '...oOOOOOOddo...',
  '...oOlOOdOOdo...',
  '....oOOOOddo....',
  '.....oddddo.....',
  '......oooo......',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const M_BOMB = [
  '.......ffyy.....',
  '......ff.sy.....',
  '....ooooooo.....',
  '...oMMMMMMMo.oo.',
  '...oMlMMMddoo..o',
  '..oGGGGGGGGoo..o',
  '..oGlGrrrGGdo.o.',
  '.oGGlGrrrGGddo..',
  '.oGGGGGGGGGGdo..',
  '.oGddGGGGddGdo..',
  '..oGGGGGGGGdo...',
  '..oGddGGddGdo...',
  '...oGddddGdo....',
  '....oGGGGdo.....',
  '.....ooooo......',
  '................',
];

const M_ALIEN = [
  '................',
  '....oo....oo....',
  '.....oO..Oo.....',
  '....ooOllOoo....',
  '...oOllOOOOdo...',
  '..oOOoOllOoOdo..',
  '..oOOoOOOOoOdo..',
  '..oOOOOOOOOOdo..',
  '...oOOooooOdo...',
  '....odOOOOdo....',
  '.....oooooo.....',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const M_COMET = [
  '................',
  '..........oo....',
  '........ooOlo...',
  '......ooOlOOo...',
  '.....oOlOOOOdo..',
  '....oOlOllOOdo..',
  '...oOOlOOOOddo..',
  '..oOOdOOOOddo...',
  '..odOOddddoo....',
  '...odddooo......',
  '....ooo.........',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const M_PEPPER = [
  '................',
  '.........gg.....',
  '........gllg....',
  '........bb......',
  '.......oOOOoo...',
  '......oOllOOdo..',
  '.....oOlOOOOdo..',
  '....oOlOOOddd...',
  '...oOOOOOdo.....',
  '..oOOOddoo......',
  '..odddo.........',
  '...oo...........',
  '................',
  '................',
  '................',
  '................',
];

const M_CONCH = [
  '................',
  '.........oo.....',
  '.......ooOlo....',
  '.....ooOlOOo....',
  '...ooOllOOOdo...',
  '..oOllOoOOOdo...',
  '..oOOoOOOoOdo...',
  '..oOOOOOoOOdo...',
  '...oOOOOdddo....',
  '....oddddoo.....',
  '.....oooo.......',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const M_CRYSTAL_SHARD = [
  '................',
  '.......oo.......',
  '......oOlo......',
  '.....oOllOo.....',
  '.....oOllOo.....',
  '....oOlOOOdo....',
  '....oOOOOOdo....',
  '....oOOOOddo....',
  '.....oOOddo.....',
  '.....oOOddo.....',
  '......oddo......',
  '.......oo.......',
  '................',
  '................',
  '................',
  '................',
];

interface ItemSpec {
  matrix: string[];
  palette: Record<string, string>;
}

const ITEM_SPECS: Record<ItemSpriteKey, ItemSpec> = {
  // === LEVEL 1: BACKYARD FRUITS ===
  apple: {
    matrix: M_APPLE,
    palette: { o: '#42100E', r: '#D9352B', l: '#FF7D70', d: '#991C16', b: '#5C3116', g: '#3C8C30' },
  },
  orange: {
    matrix: M_ORB,
    palette: { o: '#4D2307', O: '#EE7B1C', l: '#FFC06E', d: '#B84F0B' },
  },
  banana: {
    matrix: M_BANANA,
    palette: { o: '#4E3905', y: '#EBC623', l: '#FFF59C', d: '#BA910F', b: '#5C3B16' },
  },
  pear: {
    matrix: M_PEAR,
    palette: { o: '#223B0A', G: '#7BC42B', l: '#C7FA78', d: '#4D8715', b: '#5C3116', g: '#3A7D2C' },
  },
  blueberry: {
    matrix: M_BERRY,
    palette: { o: '#121E4F', B: '#3B64DB', l: '#8BB3FF', d: '#20388C' },
  },
  grape: {
    matrix: M_CLUSTER,
    palette: { o: '#2B0D45', p: '#8E3FD1', L: '#D49EFF', d: '#591F8C', t: '#A65CE3', b: '#5C3116', g: '#428F34' },
  },
  watermelon: {
    matrix: M_SLICE,
    palette: { o: '#1A3818', r: '#E34272', l: '#FF8FB0', s: '#3B1822', w: '#E6F2D9', g: '#43993D', d: '#245E20' },
  },
  chestnut: {
    matrix: M_ACORN,
    palette: { o: '#331A09', b: '#4A2810', B: '#6E3E1A', M: '#5C3316', c: '#784824', O: '#A85F2A', l: '#DB9256', d: '#6E3614' },
  },

  // === LEVEL 2: SUNSET COVE (BEACH) ===
  starfish: {
    matrix: M_STAR,
    palette: { o: '#4F1810', O: '#F06343', l: '#FFA891', d: '#B83A26' },
  },
  shell: {
    matrix: M_SHELL,
    palette: { o: '#4A1B33', O: '#E873AA', l: '#FFC2E0', d: '#A84273', G: '#D95D98' },
  },
  pineapple: {
    matrix: M_PINEAPPLE,
    palette: { o: '#4D3305', O: '#F0B323', l: '#FFE680', d: '#B57B0E', g: '#338C2E', l2: '#5FD149' },
  },
  coral: {
    matrix: M_CORAL,
    palette: { o: '#0A3B3D', O: '#24B5B8', l: '#82F2F2', d: '#147A7F' },
  },
  pearl: {
    matrix: M_ORB,
    palette: { o: '#1B2F4A', O: '#B5D4F7', l: '#FFFFFF', d: '#6389B5' },
  },
  coconut: {
    matrix: M_ACORN,
    palette: { o: '#2E1709', b: '#4A2810', B: '#73421E', M: '#693B19', c: '#8F5328', O: '#9E6133', l: '#FFF3E0', d: '#542B10' },
  },
  melon_slice: {
    matrix: M_BERRY,
    palette: { o: '#10244D', B: '#337EE0', l: '#8FC7FF', d: '#1E4C9C' },
  },
  gold_conch: {
    matrix: M_CONCH,
    palette: { o: '#4D3205', O: '#F5B822', l: '#FFF49E', d: '#B87A0B' },
  },

  // === LEVEL 3: AUTUMN WOODS ===
  pumpkin: {
    matrix: M_PUMPKIN,
    palette: { o: '#451C06', O: '#E86F1A', l: '#FFBA73', d: '#A6460C', b: '#4A2E14', g: '#407A29' },
  },
  toadstool: {
    matrix: M_TOADSTOOL,
    palette: { o: '#400E0E', O: '#D93434', l: '#FFF5EB', d: '#941E1E', w: '#F5E6D3' },
  },
  honey: {
    matrix: M_JAR,
    palette: { o: '#4A2D05', O: '#E89B17', l: '#FFE27D', d: '#AD6B0A', b: '#8C4E24', M: '#F0DEC0' },
  },
  maple: {
    matrix: M_MAPLE,
    palette: { o: '#47150A', O: '#D44E24', l: '#FFA073', d: '#9E3116', b: '#5C3116' },
  },
  blackberry: {
    matrix: M_CLUSTER,
    palette: { o: '#210F33', p: '#7138A6', L: '#C494F0', d: '#48226E', t: '#8A4FC2', b: '#4A2810', g: '#4E7D2C' },
  },
  moss_berry: {
    matrix: M_PEAR,
    palette: { o: '#1A3014', G: '#64A340', l: '#B0E882', d: '#3D6B2A', b: '#4A2810', g: '#407A29' },
  },
  plum_fig: {
    matrix: M_ACORN,
    palette: { o: '#331A09', b: '#4A2810', B: '#6E3E1A', M: '#5C3316', c: '#784824', O: '#A85F2A', l: '#DB9256', d: '#6E3614' },
  },
  gold_truffle: {
    matrix: M_EGG,
    palette: { o: '#3D2705', O: '#D9A129', l: '#FFE68A', d: '#8C6211' },
  },

  // === LEVEL 4: CRYSTAL CAVERN ===
  ruby: {
    matrix: M_GEM,
    palette: { o: '#420B18', O: '#E02854', l: '#FF94B0', d: '#991636' },
  },
  emerald: {
    matrix: M_GEM,
    palette: { o: '#093822', O: '#24C276', l: '#94FFC9', d: '#147A4B' },
  },
  sapphire: {
    matrix: M_GEM,
    palette: { o: '#0D1E4D', O: '#316BF0', l: '#9EC0FF', d: '#1A40A8' },
  },
  amethyst: {
    matrix: M_CRYSTAL_SHARD,
    palette: { o: '#2E1147', O: '#9D44EB', l: '#E3B3FF', d: '#632699' },
  },
  topaz: {
    matrix: M_GEM,
    palette: { o: '#4A2B05', O: '#ED9F1F', l: '#FFE085', d: '#A8670C' },
  },
  diamond: {
    matrix: M_DIAMOND,
    palette: { o: '#0E3342', O: '#40CBE8', l: '#CCF9FF', d: '#1E7A99' },
  },
  rose_quartz: {
    matrix: M_INGOT,
    palette: { o: '#361B0A', O: '#A65B29', l: '#DB9256', d: '#6E3614' },
  },
  gold_nugget: {
    matrix: M_INGOT,
    palette: { o: '#4D3205', O: '#F7C223', l: '#FFF59E', d: '#B57B0B' },
  },

  // === LEVEL 5: MAGMA NETHER ===
  blaze_orb: {
    matrix: M_ORB,
    palette: { o: '#4A1A05', O: '#FF7D1A', l: '#FFE273', d: '#B8470A' },
  },
  nether_wart: {
    matrix: M_CLUSTER,
    palette: { o: '#3B0810', p: '#C4233C', L: '#FF8296', d: '#821426', t: '#E03B54', b: '#59161D', g: '#9E1A2F' },
  },
  soul_gem: {
    matrix: M_CRYSTAL_SHARD,
    palette: { o: '#0A2E33', O: '#24BFC9', l: '#9EFBFF', d: '#146E78' },
  },
  lava_pepper: {
    matrix: M_PEPPER,
    palette: { o: '#470F07', O: '#EB4A1C', l: '#FFA37D', d: '#AD280E', b: '#3B180A', g: '#408A29' },
  },
  obsidian_shard: {
    matrix: M_CRYSTAL_SHARD,
    palette: { o: '#1B0D2B', O: '#7538C4', l: '#C99EFF', d: '#411F6E' },
  },
  gold_ingot: {
    matrix: M_INGOT,
    palette: { o: '#4D3205', O: '#F5BD22', l: '#FFF499', d: '#B57B0B' },
  },
  magma_core: {
    matrix: M_ACORN,
    palette: { o: '#331A09', b: '#4A2810', B: '#6E3E1A', M: '#5C3316', c: '#784824', O: '#A85F2A', l: '#DB9256', d: '#6E3614' },
  },
  dragon_egg: {
    matrix: M_EGG,
    palette: { o: '#260829', O: '#C432CC', l: '#FFA8FF', d: '#6E1473' },
  },

  // === LEVEL 6: COSMIC ARCADE ===
  star_coin: {
    matrix: M_ORB,
    palette: { o: '#4D3205', O: '#F7C623', l: '#FFF9BD', d: '#B57B0B' },
  },
  plasma_berry: {
    matrix: M_BERRY,
    palette: { o: '#470D2C', B: '#F03EA0', l: '#FFA8DC', d: '#A81E68' },
  },
  comet_crystal: {
    matrix: M_COMET,
    palette: { o: '#0A2E47', O: '#2CC2F5', l: '#BAFAFF', d: '#1472A8' },
  },
  nebula_orb: {
    matrix: M_ORB,
    palette: { o: '#220E4A', O: '#8A48F5', l: '#D8BDFF', d: '#5122A8' },
  },
  alien_pod: {
    matrix: M_ALIEN,
    palette: { o: '#163809', O: '#5DD92B', l: '#C7FFA3', d: '#338016' },
  },
  ion_core: {
    matrix: M_DIAMOND,
    palette: { o: '#0E1C4D', O: '#407BFF', l: '#B8D1FF', d: '#1D42B5' },
  },
  moon_cheese: {
    matrix: M_SHELL,
    palette: { o: '#361B0A', O: '#A65B29', l: '#E3B386', d: '#6E3614', G: '#8C4B20' },
  },
  super_star: {
    matrix: M_STAR,
    palette: { o: '#4D2B05', O: '#FFD22B', l: '#FFFFFF', d: '#BA6D0B' },
  },
};

export interface BiomeTiles {
  ground: HTMLCanvasElement[];
  wallTop: HTMLCanvasElement;
  wallBottom: HTMLCanvasElement;
  wallLeft: HTMLCanvasElement;
  wallRight: HTMLCanvasElement;
  wallCorner: HTMLCanvasElement;
}

export interface SpriteAtlas {
  items: Record<ItemSpriteKey, HTMLCanvasElement>;
  biomes: Record<BiomeId, BiomeTiles>;
  bombs: Record<BiomeId, HTMLCanvasElement>;
}

function buildItemCanvas(id: ItemSpriteKey): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen();
  const spec = ITEM_SPECS[id];
  drawMatrix(ctx, spec.matrix, spec.palette);
  return canvas;
}

function buildBiomeGroundTile(biome: BiomeId, alt: boolean, decor: number): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen();

  if (biome === 'backyard') {
    const base = alt ? '#5CA336' : '#65B03B';
    const shade = alt ? '#52942F' : '#5AA134';
    const hi = alt ? '#71BA45' : '#7BC74C';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = shade;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect((i * 7 + (alt ? 3 : 1)) % 14, (i * 5 + (alt ? 2 : 6)) % 14, 2, 1);
    }
    ctx.fillStyle = hi;
    for (let i = 0; i < 4; i++) {
      ctx.fillRect((i * 5 + (alt ? 6 : 2)) % 14, (i * 11 + (alt ? 4 : 1)) % 14, 1, 1);
    }
    if (decor === 1) {
      ctx.fillStyle = '#468227';
      ctx.fillRect(3, 10, 1, 2);
      ctx.fillRect(5, 9, 1, 3);
      ctx.fillStyle = hi;
      ctx.fillRect(4, 9, 1, 1);
    } else if (decor === 2) {
      ctx.fillStyle = '#478228';
      ctx.fillRect(9, 4, 1, 1);
      ctx.fillRect(11, 4, 1, 1);
      ctx.fillRect(10, 5, 1, 1);
    } else if (decor === 3) {
      ctx.fillStyle = '#F2F0DC';
      ctx.fillRect(4, 4, 1, 1);
      ctx.fillRect(2, 4, 1, 1);
      ctx.fillRect(3, 3, 1, 1);
      ctx.fillRect(3, 5, 1, 1);
      ctx.fillStyle = '#E6BD37';
      ctx.fillRect(3, 4, 1, 1);
    } else if (decor === 4) {
      ctx.fillStyle = '#4E8231';
      ctx.fillRect(11, 11, 2, 1);
      ctx.fillStyle = '#80946E';
      ctx.fillRect(11, 10, 2, 1);
    } else if (decor === 5) {
      ctx.fillStyle = '#EED458';
      ctx.fillRect(10, 4, 2, 1);
      ctx.fillRect(11, 3, 1, 1);
    }
  } else if (biome === 'beach') {
    const base = alt ? '#DFC077' : '#E8CA82';
    const shade = alt ? '#CCA95F' : '#D4B368';
    const hi = '#F5DF9F';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = shade;
    ctx.fillRect(alt ? 2 : 6, 5, 4, 1);
    ctx.fillRect(alt ? 9 : 1, 11, 4, 1);
    ctx.fillStyle = hi;
    ctx.fillRect(alt ? 3 : 7, 4, 2, 1);
    if (decor === 1) {
      // tiny pebble
      ctx.fillStyle = '#B89E68';
      ctx.fillRect(10, 10, 2, 1);
      ctx.fillStyle = '#E8DCC0';
      ctx.fillRect(10, 9, 1, 1);
    } else if (decor === 2) {
      // wave ripple mark
      ctx.fillStyle = '#C9A860';
      ctx.fillRect(3, 6, 5, 1);
      ctx.fillRect(5, 7, 3, 1);
    } else if (decor === 3) {
      // mini shell fleck
      ctx.fillStyle = '#F7EAE4';
      ctx.fillRect(4, 3, 2, 1);
      ctx.fillStyle = '#E8A7A7';
      ctx.fillRect(4, 4, 1, 1);
    } else if (decor === 4) {
      ctx.fillStyle = '#A88C54';
      ctx.fillRect(12, 5, 1, 1);
      ctx.fillRect(11, 6, 1, 1);
    }
  } else if (biome === 'autumn') {
    const base = alt ? '#6D5E2A' : '#7A6A30';
    const shade = alt ? '#5E5022' : '#695B27';
    const hi = '#917F3B';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = shade;
    ctx.fillRect(alt ? 1 : 5, 4, 3, 1);
    ctx.fillRect(alt ? 8 : 2, 12, 3, 1);
    ctx.fillStyle = hi;
    ctx.fillRect(alt ? 11 : 4, 7, 2, 1);
    if (decor === 1) {
      // fallen orange leaf
      ctx.fillStyle = '#C95B20';
      ctx.fillRect(3, 9, 2, 1);
      ctx.fillStyle = '#EB8736';
      ctx.fillRect(4, 8, 1, 1);
    } else if (decor === 2) {
      // fallen gold leaf
      ctx.fillStyle = '#B87A14';
      ctx.fillRect(10, 4, 2, 1);
      ctx.fillStyle = '#F0BE38';
      ctx.fillRect(11, 3, 1, 1);
    } else if (decor === 3) {
      // tiny crimson leaf
      ctx.fillStyle = '#9E2B25';
      ctx.fillRect(6, 11, 2, 1);
      ctx.fillStyle = '#D94B38';
      ctx.fillRect(6, 10, 1, 1);
    } else if (decor === 4) {
      // mossy tuft
      ctx.fillStyle = '#4A6E2A';
      ctx.fillRect(11, 12, 2, 1);
      ctx.fillRect(12, 11, 1, 1);
    }
  } else if (biome === 'cavern') {
    const base = alt ? '#2D3445' : '#353E52';
    const shade = alt ? '#232938' : '#293040';
    const hi = '#444F69';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    // Subtle carved stone mortar speckles
    ctx.fillStyle = shade;
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillRect(alt ? 4 : 8, 5, 2, 1);
    ctx.fillStyle = hi;
    ctx.fillRect(1, 1, 2, 1);
    ctx.fillRect(alt ? 10 : 3, 11, 2, 1);
    if (decor === 1) {
      // glowing moss crystal speck
      ctx.fillStyle = '#2F8EA8';
      ctx.fillRect(4, 10, 2, 1);
      ctx.fillStyle = '#7CE8FF';
      ctx.fillRect(4, 10, 1, 1);
    } else if (decor === 2) {
      // small stone crack
      ctx.fillStyle = '#1D2230';
      ctx.fillRect(9, 4, 2, 1);
      ctx.fillRect(11, 5, 1, 2);
    } else if (decor === 3) {
      // tiny purple shard speck
      ctx.fillStyle = '#8F4AD6';
      ctx.fillRect(11, 11, 1, 2);
      ctx.fillStyle = '#D5A3FF';
      ctx.fillRect(11, 11, 1, 1);
    }
  } else if (biome === 'nether') {
    const base = alt ? '#3D1C1C' : '#4A2222';
    const shade = alt ? '#2B1212' : '#361717';
    const hi = '#612E2E';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(alt ? 7 : 3, 0, 1, 7);
    ctx.fillRect(alt ? 2 : 11, 8, 1, 7);
    ctx.fillStyle = hi;
    ctx.fillRect(2, 2, 2, 1);
    if (decor === 1) {
      // tiny glowing lava crack
      ctx.fillStyle = '#C94012';
      ctx.fillRect(4, 10, 3, 1);
      ctx.fillStyle = '#FF9C38';
      ctx.fillRect(5, 10, 1, 1);
    } else if (decor === 2) {
      // ember fleck
      ctx.fillStyle = '#FF7326';
      ctx.fillRect(11, 4, 1, 1);
      ctx.fillStyle = '#FFD059';
      ctx.fillRect(11, 3, 1, 1);
    } else if (decor === 3) {
      // soul speck
      ctx.fillStyle = '#24BFC9';
      ctx.fillRect(9, 12, 1, 1);
    }
  } else {
    // cosmic arcade
    const base = alt ? '#141A33' : '#1A2242';
    const grid = '#252F59';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = grid;
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    if (decor === 1) {
      ctx.fillStyle = '#B8CEFF';
      ctx.fillRect(4, 5, 1, 1);
    } else if (decor === 2) {
      ctx.fillStyle = '#FFE37A';
      ctx.fillRect(11, 9, 1, 1);
    } else if (decor === 3) {
      ctx.fillStyle = '#C69EFF';
      ctx.fillRect(6, 12, 1, 1);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(6, 12, 1, 1);
    } else if (decor === 4) {
      ctx.fillStyle = '#53D4F5';
      ctx.fillRect(10, 4, 1, 1);
    }
  }

  return canvas;
}

function buildFenceHorizontal(biome: BiomeId, bottom: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen();

  if (biome === 'backyard') {
    ctx.fillStyle = '#365E22';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#33611F';
    ctx.fillRect(0, bottom ? 0 : 14, 16, 2);
    ctx.fillStyle = '#573318';
    ctx.fillRect(0, 5, 16, 6);
    ctx.fillStyle = '#8A572E';
    ctx.fillRect(0, 6, 16, 3);
    ctx.fillStyle = '#A87141';
    ctx.fillRect(0, 6, 16, 1);
    for (let i = 0; i < 4; i++) {
      const px = i * 4;
      ctx.fillStyle = '#42250F';
      ctx.fillRect(px, 2, 3, 12);
      ctx.fillStyle = '#9C6635';
      ctx.fillRect(px + 1, 2, 2, 11);
      ctx.fillStyle = '#BA834E';
      ctx.fillRect(px + 1, 2, 1, 10);
      ctx.fillStyle = '#D49E66';
      ctx.fillRect(px + 1, bottom ? 12 : 2, 1, 1);
      ctx.fillStyle = '#362111';
      ctx.fillRect(px + 1, 7, 1, 1);
    }
  } else if (biome === 'beach') {
    // Turquoise ocean tide peeking outside driftwood pier planks
    ctx.fillStyle = '#1888A6';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#54CBE0';
    ctx.fillRect(0, bottom ? 13 : 2, 16, 2);
    ctx.fillStyle = '#E8FAFF';
    ctx.fillRect(2, bottom ? 12 : 3, 5, 1);
    ctx.fillRect(10, bottom ? 12 : 3, 4, 1);
    // Driftwood pier beams
    ctx.fillStyle = '#4A311D';
    ctx.fillRect(0, bottom ? 1 : 5, 16, 10);
    ctx.fillStyle = '#9E7449';
    ctx.fillRect(0, bottom ? 2 : 6, 16, 8);
    ctx.fillStyle = '#C49A6C';
    ctx.fillRect(0, bottom ? 2 : 6, 16, 2);
    for (let x = 0; x < 16; x += 4) {
      ctx.fillStyle = '#5E3E24';
      ctx.fillRect(x, bottom ? 2 : 6, 1, 8);
    }
  } else if (biome === 'autumn') {
    // Stacked cedar timber logs
    ctx.fillStyle = '#331A0C';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5C3116';
    ctx.fillRect(0, 2, 16, 12);
    ctx.fillStyle = '#8C4E24';
    ctx.fillRect(0, 3, 16, 4);
    ctx.fillRect(0, 9, 16, 4);
    ctx.fillStyle = '#B86E37';
    ctx.fillRect(0, 3, 16, 1);
    ctx.fillRect(0, 9, 16, 1);
    // autumn moss accent
    ctx.fillStyle = '#52782E';
    ctx.fillRect(3, bottom ? 1 : 13, 4, 2);
    ctx.fillStyle = '#D96426';
    ctx.fillRect(11, 6, 2, 1);
  } else if (biome === 'cavern') {
    // Chiseled slate cavern wall
    ctx.fillStyle = '#111521';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2B3347';
    ctx.fillRect(0, 1, 16, 14);
    ctx.fillStyle = '#475270';
    ctx.fillRect(1, 2, 6, 5);
    ctx.fillRect(9, 2, 6, 5);
    ctx.fillRect(4, 9, 7, 5);
    ctx.fillStyle = '#606E94';
    ctx.fillRect(1, 2, 6, 1);
    ctx.fillRect(9, 2, 6, 1);
    // Glowing cyan ore vein
    ctx.fillStyle = '#40CBE8';
    ctx.fillRect(11, 10, 2, 2);
    ctx.fillStyle = '#B8F7FF';
    ctx.fillRect(11, 10, 1, 1);
  } else if (biome === 'nether') {
    // Dark nether fortress brick with glowing lava seam
    ctx.fillStyle = '#1F080A';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5E1E22';
    ctx.fillRect(0, 1, 7, 6);
    ctx.fillRect(8, 1, 8, 6);
    ctx.fillRect(0, 9, 11, 6);
    ctx.fillRect(12, 9, 4, 6);
    ctx.fillStyle = '#8A2D2E';
    ctx.fillRect(0, 1, 7, 1);
    ctx.fillRect(8, 1, 8, 1);
    // Glowing magma trench line
    ctx.fillStyle = '#FF5E1A';
    ctx.fillRect(0, bottom ? 14 : 1, 16, 1);
    ctx.fillStyle = '#FFC247';
    ctx.fillRect(3, bottom ? 14 : 1, 3, 1);
    ctx.fillRect(11, bottom ? 14 : 1, 2, 1);
  } else {
    // Cosmic arcade glowing neon rail
    ctx.fillStyle = '#0D1229';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2A346B';
    ctx.fillRect(0, 3, 16, 10);
    ctx.fillStyle = '#5C6CE0';
    ctx.fillRect(0, bottom ? 3 : 11, 16, 2);
    ctx.fillStyle = '#9E7BFF';
    ctx.fillRect(0, 7, 16, 2);
    ctx.fillStyle = '#E6D6FF';
    ctx.fillRect(2, 7, 3, 1);
    ctx.fillRect(10, 7, 3, 1);
  }

  return canvas;
}

function buildFenceVertical(biome: BiomeId, right: boolean): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen();

  if (biome === 'backyard') {
    ctx.fillStyle = '#365E22';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#33611F';
    ctx.fillRect(right ? 0 : 14, 0, 2, 16);
    const railX = right ? 4 : 5;
    ctx.fillStyle = '#2B1709';
    ctx.fillRect(railX - 1, 0, 9, 16);
    ctx.fillStyle = '#7A4C25';
    ctx.fillRect(railX, 0, 7, 16);
    ctx.fillStyle = '#A66F3F';
    ctx.fillRect(railX + 1, 0, 3, 16);
    ctx.fillStyle = '#C78F59';
    ctx.fillRect(railX + 1, 0, 1, 16);
    for (let y = 3; y < 16; y += 4) {
      ctx.fillStyle = '#472812';
      ctx.fillRect(railX, y, 7, 1);
    }
  } else if (biome === 'beach') {
    ctx.fillStyle = '#1888A6';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#54CBE0';
    ctx.fillRect(right ? 13 : 1, 0, 2, 16);
    const rx = right ? 1 : 5;
    ctx.fillStyle = '#4A311D';
    ctx.fillRect(rx, 0, 10, 16);
    ctx.fillStyle = '#9E7449';
    ctx.fillRect(rx + 1, 0, 8, 16);
    ctx.fillStyle = '#C49A6C';
    ctx.fillRect(rx + 1, 0, 2, 16);
    for (let y = 0; y < 16; y += 4) {
      ctx.fillStyle = '#5E3E24';
      ctx.fillRect(rx + 1, y, 8, 1);
    }
  } else if (biome === 'autumn') {
    ctx.fillStyle = '#331A0C';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5C3116';
    ctx.fillRect(2, 0, 12, 16);
    ctx.fillStyle = '#8C4E24';
    ctx.fillRect(3, 0, 4, 16);
    ctx.fillRect(9, 0, 4, 16);
    ctx.fillStyle = '#B86E37';
    ctx.fillRect(3, 0, 1, 16);
    ctx.fillRect(9, 0, 1, 16);
    ctx.fillStyle = '#D96426';
    ctx.fillRect(6, 5, 1, 2);
  } else if (biome === 'cavern') {
    ctx.fillStyle = '#111521';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2B3347';
    ctx.fillRect(1, 0, 14, 16);
    ctx.fillStyle = '#475270';
    ctx.fillRect(2, 1, 12, 6);
    ctx.fillRect(2, 9, 12, 6);
    ctx.fillStyle = '#606E94';
    ctx.fillRect(2, 1, 2, 6);
    ctx.fillStyle = '#40CBE8';
    ctx.fillRect(right ? 4 : 10, 4, 2, 2);
  } else if (biome === 'nether') {
    ctx.fillStyle = '#1F080A';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5E1E22';
    ctx.fillRect(1, 0, 14, 7);
    ctx.fillRect(1, 8, 14, 7);
    ctx.fillStyle = '#8A2D2E';
    ctx.fillRect(1, 0, 2, 7);
    ctx.fillStyle = '#FF5E1A';
    ctx.fillRect(right ? 14 : 1, 0, 1, 16);
    ctx.fillStyle = '#FFC247';
    ctx.fillRect(right ? 14 : 1, 4, 1, 3);
  } else {
    ctx.fillStyle = '#0D1229';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2A346B';
    ctx.fillRect(3, 0, 10, 16);
    ctx.fillStyle = '#5C6CE0';
    ctx.fillRect(right ? 3 : 11, 0, 2, 16);
    ctx.fillStyle = '#9E7BFF';
    ctx.fillRect(7, 0, 2, 16);
    ctx.fillStyle = '#E6D6FF';
    ctx.fillRect(7, 3, 1, 3);
    ctx.fillRect(7, 10, 1, 3);
  }

  return canvas;
}

function buildFenceCorner(biome: BiomeId): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen();
  const configs: Record<BiomeId, [string, string, string, string]> = {
    backyard: ['#261408', '#6E421F', '#9C6434', '#C48A54'],
    beach: ['#422A16', '#825B36', '#B38559', '#D9AE82'],
    autumn: ['#291308', '#5C3116', '#8C4E24', '#BA733A'],
    cavern: ['#0F131F', '#323B52', '#526182', '#7CE8FF'],
    nether: ['#1C0708', '#4A181B', '#7D292C', '#FF7824'],
    cosmic: ['#0D1229', '#2A346B', '#6874E0', '#FFE36E'],
  };
  const [dark, mid, hi, glint] = configs[biome];

  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = mid;
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = hi;
  ctx.fillRect(3, 3, 10, 10);
  ctx.fillStyle = glint;
  ctx.fillRect(4, 4, 4, 2);
  ctx.fillRect(4, 4, 2, 4);
  ctx.fillStyle = dark;
  ctx.fillRect(6, 6, 4, 4);
  ctx.fillStyle = glint;
  ctx.fillRect(7, 7, 2, 2);
  return canvas;
}

export function createSpriteAtlas(): SpriteAtlas {
  const items = {} as Record<ItemSpriteKey, HTMLCanvasElement>;
  (Object.keys(ITEM_SPECS) as ItemSpriteKey[]).forEach((key) => {
    items[key] = buildItemCanvas(key);
  });

  const biomeIds: BiomeId[] = ['backyard', 'beach', 'autumn', 'cavern', 'nether', 'cosmic'];
  const biomes = {} as Record<BiomeId, BiomeTiles>;

  for (const biome of biomeIds) {
    const ground: HTMLCanvasElement[] = [];
    for (let alt = 0; alt < 2; alt++) {
      for (let decor = 0; decor < 6; decor++) {
        ground.push(buildBiomeGroundTile(biome, alt === 1, decor));
      }
    }
    biomes[biome] = {
      ground,
      wallTop: buildFenceHorizontal(biome, false),
      wallBottom: buildFenceHorizontal(biome, true),
      wallLeft: buildFenceVertical(biome, false),
      wallRight: buildFenceVertical(biome, true),
      wallCorner: buildFenceCorner(biome),
    };
  }

  const bombPalettes: Record<BiomeId, Record<string, string>> = {
    // Lv 1 Backyard (bright green grass) -> Charcoal iron + crimson danger band
    backyard: {
      o: '#14110F',
      G: '#343C42',
      l: '#63717B',
      d: '#1E2326',
      M: '#9FAAB3',
      r: '#E53935',
      f: '#8D6E63',
      s: '#FF9800',
      y: '#FFF176',
    },
    // Lv 2 Beach (golden sand) -> Deep midnight navy + neon coral danger band
    beach: {
      o: '#101424',
      G: '#243B6E',
      l: '#4E72B8',
      d: '#172548',
      M: '#B8C4D9',
      r: '#FF2E63',
      f: '#8D6E63',
      s: '#FF9800',
      y: '#FFF176',
    },
    // Lv 3 Autumn (warm orange/brown leaves) -> Dark emerald-teal + vivid crimson band
    autumn: {
      o: '#0B1A19',
      G: '#1D4D4A',
      l: '#3F857F',
      d: '#12302E',
      M: '#B0C4C2',
      r: '#FF3B30',
      f: '#A1887F',
      s: '#FFAB00',
      y: '#FFFF8D',
    },
    // Lv 4 Cavern (dark blue-gray stone) -> Fiery rust-crimson + bright gold hazard band
    cavern: {
      o: '#1F0909',
      G: '#8E2424',
      l: '#CC4B4B',
      d: '#571212',
      M: '#D7CCC8',
      r: '#FFD600',
      f: '#BCAAA4',
      s: '#FF6D00',
      y: '#FFFFFF',
    },
    // Lv 5 Nether (dark lava/red floor) -> Stark steel-white + bold blood-red danger band
    nether: {
      o: '#1A080A',
      G: '#CFD8DC',
      l: '#FFFFFF',
      d: '#809199',
      M: '#ECEFF1',
      r: '#D50000',
      f: '#FF8A65',
      s: '#FFD600',
      y: '#FFFFFF',
    },
    // Lv 6 Cosmic (deep indigo/purple space) -> High-vis hazard yellow + crisp red band
    cosmic: {
      o: '#1A1208',
      G: '#F9A825',
      l: '#FFE066',
      d: '#C17900',
      M: '#CFD8DC',
      r: '#FF1744',
      f: '#A1887F',
      s: '#00E5FF',
      y: '#FFFFFF',
    },
  };

  const bombs = {} as Record<BiomeId, HTMLCanvasElement>;
  for (const biome of biomeIds) {
    const bc = createOffscreen();
    drawMatrix(bc.ctx, M_BOMB, bombPalettes[biome]);
    bombs[biome] = bc.canvas;
  }

  return { items, biomes, bombs };
}

export function getItemDataUrl(atlas: SpriteAtlas, id: ItemSpriteKey): string {
  return atlas.items[id].toDataURL('image/png');
}

export function getBombDataUrl(atlas: SpriteAtlas, biome: BiomeId): string {
  return atlas.bombs[biome].toDataURL('image/png');
}
