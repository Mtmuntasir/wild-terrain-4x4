import * as THREE from 'three';

export class BaseScene {
  public readonly scene: THREE.Scene;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.scene = new THREE.Scene();

    // Bandarban misty mountain atmosphere
    const fogColor = new THREE.Color('#8eb0a6');
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2('#8eb0a6', 0.0085);

    this.setupSky();
    this.setupLighting();
    this.setupGround();
  }

  private setupSky(): void {
    const skyGeo = new THREE.SphereGeometry(280, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#2c5d78') },
        bottomColor: { value: new THREE.Color('#b6cfc4') }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float t = clamp(pow(max(h, 0.0), 0.65), 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }
      `
    });

    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyDome);
    this.disposables.push(skyGeo, skyMat);
  }

  private setupLighting(): void {
    const hemiLight = new THREE.HemisphereLight('#d6ebe2', '#2f3d28', 0.9);
    hemiLight.position.set(0, 60, 0);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2d6', 2.0);
    sunLight.position.set(45, 70, 35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 200;
    const shadowExtent = 55;
    sunLight.shadow.camera.left = -shadowExtent;
    sunLight.shadow.camera.right = shadowExtent;
    sunLight.shadow.camera.top = shadowExtent;
    sunLight.shadow.camera.bottom = -shadowExtent;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);
  }

  private setupGround(): void {
    const groundGeo = new THREE.PlaneGeometry(240, 240, 24, 24);
    groundGeo.rotateX(-Math.PI / 2);

    const groundMat = new THREE.MeshStandardMaterial({
      color: '#4f5a38',
      roughness: 0.92,
      metalness: 0.02
    });

    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(120, 40, '#2a3620', '#3d4c2f');
    gridHelper.position.y = 0.02;
    this.scene.add(gridHelper);

    // Reference marker block for spatial orientation
    const markerGeo = new THREE.BoxGeometry(2.2, 1.4, 4.4);
    const markerMat = new THREE.MeshStandardMaterial({
      color: '#c95c2b',
      roughness: 0.45,
      metalness: 0.25
    });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.set(0, 0.7, 0);
    marker.castShadow = true;
    marker.receiveShadow = true;
    this.scene.add(marker);

    this.disposables.push(groundGeo, groundMat, markerGeo, markerMat);
  }

  public dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
  }
}
