import { RetroAudio } from './audio';
import { createSpriteAtlas, getBombDataUrl, getItemDataUrl, SpriteAtlas } from './sprites';
import {
  ActiveFruit,
  BiomeId,
  CollectibleDef,
  DIFFICULTY_CONFIGS,
  Difficulty,
  Direction,
  GameState,
  getLevelDef,
  getScoreThresholdForLevel,
  GRID_COLS,
  GRID_ROWS,
  HudSnapshot,
  ItemSpriteKey,
  LEVEL_DEFS,
  LevelDef,
  LevelUpBanner,
  Point,
  SNAKE_BROWN_PALETTE,
  SnakePalette,
  SnakeSegment,
  TILE_PX,
  WallMode,
} from './types';

const HIGH_SCORE_KEY = 'backyard_snake_high_score_v1';
const DIFFICULTY_KEY = 'backyard_snake_difficulty_v1';
const WALL_MODE_KEY = 'backyard_snake_wall_mode_v1';
const UNLOCKED_LEVEL_KEY = 'backyard_snake_max_level_v1';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ColorWave {
  palette: SnakePalette;
  index: number;
  timer: number;
}

interface ActiveBomb {
  id: number;
  x: number;
  y: number;
  ttl: number;
  spawnTime: number;
}

interface AmbientMote {
  x: number;
  y: number;
  phase: number;
  speedX: number;
  speedY: number;
}

type CrowdMood = 'IDLE' | 'CHEER_SMALL' | 'CLAP' | 'BOO';

type HairStyle = 'SHORT' | 'LONG' | 'BOB' | 'PONYTAIL' | 'HIJAB';

interface Spectator {
  x: number;
  y: number;
  side: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT';
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  hatColor: string | null;
  accessoryColor: string | null;
  phase: number;
}

const SKIN_TONES = ['#F5CFA0', '#E8B884', '#C9905B', '#9E683B', '#734726'];
const HAIR_COLORS = ['#2E1C0E', '#5E3818', '#B87A28', '#8A331C', '#1F1B1A', '#C4AE8B'];
const FEMALE_STYLES: HairStyle[] = ['LONG', 'BOB', 'PONYTAIL', 'HIJAB'];
const BOW_COLORS = ['#FF6FA5', '#FFD94D', '#7CE8FF', '#FF8F5A', '#C39BFF', '#F2EDE4'];
const SHIRT_COLORS = [
  '#D9413B',
  '#3B78D9',
  '#4AA842',
  '#E8A827',
  '#8E44CC',
  '#E86B9B',
  '#2FA8A8',
  '#E36E29',
];
const HAT_COLORS = ['#E84A3C', '#2E72D9', '#E6B827', '#3E9E47', '#F2EDE4'];

const DIR_VECTORS: Record<Direction, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

const OPPOSITE: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

