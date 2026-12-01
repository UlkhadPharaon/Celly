import * as THREE from 'three';

const SIDES = 12;
const RINGS = 19; // Six spans per bone, including an exact ring at each intermediate joint.
const ANGLES = Array.from({ length: SIDES + 1 }, (_, i) => {
  const a = (i * Math.PI * 2) / SIDES;
  return [Math.cos(a), Math.sin(a)] as const;
});

/** A continuous, tapered surface following the four tracked knuckles of a finger. */
export class FingerSurface {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly curve = new THREE.CatmullRomCurve3(
    Array.from({ length: 4 }, () => new THREE.Vector3()),
    false,
    'catmullrom',
    0.32
  );
  private readonly position = new THREE.BufferAttribute(
    new Float32Array(RINGS * (SIDES + 1) * 3), 3
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly center = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly across = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  readonly mesh: THREE.Mesh;

  constructor(material: THREE.Material, private readonly base: number, private readonly radius: number) {
    const indices: number[] = [];
    const uv: number[] = [];
    for (let ring = 0; ring < RINGS; ring++) {
      for (let side = 0; side <= SIDES; side++) {
        uv.push(side / SIDES, ring / (RINGS - 1));
        if (ring === RINGS - 1 || side === SIDES) continue;
        const a = ring * (SIDES + 1) + side;
        const b = a + SIDES + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geometry.setIndex(indices);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  update(points: THREE.Vector3[], normal: THREE.Vector3, scale: number): void {
    for (let i = 0; i < 4; i++) this.curve.points[i].copy(points[this.base + i]);
    this.across.set(0, 0, 0);
    for (let ring = 0; ring < RINGS; ring++) {
      const t = ring / (RINGS - 1);
      this.curve.getPoint(t, this.center);
      this.curve.getTangent(t, this.tangent);
      if (this.tangent.lengthSq() < 0.5) this.tangent.set(0, 1, 0);
      // Parallel-transport the radial frame down the finger instead of twisting the surface
      // independently at each joint as the hand rotates.
      if (ring === 0) this.across.crossVectors(this.tangent, normal);
      else this.across.addScaledVector(this.tangent, -this.across.dot(this.tangent));
      if (this.across.lengthSq() < 1e-5) {
        if (Math.abs(this.tangent.x) < 0.8) this.across.set(1, 0, 0);
        else this.across.set(0, 1, 0);
        this.across.addScaledVector(this.tangent, -this.across.dot(this.tangent));
      }
      this.across.normalize();
      this.up.crossVectors(this.tangent, this.across);
      const cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.83) / 0.17), 2)));
      const joints = 1 + 0.11 * Math.pow(Math.cos(t * 3 * Math.PI), 6);
      const radius = this.radius * scale * (1 - 0.36 * t) * joints * cap;
      for (let side = 0; side <= SIDES; side++) {
        const [c, s] = ANGLES[side];
        const w = c * radius;
        const h = s * radius * 0.86;
        this.position.setXYZ(ring * (SIDES + 1) + side,
          this.center.x + w * this.across.x + h * this.up.x,
          this.center.y + w * this.across.y + h * this.up.y,
          this.center.z + w * this.across.z + h * this.up.z);
      }
    }
    this.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

export function hologramMaterial(color: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) }, opacity: { value: 0.82 }, pulse: { value: 0 } },
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    vertexShader: /* glsl */ `
      varying vec3 surfaceNormal;
      varying vec3 eye;
      varying vec2 surfaceUv;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        eye = -p.xyz;
        surfaceNormal = normalMatrix * normal;
        surfaceUv = uv;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      uniform float opacity;
      uniform float pulse;
      varying vec3 surfaceNormal;
      varying vec3 eye;
      varying vec2 surfaceUv;
      void main() {
        vec3 n = normalize(surfaceNormal);
        float facing = abs(dot(n, normalize(eye)));
        float rim = pow(1.0 - facing, 2.3);
        vec2 grid = surfaceUv * vec2(10.0, 15.0);
        grid.x += 0.5 * mod(floor(grid.y), 2.0);
        float node = 1.0 - smoothstep(0.08, 0.24, length(fract(grid) - 0.5));
        float light = 0.10 + 0.18 * max(dot(n, vec3(-0.42, 0.56, 0.71)), 0.0);
        vec3 ink = tint * (light + 1.15 * rim + node * 0.32 + pulse * 0.22);
        ink += vec3(0.30, 0.52, 0.64) * rim * rim;
        gl_FragColor = vec4(ink, opacity * (0.62 + 0.38 * rim));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
