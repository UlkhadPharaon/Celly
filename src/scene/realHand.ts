import * as THREE from 'three';
import type { HandSide, Vec3 } from '../types';
import { clamp, damp } from '../core/math';
import { glowTexture } from './textures';
import { createPalmBasis, palmBasisInto } from './handMath';
import { FingerSurface, hologramMaterial } from './handSurface';

const FINGERS = [[1, 0.017], [5, 0.013], [9, 0.0135], [13, 0.0125], [17, 0.011]] as const;

const FINGERTIP_INDICES = [4, 8, 12, 16, 20] as const;
const FINGERTIP_PREV = [3, 7, 11, 15, 19] as const;
const FINGERTIP_RADII = [0.0088, 0.0072, 0.0074, 0.0068, 0.0058] as const;

const UP = new THREE.Vector3(0, 1, 0);
const GLOW_COLOR = new THREE.Color('#69ecff');
const PALM_RING = [0, 1, 5, 9, 13, 17] as const;

/**
 * Dynamic sculpted palm mesh built from 6 dorsal + 6 palmar + 2 center-arch vertices
 * driven directly by MediaPipe landmarks [0, 1, 5, 9, 13, 17] and the palm normal.
 * Zero per-frame allocations: updates its Float32Array position buffer in place.
 */
function createPalmMesh(material: THREE.Material): {
  mesh: THREE.Mesh;
  positions: Float32Array;
  geo: THREE.BufferGeometry;
} {
  // 14 vertices:
  // 0..5: dorsal ring [0(wrist), 1(cmc), 5(idx), 9(mid), 13(ring), 17(pinky)]
  // 6..11: palmar ring [0, 1, 5, 9, 13, 17]
  // 12: dorsal center arch, 13: palmar center hollow
  const positions = new Float32Array(14 * 3);
  const indices = [
    // Dorsal fan (top surface, normal = +palmY)
    12, 0, 1,
    12, 1, 2,
    12, 2, 3,
    12, 3, 4,
    12, 4, 5,
    12, 5, 0,
    // Palmar fan (bottom surface, normal = -palmY)
    13, 7, 6,
    13, 8, 7,
    13, 9, 8,
    13, 10, 9,
    13, 11, 10,
    13, 6, 11,
    // Side walls around the palm perimeter (0->1->2->3->4->5->0)
    0, 6, 7, 0, 7, 1,
    1, 7, 8, 1, 8, 2,
    2, 8, 9, 2, 9, 3,
    3, 9, 10, 3, 10, 4,
    4, 10, 11, 4, 11, 5,
    5, 11, 6, 5, 6, 0
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  const uv = [0.5, 0, 0, 0.38, 0.13, 0.78, 0.43, 1, 0.7, 0.9, 1, 0.67];
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([...uv, ...uv, 0.5, 0.57, 0.5, 0.57], 2));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, positions, geo };
}

/**
 * Purpose-built, MediaPipe-native sculpted 3D human hand.
 *
 * Every joint, tapered phalanx, fingernail, and the deformable 3D palm are driven directly by the
 * 21 filtered 3D landmarks — eliminating external GLB bind-pose twists, bone-roll mismatches, and
 * mirror-chirality flips. Works 100% offline with zero async model-loading delay.
 */
export class RealHand {
  readonly container = new THREE.Group();
  readonly side: HandSide;

  private readonly material: THREE.ShaderMaterial;
  private readonly nailMaterial: THREE.MeshBasicMaterial;
  private readonly glowMaterial: THREE.SpriteMaterial;
  private readonly glowMap: THREE.Texture;
  private readonly glow: THREE.Sprite;

  private readonly nailGeo: THREE.BufferGeometry;
  private readonly fingers: FingerSurface[];
  private readonly nails: THREE.Mesh[] = [];
  private readonly palm: { mesh: THREE.Mesh; positions: Float32Array; geo: THREE.BufferGeometry };

  // Reusable scratch objects (zero per-frame allocations)
  private readonly smoothedPoints: THREE.Vector3[] = Array.from({ length: 21 }, () => new THREE.Vector3());
  private readonly livePalm = createPalmBasis();
  private readonly pinchPos = new THREE.Vector3();
  private readonly segDir = new THREE.Vector3();
  private readonly palmNormal = new THREE.Vector3();
  private readonly palmCenter = new THREE.Vector3();
  private readonly nailMatrix = new THREE.Matrix4();
  private readonly nailRight = new THREE.Vector3();
  private readonly nailUp = new THREE.Vector3();

