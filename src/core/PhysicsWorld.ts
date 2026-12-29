import RAPIER from '@dimforge/rapier3d-compat';

export class PhysicsWorld {
  public world: RAPIER.World | null = null;
  private isInitialized = false;

  public async init(): Promise<void> {
    if (this.isInitialized) return;
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });
    this.isInitialized = true;
  }

  public addStaticGround(width: number, depth: number): void {
    if (!this.world) return;
    const groundBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0);
    const groundBody = this.world.createRigidBody(groundBodyDesc);
    const groundColliderDesc = RAPIER.ColliderDesc.cuboid(width / 2, 0.5, depth / 2);
    this.world.createCollider(groundColliderDesc, groundBody);
  }

  public step(): void {
    if (!this.world) return;
    this.world.step();
  }

  public dispose(): void {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.isInitialized = false;
  }
}
