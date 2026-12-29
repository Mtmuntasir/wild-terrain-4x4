import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { InputState, SurfaceType, VehicleTelemetry, WheelTelemetry } from '../core/types';
import type { Terrain } from '../world/Terrain';

interface WheelSpec {
  localPos: THREE.Vector3;
  isFront: boolean;
  isDriven: boolean;
  rotation: number;
  steerAngle: number;
  compression: number;
  grounded: boolean;
  worldPos: THREE.Vector3;
}

export class VehiclePhysics {
  public readonly chassisBody: RAPIER.RigidBody;
  public readonly wheelRadius = 0.48;
  public readonly suspensionRest = 0.72;
  private readonly springStiffness = 28.0;
  private readonly damperStrength = 5.2;
  private readonly engineForce = 24.0;
  private readonly brakeForce = 18.0;
  private readonly maxSteer = 0.48;

  private readonly wheels: WheelSpec[];
  private readonly rapier: typeof RAPIER;
  private readonly world: RAPIER.World;
  private readonly terrain: Terrain;

  private fuel = 100;
  private currentSteer = 0;

  constructor(rapier: typeof RAPIER, world: RAPIER.World, terrain: Terrain) {
    this.rapier = rapier;
    this.world = world;
    this.terrain = terrain;

    const bodyDesc = rapier.RigidBodyDesc.dynamic()
      .setTranslation(0, 3.2, 0)
      .setLinearDamping(0.25)
      .setAngularDamping(0.85);
    this.chassisBody = world.createRigidBody(bodyDesc);

    const colliderDesc = rapier.ColliderDesc.cuboid(1.0, 0.55, 2.2)
      .setDensity(1.3)
      .setFriction(0.6);
    world.createCollider(colliderDesc, this.chassisBody);

    this.wheels = [
      { localPos: new THREE.Vector3(-0.98, -0.25, 1.38), isFront: true, isDriven: true, rotation: 0, steerAngle: 0, compression: 0, grounded: false, worldPos: new THREE.Vector3() },
      { localPos: new THREE.Vector3(0.98, -0.25, 1.38), isFront: true, isDriven: true, rotation: 0, steerAngle: 0, compression: 0, grounded: false, worldPos: new THREE.Vector3() },
      { localPos: new THREE.Vector3(-0.98, -0.25, -1.35), isFront: false, isDriven: true, rotation: 0, steerAngle: 0, compression: 0, grounded: false, worldPos: new THREE.Vector3() },
      { localPos: new THREE.Vector3(0.98, -0.25, -1.35), isFront: false, isDriven: true, rotation: 0, steerAngle: 0, compression: 0, grounded: false, worldPos: new THREE.Vector3() }
    ];
  }

