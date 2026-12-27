import { RetroAudio } from './audio';
import { createSpriteAtlas, getItemDataUrl, SpriteAtlas } from './sprites';
import {
  ActiveFruit,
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

interface AmbientMote {
  x: number;
  y: number;
  phase: number;
  speedX: number;
  speedY: number;
}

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

const CORNER_GRACE_SECONDS = 0.13; // Forgiving wall/corner turn window!

export class SnakeGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private audio: RetroAudio;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private readonly logicalW = (GRID_COLS + 2) * TILE_PX;
  private readonly logicalH = (GRID_ROWS + 2) * TILE_PX;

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
  private lastInputTime = 0;
  private lastInputDir: Direction | null = null;
  private growPending = 0;

  // Forgiving corner-turn grace timer when pressing against a solid wall
  private wallGraceActive = false;
  private wallGraceTimer = 0;

  private fruits: ActiveFruit[] = [];
  private nextFruitUid = 1;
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

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private motes: AmbientMote[] = [];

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

  private rebuildBackgroundCache(): void {
    const bctx = this.bgCanvas.getContext('2d')!;
    bctx.imageSmoothingEnabled = false;
    const bt = this.atlas.biomes[this.levelDef.biome];

    // Ground grid inside the walls
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const variant = this.tileMap[y][x];
        bctx.drawImage(bt.ground[variant], (x + 1) * TILE_PX, (y + 1) * TILE_PX);
      }
    }

    // Subtle atmospheric lighting overlay tuned per biome
    const grad = bctx.createLinearGradient(0, 0, this.logicalW, this.logicalH);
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
    bctx.fillRect(TILE_PX, TILE_PX, GRID_COLS * TILE_PX, GRID_ROWS * TILE_PX);

    // Biome walls / borders
    for (let x = 1; x <= GRID_COLS; x++) {
      const isGate =
        this.wallMode === 'WRAP' &&
        (x === Math.floor(GRID_COLS / 2) || x === Math.floor(GRID_COLS / 2) + 1);
      if (isGate) {
        this.drawGateGap(bctx, x * TILE_PX, 0, 'TOP');
        this.drawGateGap(bctx, x * TILE_PX, (GRID_ROWS + 1) * TILE_PX, 'BOTTOM');
      } else {
        bctx.drawImage(bt.wallTop, x * TILE_PX, 0);
        bctx.drawImage(bt.wallBottom, x * TILE_PX, (GRID_ROWS + 1) * TILE_PX);
      }
    }
    for (let y = 1; y <= GRID_ROWS; y++) {
      const isGate =
        this.wallMode === 'WRAP' &&
        (y === Math.floor(GRID_ROWS / 2) || y === Math.floor(GRID_ROWS / 2) + 1);
      if (isGate) {
        this.drawGateGap(bctx, 0, y * TILE_PX, 'LEFT');
        this.drawGateGap(bctx, (GRID_COLS + 1) * TILE_PX, y * TILE_PX, 'RIGHT');
      } else {
        bctx.drawImage(bt.wallLeft, 0, y * TILE_PX);
        bctx.drawImage(bt.wallRight, (GRID_COLS + 1) * TILE_PX, y * TILE_PX);
      }
    }

    bctx.drawImage(bt.wallCorner, 0, 0);
    bctx.drawImage(bt.wallCorner, (GRID_COLS + 1) * TILE_PX, 0);
    bctx.drawImage(bt.wallCorner, 0, (GRID_ROWS + 1) * TILE_PX);
    bctx.drawImage(bt.wallCorner, (GRID_COLS + 1) * TILE_PX, (GRID_ROWS + 1) * TILE_PX);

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

    if (levelNum > this.maxUnlockedLevel) {
      this.maxUnlockedLevel = levelNum;
      try {
        localStorage.setItem(UNLOCKED_LEVEL_KEY, String(this.maxUnlockedLevel));
      } catch {
        // Ignore storage errors
      }
    }

    if (announce && this.state === 'PLAYING') {
      this.biomeFlashTimer = 0.55;
      this.levelUpBanner = {
        level: this.levelDef.level,
        name: this.levelDef.name,
        collectibleTheme: this.levelDef.collectibleTheme,
        isEndless: this.levelDef.level > LEVEL_DEFS.length,
      };
      this.levelUpTimer = 2.9;
      this.audio.playLevelUp();

      // Celebrate with colorful confetti bursts across the board
      const head = this.snake[0];
      this.spawnBurst(
        (head.x + 1.5) * TILE_PX,
        (head.y + 1.5) * TILE_PX,
        {
          ...this.activePalette,
          particle: this.levelDef.accentColor,
          particleAlt: this.levelDef.frameHighlight,
        },
        24,
      );

      // Swap collectibles immediately to the new biome's items!
      this.fruits = [];
      this.spawnPrimaryFruit();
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

    this.activePalette = SNAKE_BROWN_PALETTE;
    this.activeItemId = null;
    this.colorWaves = [];
    this.direction = 'RIGHT';
    this.inputQueue = [];
    this.lastInputDir = null;
    this.wallGraceActive = false;
    this.wallGraceTimer = 0;
    this.growPending = 0;
    this.fruits = [];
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

  public returnToTitle(): void {
    this.audio.playUiClick();
    this.state = 'TITLE_MENU';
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
   * Calmer, less twitchy corner turn buffering:
   * - Keeps a single clean buffered turn (no runaway double-turn whips).
   * - Applies a brief 45ms repeat debounce.
   * - Supports instant rescue turns during the forgiving wall-grace window!
   */
  public queueDirection(dir: Direction): void {
    if (this.state !== 'PLAYING') return;
    this.audio.unlock();

    const now = performance.now();
    if (dir === this.lastInputDir && now - this.lastInputTime < 45) {
      return;
    }

    // If currently in wall corner grace, accept any valid perpendicular turn immediately!
    if (this.wallGraceActive && dir !== this.direction && dir !== OPPOSITE[this.direction]) {
      this.direction = dir;
      this.inputQueue = [];
      this.wallGraceActive = false;
      this.wallGraceTimer = 0;
      this.stepAccum = 0;
      this.lastInputDir = dir;
      this.lastInputTime = now;
      this.audio.playCornerSave();
      this.stepSimulation();
      return;
    }

    if (dir === this.direction || dir === OPPOSITE[this.direction]) return;

    this.inputQueue = [dir];
    this.lastInputDir = dir;
    this.lastInputTime = now;
  }

  private getCurrentSpeed(): number {
    if (this.state === 'TITLE_MENU') return 5.2;
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    return Math.min(
      cfg.maxSpeed + this.levelDef.speedBonus * 0.55,
      cfg.baseSpeed + this.levelDef.speedBonus * 0.65 + this.fruitsEaten * cfg.rampPerFruit,
    );
  }

  private findFreeCell(): Point | null {
    const occupied = new Set<string>();
    for (const seg of this.snake) occupied.add(`${seg.x},${seg.y}`);
    for (const f of this.fruits) occupied.add(`${f.x},${f.y}`);

    const free: Point[] = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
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
      ttl: this.state === 'TITLE_MENU' ? 999 : 9.5,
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
    const target = this.fruits[0];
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
    if (this.state === 'TITLE_MENU') {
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

    // Wall collision check with forgiving corner-turn grace period!
    if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) {
      if (this.wallMode === 'WRAP' || this.state === 'TITLE_MENU') {
        nx = (nx + GRID_COLS) % GRID_COLS;
        ny = (ny + GRID_ROWS) % GRID_ROWS;
      } else {
        // Give player 130ms to turn around the corner cleanly instead of harsh instant death
        if (!this.wallGraceActive) {
          this.wallGraceActive = true;
          this.wallGraceTimer = CORNER_GRACE_SECONDS;
          this.shakeTime = 0.05;
          this.shakeMag = 0.9;
          return true;
        }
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

    const eatenIdx = this.fruits.findIndex((f) => f.x === nx && f.y === ny);
    if (eatenIdx !== -1) {
      const eaten = this.fruits.splice(eatenIdx, 1)[0];
      this.handleFruitEaten(eaten);
    }

    return true;
  }

  private handleFruitEaten(fruit: ActiveFruit): void {
    const px = (fruit.x + 1.5) * TILE_PX;
    const py = (fruit.y + 1.5) * TILE_PX;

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

    if (this.state === 'TITLE_MENU') {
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
    this.hitstopTimer = 0.065;
    this.shakeTime = 0.34;
    this.shakeMag = 4.2;
    this.audio.playGameOver();

    const head = this.snake[0];
    this.spawnBurst(
      (head.x + 1.5) * TILE_PX,
      (head.y + 1.5) * TILE_PX,
      this.activePalette,
      16,
    );
    this.emitHud(true);
  }

  private update(dt: number): void {
    this.elapsed += dt;

    for (const m of this.motes) {
      m.x += m.speedX * dt;
      m.y += (m.speedY + Math.sin(this.elapsed * 1.4 + m.phase) * 3) * dt;
      if (m.x > this.logicalW + 6) m.x = -6;
      if (m.y < -6) m.y = this.logicalH + 6;
      if (m.y > this.logicalH + 6) m.y = -6;
    }

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.biomeFlashTimer > 0) this.biomeFlashTimer = Math.max(0, this.biomeFlashTimer - dt);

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

    for (const fruit of this.fruits) {
      this.renderFruit(ctx, fruit);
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

    ctx.restore();
  }

  private renderFruit(ctx: CanvasRenderingContext2D, fruit: ActiveFruit): void {
    const cx = (fruit.x + 1.5) * TILE_PX;
    const cy = (fruit.y + 1.5) * TILE_PX;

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
    const drawX = Math.round(fruit.x * TILE_PX + TILE_PX);
    const drawY = Math.round(fruit.y * TILE_PX + TILE_PX + bob - 1);
    ctx.drawImage(sprite, drawX, drawY);
  }

  private renderSnake(ctx: CanvasRenderingContext2D, alpha: number): void {
    const pts = this.snake.map((seg) => this.getInterpPoint(seg, alpha));
    const pixelPts = pts.map((p) => ({
      x: (p.x + 1.5) * TILE_PX,
      y: (p.y + 1.5) * TILE_PX,
    }));

    ctx.fillStyle = this.levelDef.shadowColor;
    for (let i = pixelPts.length - 1; i >= 0; i--) {
      const p = pixelPts[i];
      const radius = i === 0 ? 6.2 : i === pixelPts.length - 1 ? 4.2 : 5.4;
      ctx.fillRect(Math.round(p.x - radius), Math.round(p.y + 2), Math.round(radius * 2), 5);
    }

    for (let i = pixelPts.length - 1; i >= 1; i--) {
      const p = pixelPts[i];
      const prev = pixelPts[i - 1];
      const pal = this.snake[i].palette;
      const w = i === pixelPts.length - 1 ? 9 : 11;
      const half = w / 2;

      ctx.fillStyle = pal.outline;
      ctx.fillRect(Math.round(p.x - half), Math.round(p.y - half), w, w);

      if (Math.abs(prev.x - p.x) <= TILE_PX * 1.4 && Math.abs(prev.y - p.y) <= TILE_PX * 1.4) {
        const minX = Math.min(prev.x, p.x);
        const minY = Math.min(prev.y, p.y);
        ctx.fillRect(
          Math.round(minX - half),
          Math.round(minY - half),
          Math.round(Math.abs(prev.x - p.x) + w),
          Math.round(Math.abs(prev.y - p.y) + w),
        );
      }
    }

    for (let i = pixelPts.length - 1; i >= 1; i--) {
      const p = pixelPts[i];
      const prev = pixelPts[i - 1];
      const flash = this.biteFlashTimer > 0 && i <= 2;
      const pal = this.snake[i].palette;
      const innerW = i === pixelPts.length - 1 ? 7 : 9;
      const innerHalf = innerW / 2;

      if (Math.abs(prev.x - p.x) <= TILE_PX * 1.4 && Math.abs(prev.y - p.y) <= TILE_PX * 1.4) {
        const minX = Math.min(prev.x, p.x);
        const minY = Math.min(prev.y, p.y);
        ctx.fillStyle = flash ? '#FFF8DB' : pal.dark;
        ctx.fillRect(
          Math.round(minX - innerHalf),
          Math.round(minY - innerHalf),
          Math.round(Math.abs(prev.x - p.x) + innerW),
          Math.round(Math.abs(prev.y - p.y) + innerW),
        );
        ctx.fillStyle = flash ? '#FFFFFF' : pal.base;
        ctx.fillRect(
          Math.round(minX - innerHalf + 1),
          Math.round(minY - innerHalf + 1),
          Math.round(Math.abs(prev.x - p.x) + innerW - 2),
          Math.round(Math.abs(prev.y - p.y) + innerW - 3),
        );
      }

      ctx.fillStyle = flash ? '#FFF8DB' : pal.dark;
      ctx.fillRect(Math.round(p.x - innerHalf), Math.round(p.y - innerHalf), innerW, innerW);
      ctx.fillStyle = flash ? '#FFFFFF' : pal.base;
      ctx.fillRect(
        Math.round(p.x - innerHalf + 1),
        Math.round(p.y - innerHalf + 1),
        innerW - 2,
        innerW - 3,
      );

      if (!flash && i !== pixelPts.length - 1) {
        ctx.fillStyle = pal.belly;
        ctx.fillRect(Math.round(p.x - 2), Math.round(p.y + innerHalf - 2), 4, 1);
      }
      if (!flash) {
        ctx.fillStyle = i % 2 === 0 ? pal.light : pal.spot;
        ctx.fillRect(Math.round(p.x - 1), Math.round(p.y - innerHalf + 2), 3, 2);
      }
    }

    const headPt = pixelPts[0];
    const hPal = this.snake[0].palette;
    const isFlash = this.biteFlashTimer > 0 || (this.wallGraceActive && Math.floor(this.elapsed * 20) % 2 === 0);

    const nearFruit = this.fruits.some(
      (f) => Math.abs(f.x - this.snake[0].x) + Math.abs(f.y - this.snake[0].y) <= 2,
    );
    const showTongue =
      this.state !== 'GAME_OVER' &&
      !this.wallGraceActive &&
      (nearFruit
        ? Math.sin(this.tongueTimer * 22) > 0.1
        : Math.sin(this.tongueTimer * 2.8) > 0.92);

    if (showTongue) this.renderTongue(ctx, headPt.x, headPt.y, this.direction);

    const chompBoost = this.chompTimer > 0 ? Math.sin((this.chompTimer / 0.16) * Math.PI) * 2.2 : 0;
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

  private handleTouchStart = (e: TouchEvent): void => {
    if (this.state !== 'PLAYING' || e.touches.length === 0) return;
    this.touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (this.state !== 'PLAYING' || !this.touchStart || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - this.touchStart.x;
    const dy = e.changedTouches[0].clientY - this.touchStart.y;
    this.touchStart = null;
    // Increased swipe deadzone (34px) to reduce accidental twitch turns near corners
    if (Math.hypot(dx, dy) < 34) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.queueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      this.queueDirection(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.canvas.addEventListener('touchend', this.handleTouchEnd, { passive: true });
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
  }
}
