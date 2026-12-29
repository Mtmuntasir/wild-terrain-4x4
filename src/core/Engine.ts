import * as THREE from 'three';
import { BaseScene } from '../scene/BaseScene';
import { PhysicsWorld } from './PhysicsWorld';

export class Engine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly baseScene: BaseScene;
  private readonly physics: PhysicsWorld;
  private animationFrameId: number | null = null;
  private isDisposed = false;
  private elapsedTime = 0;
  private lastTimestamp = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });

    // Adaptive pixel ratio capped for smooth mobile WebGL performance
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 450);
    this.camera.position.set(10, 6.5, 13);
    this.camera.lookAt(0, 0.8, 0);

    this.baseScene = new BaseScene();
    this.physics = new PhysicsWorld();

    this.handleResize();
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleResize, { passive: true });
  }

  public async start(): Promise<void> {
    await this.physics.init();
    this.physics.addStaticGround(240, 240);
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private readonly handleResize = (): void => {
    const width = Math.max(window.innerWidth, 1);
    const height = Math.max(window.innerHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  };

  private readonly loop = (timestamp: number): void => {
    if (this.isDisposed) return;

    this.animationFrameId = requestAnimationFrame(this.loop);

    const delta = Math.min((timestamp - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = timestamp;
    this.elapsedTime += delta;

    // Gentle orbit around the base reference point to confirm live 3D rendering
    const radius = 14;
    const angle = this.elapsedTime * 0.22;
    this.camera.position.set(
      Math.cos(angle) * radius,
      5.5,
      Math.sin(angle) * radius
    );
    this.camera.lookAt(0, 0.8, 0);

    this.physics.step();
    this.renderer.render(this.baseScene.scene, this.camera);
  };

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);

    this.baseScene.dispose();
    this.physics.dispose();
    this.renderer.dispose();
  }
}