  public step(dt: number, input: InputState): VehicleTelemetry {
    const pos = this.chassisBody.translation();
    const rot = this.chassisBody.rotation();
    const vel = this.chassisBody.linvel();

    const chassisPos = new THREE.Vector3(pos.x, pos.y, pos.z);
    const chassisQuat = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(chassisQuat);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(chassisQuat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(chassisQuat);
    const linearVel = new THREE.Vector3(vel.x, vel.y, vel.z);

    // Smooth steering response
    const targetSteer = -input.steer * this.maxSteer;
    this.currentSteer = THREE.MathUtils.lerp(this.currentSteer, targetSteer, Math.min(1, dt * 8));

    const surface: SurfaceType = this.terrain.getSurfaceAt(pos.x, pos.z);
    const gripFactor =
      surface === 'MUD' ? 0.58 :
      surface === 'WATER' ? 0.52 :
      surface === 'ROCK' ? 0.85 : 0.95;

    const dragFactor =
      surface === 'WATER' ? 0.94 :
      surface === 'MUD' ? 0.96 : 1.0;

    let groundedCount = 0;
    const forwardSpeed = linearVel.dot(forward);

    for (const w of this.wheels) {
      w.steerAngle = w.isFront ? this.currentSteer : 0;
      const worldAttach = w.localPos.clone().applyQuaternion(chassisQuat).add(chassisPos);
      const rayDir = up.clone().negate();

      const ray = new this.rapier.Ray(
        { x: worldAttach.x, y: worldAttach.y, z: worldAttach.z },
        { x: rayDir.x, y: rayDir.y, z: rayDir.z }
      );
      const hit = this.world.castRay(ray, this.suspensionRest + this.wheelRadius, true, undefined, undefined, undefined, this.chassisBody);

      if (hit) {
        groundedCount++;
        w.grounded = true;
        const dist = hit.timeOfImpact;
        const springLen = Math.max(0.05, dist - this.wheelRadius);
        const compression = Math.max(0, this.suspensionRest - springLen);
        const velAtPoint = new THREE.Vector3();
        const r = worldAttach.clone().sub(chassisPos);
        const angVel = this.chassisBody.angvel();
        const omega = new THREE.Vector3(angVel.x, angVel.y, angVel.z);
        velAtPoint.copy(linearVel).add(omega.cross(r));

        const springForce = compression * this.springStiffness - velAtPoint.dot(up) * this.damperStrength;
        const forceVec = up.clone().multiplyScalar(Math.max(0, springForce) * dt * 60 * 0.16);
        this.chassisBody.applyImpulseAtPoint(
          { x: forceVec.x, y: forceVec.y, z: forceVec.z },
          { x: worldAttach.x, y: worldAttach.y, z: worldAttach.z },
          true
        );

        w.worldPos.copy(worldAttach).addScaledVector(rayDir, springLen);

        // Steering direction vectors
        const wheelQuat = chassisQuat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.steerAngle));
        const wheelFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(wheelQuat);
        const wheelRight = new THREE.Vector3(1, 0, 0).applyQuaternion(wheelQuat);

        // Lateral traction impulse
        const latSpeed = velAtPoint.dot(wheelRight);
        const latGrip = input.handbrake && !w.isFront ? 0.15 : gripFactor;
        const latImpulse = wheelRight.multiplyScalar(-latSpeed * latGrip * 0.42);
        this.chassisBody.applyImpulseAtPoint(
          { x: latImpulse.x, y: latImpulse.y, z: latImpulse.z },
          { x: worldAttach.x, y: worldAttach.y, z: worldAttach.z },
          true
        );

        // Drive & brake impulse
        let drive = 0;
        if (this.fuel > 0 && w.isDriven) {
          drive += input.throttle * this.engineForce * gripFactor;
        }
        if (input.brake > 0) {
          if (forwardSpeed > 1.2) {
            drive -= input.brake * this.brakeForce;
          } else {
            drive -= input.brake * this.engineForce * 0.55; // Reverse
          }
        }
        if (input.handbrake) {
          drive -= Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed), 1.0) * 16;
        }
        const driveImpulse = wheelFwd.multiplyScalar(drive * dt * 0.85);
        this.chassisBody.applyImpulseAtPoint(
          { x: driveImpulse.x, y: driveImpulse.y, z: driveImpulse.z },
          { x: worldAttach.x, y: worldAttach.y, z: worldAttach.z },
          true
        );

        w.rotation += (forwardSpeed / this.wheelRadius) * dt;
      } else {
        w.grounded = false;
        w.worldPos.copy(worldAttach).addScaledVector(rayDir, this.suspensionRest);
      }
    }

    // Apply mud/water resistance
    if (dragFactor < 1 && groundedCount > 0) {
      this.chassisBody.setLinvel(
        { x: vel.x * dragFactor, y: vel.y, z: vel.z * dragFactor },
        true
      );
    }

    // Fuel consumption
    if (input.throttle > 0.05 && this.fuel > 0) {
      this.fuel = Math.max(0, this.fuel - dt * 0.12 * input.throttle);
    }

    const speedKmh = Math.round(Math.abs(forwardSpeed) * 3.6);
    const gear = forwardSpeed < -0.6 ? 'R' : speedKmh < 1 ? 'N' : speedKmh < 22 ? '1' : speedKmh < 45 ? '2' : speedKmh < 70 ? '3' : '4';
    const rpm = Math.round(850 + ((speedKmh % 25) / 25) * 3600 + input.throttle * 900);
    const isRolledOver = up.y < 0.35;

    const wheelTelemetry: WheelTelemetry[] = this.wheels.map((w) => ({
      worldPos: { x: w.worldPos.x, y: w.worldPos.y, z: w.worldPos.z },
      suspensionLength: this.suspensionRest,
      grounded: w.grounded,
      rotation: w.rotation,
      steerAngle: w.steerAngle
    }));

    // Unused variable guard
    void right;

    return {
      speedKmh,
      gear,
      rpm: Math.min(6200, rpm),
      fuel: Math.round(this.fuel),
      surface,
      isRolledOver,
      steerAngle: this.currentSteer,
      wheels: wheelTelemetry
    };
  }

  public recover(): void {
    const pos = this.chassisBody.translation();
    const safeY = this.terrain.sampleHeight(pos.x, pos.z) + 3.0;
    this.chassisBody.setTranslation({ x: pos.x, y: safeY, z: pos.z }, true);
    this.chassisBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
}
