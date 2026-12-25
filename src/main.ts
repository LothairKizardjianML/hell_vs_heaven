import { loadRock } from './scenery/rock';
import { openBank } from './audio/bank';
import { setVolume, unlockAudio } from './audio/engine';
import { beat } from './core/beat';
import { settings } from './core/settings';
import { Input } from './input/input';
import { showGallery } from './render/gallery';
import { Game, SCREEN_H, SCREEN_W } from './scenes/game';
import { TitleScene } from './scenes/title';

const STEP = 1000 / 60;
const RUN_SECONDS = 5 * 60;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const params = new URLSearchParams(location.search);

function start(): void {
  const g = canvas.getContext('2d', { alpha: false })!;
  let scale = 1;

  // The picture is drawn at a whole multiple of its size, then fitted to the window.
  const resize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(window.innerWidth / SCREEN_W, window.innerHeight / SCREEN_H);
    scale = Math.max(1, Math.min(4, Math.ceil(fit * dpr - 0.15)));
    canvas.width = SCREEN_W * scale;
    canvas.height = SCREEN_H * scale;
    canvas.style.width = `${Math.floor(SCREEN_W * fit)}px`;
    canvas.style.height = `${Math.floor(SCREEN_H * fit)}px`;
  };
  window.addEventListener('resize', resize);
  resize();

  const input = new Input(window);
  setVolume('music', settings.music);
  setVolume('sfx', settings.sfx);
  setVolume('ambience', settings.ambience);
  input.onGesture = () => void unlockAudio();

  // `?time=30` shortens phase 1, which helps when testing phase 2.
  const asked = Number(params.get('time'));
  const game = new Game(input, asked > 0 ? asked : RUN_SECONDS);
  game.scene = new TitleScene(game);

  let last = performance.now();
  let behind = 0;
  const frame = (now: number): void => {
    behind = Math.min(behind + now - last, 100);
    last = now;
    while (behind >= STEP) {
      beat.n++;
      game.update();

      behind -= STEP;
    }
    beat.part = behind / STEP;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    game.draw(g);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  canvas.focus();
  if (import.meta.env.DEV) Object.assign(window, { game });
}

// Sounds are made away from the page, so they can start before anything else.
openBank();
if (params.has('listen')) {
  document.getElementById('loading')?.remove();
  void import('./audio/listen').then((m) => m.showListeningRoom(canvas));
} else if (params.has('gallery')) {
  document.getElementById('loading')?.remove();
  showGallery(canvas);
} else {
  // The page gets to show that it is loading first.
  requestAnimationFrame(() =>
    setTimeout(() => {
      void loadRock().then(() => {
        start();
        document.getElementById('loading')?.remove();
      });
    }),
  );
}
