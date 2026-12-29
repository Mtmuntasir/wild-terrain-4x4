import * as THREE from 'three';
import type { VehicleTelemetry } from '../core/types';

export class VehicleMesh {
  public readonly root = new THREE.Group();
  public readonly cockpitAnchor = new THREE.Object3D();
  public readonly steeringWheel: THREE.Mesh;
  public readonly wheels: THREE.Group[] = [];
  private readonly headlights: THREE.SpotLight[] = [];
  private lightsOn = false;

  constructor(scene: THREE.Scene) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x265c45, roughness: 0.4, metalness: 0.35 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a1d1c, roughness: 0.85, metalness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x8cb8c4, roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.55 });

    // Lower chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.4), bodyMat);
    chassis.position.y = 0.08;
    chassis.castShadow = true;
    this.root.add(chassis);

    // Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.78, 2.2), bodyMat);
    cabin.position.set(0, 0.78, -0.2);
    cabin.castShadow = true;
    this.root.add(cabin);

    // Windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 0.08), glassMat);
    windshield.position.set(0, 0.78, 0.88);
    windshield.rotation.x = -0.22;
    this.root.add(windshield);

    // Bumpers
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.35), trimMat);
    frontBumper.position.set(0, -0.18, 2.25);
    this.root.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.3), trimMat);
    rearBumper.position.set(0, -0.16, -2.22);
    this.root.add(rearBumper);

    // Cockpit anchor & steering wheel
    this.cockpitAnchor.position.set(0.42, 0.86, 0.22);
    this.root.add(this.cockpitAnchor);

    this.steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 16), trimMat);
    this.steeringWheel.position.set(0.42, 0.58, 0.62);
    this.root.add(this.steeringWheel);

    // Headlights
    for (const side of [-0.68, 0.68]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
      lamp.position.set(side, 0.18, 2.22);
      this.root.add(lamp);

      const spot = new THREE.SpotLight(0xfff1cc, 0, 42, Math.PI / 5, 0.45, 1.2);
      spot.position.set(side, 0.2, 2.25);
      const target = new THREE.Object3D();
      target.position.set(side, -0.4, 14);
      this.root.add(target);
      spot.target = target;
      this.root.add(spot);
      this.headlights.push(spot);
    }

    // 4 Independent wheel meshes in world space
    const tireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a19, roughness: 0.92 });
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 8);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa39f, roughness: 0.35, metalness: 0.7 });

    for (let i = 0; i < 4; i++) {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wg.add(tire, rim);
      scene.add(wg);
      this.wheels.push(wg);
    }
  }

  public sync(
    pos: { x: number; y: number; z: number },
    rot: { x: number; y: number; z: number; w: number },
    telemetry: VehicleTelemetry
  ): void {
    this.root.position.set(pos.x, pos.y, pos.z);
    this.root.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    this.steeringWheel.rotation.z = -telemetry.steerAngle * 2.5;

    const baseQuat = this.root.quaternion;
    for (let i = 0; i < 4; i++) {
      const tw = telemetry.wheels[i];
      const wg = this.wheels[i];
      wg.position.set(tw.worldPos.x, tw.worldPos.y, tw.worldPos.z);

      const steerQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tw.steerAngle);
      const spinQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tw.rotation);
      wg.quaternion.copy(baseQuat).multiply(steerQuat).multiply(spinQuat);
    }
  }

  public toggleHeadlights(): boolean {
    this.lightsOn = !this.lightsOn;
    for (const s of this.headlights) {
      s.intensity = this.lightsOn ? 85 : 0;
    }
    return this.lightsOn;
  }
}
