import type { InputState } from '../core/types';

export interface ActionCallbacks {
  onToggleCamera: () => void;
  onToggleLights: () => void;
  onRecover: () => void;
}

export class InputManager {
  private readonly keys = new Set<string>();
  private touchLeft = false;
  private touchRight = false;
  private touchGas = false;
  private touchBrake = false;
  private touchHandbrake = false;

  constructor(callbacks: ActionCallbacks) {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (code === 'KeyC') callbacks.onToggleCamera();
      if (code === 'KeyH') callbacks.onToggleLights();
      if (code === 'KeyR') callbacks.onRecover();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.bindHold('btn-left', (v) => (this.touchLeft = v));
    this.bindHold('btn-right', (v) => (this.touchRight = v));
    this.bindHold('btn-gas', (v) => (this.touchGas = v));
    this.bindHold('btn-brake', (v) => (this.touchBrake = v));
    this.bindHold('btn-handbrake', (v) => (this.touchHandbrake = v));

    document.getElementById('btn-cam')?.addEventListener('click', callbacks.onToggleCamera);
    document.getElementById('btn-lights')?.addEventListener('click', callbacks.onToggleLights);
    document.getElementById('btn-recover')?.addEventListener('click', callbacks.onRecover);
  }

  private bindHold(id: string, setter: (v: boolean) => void): void {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e: Event) => { e.preventDefault(); setter(true); el.classList.add('pressed'); };
    const off = (e: Event) => { e.preventDefault(); setter(false); el.classList.remove('pressed'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }

  public getState(): InputState {
    const throttle = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchGas ? 1 : 0;
    const brake = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchBrake ? 1 : 0;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchLeft ? 1 : 0;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchRight ? 1 : 0;
    const handbrake = this.keys.has('Space') || this.touchHandbrake;

    return { throttle, brake, steer: right - left, handbrake };
  }
}
