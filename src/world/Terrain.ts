import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { SurfaceType } from '../core/types';

export class Terrain {
  public readonly size = 240;
  public readonly segments = 96;
  public readonly waterLevel = -1.2;
  public readonly mesh: THREE.Mesh;
  public readonly waterMesh: THREE.Mesh;
  public readonly propsGroup = new THREE.Group();

  private readonly heights: Float32Array;

  constructor(rapier: typeof RAPIER, world: RAPIER.World) {
    const vertsPerSide = this.segments + 1;
    this.heights = new Float32Array(vertsPerSide * vertsPerSide);

    const geometry = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geometry.rotateX(-Math.PI / 2);

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.sampleHeight(x, z);
      pos.setY(i, y);

      // Column-major index for Rapier heightfield
      const col = Math.floor(i % vertsPerSide);
      const row = Math.floor(i / vertsPerSide);
      this.heights[col * vertsPerSide + row] = y;

      const surface = this.getSurfaceAt(x, z, y);
      if (surface === 'WATER' || surface === 'MUD') {
        color.setHex(0x4f3e2c);
      } else if (surface === 'ROCK') {
        color.setHex(0x666a65);
      } else if (surface === 'DIRT') {
        color.setHex(0x7c5f3f);
      } else {
        color.setHex(0x2e5b34);
      }
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = true;

    // Rapier static heightfield collider
    const scale = { x: this.size, y: 1.0, z: this.size };
    const colliderDesc = rapier.ColliderDesc.heightfield(
      this.segments,
      this.segments,
      this.heights,
      scale
    ).setFriction(0.95);
    world.createCollider(colliderDesc);

    // River / shallow crossing water plane
    const waterGeo = new THREE.PlaneGeometry(this.size, this.size);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1d5f6b,
      transparent: true,
      opacity: 0.72,
      roughness: 0.18,
      metalness: 0.25
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = this.waterLevel;
    this.waterMesh.receiveShadow = true;

    this.populateJungleProps();
  }

  public sampleHeight(x: number, z: number): number {
    // Keep spawn basin flat around (0, 0)
    const distFromCenter = Math.hypot(x, z);
    const spawnBlend = THREE.MathUtils.smoothstep(distFromCenter, 8, 28);

    const hill1 = Math.sin(x * 0.032) * Math.cos(z * 0.028) * 9.5;
    const hill2 = Math.sin(x * 0.075 + 1.2) * Math.sin(z * 0.068 - 0.5) * 3.8;
    const ridge = Math.abs(Math.sin((x + z) * 0.018)) * 12.0;

    // Winding river valley running roughly along z
    const riverCenter = Math.sin(z * 0.04) * 28 + 22;
    const riverDist = Math.abs(x - riverCenter);
    const riverCarve = riverDist < 14 ? (1 - riverDist / 14) * 6.5 : 0;

    return (hill1 + hill2 + ridge - riverCarve) * spawnBlend;
  }

  public getSurfaceAt(x: number, z: number, y?: number): SurfaceType {
    const h = y ?? this.sampleHeight(x, z);
    if (h < this.waterLevel + 0.15) return 'WATER';
    if (h < this.waterLevel + 1.3) return 'MUD';
    if (h > 10.5) return 'ROCK';
    const trail = Math.abs(Math.sin(z * 0.03) * 18 - x);
    if (trail < 4.5) return 'DIRT';
    return 'GRASS';
  }

  private populateJungleProps(): void {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.95 });
    const leafGeo = new THREE.ConeGeometry(1.9, 4.2, 7);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f4f28, roughness: 0.85 });

    const count = 90;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, count);
    trunks.castShadow = true;
    leaves.castShadow = true;

    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < 240 && placed < count; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453 % 1) * (this.size * 0.8) - this.size * 0.4;
      const z = (Math.sin(i * 78.233) * 43758.5453 % 1) * (this.size * 0.8) - this.size * 0.4;
      if (Math.hypot(x, z) < 18) continue;
      const y = this.sampleHeight(x, z);
      if (y < this.waterLevel + 1.2) continue;

      const s = 0.85 + Math.abs(Math.sin(i * 3.1)) * 0.7;
      dummy.position.set(x, y + 1.5 * s, z);
      dummy.scale.setScalar(s);
      dummy.rotation.y = i * 1.1;
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(x, y + 4.2 * s, z);
      dummy.updateMatrix();
      leaves.setMatrixAt(placed, dummy.matrix);
      placed++;
    }

    trunks.count = placed;
    leaves.count = placed;
    this.propsGroup.add(trunks, leaves);
  }
}