export class SnakeGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private audio: RetroAudio;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  // Outer ring (0..GRID+3) = audience spectators, inner ring (1..GRID+2) = walls, inner (2..GRID+1) = playfield
  private readonly playOffset = 2; // tiles
  private readonly logicalW = (GRID_COLS + 4) * TILE_PX;
  private readonly logicalH = (GRID_ROWS + 4) * TILE_PX;

  private tileMap: number[][] = [];
  private bgCanvas: HTMLCanvasElement;
  private bgDirty = true;

  private state: GameState = 'TITLE_MENU';
  private difficulty: Difficulty = 'CLASSIC';
  private wallMode: WallMode = 'FENCE';

  private currentLevel = 1;
  private selectedStartLevel = 1;
  private maxUnlockedLevel = 1;
  private levelDef: LevelDef = getLevelDef(1);
  private levelUpBanner: LevelUpBanner | null = null;
  private levelUpTimer = 0;
  private biomeFlashTimer = 0;

  private snake: SnakeSegment[] = [];
  private direction: Direction = 'RIGHT';
  private inputQueue: Direction[] = [];
  private growPending = 0;

  // Kept minimal so game stays crisp like the original version
  private wallGraceActive = false;
  private wallGraceTimer = 0;

  private fruits: ActiveFruit[] = [];
  private nextFruitUid = 1;
  private bombs: ActiveBomb[] = [];
  private nextBombUid = 1;
  private bombCooldown = 3.0;
  private bombFlashTimer = 0;
  private bombIconCache: Partial<Record<BiomeId, string>> = {};
  private itemCounts: Partial<Record<ItemSpriteKey, number>> = {};

  private activePalette: SnakePalette = SNAKE_BROWN_PALETTE;
  private activeItemId: ItemSpriteKey | null = null;
  private colorWaves: ColorWave[] = [];

  private score = 0;
  private highScore = 0;
  private isNewHighScore = false;
  private fruitsEaten = 0;
  private gameOverReason: 'WALL' | 'SELF' | null = null;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private stepAccum = 0;
  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private chompTimer = 0;
  private biteFlashTimer = 0;
  private tongueTimer = 0;
  private bonusCooldown = 9;
  private demoRespawnTimer = 0;
  private demoSpeakCooldown = 0;
  private tourElapsed = 0;
  private readonly tourWorldDuration = 4.2; // seconds per world (~25.2s full 6-world reel!)
  private tourWorldIndex = 1;
  private demoBombStaged = false;
  private demoBombDone = false;

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private motes: AmbientMote[] = [];
  private spectators: Spectator[] = [];
  private crowdMood: CrowdMood = 'IDLE';
  private crowdTimer = 0;

  private touchStart: Point | null = null;

  private iconCache: Partial<Record<ItemSpriteKey, string>> = {};
  private lastHudJson = '';

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.canvas.width = this.logicalW;
    this.canvas.height = this.logicalH;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;

    this.onHudUpdate = onHudUpdate;
    this.atlas = createSpriteAtlas();
    this.audio = new RetroAudio();

    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = this.logicalW;
    this.bgCanvas.height = this.logicalH;

    // Load persisted stats & unlocks
    try {
      const savedScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || '0');
      if (Number.isFinite(savedScore) && savedScore > 0) this.highScore = savedScore;
      const savedDiff = localStorage.getItem(DIFFICULTY_KEY) as Difficulty | null;
      if (savedDiff && savedDiff in DIFFICULTY_CONFIGS) this.difficulty = savedDiff;
      const savedWall = localStorage.getItem(WALL_MODE_KEY) as WallMode | null;
      if (savedWall === 'FENCE' || savedWall === 'WRAP') this.wallMode = savedWall;
      const savedLevel = Number(localStorage.getItem(UNLOCKED_LEVEL_KEY) || '1');
      if (Number.isFinite(savedLevel) && savedLevel >= 1) {
        this.maxUnlockedLevel = savedLevel;
      }
    } catch {
      // Ignore storage errors
    }

    // Ensure high score unlocks matching levels for returning players
    while (this.highScore >= getScoreThresholdForLevel(this.maxUnlockedLevel + 1)) {
      this.maxUnlockedLevel++;
    }

    for (let i = 0; i < 96; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        color: '#fff',
        life: 0,
        maxLife: 1,
        gravity: 0,
      });
    }
    for (let i = 0; i < 16; i++) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        text: '',
        color: '#fff',
        life: 0,
        maxLife: 1,
      });
    }
    for (let i = 0; i < 16; i++) {
      this.motes.push({
        x: Math.random() * this.logicalW,
        y: Math.random() * this.logicalH,
        phase: Math.random() * Math.PI * 2,
        speedX: 2.5 + Math.random() * 5,
        speedY: -2 + Math.random() * 4,
      });
    }

    this.generateSpectators();
    this.generateTileMap();
    this.setupDemoScene();
    this.bindEvents();
    this.emitHud(true);
    this.startLoop();
  }

  public getItemIconUrl(id: ItemSpriteKey): string {
    if (!this.iconCache[id]) {
      this.iconCache[id] = getItemDataUrl(this.atlas, id);
    }
    return this.iconCache[id]!;
  }

  public getBombIconUrl(biome: BiomeId): string {
    if (!this.bombIconCache[biome]) {
      this.bombIconCache[biome] = getBombDataUrl(this.atlas, biome);
    }
    return this.bombIconCache[biome]!;
  }

  private generateTileMap(): void {
    this.tileMap = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      const row: number[] = [];
      for (let x = 0; x < GRID_COLS; x++) {
        const alt = (x + y) % 2;
        const r = Math.random();
        let decor = 0;
        if (r < 0.08) decor = 1;
        else if (r < 0.12) decor = 2;
        else if (r < 0.145) decor = 3;
        else if (r < 0.165) decor = 4;
        else if (r < 0.18) decor = 5;
        row.push(alt * 6 + decor);
      }
      this.tileMap.push(row);
    }
    this.bgDirty = true;
  }

  private generateSpectators(): void {
    const list: Spectator[] = [];
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const makePerson = (x: number, y: number, side: Spectator['side']): Spectator => {
      const isFemale = Math.random() < 0.5;
      const hairStyle: HairStyle = isFemale ? pick(FEMALE_STYLES) : 'SHORT';
      const hatColor = !isFemale && Math.random() < 0.35 ? pick(HAT_COLORS) : null;
      const accessoryColor =
        hairStyle === 'HIJAB'
          ? pick(BOW_COLORS)
          : isFemale && Math.random() < 0.65
            ? pick(BOW_COLORS)
            : null;
      return {
        x,
        y,
        side,
        skin: pick(SKIN_TONES),
        hair: pick(HAIR_COLORS),
        hairStyle,
        shirt: pick(SHIRT_COLORS),
        hatColor,
        accessoryColor,
        phase: Math.random() * Math.PI * 2,
      };
    };

    // Top row standing outside north wall
    for (let x = 2; x < GRID_COLS + 2; x++) {
      list.push(makePerson(x * TILE_PX + 8, 9, 'TOP'));
    }
    // Bottom row standing outside south wall
    for (let x = 2; x < GRID_COLS + 2; x++) {
      list.push(makePerson(x * TILE_PX + 8, (GRID_ROWS + 3) * TILE_PX + 9, 'BOTTOM'));
    }
    // Left side outside west wall
    for (let y = 2; y < GRID_ROWS + 2; y++) {
      list.push(makePerson(8, y * TILE_PX + 9, 'LEFT'));
    }
    // Right side outside east wall
    for (let y = 2; y < GRID_ROWS + 2; y++) {
      list.push(makePerson((GRID_COLS + 3) * TILE_PX + 8, y * TILE_PX + 9, 'RIGHT'));
    }
    // Corner cheerleaders
    list.push(makePerson(TILE_PX + 8, 9, 'TOP'));
    list.push(makePerson((GRID_COLS + 2) * TILE_PX + 8, 9, 'TOP'));
    list.push(makePerson(TILE_PX + 8, (GRID_ROWS + 3) * TILE_PX + 9, 'BOTTOM'));
    list.push(makePerson((GRID_COLS + 2) * TILE_PX + 8, (GRID_ROWS + 3) * TILE_PX + 9, 'BOTTOM'));

    this.spectators = list;
  }

  private rebuildBackgroundCache(): void {
    const bctx = this.bgCanvas.getContext('2d')!;
    bctx.imageSmoothingEnabled = false;
    const bt = this.atlas.biomes[this.levelDef.biome];
    const po = this.playOffset * TILE_PX;

    // 0. Outer spectator bleacher / lawn apron filling the entire canvas
    bctx.fillStyle = this.levelDef.backdropBg;
    bctx.fillRect(0, 0, this.logicalW, this.logicalH);
    bctx.fillStyle = this.levelDef.backdropStripe;
    for (let x = 0; x < this.logicalW; x += 16) {
      bctx.fillRect(x, 0, 8, this.logicalH);
    }
    // Subtle bleacher bench strip beneath top/bottom spectators
    bctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    bctx.fillRect(0, 12, this.logicalW, 4);
    bctx.fillRect(0, (GRID_ROWS + 3) * TILE_PX + 12, this.logicalW, 4);
    bctx.fillRect(12, 0, 4, this.logicalH);
    bctx.fillRect((GRID_COLS + 3) * TILE_PX, 0, 4, this.logicalH);

    // 1. Ground grid inside the walls (offset by 2 tiles)
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const variant = this.tileMap[y][x];
        bctx.drawImage(bt.ground[variant], (x + this.playOffset) * TILE_PX, (y + this.playOffset) * TILE_PX);
      }
    }

    // Subtle atmospheric lighting overlay tuned per biome
    const grad = bctx.createLinearGradient(po, po, po + GRID_COLS * TILE_PX, po + GRID_ROWS * TILE_PX);
    if (this.levelDef.biome === 'backyard' || this.levelDef.biome === 'beach') {
      grad.addColorStop(0, 'rgba(255, 248, 196, 0.10)');
      grad.addColorStop(0.55, 'rgba(255, 248, 196, 0.0)');
      grad.addColorStop(1, 'rgba(20, 48, 16, 0.14)');
    } else if (this.levelDef.biome === 'nether') {
      grad.addColorStop(0, 'rgba(255, 110, 40, 0.09)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.0)');
      grad.addColorStop(1, 'rgba(25, 4, 4, 0.22)');
    } else if (this.levelDef.biome === 'cavern' || this.levelDef.biome === 'cosmic') {
      grad.addColorStop(0, 'rgba(130, 175, 255, 0.08)');
      grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.0)');
      grad.addColorStop(1, 'rgba(8, 10, 26, 0.24)');
    } else {
      grad.addColorStop(0, 'rgba(255, 200, 120, 0.09)');
      grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.0)');
      grad.addColorStop(1, 'rgba(30, 14, 6, 0.18)');
    }
    bctx.fillStyle = grad;
    bctx.fillRect(po, po, GRID_COLS * TILE_PX, GRID_ROWS * TILE_PX);

    // 2. Biome walls / borders at tile ring 1 & GRID+2
    for (let x = 0; x < GRID_COLS; x++) {
      const gx = (x + this.playOffset) * TILE_PX;
      const isGate =
        this.wallMode === 'WRAP' &&
        (x === Math.floor(GRID_COLS / 2) - 1 || x === Math.floor(GRID_COLS / 2));
      if (isGate) {
        this.drawGateGap(bctx, gx, TILE_PX, 'TOP');
        this.drawGateGap(bctx, gx, (GRID_ROWS + this.playOffset) * TILE_PX, 'BOTTOM');
      } else {
        bctx.drawImage(bt.wallTop, gx, TILE_PX);
        bctx.drawImage(bt.wallBottom, gx, (GRID_ROWS + this.playOffset) * TILE_PX);
      }
    }
    for (let y = 0; y < GRID_ROWS; y++) {
      const gy = (y + this.playOffset) * TILE_PX;
      const isGate =
        this.wallMode === 'WRAP' &&
        (y === Math.floor(GRID_ROWS / 2) - 1 || y === Math.floor(GRID_ROWS / 2));
      if (isGate) {
        this.drawGateGap(bctx, TILE_PX, gy, 'LEFT');
        this.drawGateGap(bctx, (GRID_COLS + this.playOffset) * TILE_PX, gy, 'RIGHT');
      } else {
        bctx.drawImage(bt.wallLeft, TILE_PX, gy);
        bctx.drawImage(bt.wallRight, (GRID_COLS + this.playOffset) * TILE_PX, gy);
      }
    }

    bctx.drawImage(bt.wallCorner, TILE_PX, TILE_PX);
    bctx.drawImage(bt.wallCorner, (GRID_COLS + this.playOffset) * TILE_PX, TILE_PX);
    bctx.drawImage(bt.wallCorner, TILE_PX, (GRID_ROWS + this.playOffset) * TILE_PX);
    bctx.drawImage(bt.wallCorner, (GRID_COLS + this.playOffset) * TILE_PX, (GRID_ROWS + this.playOffset) * TILE_PX);

    this.bgDirty = false;
  }

  private drawGateGap(
    bctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    side: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT',
  ): void {
    bctx.fillStyle = this.levelDef.tileDark;
    bctx.fillRect(px, py, TILE_PX, TILE_PX);
    bctx.fillStyle = this.levelDef.tileLight;
    bctx.fillRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
    bctx.fillStyle = this.levelDef.accentColor;
    if (side === 'TOP' || side === 'BOTTOM') {
      bctx.fillRect(px + 3, py + 6, 4, 3);
      bctx.fillRect(px + 9, py + 6, 4, 3);
    } else {
      bctx.fillRect(px + 6, py + 3, 3, 4);
      bctx.fillRect(px + 6, py + 9, 3, 4);
    }
  }

  private applyLevel(levelNum: number, announce = false): void {
    this.currentLevel = levelNum;
    this.levelDef = getLevelDef(levelNum);
    this.bgDirty = true;

    if (this.state !== 'DEMO_TOUR' && levelNum > this.maxUnlockedLevel) {
      this.maxUnlockedLevel = levelNum;
      try {
        localStorage.setItem(UNLOCKED_LEVEL_KEY, String(this.maxUnlockedLevel));
      } catch {
        // Ignore storage errors
      }
    }

    if (announce && (this.state === 'PLAYING' || this.state === 'DEMO_TOUR')) {
      this.biomeFlashTimer = 0.55;
      this.crowdMood = 'CLAP';
      this.crowdTimer = this.state === 'DEMO_TOUR' ? 2.1 : 3.2;
      this.levelUpBanner = {
        level: this.levelDef.level,
        name: this.levelDef.name,
        collectibleTheme: this.levelDef.collectibleTheme,
        isEndless: this.levelDef.level > LEVEL_DEFS.length,
      };
      this.levelUpTimer = this.state === 'DEMO_TOUR' ? 1.8 : 2.9;
      this.audio.playLevelUp();

      const head = this.snake[0];
      this.spawnBurst(
        (head.x + this.playOffset + 0.5) * TILE_PX,
        (head.y + this.playOffset + 0.5) * TILE_PX,
        {
          ...this.activePalette,
          particle: this.levelDef.accentColor,
          particleAlt: this.levelDef.frameHighlight,
        },
        28,
      );
      // Crowd confetti pop along top & bottom rows!
      for (let i = 0; i < 4; i++) {
        this.spawnBurst(
          (4 + i * 4.5) * TILE_PX,
          TILE_PX * 0.7,
          {
            ...this.activePalette,
            particle: i % 2 === 0 ? '#FFE066' : this.levelDef.accentColor,
            particleAlt: '#FFFFFF',
          },
          6,
        );
      }

      this.fruits = [];
      this.bombs = [];
      this.bombCooldown = 2.5 + Math.random() * 1.5;
      this.spawnPrimaryFruit();
      if (this.state === 'DEMO_TOUR') {
        this.spawnBonusFruit(true);
      }
      this.bonusCooldown = 7;
    }
  }

  private setupDemoScene(): void {
    this.applyLevel(this.selectedStartLevel, false);
    this.resetCoreEntities(this.selectedStartLevel);
    this.spawnPrimaryFruit();
    this.spawnBonusFruit(true);
    this.demoRespawnTimer = 0;
  }

  private resetCoreEntities(startLevel = 1): void {
    const startX = Math.floor(GRID_COLS / 2) - 1;
    const startY = Math.floor(GRID_ROWS / 2);
    this.currentLevel = startLevel;
    this.levelDef = getLevelDef(startLevel);
    this.levelUpBanner = null;
    this.levelUpTimer = 0;
    this.biomeFlashTimer = 0;
    this.crowdMood = 'IDLE';
    this.crowdTimer = 0;

    this.activePalette = SNAKE_BROWN_PALETTE;
    this.activeItemId = null;
    this.colorWaves = [];
    this.direction = 'RIGHT';
    this.inputQueue = [];
    this.wallGraceActive = false;
    this.wallGraceTimer = 0;
    this.growPending = 0;
    this.fruits = [];
    this.bombs = [];
    this.bombCooldown = 2.5 + Math.random() * 1.5;
    this.bombFlashTimer = 0;
    this.itemCounts = {};
    this.score = getScoreThresholdForLevel(startLevel);
    this.isNewHighScore = false;
    this.fruitsEaten = 0;
    this.gameOverReason = null;
    this.stepAccum = 0;
    this.hitstopTimer = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.chompTimer = 0;
    this.biteFlashTimer = 0;
    this.bonusCooldown = 8.5 + Math.random() * 5;
    this.bgDirty = true;

    this.snake = [
      { x: startX, y: startY, prevX: startX - 1, prevY: startY, palette: SNAKE_BROWN_PALETTE },
      { x: startX - 1, y: startY, prevX: startX - 2, prevY: startY, palette: SNAKE_BROWN_PALETTE },
      { x: startX - 2, y: startY, prevX: startX - 3, prevY: startY, palette: SNAKE_BROWN_PALETTE },
      { x: startX - 3, y: startY, prevX: startX - 4, prevY: startY, palette: SNAKE_BROWN_PALETTE },
    ];

    for (const p of this.particles) p.active = false;
    for (const f of this.floatingTexts) f.active = false;
  }

  public startGame(levelOverride?: number): void {
    const startLvl = levelOverride
      ? Math.max(1, Math.min(levelOverride, this.maxUnlockedLevel))
      : this.selectedStartLevel;
    this.selectedStartLevel = startLvl;
    this.audio.unlock();
    this.audio.playStart();
    this.generateTileMap();
    this.resetCoreEntities(startLvl);
    this.spawnPrimaryFruit();
    this.state = 'PLAYING';
    this.emitHud(true);
  }

  public previewLevel(levelNum: number): void {
    const clamped = Math.max(1, Math.min(levelNum, this.maxUnlockedLevel));
    this.selectedStartLevel = clamped;
    this.audio.unlock();
    this.audio.playUiClick();
    if (this.state === 'TITLE_MENU') {
      this.generateTileMap();
      this.applyLevel(clamped, false);
      this.fruits = [];
      this.spawnPrimaryFruit();
      this.spawnBonusFruit(true);
    }
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.audio.playPause();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.state !== 'PAUSED') return;
    this.audio.unlock();
    this.audio.playUiClick();
    this.state = 'PLAYING';
    this.lastTs = performance.now();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') this.pauseGame();
    else if (this.state === 'PAUSED') this.resumeGame();
  }

  public startDemoTour(): void {
    this.audio.unlock();
    this.audio.stopSpeech();
    this.audio.playStart();
    this.state = 'DEMO_TOUR';
    this.tourElapsed = 0;
    this.tourWorldIndex = 1;
    this.demoBombStaged = false;
    this.demoBombDone = false;
    this.bombs = [];
    this.generateTileMap();
    this.resetCoreEntities(1);
    this.applyLevel(1, true);
    this.emitHud(true);
  }

  public restartDemoTour(): void {
    this.startDemoTour();
  }

  public stopDemoTour(): void {
    this.audio.stopSpeech();
    this.audio.playUiClick();
    this.state = 'TITLE_MENU';
    this.tourElapsed = 0;
    this.tourWorldIndex = 1;
    this.demoBombStaged = false;
    this.demoBombDone = false;
    this.bombs = [];
    this.setupDemoScene();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.audio.stopSpeech();
    this.audio.playUiClick();
    this.state = 'TITLE_MENU';
    this.tourElapsed = 0;
    this.tourWorldIndex = 1;
    this.demoBombStaged = false;
    this.demoBombDone = false;
    this.bombs = [];
    this.setupDemoScene();
    this.emitHud(true);
  }

  public setDifficulty(diff: Difficulty): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.difficulty = diff;
    try {
      localStorage.setItem(DIFFICULTY_KEY, diff);
    } catch {
      // Ignore storage errors
    }
    this.emitHud(true);
  }

  public setWallMode(mode: WallMode): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.wallMode = mode;
    this.bgDirty = true;
    try {
      localStorage.setItem(WALL_MODE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud(true);
  }

  /**
   * Restores crisp original 2-turn input buffer so rapid turns feel snappy and exact.
   */
  public queueDirection(dir: Direction): void {
    if (this.state !== 'PLAYING') return;
    this.audio.unlock();
    const lastPlanned =
      this.inputQueue.length > 0 ? this.inputQueue[this.inputQueue.length - 1] : this.direction;
    if (dir === lastPlanned || dir === OPPOSITE[lastPlanned]) return;
    if (this.inputQueue.length >= 2) {
      this.inputQueue[1] = dir;
    } else {
      this.inputQueue.push(dir);
    }
  }

  private getCurrentSpeed(): number {
    if (this.state === 'TITLE_MENU') return 6.2;
    if (this.state === 'DEMO_TOUR') return 9.6;
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    return Math.min(
      cfg.maxSpeed + this.levelDef.speedBonus * 0.55,
      cfg.baseSpeed + this.levelDef.speedBonus * 0.55 + this.fruitsEaten * cfg.rampPerFruit,
    );
  }

  private findFreeCell(): Point | null {
    const occupied = new Set<string>();
    for (const seg of this.snake) occupied.add(`${seg.x},${seg.y}`);
    for (const f of this.fruits) occupied.add(`${f.x},${f.y}`);
    for (const b of this.bombs) occupied.add(`${b.x},${b.y}`);

    const free: Point[] = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  private findFreeBombCell(): Point | null {
    // Strictly anchor bomb 3-5 cells up/down/left/right from an active edible fruit
    const anchor = this.fruits.find((f) => !f.isBonus) || this.fruits[0];
    if (!anchor) return null;

    const head = this.snake[0];
    const occupied = new Set<string>();
    for (const seg of this.snake) occupied.add(`${seg.x},${seg.y}`);
    for (const f of this.fruits) occupied.add(`${f.x},${f.y}`);
    for (const b of this.bombs) occupied.add(`${b.x},${b.y}`);

    const dirs: Point[] = [
      { x: 1, y: 0 },  // right / front
      { x: -1, y: 0 }, // left / back
      { x: 0, y: -1 }, // up
      { x: 0, y: 1 },  // down
    ];

    const exactCandidates: Point[] = [];
    const safeCandidates: Point[] = [];

    for (const d of dirs) {
      for (let dist = 3; dist <= 5; dist++) {
        const cx = anchor.x + d.x * dist;
        const cy = anchor.y + d.y * dist;
        if (cx < 0 || cx >= GRID_COLS || cy < 0 || cy >= GRID_ROWS) continue;
        if (occupied.has(`${cx},${cy}`)) continue;
        const pt = { x: cx, y: cy };
        exactCandidates.push(pt);
        // Prefer cells at least 2 tiles from the snake head so spawns feel fair
        if (Math.abs(cx - head.x) + Math.abs(cy - head.y) >= 2) {
          safeCandidates.push(pt);
        }
      }
    }

    const pool = safeCandidates.length > 0 ? safeCandidates : exactCandidates;
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private spawnBomb(): void {
    const cell = this.findFreeBombCell();
    if (!cell) return;
    this.bombs.push({
      id: this.nextBombUid++,
      x: cell.x,
      y: cell.y,
      ttl: 9.0,
      spawnTime: this.elapsed,
    });
    if (this.state === 'PLAYING') {
      this.audio.playBombSpawn();
    }
  }

  /**
   * Stages a clear grenade encounter during Demo Tour (Worlds 2 & 5) so viewers
   * literally watch the grown snake hit a biome grenade, explode, shrink back to
   * starter size, and reset the score to the start of the current level.
   */
  private stageDemoBombScene(worldIdx: number): void {
    const midY = Math.floor(GRID_ROWS / 2);
    const headX = 7;
    const len = worldIdx === 2 ? 7 : 9;
    const showcaseDef = this.levelDef.items[0];
    const pal = showcaseDef ? showcaseDef.palette : SNAKE_BROWN_PALETTE;

    this.activePalette = pal;
    this.activeItemId = showcaseDef ? showcaseDef.id : null;
    this.colorWaves = [];
    this.growPending = 0;
    this.direction = 'RIGHT';
    this.inputQueue = [];
    this.stepAccum = 0;
    this.score = getScoreThresholdForLevel(worldIdx) + (worldIdx === 2 ? 75 : 140);

    this.snake = [];
    for (let i = 0; i < len; i++) {
      const sx = (headX - i + GRID_COLS) % GRID_COLS;
      const px = (headX - i - 1 + GRID_COLS) % GRID_COLS;
      this.snake.push({
        x: sx,
        y: midY,
        prevX: px,
        prevY: midY,
        palette: pal,
      });
    }

    const bombX = headX + 4;
    const fruitX = headX + 6;
    this.bombs = [
      {
        id: this.nextBombUid++,
        x: bombX,
        y: midY,
        ttl: 9.0,
        spawnTime: this.elapsed,
      },
    ];
    if (showcaseDef) {
      this.fruits = [
        {
          id: this.nextFruitUid++,
          x: fruitX,
          y: midY,
          def: showcaseDef,
          isBonus: false,
          ttl: 999,
          spawnTime: this.elapsed,
        },
      ];
    }
    this.audio.playBombSpawn();
    this.emitHud(true);
  }

  private detonateBomb(bombIdx: number): void {
    const bomb = this.bombs.splice(bombIdx, 1)[0];
    const bx = (bomb.x + this.playOffset + 0.5) * TILE_PX;
    const by = (bomb.y + this.playOffset + 0.5) * TILE_PX;

    // Dramatic fiery pixel explosion burst
    this.spawnBurst(
      bx,
      by,
      {
        ...SNAKE_BROWN_PALETTE,
        particle: '#FF5722',
        particleAlt: '#FFD54F',
      },
      26,
    );
    this.spawnBurst(
      bx,
      by,
      {
        ...SNAKE_BROWN_PALETTE,
        particle: '#3E2723',
        particleAlt: '#FFAB40',
      },
      12,
    );

    this.hitstopTimer = 0.06;
    this.shakeTime = 0.34;
    this.shakeMag = 4.5;
    this.bombFlashTimer = 0.34;
    this.crowdMood = 'BOO';
    this.crowdTimer = 2.0;
    this.audio.playExplosion();

    // Reset snake size & score to the start of the CURRENT level (keep current level!)
    const levelStartScore = getScoreThresholdForLevel(this.currentLevel);
    this.score = levelStartScore;
    this.activePalette = SNAKE_BROWN_PALETTE;
    this.activeItemId = null;
    this.colorWaves = [];
    this.growPending = 0;
    this.inputQueue = [];
    this.direction = 'RIGHT';
    this.stepAccum = 0;
    this.chompTimer = 0;
    this.biteFlashTimer = 0;
    this.bombCooldown = 3.5 + Math.random() * 1.5;

    const startX = Math.floor(GRID_COLS / 2) - 1;
    const startY = Math.floor(GRID_ROWS / 2);
    this.snake = [
      { x: startX, y: startY, prevX: startX - 1, prevY: startY, palette: SNAKE_BROWN_PALETTE },
      { x: startX - 1, y: startY, prevX: startX - 2, prevY: startY, palette: SNAKE_BROWN_PALETTE },
      { x: startX - 2, y: startY, prevX: startX - 3, prevY: startY, palette: SNAKE_BROWN_PALETTE },
      { x: startX - 3, y: startY, prevX: startX - 4, prevY: startY, palette: SNAKE_BROWN_PALETTE },
    ];

    // Ensure no fruit overlaps the freshly reset starter snake
    this.fruits = this.fruits.filter(
      (f) => !this.snake.some((seg) => seg.x === f.x && seg.y === f.y),
    );
    if (!this.fruits.some((f) => !f.isBonus)) {
      this.spawnPrimaryFruit();
    }

    this.spawnFloatingText(bx, by - 8, `BOOM! LV ${this.currentLevel} RESET`, '#FFAB40');
    this.emitHud(true);
  }

  private pickItemDef(bonusOnly: boolean): CollectibleDef {
    const pool = bonusOnly
      ? this.levelDef.items.filter((d) => d.isBonusOnly)
      : this.levelDef.items.filter((d) => !d.isBonusOnly);

    const activePool = pool.length > 0 ? pool : this.levelDef.items;
    const total = activePool.reduce((sum, d) => sum + d.weight, 0);
    let r = Math.random() * total;
    for (const def of activePool) {
      r -= def.weight;
      if (r <= 0) return def;
    }
    return activePool[0];
  }

  private spawnPrimaryFruit(): void {
    const cell = this.findFreeCell();
    if (!cell) return;
    let def = this.pickItemDef(false);
    if (this.activeItemId && def.id === this.activeItemId) {
      for (let tries = 0; tries < 4; tries++) {
        const candidate = this.pickItemDef(false);
        if (candidate.id !== this.activeItemId) {
          def = candidate;
          break;
        }
      }
    }
    this.fruits.push({
      id: this.nextFruitUid++,
      def,
      x: cell.x,
      y: cell.y,
      spawnTime: this.elapsed,
      isBonus: false,
    });
  }

  private spawnBonusFruit(silent = false): void {
    const cell = this.findFreeCell();
    if (!cell) return;
    const def = this.pickItemDef(true);
    this.fruits.push({
      id: this.nextFruitUid++,
      def,
      x: cell.x,
      y: cell.y,
      spawnTime: this.elapsed,
      ttl: this.state === 'TITLE_MENU' || this.state === 'DEMO_TOUR' ? 999 : 9.5,
      isBonus: true,
    });
    if (!silent && this.state === 'PLAYING') {
      this.audio.playBonusSpawn();
    }
  }

  private spawnBurst(px: number, py: number, palette: SnakePalette, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.6;
      const speed = 28 + Math.random() * 64;
      p.active = true;
      p.x = px;
      p.y = py;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 20;
      p.size = Math.random() < 0.45 ? 3 : 2;
      p.color =
        Math.random() < 0.55 ? palette.particle : Math.random() < 0.8 ? palette.particleAlt : '#FFFDF0';
      p.life = 0;
      p.maxLife = 0.34 + Math.random() * 0.28;
      p.gravity = 135;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnFloatingText(px: number, py: number, text: string, color: string): void {
    for (const ft of this.floatingTexts) {
      if (ft.active) continue;
      ft.active = true;
      ft.x = px;
      ft.y = py;
      ft.text = text;
      ft.color = color;
      ft.life = 0;
      ft.maxLife = 0.82;
      break;
    }
  }

  private chooseDemoDirection(): Direction {
    const head = this.snake[0];
    // Pick the nearest active fruit (primary or bonus) for lively showcase action
    let target = this.fruits[0];
    if (this.fruits.length > 1) {
      let bestDist = Infinity;
      for (const f of this.fruits) {
        const d = Math.abs(f.x - head.x) + Math.abs(f.y - head.y);
        if (d < bestDist) {
          bestDist = d;
          target = f;
        }
      }
    }
    const candidates: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'].filter(
      (d) => d !== OPPOSITE[this.direction],
    ) as Direction[];

    const scored = candidates.map((dir) => {
      const vec = DIR_VECTORS[dir];
      let nx = head.x + vec.x;
      let ny = head.y + vec.y;
      if (this.wallMode === 'WRAP') {
        nx = (nx + GRID_COLS) % GRID_COLS;
        ny = (ny + GRID_ROWS) % GRID_ROWS;
      } else if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) {
        return { dir, score: -9999 };
      }
      const hitsBody = this.snake.slice(0, -1).some((s) => s.x === nx && s.y === ny);
      if (hitsBody) return { dir, score: -5000 };

      let s = 0;
      if (target) {
        const dist = Math.abs(target.x - nx) + Math.abs(target.y - ny);
        s = -dist * 10;
      }
      const margin = Math.min(nx, GRID_COLS - 1 - nx, ny, GRID_ROWS - 1 - ny);
      s += margin * 1.3 + Math.random() * 0.4;
      if (dir === this.direction) s += 0.8;
      return { dir, score: s };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.dir || this.direction;
  }

  private stepSimulation(): boolean {
    if (this.state === 'TITLE_MENU' || this.state === 'DEMO_TOUR') {
      this.direction = this.chooseDemoDirection();
    } else if (this.inputQueue.length > 0) {
      const next = this.inputQueue.shift()!;
      if (next !== OPPOSITE[this.direction]) {
        this.direction = next;
        this.audio.playTurn();
      }
    }

    const head = this.snake[0];
    const vec = DIR_VECTORS[this.direction];
    let nx = head.x + vec.x;
    let ny = head.y + vec.y;

    // Wall collision check (crisp classic original behavior)
    if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) {
      if (this.wallMode === 'WRAP' || this.state === 'TITLE_MENU' || this.state === 'DEMO_TOUR') {
        nx = (nx + GRID_COLS) % GRID_COLS;
        ny = (ny + GRID_ROWS) % GRID_ROWS;
      } else {
        this.triggerGameOver('WALL');
        return false;
      }
    }

    this.wallGraceActive = false;
    this.wallGraceTimer = 0;

    // Self-collision check
    const checkLimit = this.growPending > 0 ? this.snake.length : this.snake.length - 1;
    for (let i = 0; i < checkLimit; i++) {
      if (this.snake[i].x === nx && this.snake[i].y === ny) {
        if (this.state === 'TITLE_MENU') {
          this.setupDemoScene();
          return true;
        }
        if (this.state === 'DEMO_TOUR') {
          // Gracefully reset snake length in place without ending the showcase
          const startX = Math.floor(GRID_COLS / 2) - 1;
          const startY = Math.floor(GRID_ROWS / 2);
          this.snake = [
            { x: startX, y: startY, prevX: startX - 1, prevY: startY, palette: this.activePalette },
            { x: startX - 1, y: startY, prevX: startX - 2, prevY: startY, palette: this.activePalette },
            { x: startX - 2, y: startY, prevX: startX - 3, prevY: startY, palette: this.activePalette },
            { x: startX - 3, y: startY, prevX: startX - 4, prevY: startY, palette: this.activePalette },
          ];
          this.direction = 'RIGHT';
          return true;
        }
        this.triggerGameOver('SELF');
        return false;
      }
    }

    // Advance segments smoothly
    for (let i = this.snake.length - 1; i > 0; i--) {
      this.snake[i].prevX = this.snake[i].x;
      this.snake[i].prevY = this.snake[i].y;
      this.snake[i].x = this.snake[i - 1].x;
      this.snake[i].y = this.snake[i - 1].y;
    }

    head.prevX = head.x;
    head.prevY = head.y;
    head.x = nx;
    head.y = ny;

    if (this.growPending > 0) {
      const tail = this.snake[this.snake.length - 1];
      this.snake.push({
        x: tail.prevX,
        y: tail.prevY,
        prevX: tail.prevX,
        prevY: tail.prevY,
        palette: tail.palette,
      });
      this.growPending--;
    }

    // Check grenade bomb contact against HEAD or ANY BODY segment!
    if ((this.state === 'PLAYING' || this.state === 'DEMO_TOUR') && this.bombs.length > 0) {
      const hitBombIdx = this.bombs.findIndex((b) =>
        this.snake.some((seg) => seg.x === b.x && seg.y === b.y),
      );
      if (hitBombIdx !== -1) {
        if (this.state === 'DEMO_TOUR') {
          this.demoBombDone = true;
        }
        this.detonateBomb(hitBombIdx);
        return false;
      }
    }

    const eatenIdx = this.fruits.findIndex((f) => f.x === nx && f.y === ny);
    if (eatenIdx !== -1) {
      const eaten = this.fruits.splice(eatenIdx, 1)[0];
      this.handleFruitEaten(eaten);
    }

    return true;
  }

  private handleFruitEaten(fruit: ActiveFruit): void {
    const px = (fruit.x + this.playOffset + 0.5) * TILE_PX;
    const py = (fruit.y + this.playOffset + 0.5) * TILE_PX;

    this.activePalette = fruit.def.palette;
    this.activeItemId = fruit.def.id;
    this.snake[0].palette = fruit.def.palette;
    this.colorWaves.push({
      palette: fruit.def.palette,
      index: 1,
      timer: 0,
    });

    this.growPending += 1;
    this.chompTimer = 0.16;
    this.biteFlashTimer = 0.1;

    this.spawnBurst(px, py, fruit.def.palette, fruit.isBonus ? 18 : 12);

    if (this.state === 'PLAYING') {
      const gained = Math.round(fruit.def.points);
      this.score += gained;
      this.fruitsEaten += 1;
      this.itemCounts[fruit.def.id] = (this.itemCounts[fruit.def.id] || 0) + 1;

      if (this.score > this.highScore) {
        this.highScore = this.score;
        this.isNewHighScore = true;
        try {
          localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
        } catch {
          // Ignore storage errors
        }
      }

      this.spawnFloatingText(px, py - 6, `+${gained}`, fruit.def.palette.light);
      this.audio.playEat(fruit.def.pitchHz, fruit.isBonus);
      // Speak the collectible name out loud (e.g. "Banana!", "Apple!", "Diamond!")
      this.audio.speakItem(fruit.def.label);

      // Give the audience a cheerful mini bounce when eating a fruit
      if (this.crowdMood === 'IDLE') {
        this.crowdMood = 'CHEER_SMALL';
        this.crowdTimer = 0.55;
      }

      if (fruit.isBonus) {
        this.hitstopTimer = 0.038;
        this.shakeTime = 0.12;
        this.shakeMag = 1.9;
      } else {
        this.shakeTime = 0.065;
        this.shakeMag = 0.9;
      }

      // Check for Level Up!
      let nextLevelNum = this.currentLevel;
      while (this.score >= getScoreThresholdForLevel(nextLevelNum + 1)) {
        nextLevelNum++;
      }
      if (nextLevelNum > this.currentLevel) {
        this.applyLevel(nextLevelNum, true);
        this.emitHud(true);
        return;
      }

      if (this.fruitsEaten % 5 === 0) {
        this.audio.playMilestone();
      }
      this.emitHud(true);
    }

    if (this.state === 'DEMO_TOUR') {
      const gained = Math.round(fruit.def.points);
      this.score += gained;
      this.fruitsEaten += 1;
      this.itemCounts[fruit.def.id] = (this.itemCounts[fruit.def.id] || 0) + 1;
      this.spawnFloatingText(px, py - 6, `+${gained}`, fruit.def.palette.light);
      this.audio.playEat(fruit.def.pitchHz, fruit.isBonus);
      // Announce eaten fruit names in Demo Tour too (brief cooldown keeps audio crisp)
      if (this.demoSpeakCooldown <= 0) {
        this.audio.speakItem(fruit.def.label);
        this.demoSpeakCooldown = 0.72;
      }
      if (this.crowdMood === 'IDLE') {
        this.crowdMood = 'CHEER_SMALL';
        this.crowdTimer = 0.5;
      }
      if (this.snake.length > 9) this.growPending = 0;
      if (fruit.isBonus) {
        this.spawnBonusFruit(true);
      } else {
        this.spawnPrimaryFruit();
      }
      this.emitHud(true);
    } else if (this.state === 'TITLE_MENU') {
      if (this.snake.length > 10) this.growPending = 0;
      if (fruit.isBonus) {
        this.spawnBonusFruit(true);
      } else {
        this.spawnPrimaryFruit();
      }
    } else if (!fruit.isBonus) {
      this.spawnPrimaryFruit();
    }
  }

  private triggerGameOver(reason: 'WALL' | 'SELF'): void {
    this.state = 'GAME_OVER';
    this.wallGraceActive = false;
    this.gameOverReason = reason;
    this.crowdMood = 'BOO';
    this.crowdTimer = 4.0;
    this.hitstopTimer = 0.065;
    this.shakeTime = 0.34;
    this.shakeMag = 4.2;
    this.audio.playGameOver();

    const head = this.snake[0];
    this.spawnBurst(
      (head.x + this.playOffset + 0.5) * TILE_PX,
      (head.y + this.playOffset + 0.5) * TILE_PX,
      this.activePalette,
      16,
    );
    this.emitHud(true);
  }

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.crowdTimer > 0 && this.state !== 'PAUSED') {
      this.crowdTimer -= dt;
      if (this.crowdTimer <= 0 && this.state !== 'GAME_OVER') {
        this.crowdTimer = 0;
        this.crowdMood = 'IDLE';
      }
    }

    for (const m of this.motes) {
      m.x += m.speedX * dt;
      m.y += (m.speedY + Math.sin(this.elapsed * 1.4 + m.phase) * 3) * dt;
      if (m.x > this.logicalW + 6) m.x = -6;
      if (m.y < -6) m.y = this.logicalH + 6;
      if (m.y > this.logicalH + 6) m.y = -6;
    }

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.biomeFlashTimer > 0) this.biomeFlashTimer = Math.max(0, this.biomeFlashTimer - dt);
    if (this.bombFlashTimer > 0) this.bombFlashTimer = Math.max(0, this.bombFlashTimer - dt);

    if (this.levelUpTimer > 0) {
      this.levelUpTimer -= dt;
      if (this.levelUpTimer <= 0) {
        this.levelUpTimer = 0;
        this.levelUpBanner = null;
        this.emitHud(true);
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.active = false;
        continue;
      }
      ft.y -= 24 * dt;
    }

    if (this.chompTimer > 0) this.chompTimer = Math.max(0, this.chompTimer - dt);
    if (this.biteFlashTimer > 0) this.biteFlashTimer = Math.max(0, this.biteFlashTimer - dt);
    this.tongueTimer += dt;

    for (let i = this.colorWaves.length - 1; i >= 0; i--) {
      const wave = this.colorWaves[i];
      wave.timer += dt;
      const interval = 0.045;
      while (wave.timer >= interval && wave.index < this.snake.length) {
        wave.timer -= interval;
        this.snake[wave.index].palette = wave.palette;
        wave.index++;
      }
      if (wave.index >= this.snake.length) {
        this.colorWaves.splice(i, 1);
      }
    }

    if (this.state === 'PAUSED' || this.state === 'GAME_OVER') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Handle active forgiving corner grace timer against the wall
    if (this.wallGraceActive && this.state === 'PLAYING') {
      this.wallGraceTimer -= dt;
      if (this.wallGraceTimer <= 0) {
        this.wallGraceActive = false;
        this.triggerGameOver('WALL');
      }
      return;
    }

    if (this.state === 'PLAYING') {
      const hasBonus = this.fruits.some((f) => f.isBonus);
      if (!hasBonus) {
        this.bonusCooldown -= dt;
        if (this.bonusCooldown <= 0) {
          this.spawnBonusFruit(false);
          this.bonusCooldown = 10.5 + Math.random() * 6.5;
        }
      } else {
        for (let i = this.fruits.length - 1; i >= 0; i--) {
          const f = this.fruits[i];
          if (f.isBonus && f.ttl !== undefined) {
            f.ttl -= dt;
            if (f.ttl <= 0) {
              this.fruits.splice(i, 1);
              this.audio.playBonusExpire();
            }
          }
        }
      }

      // Spawn grenade bomb hazards ~3x more often (1 active on Lv 1-2, up to 2 on Lv 3+)
      for (let i = this.bombs.length - 1; i >= 0; i--) {
        const b = this.bombs[i];
        b.ttl -= dt;
        if (b.ttl <= 0) {
          this.bombs.splice(i, 1);
        }
      }
      const maxBombs = this.currentLevel >= 3 ? 2 : 1;
      if (this.bombs.length < maxBombs && this.fruitsEaten >= 1) {
        this.bombCooldown -= dt;
        if (this.bombCooldown <= 0) {
          this.spawnBomb();
          this.bombCooldown = 2.2 + Math.random() * 1.6;
        }
      }
    } else if (this.state === 'DEMO_TOUR') {
      if (this.demoSpeakCooldown > 0) {
        this.demoSpeakCooldown = Math.max(0, this.demoSpeakCooldown - dt);
      }
      this.tourElapsed += dt;
      const totalTour = this.tourWorldDuration * LEVEL_DEFS.length;
      if (this.tourElapsed >= totalTour) {
        this.tourElapsed -= totalTour;
        this.itemCounts = {};
      }
      const nextWorldIdx = Math.floor(this.tourElapsed / this.tourWorldDuration) + 1;
      const worldElapsed = this.tourElapsed % this.tourWorldDuration;
      if (nextWorldIdx !== this.tourWorldIndex) {
        this.tourWorldIndex = nextWorldIdx;
        this.demoBombStaged = false;
        this.demoBombDone = false;
        this.bombs = [];
        this.applyLevel(nextWorldIdx, true);
        this.score = getScoreThresholdForLevel(nextWorldIdx);
      }
      // Showcase two real grenade detonations + level resets (Worlds 2 & 5)
      if (
        (this.tourWorldIndex === 2 || this.tourWorldIndex === 5) &&
        !this.demoBombStaged &&
        !this.demoBombDone &&
        worldElapsed >= 0.65
      ) {
        this.demoBombStaged = true;
        this.stageDemoBombScene(this.tourWorldIndex);
      }
      if (this.fruits.length === 0) {
        this.spawnPrimaryFruit();
        this.spawnBonusFruit(true);
      }
      this.emitHud(false);
    } else if (this.state === 'TITLE_MENU' && this.fruits.length === 0) {
      this.demoRespawnTimer += dt;
      if (this.demoRespawnTimer > 0.3) {
        this.spawnPrimaryFruit();
        this.demoRespawnTimer = 0;
      }
    }

    const stepDuration = 1 / this.getCurrentSpeed();
    this.stepAccum += dt;
    while (this.stepAccum >= stepDuration) {
      this.stepAccum -= stepDuration;
      const alive = this.stepSimulation();
      if (!alive || this.wallGraceActive) {
        this.stepAccum = 0;
        break;
      }
    }
  }

  private getInterpPoint(seg: SnakeSegment, alpha: number): Point {
    const dx = seg.x - seg.prevX;
    const dy = seg.y - seg.prevY;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      return { x: seg.x, y: seg.y };
    }
    return {
      x: seg.prevX + dx * alpha,
      y: seg.prevY + dy * alpha,
    };
  }

  private render(): void {
    if (this.bgDirty) this.rebuildBackgroundCache();

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    if (this.shakeTime > 0) {
      const decay = this.shakeTime / 0.34;
      const sx = Math.round((Math.random() - 0.5) * 2 * this.shakeMag * Math.min(1, decay));
      const sy = Math.round((Math.random() - 0.5) * 2 * this.shakeMag * Math.min(1, decay));
      ctx.translate(sx, sy);
    }

    ctx.drawImage(this.bgCanvas, 0, 0);

    // Animated pixel crowd watching from around all 4 sides!
    this.renderAudience(ctx);

    for (const fruit of this.fruits) {
      this.renderFruit(ctx, fruit);
    }

    for (const bomb of this.bombs) {
      this.renderBomb(ctx, bomb);
    }

    const stepDuration = 1 / this.getCurrentSpeed();
    const alpha =
      this.state === 'GAME_OVER' || this.wallGraceActive
        ? 1
        : Math.min(1, Math.max(0, this.stepAccum / stepDuration));
    this.renderSnake(ctx, alpha);

    for (const p of this.particles) {
      if (!p.active) continue;
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, t);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Ambient biome motes (pollen, sea mist, autumn embers, cave fireflies, stars)
    for (const m of this.motes) {
      const a = 0.28 + 0.38 * (0.5 + 0.5 * Math.sin(this.elapsed * 2.2 + m.phase));
      ctx.fillStyle = `rgba(${this.levelDef.moteColor}, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }

    ctx.font = 'bold 8px Silkscreen, monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      const a = 1 - Math.pow(ft.life / ft.maxLife, 2);
      ctx.globalAlpha = Math.max(0, a);
      const tx = Math.round(ft.x);
      const ty = Math.round(ft.y);
      ctx.fillStyle = '#1C1108';
      ctx.fillText(ft.text, tx + 1, ty + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, tx, ty);
    }
    ctx.globalAlpha = 1;

    // Soft bright shimmer wash on Level Up biome swap
    if (this.biomeFlashTimer > 0) {
      ctx.fillStyle = `rgba(255, 252, 224, ${(this.biomeFlashTimer * 0.55).toFixed(2)})`;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }

    // Brief fiery orange flash on grenade detonation
    if (this.bombFlashTimer > 0) {
      ctx.fillStyle = `rgba(255, 87, 34, ${(this.bombFlashTimer * 0.85).toFixed(2)})`;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }

    ctx.restore();
  }

  private renderAudience(ctx: CanvasRenderingContext2D): void {
    const mood = this.crowdMood;
    for (let i = 0; i < this.spectators.length; i++) {
      const sp = this.spectators[i];
      let bobY = 0;
      let shakeX = 0;
      let armsMode: 'DOWN' | 'UP' | 'CLAP' | 'SLUMP' = 'DOWN';

      if (mood === 'CLAP') {
        // Excited jumping + rapid hand clapping!
        bobY = -Math.abs(Math.sin(this.elapsed * 11 + sp.phase)) * 3.5;
        armsMode = Math.floor(this.elapsed * 12 + sp.phase) % 2 === 0 ? 'CLAP' : 'UP';
      } else if (mood === 'BOO') {
        // Head-shaking disappointment + slumped arms
        shakeX = Math.sin(this.elapsed * 14 + sp.phase) * 1.1;
        bobY = 1;
        armsMode = 'SLUMP';
      } else if (mood === 'CHEER_SMALL') {
        bobY = -Math.abs(Math.sin(this.elapsed * 9 + sp.phase)) * 1.8;
        armsMode = 'UP';
      } else {
        bobY = Math.sin(this.elapsed * 2.4 + sp.phase) > 0.65 ? -1 : 0;
      }

      const cx = Math.round(sp.x + shakeX);
      const cy = Math.round(sp.y + bobY);

      // Tiny contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(cx - 4, Math.round(sp.y + 5), 8, 2);

      // Torso / shirt
      ctx.fillStyle = '#1E140E';
      ctx.fillRect(cx - 4, cy - 1, 8, 6);
      ctx.fillStyle = sp.shirt;
      ctx.fillRect(cx - 3, cy, 6, 4);

      // Arms responding to mood
      if (armsMode === 'UP') {
        ctx.fillStyle = sp.skin;
        ctx.fillRect(cx - 5, cy - 4, 2, 4);
        ctx.fillRect(cx + 3, cy - 4, 2, 4);
      } else if (armsMode === 'CLAP') {
        ctx.fillStyle = sp.skin;
        ctx.fillRect(cx - 2, cy - 4, 4, 2);
      } else if (armsMode === 'SLUMP') {
        ctx.fillStyle = sp.shirt;
        ctx.fillRect(cx - 5, cy + 1, 2, 3);
        ctx.fillRect(cx + 3, cy + 1, 2, 3);
      } else {
        ctx.fillStyle = sp.skin;
        ctx.fillRect(cx - 5, cy + 1, 1, 3);
        ctx.fillRect(cx + 4, cy + 1, 1, 3);
      }

      // Head outline & skin
      ctx.fillStyle = '#1E140E';
      ctx.fillRect(cx - 3, cy - 6, 6, 6);
      ctx.fillStyle = sp.skin;
      ctx.fillRect(cx - 2, cy - 5, 4, 4);

      // Hairstyle / headwear variety (male & female spectators)
      if (sp.hairStyle === 'LONG') {
        ctx.fillStyle = sp.hair;
        ctx.fillRect(cx - 3, cy - 6, 6, 2);
        ctx.fillRect(cx - 4, cy - 5, 2, 6);
        ctx.fillRect(cx + 2, cy - 5, 2, 6);
        if (sp.accessoryColor) {
          ctx.fillStyle = sp.accessoryColor;
          ctx.fillRect(cx + 1, cy - 7, 2, 2);
        }
      } else if (sp.hairStyle === 'BOB') {
        ctx.fillStyle = sp.hair;
        ctx.fillRect(cx - 3, cy - 6, 6, 2);
        ctx.fillRect(cx - 3, cy - 5, 1, 4);
        ctx.fillRect(cx + 2, cy - 5, 1, 4);
        if (sp.accessoryColor) {
          ctx.fillStyle = sp.accessoryColor;
          ctx.fillRect(cx - 2, cy - 6, 4, 1);
        }
      } else if (sp.hairStyle === 'PONYTAIL') {
        ctx.fillStyle = sp.hair;
        ctx.fillRect(cx - 2, cy - 6, 4, 2);
        ctx.fillRect(cx - 3, cy - 5, 1, 2);
        ctx.fillRect(cx + 2, cy - 5, 1, 2);
        // Side ponytail / puff
        ctx.fillRect(cx + 3, cy - 6, 2, 3);
        ctx.fillStyle = sp.accessoryColor || '#FF6FA5';
        ctx.fillRect(cx + 2, cy - 6, 1, 2);
      } else if (sp.hairStyle === 'HIJAB') {
        ctx.fillStyle = sp.accessoryColor || '#E86B9B';
        ctx.fillRect(cx - 3, cy - 6, 6, 2);
        ctx.fillRect(cx - 4, cy - 5, 2, 5);
        ctx.fillRect(cx + 2, cy - 5, 2, 5);
        ctx.fillRect(cx - 3, cy - 1, 6, 2);
      } else {
        ctx.fillStyle = sp.hatColor || sp.hair;
        ctx.fillRect(cx - 2, cy - 6, 4, 2);
        if (sp.hatColor) {
          ctx.fillRect(cx - 3, cy - 5, 6, 1);
        }
      }

      // Eyes
      ctx.fillStyle = '#1A110C';
      ctx.fillRect(cx - 1, cy - 3, 1, 1);
      ctx.fillRect(cx + 1, cy - 3, 1, 1);

      // Occasional pixel "BOO" or clap sparkle near spectators (kept cleanly inside canvas!)
      if (mood === 'CLAP' && (i + Math.floor(this.elapsed * 5)) % 6 === 0) {
        const sy = sp.side === 'TOP' ? cy + 6 : cy - 9;
        ctx.fillStyle = '#FFE066';
        ctx.fillRect(cx, sy, 1, 2);
        ctx.fillRect(cx - 1, sy + 1, 3, 1);
      } else if (mood === 'BOO' && (i === 5 || i === 14 || i === 24 || i === 33)) {
        const bubbleX =
          sp.side === 'LEFT' ? cx + 9 : sp.side === 'RIGHT' ? cx - 9 : cx;
        const bubbleY =
          (sp.side === 'TOP' ? cy + 10 : cy - 10) +
          (Math.sin(this.elapsed * 6 + i) > 0 ? -1 : 0);
        ctx.fillStyle = '#1E140E';
        ctx.fillRect(bubbleX - 7, bubbleY - 4, 14, 7);
        ctx.fillStyle = '#D9E4F2';
        ctx.fillRect(bubbleX - 6, bubbleY - 3, 12, 5);
        ctx.font = 'bold 5px Silkscreen, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#334A66';
        ctx.fillText('BOO', bubbleX, bubbleY + 1);
      }
    }
  }

  private renderFruit(ctx: CanvasRenderingContext2D, fruit: ActiveFruit): void {
    const cx = (fruit.x + this.playOffset + 0.5) * TILE_PX;
    const cy = (fruit.y + this.playOffset + 0.5) * TILE_PX;

    if (fruit.isBonus && fruit.ttl !== undefined && fruit.ttl < 3.0) {
      if (Math.floor(this.elapsed * 10) % 2 === 0) return;
    }

    const bob = Math.sin(this.elapsed * 4.5 + fruit.id) * 1.1;

    ctx.fillStyle = this.levelDef.shadowColor;
    ctx.fillRect(Math.round(cx - 5), Math.round(cy + 5), 10, 2);

    if (fruit.isBonus) {
      const pulse = Math.sin(this.elapsed * 7) > 0;
      ctx.fillStyle = pulse ? '#FFF6A3' : '#FFD452';
      ctx.fillRect(Math.round(cx - 7), Math.round(cy - 6 + bob), 1, 1);
      ctx.fillRect(Math.round(cx + 6), Math.round(cy - 4 - bob * 0.5), 1, 1);
      ctx.fillRect(Math.round(cx + 5), Math.round(cy + 3), 1, 1);
    }

    const sprite = this.atlas.items[fruit.def.id];
    const drawX = Math.round((fruit.x + this.playOffset) * TILE_PX);
    const drawY = Math.round((fruit.y + this.playOffset) * TILE_PX + bob - 1);
    ctx.drawImage(sprite, drawX, drawY);
  }

  private renderBomb(ctx: CanvasRenderingContext2D, bomb: ActiveBomb): void {
    // Fast warning blink during final 2.2 seconds before fizzling out
    if (bomb.ttl < 2.2 && Math.floor(this.elapsed * 12) % 2 === 0) return;

    const cx = (bomb.x + this.playOffset + 0.5) * TILE_PX;
    const cy = (bomb.y + this.playOffset + 0.5) * TILE_PX;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 9);
    const wobbleX = Math.sin(this.elapsed * 16 + bomb.id) * 0.45;
    const bob = Math.sin(this.elapsed * 5 + bomb.id) * 0.7;

    // Pulsing danger halo on ground so grenade pops on every biome
    ctx.fillStyle = `rgba(255, 68, 48, ${(0.22 + pulse * 0.25).toFixed(2)})`;
    ctx.fillRect(Math.round(cx - 8), Math.round(cy - 6), 16, 14);

    // Shadow
    ctx.fillStyle = this.levelDef.shadowColor;
    ctx.fillRect(Math.round(cx - 5), Math.round(cy + 5), 10, 2);

    const drawX = Math.round((bomb.x + this.playOffset) * TILE_PX + wobbleX);
    const drawY = Math.round((bomb.y + this.playOffset) * TILE_PX + bob - 1);
    ctx.drawImage(this.atlas.bombs[this.levelDef.biome], drawX, drawY);

    // Subtle pulsing danger border corners so every biome's bomb clearly reads as a hazard
    if (pulse > 0.45) {
      ctx.fillStyle = '#FF3D00';
      ctx.fillRect(drawX - 1, drawY - 1, 2, 1);
      ctx.fillRect(drawX + 15, drawY - 1, 2, 1);
      ctx.fillRect(drawX - 1, drawY + 15, 2, 1);
      ctx.fillRect(drawX + 15, drawY + 15, 2, 1);
    }

    // Live flickering spark at fuse tip
    const sparkOn = Math.floor(this.elapsed * 18) % 2 === 0;
    ctx.fillStyle = sparkOn ? '#FFF59D' : '#FF5722';
    ctx.fillRect(drawX + 10, drawY - (sparkOn ? 1 : 0), sparkOn ? 2 : 1, sparkOn ? 2 : 1);
    if (sparkOn) {
      ctx.fillStyle = '#FF3D00';
      ctx.fillRect(drawX + 12, drawY, 1, 1);
    }
  }

  private drawOrthoBar(
    ctx: CanvasRenderingContext2D,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    thickness: number,
    color: string,
  ): void {
    const half = thickness / 2;
    const x1 = Math.round(Math.min(ax, bx) - half);
    const y1 = Math.round(Math.min(ay, by) - half);
    const x2 = Math.round(Math.max(ax, bx) + half);
    const y2 = Math.round(Math.max(ay, by) + half);
    ctx.fillStyle = color;
    ctx.fillRect(x1, y1, Math.max(thickness, x2 - x1), Math.max(thickness, y2 - y1));
  }

  private renderSnake(ctx: CanvasRenderingContext2D, alpha: number): void {
    const toPx = (gx: number, gy: number): Point => ({
      x: (gx + this.playOffset + 0.5) * TILE_PX,
      y: (gy + this.playOffset + 0.5) * TILE_PX,
    });

    // Each segment slides strictly along its straight axis from prev -> curr
    const pts = this.snake.map((seg) => this.getInterpPoint(seg, alpha));
    const pixelPts = pts.map((p) => toPx(p.x, p.y));

    // Helper: emits strictly straight 90-degree orthogonal sub-segments between seg[i] and seg[i-1]
    // pivoting through exact grid cell center (seg[i].x, seg[i].y) so corners NEVER bulge or cut diagonally!
    const drawAllLinks = (thickness: number, yOffset: number, getColor: (i: number) => string) => {
      for (let i = this.snake.length - 1; i >= 1; i--) {
        const seg = this.snake[i];
        const prevSeg = this.snake[i - 1];
        const color = getColor(i);

        // Skip wrap-around jumps across opposite borders
        const samePivot = seg.x === prevSeg.prevX && seg.y === prevSeg.prevY;
        const pCurr = pixelPts[i];
        const pPrev = pixelPts[i - 1];
        const pivot = toPx(seg.x, seg.y);

        const validFirst =
          Math.abs(seg.x - seg.prevX) <= 1 && Math.abs(seg.y - seg.prevY) <= 1;
        const validSecond =
          samePivot && Math.abs(prevSeg.x - prevSeg.prevX) <= 1 && Math.abs(prevSeg.y - prevSeg.prevY) <= 1;

        if (validFirst) {
          this.drawOrthoBar(ctx, pCurr.x, pCurr.y + yOffset, pivot.x, pivot.y + yOffset, thickness, color);
        }
        if (validSecond) {
          this.drawOrthoBar(ctx, pivot.x, pivot.y + yOffset, pPrev.x, pPrev.y + yOffset, thickness, color);
        }
      }
    };

    // 1. Grounded contact shadow strictly following the straight snake path
    drawAllLinks(11, 3, () => this.levelDef.shadowColor);
    this.drawOrthoBar(
      ctx,
      pixelPts[0].x,
      pixelPts[0].y + 3,
      pixelPts[0].x,
      pixelPts[0].y + 3,
      12,
      this.levelDef.shadowColor,
    );

    // 2. Crisp dark outer outline pass (100% orthogonal straight bars + neat square 90° corners)
    drawAllLinks(11, 0, (i) => this.snake[i].palette.outline);

    // 3. Lower dark contour fill pass
    drawAllLinks(9, 0, (i) =>
      this.biteFlashTimer > 0 && i <= 2 ? '#FFF8DB' : this.snake[i].palette.dark,
    );

    // 4. Main vibrant body fill pass (shifted 1px up inside contour for retro 3D bevel)
    drawAllLinks(7, -1, (i) =>
      this.biteFlashTimer > 0 && i <= 2 ? '#FFFFFF' : this.snake[i].palette.base,
    );

    // 5. Crisp pixel scale highlight dot centered cleanly on every body tile (no messy sliding smears!)
    for (let i = this.snake.length - 1; i >= 1; i--) {
      if (this.biteFlashTimer > 0 && i <= 2) continue;
      const p = pixelPts[i];
      const pal = this.snake[i].palette;
      const isTail = i === this.snake.length - 1;

      if (!isTail) {
        // Gentle top ridge highlight spot
        ctx.fillStyle = i % 2 === 0 ? pal.light : pal.spot;
        ctx.fillRect(Math.round(p.x - 1), Math.round(p.y - 3), 2, 2);
      }
    }

    // 6. Directional pixel head (snapped cleanly on straight axis)
    const headPt = pixelPts[0];
    const hPal = this.snake[0].palette;
    const isFlash = this.biteFlashTimer > 0;

    const nearFruit = this.fruits.some(
      (f) => Math.abs(f.x - this.snake[0].x) + Math.abs(f.y - this.snake[0].y) <= 2,
    );
    const showTongue =
      this.state !== 'GAME_OVER' &&
      (nearFruit
        ? Math.sin(this.tongueTimer * 22) > 0.1
        : Math.sin(this.tongueTimer * 2.8) > 0.92);

    if (showTongue) this.renderTongue(ctx, headPt.x, headPt.y, this.direction);

    const chompBoost = this.chompTimer > 0 ? Math.sin((this.chompTimer / 0.16) * Math.PI) * 2.0 : 0;
    const hw = Math.round(13 + chompBoost);
    const hh = Math.round(13 + (this.chompTimer > 0 ? chompBoost * 0.6 : 0));
    const hx = Math.round(headPt.x - hw / 2);
    const hy = Math.round(headPt.y - hh / 2);

    ctx.fillStyle = hPal.outline;
    ctx.fillRect(hx + 1, hy, hw - 2, hh);
    ctx.fillRect(hx, hy + 1, hw, hh - 2);

    ctx.fillStyle = isFlash ? '#FFE5B4' : hPal.dark;
    ctx.fillRect(hx + 1, hy + 1, hw - 2, hh - 2);

    ctx.fillStyle = isFlash ? '#FFFDF0' : hPal.base;
    ctx.fillRect(hx + 2, hy + 2, hw - 4, hh - 5);

    if (!isFlash) {
      ctx.fillStyle = hPal.light;
      ctx.fillRect(hx + 3, hy + 2, hw - 6, 3);
    }

    this.renderHeadFeatures(ctx, headPt.x, headPt.y, this.direction, hPal);
  }

  private renderTongue(ctx: CanvasRenderingContext2D, hx: number, hy: number, dir: Direction): void {
    const x = Math.round(hx);
    const y = Math.round(hy);
    ctx.fillStyle = '#E83A51';
    if (dir === 'RIGHT') {
      ctx.fillRect(x + 6, y, 4, 2);
      ctx.fillRect(x + 10, y - 1, 1, 1);
      ctx.fillRect(x + 10, y + 2, 1, 1);
    } else if (dir === 'LEFT') {
      ctx.fillRect(x - 10, y, 4, 2);
      ctx.fillRect(x - 11, y - 1, 1, 1);
      ctx.fillRect(x - 11, y + 2, 1, 1);
    } else if (dir === 'UP') {
      ctx.fillRect(x - 1, y - 10, 2, 4);
      ctx.fillRect(x - 2, y - 11, 1, 1);
      ctx.fillRect(x + 1, y - 11, 1, 1);
    } else {
      ctx.fillRect(x - 1, y + 6, 2, 4);
      ctx.fillRect(x - 2, y + 10, 1, 1);
      ctx.fillRect(x + 1, y + 10, 1, 1);
    }
  }

  private renderHeadFeatures(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    dir: Direction,
    pal: SnakePalette,
  ): void {
    const cx = Math.round(hx);
    const cy = Math.round(hy);

    let e1: Point;
    let e2: Point;
    let n1: Point;
    let n2: Point;
    let pOff: Point;

    switch (dir) {
      case 'RIGHT':
        e1 = { x: cx + 1, y: cy - 4 };
        e2 = { x: cx + 1, y: cy + 1 };
        pOff = { x: 1, y: 0 };
        n1 = { x: cx + 4, y: cy - 2 };
        n2 = { x: cx + 4, y: cy + 1 };
        break;
      case 'LEFT':
        e1 = { x: cx - 4, y: cy - 4 };
        e2 = { x: cx - 4, y: cy + 1 };
        pOff = { x: 0, y: 0 };
        n1 = { x: cx - 5, y: cy - 2 };
        n2 = { x: cx - 5, y: cy + 1 };
        break;
      case 'UP':
        e1 = { x: cx - 4, y: cy - 4 };
        e2 = { x: cx + 1, y: cy - 4 };
        pOff = { x: 0, y: 0 };
        n1 = { x: cx - 2, y: cy - 5 };
        n2 = { x: cx + 1, y: cy - 5 };
        break;
      case 'DOWN':
        e1 = { x: cx - 4, y: cy + 1 };
        e2 = { x: cx + 1, y: cy + 1 };
        pOff = { x: 0, y: 1 };
        n1 = { x: cx - 2, y: cy + 4 };
        n2 = { x: cx + 1, y: cy + 4 };
        break;
    }

    if (this.state === 'GAME_OVER') {
      ctx.fillStyle = '#1F120A';
      for (const e of [e1, e2]) {
        ctx.fillRect(e.x, e.y, 1, 1);
        ctx.fillRect(e.x + 2, e.y, 1, 1);
        ctx.fillRect(e.x + 1, e.y + 1, 1, 1);
        ctx.fillRect(e.x, e.y + 2, 1, 1);
        ctx.fillRect(e.x + 2, e.y + 2, 1, 1);
      }
    } else {
      for (const e of [e1, e2]) {
        ctx.fillStyle = '#FFFDF2';
        ctx.fillRect(e.x, e.y, 3, 3);
        ctx.fillStyle = '#1C1108';
        ctx.fillRect(e.x + pOff.x, e.y + pOff.y, 2, 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(e.x + pOff.x, e.y + pOff.y, 1, 1);
      }
    }

    ctx.fillStyle = pal.outline;
    ctx.fillRect(n1.x, n1.y, 1, 1);
    ctx.fillRect(n2.x, n2.y, 1, 1);
  }

  private emitHud(force = false): void {
    const startScore = getScoreThresholdForLevel(this.currentLevel);
    const nextScore = getScoreThresholdForLevel(this.currentLevel + 1);
    const nextDef = getLevelDef(this.currentLevel + 1);

    const snap: HudSnapshot = {
      state: this.state,
      score: this.score,
      highScore: this.highScore,
      length: this.snake.length,
      fruitsEaten: this.fruitsEaten,
      currentLevel: this.currentLevel,
      maxUnlockedLevel: this.maxUnlockedLevel,
      levelName: this.levelDef.name,
      levelShortName: this.levelDef.shortName,
      levelTheme: this.levelDef.collectibleTheme,
      levelStartScore: startScore,
      levelNextScore: nextScore,
      nextLevelName: nextDef.shortName,
      biome: this.levelDef.biome,
      frameBg: this.levelDef.frameBg,
      frameTrim: this.levelDef.frameTrim,
      frameHighlight: this.levelDef.frameHighlight,
      accentColor: this.levelDef.accentColor,
      backdropBg: this.levelDef.backdropBg,
      backdropStripe: this.levelDef.backdropStripe,
      borderOuter: this.levelDef.borderOuter,
      currentPaletteName: this.activePalette.name,
      currentPaletteBase: this.activePalette.base,
      currentPaletteLight: this.activePalette.light,
      currentItemId: this.activeItemId,
      difficulty: this.difficulty,
      wallMode: this.wallMode,
      muted: this.audio.isMuted(),
      gameOverReason: this.gameOverReason,
      isNewHighScore: this.isNewHighScore,
      wallName: this.levelDef.wallName,
      itemCounts: { ...this.itemCounts },
      levelUpBanner: this.levelUpBanner,
      tourWorldIndex: this.tourWorldIndex,
      tourProgress:
        this.state === 'DEMO_TOUR'
          ? Math.round(
              Math.min(1, Math.max(0, this.tourElapsed / (this.tourWorldDuration * LEVEL_DEFS.length))) * 100,
            ) / 100
          : 0,
    };
    const json = JSON.stringify(snap);
    if (force || json !== this.lastHudJson) {
      this.lastHudJson = json;
      this.onHudUpdate(snap);
    }
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (document.querySelector('[aria-label="Game feedback"]')) {
      return;
    }

    const key = e.key;
    if (
      key === 'ArrowUp' ||
      key === 'ArrowDown' ||
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === ' '
    ) {
      e.preventDefault();
    }

    if (key === 'm' || key === 'M') {
      this.toggleMute();
      return;
    }

    if (this.state === 'TITLE_MENU') {
      if (key === 'Enter' || key === ' ') {
        this.startGame();
      }
      return;
    }

    if (this.state === 'DEMO_TOUR') {
      if (key === 'Escape' || key === ' ') {
        this.stopDemoTour();
      } else if (key === 'r' || key === 'R') {
        this.restartDemoTour();
      }
      return;
    }

    if (this.state === 'GAME_OVER') {
      if (key === 'Enter' || key === ' ' || key === 'r' || key === 'R') {
        this.startGame(1);
      } else if (key === 'Escape') {
        this.returnToTitle();
      }
      return;
    }

    if (key === 'Escape' || key === 'p' || key === 'P' || key === ' ') {
      this.togglePause();
      return;
    }

    if (key === 'r' || key === 'R') {
      if (this.state === 'PAUSED') this.startGame(this.currentLevel);
      return;
    }

    switch (key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.queueDirection('UP');
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.queueDirection('DOWN');
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.queueDirection('LEFT');
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.queueDirection('RIGHT');
        break;
    }
  };

  private handleBlur = (): void => {
    this.inputQueue = [];
    if (this.state === 'PLAYING') {
      this.pauseGame();
    }
  };

  public unlockAudio(): void {
    this.audio.unlock();
  }

  private handleGlobalGesture = (): void => {
    this.audio.unlock();
  };

  private handleVisibilityChange = (): void => {
    if (!document.hidden) {
      this.audio.unlock();
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    this.audio.unlock();
    if (this.state !== 'PLAYING' || e.touches.length === 0) return;
    e.preventDefault();
    this.touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.state === 'PLAYING') {
      e.preventDefault();
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    this.audio.unlock();
    if (this.state !== 'PLAYING' || !this.touchStart || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - this.touchStart.x;
    const dy = e.changedTouches[0].clientY - this.touchStart.y;
    this.touchStart = null;
    // Restored original 22px swipe deadzone
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.queueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      this.queueDirection(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pointerdown', this.handleGlobalGesture, { passive: true });
    window.addEventListener('touchend', this.handleGlobalGesture, { passive: true });
    window.addEventListener('click', this.handleGlobalGesture, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.handleTouchEnd, { passive: true });
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.audio.stopSpeech();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointerdown', this.handleGlobalGesture);
    window.removeEventListener('touchend', this.handleGlobalGesture);
    window.removeEventListener('click', this.handleGlobalGesture);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchmove', this.handleTouchMove);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
  }
}
