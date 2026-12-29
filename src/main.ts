import { GameEngine } from './game/GameEngine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const engine = new GameEngine(canvas);

engine.init().catch((err) => {
  const txt = document.getElementById('loading-text');
  if (txt) txt.textContent = `Init failed: ${err instanceof Error ? err.message : String(err)}`;
  console.error(err);
});
