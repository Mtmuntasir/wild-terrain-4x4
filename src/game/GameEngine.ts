import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Terrain } from '../world/Terrain';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { VehicleMesh } from '../vehicles/VehicleMesh';
import { CameraController } from '../camera/CameraController';
import { InputManager } from '../controls/InputManager';

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraCtrl = new CameraController();

  private world!: RAPIER.World;
  private terrain!: Terrain;
  private vehiclePhysics!: VehiclePhysics;
  private vehicleMesh!: VehicleMesh;
  private input!: InputManager;

  private lastTime = 0;
  private readonly speedEl = document.getElementById('hud-speed')!;
  private readonly gearEl = document.getElementById('hud-gear')!;
  private readonly rpmEl = document.getElementById('hud-rpm')!;
  private readonly fuelEl = document.getElementById('hud-fuel')!;
  private readonly surfaceEl = document.getElementById('hud-surface')!;
  private readonly lightsBtn = document.getElementById('btn-lights')!;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x95b8c2);
    this.scene.fog = new THREE.FogExp2(0x95b8c2, 0.0068);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 420);

    const hemi = new THREE.HemisphereLight(0xd9f0ff, 0x3b4d30, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.9);
    sun.position.set(55, 90, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 220;
    const d = 75;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    window.addEventListener('resize', () => this.onResize());
  }

  public async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

    this.terrain = new Terrain(RAPIER, this.world);
    this.scene.add(this.terrain.mesh, this.terrain.waterMesh, this.terrain.propsGroup);

    this.vehiclePhysics = new VehiclePhysics(RAPIER, this.world, this.terrain);
    this.vehicleMesh = new VehicleMesh(this.scene);
    this.scene.add(this.vehicleMesh.root);

    this.input = new InputManager({
      onToggleCamera: () => this.cameraCtrl.toggle(),
      onToggleLights: () => {
        const on = this.vehicleMesh.toggleHeadlights();
        this.lightsBtn.classList.toggle('active', on);
      },
      onRecover: () => this.vehiclePhysics.recover()
    });

    document.getElementById('loading')?.classList.add('hidden');
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    const telemetry = this.vehiclePhysics.step(dt, this.input.getState());
    this.world.step();

    const pos = this.vehiclePhysics.chassisBody.translation();
    const rot = this.vehiclePhysics.chassisBody.rotation();
    this.vehicleMesh.sync(pos, rot, telemetry);
    this.cameraCtrl.update(dt, this.camera, this.vehicleMesh);

    this.speedEl.textContent = String(telemetry.speedKmh);
    this.gearEl.textContent = telemetry.gear;
    this.rpmEl.textContent = String(telemetry.rpm);
    this.fuelEl.textContent = `${telemetry.fuel}%`;
    this.surfaceEl.textContent = telemetry.surface;

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
