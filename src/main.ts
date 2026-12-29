import './styles/main.css';
import { Engine } from './core/Engine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;

if (!canvas) {
  throw new Error('Could not find #game-canvas element.');
}

const engine = new Engine(canvas);

engine.start().catch((err: unknown) => {
  console.error('Failed to initialize WILD TERRAIN 4x4:', err);
});

window.addEventListener('beforeunload', () => {
  engine.dispose();
});
