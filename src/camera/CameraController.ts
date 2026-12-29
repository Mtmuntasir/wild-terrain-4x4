import * as THREE from 'three';
import type { CameraMode } from '../core/types';
import type { VehicleMesh } from '../vehicles/VehicleMesh';

export class CameraController {
  public mode: CameraMode = 'chase';
  private readonly currentPos = new THREE.Vector3(0, 6, -10);
  private readonly lookAtPos = new THREE.Vector3();

  public toggle(): CameraMode {
    this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
    return this.mode;
  }

  public update(dt: number, camera: THREE.PerspectiveCamera, vehicle: VehicleMesh): void {
    if (this.mode === 'chase') {
      const desiredPos = new THREE.Vector3(0, 3.6, -8.2).applyQuaternion(vehicle.root.quaternion).add(vehicle.root.position);
      this.currentPos.lerp(desiredPos, Math.min(1, dt * 6.5));
      camera.position.copy(this.currentPos);

      const desiredLook = new THREE.Vector3(0, 0.9, 3.2).applyQuaternion(vehicle.root.quaternion).add(vehicle.root.position);
      this.lookAtPos.lerp(desiredLook, Math.min(1, dt * 10));
      camera.lookAt(this.lookAtPos);
    } else {
      const worldPos = new THREE.Vector3();
      vehicle.cockpitAnchor.getWorldPosition(worldPos);
      camera.position.copy(worldPos);

      const forward = new THREE.Vector3(0, 0.55, 10).applyQuaternion(vehicle.root.quaternion).add(vehicle.root.position);
      camera.lookAt(forward);
    }
  }
}