  private feedbackVisible = true;
  private pinchActive = false;
  private pinchStrength = 0;
  private opacity = 1;
  private hasPose = false;
  private lastApplyMs = 0;

  constructor(side: HandSide) {
    this.side = side;
    this.container.name = `hand-real-${side}`;

    this.material = hologramMaterial(side === 'right' ? '#55d8ff' : '#91aaff');
    this.nailMaterial = new THREE.MeshBasicMaterial({ color: '#b8ecff', transparent: true });
    this.fingers = FINGERS.map(([base, radius]) => new FingerSurface(this.material, base, radius));
    for (const finger of this.fingers) this.container.add(finger.mesh);

    this.nailGeo = new THREE.SphereGeometry(1, 10, 8);
    this.nailGeo.scale(0.85, 1.15, 0.28);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(this.nailGeo, this.nailMaterial);
      m.renderOrder = 5;
      m.frustumCulled = false;
      this.nails.push(m);
      this.container.add(m);
    }

    this.palm = createPalmMesh(this.material);
    this.container.add(this.palm.mesh);

    this.glowMap = glowTexture(64);
    this.glowMaterial = new THREE.SpriteMaterial({
      map: this.glowMap,
      color: new THREE.Color(GLOW_COLOR),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false
    });
    this.glow = new THREE.Sprite(this.glowMaterial);
    this.glow.renderOrder = 7;
    this.glow.visible = false;
    this.container.add(this.glow);
  }

  setResolution(_width: number, _height: number, _pixelRatio: number): void {
    // Kept for HandLayer interface parity.
  }

  setMirrored(_mirrorX: boolean): void {
    // Purpose-built landmark mesh adapts natively to both mirrored and unmirrored chirality.
  }

  setFeedbackVisible(visible: boolean): void {
    this.feedbackVisible = visible;
    if (!visible) {
      this.glow.visible = false;
      this.pinchStrength = 0;
    }
  }

  setPinchGlow(pinching: boolean): void {
    this.pinchActive = pinching;
  }

  resetCalibration(): void {
    this.hasPose = false;
  }

  pinchWorld(out: THREE.Vector3): THREE.Vector3 | null {
    if (!this.hasPose) return null;
    return out.copy(this.pinchPos);
  }

  landmarkWorld(out: THREE.Vector3, index: number): THREE.Vector3 | null {
    if (!this.hasPose || index < 0 || index > 20) return null;
    return out.copy(this.smoothedPoints[index]);
  }

  debugState(): Record<string, unknown> {
    return {
      side: this.side,
      rigReady: true,
      visible: this.container.visible,
      pinching: this.pinchActive,
      opacity: this.opacity,
      indexTip: {
        x: this.smoothedPoints[8].x,
        y: this.smoothedPoints[8].y,
        z: this.smoothedPoints[8].z
      }
    };
  }

  apply(
    points: THREE.Vector3[],
    pinchPoint: Vec3 | null,
    dt: number,
    confidence = 1,
    glowScale = 0.24
  ): void {
    if (points.length < 21) return;

    const now = performance.now();
    const isFresh = !this.hasPose || now - this.lastApplyMs > 280;
    this.lastApplyMs = now;
    this.hasPose = true;

    // Reuse the already-filtered input pose. A second filter would detach the mesh from the cursor.
    let poseChanged = isFresh;
    for (let i = 0; i < 21; i++) {
      const destination = this.smoothedPoints[i];
      poseChanged ||= !destination.equals(points[i]);
      destination.copy(points[i]);
    }
    if (pinchPoint) this.pinchPos.set(pinchPoint.x, pinchPoint.y, pinchPoint.z);

    const pts = this.smoothedPoints;
    const targetOpacity = confidence > 0 ? 0.88 : 0.48;
    this.opacity = isFresh ? targetOpacity : damp(this.opacity, targetOpacity, 14, dt);
    this.material.uniforms.opacity.value = this.opacity;
    this.nailMaterial.opacity = this.opacity * 0.66;

    const pinchGoal = this.feedbackVisible && this.pinchActive ? 1 : 0;
    this.pinchStrength = damp(this.pinchStrength, pinchGoal, 18, dt);
    this.material.uniforms.pulse.value = this.pinchStrength;

    // Metric scale factor from wrist (0) -> middle MCP (9) in world space at HAND_DISTANCE.
    const palmLen = Math.max(0.04, pts[0].distanceTo(pts[9]));
    const rScale = clamp(palmLen / 0.44, 0.42, 1.05);

    if (poseChanged) {
      this.updatePalm(pts, rScale);
      for (const finger of this.fingers) finger.update(pts, this.livePalm.y, rScale);
      this.updateNails(pts, rScale);
    }

    // 5) Pinch glow
    if (this.feedbackVisible && this.pinchStrength > 0.02 && pinchPoint) {
      this.glow.visible = true;
      this.glow.position.copy(this.pinchPos);
      this.glow.scale.setScalar(glowScale * (0.78 + this.pinchStrength * 0.45));
      this.glowMaterial.opacity = this.pinchStrength * 0.88 * this.opacity;
    } else {
      this.glow.visible = false;
    }
  }

  private updatePalm(pts: THREE.Vector3[], rScale: number): void {
    palmBasisInto(pts, this.livePalm);
    // Ensure palmNormal points consistently toward the dorsal/palmar thickness axis
    this.palmNormal.copy(this.livePalm.y);
    const halfThick = 0.0155 * rScale;
    const pos = this.palm.positions;

    this.palmCenter.set(0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const p = pts[PALM_RING[i]];
      this.palmCenter.add(p);
      // Slight thickness taper at knuckles vs wrist
      const t = i === 0 ? halfThick * 1.18 : i === 1 ? halfThick * 1.08 : halfThick * 0.85;
      // Dorsal vertex (i)
      pos[i * 3] = p.x + this.palmNormal.x * t;
      pos[i * 3 + 1] = p.y + this.palmNormal.y * t;
      pos[i * 3 + 2] = p.z + this.palmNormal.z * t;
      // Palmar vertex (6 + i)
      pos[(6 + i) * 3] = p.x - this.palmNormal.x * t;
      pos[(6 + i) * 3 + 1] = p.y - this.palmNormal.y * t;
      pos[(6 + i) * 3 + 2] = p.z - this.palmNormal.z * t;
    }
    this.palmCenter.multiplyScalar(1 / 6);
    // Dorsal center arch (12)
    pos[12 * 3] = this.palmCenter.x + this.palmNormal.x * halfThick * 1.15;
    pos[12 * 3 + 1] = this.palmCenter.y + this.palmNormal.y * halfThick * 1.15;
    pos[12 * 3 + 2] = this.palmCenter.z + this.palmNormal.z * halfThick * 1.15;
    // Palmar center hollow (13)
    pos[13 * 3] = this.palmCenter.x - this.palmNormal.x * halfThick * 0.85;
    pos[13 * 3 + 1] = this.palmCenter.y - this.palmNormal.y * halfThick * 0.85;
    pos[13 * 3 + 2] = this.palmCenter.z - this.palmNormal.z * halfThick * 0.85;

    const attr = this.palm.geo.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.palm.geo.computeVertexNormals();
  }

  private updateNails(pts: THREE.Vector3[], rScale: number): void {
    // Orient dorsal normal away from palm center toward the back of the hand.
    // Note: in MediaPipe, for mirrored right hand, livePalm.y may point palmar or dorsal;
    // we orient the nail perpendicular to each distal bone on the side facing away from the thumb/palm.
    for (let f = 0; f < 5; f++) {
      const tip = pts[FINGERTIP_INDICES[f]];
      const prev = pts[FINGERTIP_PREV[f]];
      const nail = this.nails[f];
      this.segDir.subVectors(tip, prev);
      const len = this.segDir.length();
      if (len < 1e-5) {
        nail.visible = false;
        continue;
      }
      nail.visible = true;
      this.segDir.multiplyScalar(1 / len);

      const r = FINGERTIP_RADII[f] * rScale;
      // Offset slightly back from the very tip and toward the dorsal side
      this.nailUp.copy(this.segDir);
      this.nailRight.crossVectors(this.nailUp, this.livePalm.y);
      if (this.nailRight.lengthSq() < 1e-6) {
        this.nailRight.crossVectors(this.nailUp, UP);
      }
      this.nailRight.normalize();
      this.palmNormal.crossVectors(this.nailRight, this.nailUp).normalize();

      this.nailMatrix.makeBasis(this.nailRight, this.nailUp, this.palmNormal);
      nail.quaternion.setFromRotationMatrix(this.nailMatrix);
      nail.position
        .copy(tip)
        .addScaledVector(this.segDir, -r * 0.45)
        .addScaledVector(this.palmNormal, r * 0.72);
      nail.scale.setScalar(r * 0.72);
    }
  }

  dispose(): void {
    for (const finger of this.fingers) finger.dispose();
    this.nailGeo.dispose();
    this.palm.geo.dispose();
    this.material.dispose();
    this.nailMaterial.dispose();
    this.glowMaterial.dispose();
    this.glowMap.dispose();
  }
}
