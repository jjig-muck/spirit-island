import * as THREE from 'three';
import type { PowerSpeed, SpiritId } from '../../types/game';
import type { LandTokenPulse, PieceMoveTrail } from '../../utils/boardEffects';

export interface Active3DVfx {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  update: (progress: number, dt: number) => void;
}

export interface SpiritVfxTheme {
  primary: string;
  secondary: string;
  glow: string;
  badgeBg: string;
}

// 10종 정령별 시그니처 이펙트 색상 테마
export const SPIRIT_VFX_THEMES: Record<SpiritId, SpiritVfxTheme> = {
  earth: {
    primary: '#d97706',
    secondary: '#a8a29e',
    glow: '#fde047',
    badgeBg: 'rgba(68, 64, 60, 0.94)',
  },
  lightning: {
    primary: '#38bdf8',
    secondary: '#fde047',
    glow: '#ffffff',
    badgeBg: 'rgba(12, 74, 110, 0.94)',
  },
  river: {
    primary: '#06b6d4',
    secondary: '#3b82f6',
    glow: '#a5f3fc',
    badgeBg: 'rgba(14, 116, 144, 0.94)',
  },
  shadows: {
    primary: '#f97316',
    secondary: '#7e22ce',
    glow: '#fdba74',
    badgeBg: 'rgba(59, 7, 100, 0.94)',
  },
  green: {
    primary: '#22c55e',
    secondary: '#84cc16',
    glow: '#bbf7d0',
    badgeBg: 'rgba(20, 83, 45, 0.94)',
  },
  thunderspeaker: {
    primary: '#ef4444',
    secondary: '#facc15',
    glow: '#fef08a',
    badgeBg: 'rgba(127, 29, 29, 0.94)',
  },
  bringer: {
    primary: '#a855f7',
    secondary: '#ec4899',
    glow: '#f0abfc',
    badgeBg: 'rgba(74, 4, 78, 0.94)',
  },
  ocean: {
    primary: '#0284c7',
    secondary: '#2dd4bf',
    glow: '#7dd3fc',
    badgeBg: 'rgba(7, 89, 133, 0.94)',
  },
  fangs: {
    primary: '#dc2626',
    secondary: '#fb923c',
    glow: '#fecaca',
    badgeBg: 'rgba(127, 29, 29, 0.94)',
  },
  keeper: {
    primary: '#ec4899',
    secondary: '#facc15',
    glow: '#fbcfe8',
    badgeBg: 'rgba(131, 24, 67, 0.94)',
  },
};

function markDynamic<T extends THREE.Object3D>(obj: T): T {
  obj.userData.disposeDynamic = true;
  return obj;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function createFloatingBadgeSprite(
  text: string,
  borderColor: string,
  bgColor = 'rgba(10, 16, 28, 0.94)',
  scaleX = 1.65
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 448;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const padX = 18;
    const padY = 14;
    const w = canvas.width - padX * 2;
    const h = canvas.height - padY * 2;

    ctx.fillStyle = bgColor;
    roundRect(ctx, padX, padY, w, h, h / 2);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.font = '800 32px "Pretendard", "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1, w - 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = markDynamic(new THREE.Sprite(mat));
  sprite.scale.set(scaleX, scaleX * (96 / 448), 1);
  sprite.renderOrder = 35;
  return sprite;
}

function createParticleBurst(
  count: number,
  color: string,
  size: number
): {
  points: THREE.Points;
  mat: THREE.PointsMaterial;
  positions: Float32Array;
  velocities: Float32Array;
} {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const radial = 0.08 + Math.random() * 0.25;
    positions[i * 3] = Math.cos(angle) * radial;
    positions[i * 3 + 1] = 0.08 + Math.random() * 0.14;
    positions[i * 3 + 2] = Math.sin(angle) * radial;

    const speed = 0.7 + Math.random() * 1.1;
    velocities[i * 3] = Math.cos(angle) * speed * 0.55;
    velocities[i * 3 + 1] = 1.2 + Math.random() * 1.6;
    velocities[i * 3 + 2] = Math.sin(angle) * speed * 0.55;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = markDynamic(new THREE.Points(geo, mat));
  return { points, mat, positions, velocities };
}

// =====================================================================
// 1. 말/토큰 배치·제거·강조 3D 비콘 + 충격파 + 떠오르는 라벨
// =====================================================================
export function createTokenPulseVfx(
  worldPos: { x: number; z: number },
  pulse: LandTokenPulse,
  stackIndex: number
): Active3DVfx {
  const group = new THREE.Group();
  group.position.set(worldPos.x, 0.02, worldPos.z);

  const isAdd = pulse.delta > 0;
  const duration = pulse.isMajor ? 2.65 : 2.3;

  // 수직 스포트라이트 빛기둥 (배치 위치를 멀리서도 즉시 식별)
  const beaconH = pulse.isMajor ? 2.8 : 2.15;
  const beaconGeo = new THREE.CylinderGeometry(0.18, 0.44, beaconH, 22, 1, true);
  beaconGeo.translate(0, beaconH * 0.5, 0);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: pulse.color,
    transparent: true,
    opacity: isAdd ? 0.42 : 0.28,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beacon = markDynamic(new THREE.Mesh(beaconGeo, beaconMat));
  group.add(beacon);

  // 이중 확산 충격파 링
  const ringGeo1 = new THREE.RingGeometry(0.28, 0.4, 32);
  ringGeo1.rotateX(-Math.PI * 0.5);
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: pulse.color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring1 = markDynamic(new THREE.Mesh(ringGeo1, ringMat1));
  ring1.position.y = 0.03;
  group.add(ring1);

  const ringGeo2 = new THREE.RingGeometry(0.18, 0.27, 32);
  ringGeo2.rotateX(-Math.PI * 0.5);
  const ringMat2 = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring2 = markDynamic(new THREE.Mesh(ringGeo2, ringMat2));
  ring2.position.y = 0.04;
  group.add(ring2);

  // 입자 버스트
  const burst = createParticleBurst(pulse.isMajor ? 20 : 12, pulse.color, 0.11);
  group.add(burst.points);

  // 떠오르는 한국어 토큰 변화 라벨 (스택 오프셋 적용)
  const badge = createFloatingBadgeSprite(
    pulse.label,
    pulse.color,
    isAdd ? 'rgba(9, 17, 31, 0.94)' : 'rgba(30, 14, 22, 0.94)',
    pulse.isMajor ? 1.72 : 1.5
  );
  const baseBadgeY = 0.92 + stackIndex * 0.36;
  badge.position.set(0, baseBadgeY, 0);
  group.add(badge);

  return {
    group,
    elapsed: 0,
    duration,
    update: (p, dt) => {
      // 빛기둥: 빠르게 솟았다가 서서히 좁아지며 소멸
      const beamScale = p < 0.2 ? 0.5 + (p / 0.2) * 0.7 : Math.max(0.2, 1.2 - p);
      beacon.scale.set(beamScale, 1, beamScale);
      beaconMat.opacity = (isAdd ? 0.42 : 0.28) * Math.pow(1 - p, 1.3);

      // 충격파 링 1 & 2
      const r1 = 0.7 + p * (isAdd ? 2.1 : 1.6);
      ring1.scale.set(r1, r1, 1);
      ringMat1.opacity = 0.92 * Math.max(0, 1 - p * 1.15);

      const p2 = Math.max(0, p - 0.12) / 0.88;
      const r2 = 0.5 + p2 * 1.8;
      ring2.scale.set(r2, r2, 1);
      ringMat2.opacity = 0.75 * Math.max(0, 1 - p2 * 1.3);

      // 입자 이동
      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        burst.velocities[i * 3 + 1] -= dt * 2.4;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + burst.velocities[i * 3] * dt,
          Math.max(0.02, posAttr.getY(i) + burst.velocities[i * 3 + 1] * dt),
          posAttr.getZ(i) + burst.velocities[i * 3 + 2] * dt
        );
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p * 1.25);

      // 텍스트 배지: 초반 살짝 탄성 확대 후 위로 부유
      const pop = p < 0.14 ? 0.6 + (p / 0.14) * 0.52 : p < 0.26 ? 1.12 - ((p - 0.14) / 0.12) * 0.12 : 1;
      badge.scale.set(
        (pulse.isMajor ? 1.72 : 1.5) * pop,
        (pulse.isMajor ? 1.72 : 1.5) * (96 / 448) * pop,
        1
      );
      badge.position.y = baseBadgeY + p * 0.82;
      (badge.material as THREE.SpriteMaterial).opacity =
        p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
    },
  };
}

// =====================================================================
// 2. 밀어내기/모으기 인접 구역 이동 궤적 아치 3D 이펙트
// =====================================================================
export function createMoveTrailVfx(
  fromPos: { x: number; z: number },
  toPos: { x: number; z: number },
  trail: PieceMoveTrail
): Active3DVfx {
  const group = new THREE.Group();
  const duration = 1.45;

  const dist = Math.hypot(toPos.x - fromPos.x, toPos.z - fromPos.z);
  const midX = (fromPos.x + toPos.x) * 0.5;
  const midZ = (fromPos.z + toPos.z) * 0.5;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(fromPos.x, 0.12, fromPos.z),
    new THREE.Vector3(midX, 0.95 + dist * 0.22, midZ),
    new THREE.Vector3(toPos.x, 0.12, toPos.z)
  );

  const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.035, 8, false);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: trail.color,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tube = markDynamic(new THREE.Mesh(tubeGeo, tubeMat));
  group.add(tube);

  const orbGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const orbMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
  });
  const orb = markDynamic(new THREE.Mesh(orbGeo, orbMat));
  group.add(orb);

  const landRingGeo = new THREE.RingGeometry(0.18, 0.3, 24);
  landRingGeo.rotateX(-Math.PI * 0.5);
  const landRingMat = new THREE.MeshBasicMaterial({
    color: trail.color,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const landRing = markDynamic(new THREE.Mesh(landRingGeo, landRingMat));
  landRing.position.set(toPos.x, 0.05, toPos.z);
  group.add(landRing);

  return {
    group,
    elapsed: 0,
    duration,
    update: (p) => {
      const moveP = Math.min(1, p / 0.72);
      const pt = curve.getPoint(moveP);
      orb.position.copy(pt);
      orbMat.opacity = p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22);
      tubeMat.opacity = 0.85 * Math.max(0, 1 - Math.max(0, p - 0.3) / 0.7);

      if (p > 0.55) {
        const rp = (p - 0.55) / 0.45;
        const s = 0.7 + rp * 1.9;
        landRing.scale.set(s, s, 1);
        landRingMat.opacity = 0.9 * (1 - rp);
      }
    },
  };
}

// =====================================================================
// 3. 10종 정령 고유 빠른(Fast)/느린(Slow) 시전 3D 이펙트
// =====================================================================
interface ExtraUpdater {
  update: (p: number, dt: number) => void;
}

function addEarthVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 솟구치는 6개의 암석 기둥 + 황금 반구 보호 돔
  const pillars: THREE.Mesh[] = [];
  const pillarMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const geo = new THREE.ConeGeometry(0.13, 0.65, 5);
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? theme.primary : theme.secondary,
      emissive: theme.primary,
      emissiveIntensity: 0.35,
      roughness: 0.75,
      transparent: true,
      opacity: 0.95,
    });
    const m = markDynamic(new THREE.Mesh(geo, mat));
    m.position.set(Math.cos(ang) * 0.62, -0.35, Math.sin(ang) * 0.62);
    m.rotation.z = (Math.random() - 0.5) * 0.22;
    parent.add(m);
    pillars.push(m);
    pillarMats.push(mat);
  }

  const domeGeo = new THREE.SphereGeometry(0.78, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const domeMat = new THREE.MeshBasicMaterial({
    color: theme.glow,
    wireframe: true,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dome = markDynamic(new THREE.Mesh(domeGeo, domeMat));
  parent.add(dome);

  const burst = createParticleBurst(28, theme.glow, 0.1);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const rise = p < 0.25 ? p / 0.25 : p > 0.75 ? Math.max(0, (1 - p) / 0.25) : 1;
      pillars.forEach((m, i) => {
        m.position.y = -0.35 + rise * 0.58;
        pillarMats[i].opacity = p > 0.75 ? (1 - p) / 0.25 : 0.95;
      });
      dome.scale.setScalar(0.75 + Math.sin(p * Math.PI) * 0.35);
      dome.rotation.y += dt * 0.9;
      domeMat.opacity = Math.sin(p * Math.PI) * 0.72;

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        burst.velocities[i * 3 + 1] -= dt * 2.0;
        posAttr.setY(i, Math.max(0.03, posAttr.getY(i) + burst.velocities[i * 3 + 1] * dt));
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p * 1.15);
    },
  };
}

function addLightningVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 하늘에서 지면으로 꺾여 내려꽂히는 3갈래 지그재그 3D 번개
  const boltMats: THREE.LineBasicMaterial[] = [];
  for (let b = 0; b < 3; b++) {
    const pts: THREE.Vector3[] = [];
    const offsetAngle = (b / 3) * Math.PI * 2;
    let cx = Math.cos(offsetAngle) * 0.28;
    let cz = Math.sin(offsetAngle) * 0.28;
    const steps = 8;
    for (let s = 0; s <= steps; s++) {
      const frac = s / steps;
      const y = 5.2 * (1 - frac);
      if (s > 0 && s < steps) {
        cx += (Math.random() - 0.5) * 0.55;
        cz += (Math.random() - 0.5) * 0.55;
      } else if (s === steps) {
        cx = Math.cos(offsetAngle) * 0.14;
        cz = Math.sin(offsetAngle) * 0.14;
      }
      pts.push(new THREE.Vector3(cx, y, cz));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: b === 0 ? '#ffffff' : b === 1 ? theme.secondary : theme.primary,
      transparent: true,
      opacity: 1,
    });
    const line = markDynamic(new THREE.Line(geo, mat));
    parent.add(line);
    boltMats.push(mat);
  }

  // 중앙 섬광 기둥 + 고속 스파크 40개
  const flashGeo = new THREE.CylinderGeometry(0.08, 0.22, 4.8, 12, 1, true);
  flashGeo.translate(0, 2.4, 0);
  const flashMat = new THREE.MeshBasicMaterial({
    color: theme.primary,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flash = markDynamic(new THREE.Mesh(flashGeo, flashMat));
  parent.add(flash);

  const burst = createParticleBurst(40, theme.secondary, 0.12);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const flicker = p < 0.55 ? (Math.sin(p * 75) > -0.3 ? 1 : 0.25) : Math.max(0, (1 - p) / 0.45);
      boltMats.forEach((m) => {
        m.opacity = flicker;
      });
      flashMat.opacity = 0.65 * flicker;
      flash.scale.set(1 + p * 0.5, 1, 1 + p * 0.5);

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        burst.velocities[i * 3 + 1] -= dt * 3.0;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + burst.velocities[i * 3] * dt * 1.4,
          Math.max(0.02, posAttr.getY(i) + burst.velocities[i * 3 + 1] * dt * 1.2),
          posAttr.getZ(i) + burst.velocities[i * 3 + 2] * dt * 1.4
        );
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p * 1.15);
    },
  };
}

function addRiverVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 회전하며 퍼지는 이중 물결 토러스 링 + 분수 물방울
  const wave1Geo = new THREE.TorusGeometry(0.45, 0.055, 10, 32);
  wave1Geo.rotateX(Math.PI * 0.5);
  const wave1Mat = new THREE.MeshBasicMaterial({
    color: theme.primary,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wave1 = markDynamic(new THREE.Mesh(wave1Geo, wave1Mat));
  wave1.position.y = 0.14;
  parent.add(wave1);

  const wave2Geo = new THREE.TorusGeometry(0.32, 0.045, 10, 28);
  wave2Geo.rotateX(Math.PI * 0.5);
  const wave2Mat = new THREE.MeshBasicMaterial({
    color: theme.glow,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wave2 = markDynamic(new THREE.Mesh(wave2Geo, wave2Mat));
  wave2.position.y = 0.22;
  parent.add(wave2);

  const burst = createParticleBurst(44, theme.glow, 0.11);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const s1 = 0.6 + p * 2.2;
      wave1.scale.set(s1, s1, 1);
      wave1.rotation.y += dt * 2.8;
      wave1Mat.opacity = 0.85 * (1 - p);

      const p2 = Math.max(0, p - 0.15) / 0.85;
      const s2 = 0.5 + p2 * 2.4;
      wave2.scale.set(s2, s2, 1);
      wave2.rotation.y -= dt * 3.4;
      wave2Mat.opacity = 0.8 * (1 - p2);

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        burst.velocities[i * 3 + 1] -= dt * 3.2;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + burst.velocities[i * 3] * dt,
          Math.max(0.02, posAttr.getY(i) + burst.velocities[i * 3 + 1] * dt * 1.25),
          posAttr.getZ(i) + burst.velocities[i * 3 + 2] * dt
        );
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p);
    },
  };
}

function addShadowsVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 검보라 그림자 기둥 + 회전 상승하는 주황 도깨비불 8개
  const darkGeo = new THREE.CylinderGeometry(0.45, 0.72, 1.8, 18, 1, true);
  darkGeo.translate(0, 0.9, 0);
  const darkMat = new THREE.MeshBasicMaterial({
    color: theme.secondary,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const darkCol = markDynamic(new THREE.Mesh(darkGeo, darkMat));
  parent.add(darkCol);

  const wispsGroup = new THREE.Group();
  const wispMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const wGeo = new THREE.SphereGeometry(0.08, 10, 10);
    const wMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? theme.primary : theme.glow,
      transparent: true,
      opacity: 0.95,
    });
    const wisp = markDynamic(new THREE.Mesh(wGeo, wMat));
    wisp.position.set(Math.cos(ang) * 0.52, 0.2 + (i % 3) * 0.18, Math.sin(ang) * 0.52);
    wispsGroup.add(wisp);
    wispMats.push(wMat);
  }
  parent.add(wispsGroup);

  const burst = createParticleBurst(28, theme.primary, 0.1);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      wispsGroup.rotation.y += dt * 4.5;
      wispsGroup.position.y = p * 1.35;
      const shrink = 1 - p * 0.45;
      wispsGroup.scale.setScalar(shrink);
      wispMats.forEach((m) => {
        m.opacity = Math.max(0, 1 - p * 1.1);
      });
      darkCol.rotation.y -= dt * 1.8;
      darkMat.opacity = 0.45 * Math.sin(p * Math.PI);

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setY(i, posAttr.getY(i) + dt * 1.4);
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p);
    },
  };
}

function addGreenVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 뻗어 나오는 6개의 초록 덩굴 아치 + 에메랄드 포자 45개
  const vineMats: THREE.MeshBasicMaterial[] = [];
  const vines: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(Math.cos(ang) * 0.45, 0.95, Math.sin(ang) * 0.45),
      new THREE.Vector3(Math.cos(ang + 0.35) * 0.9, 0.25, Math.sin(ang + 0.35) * 0.9)
    );
    const geo = new THREE.TubeGeometry(curve, 16, 0.032, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? theme.primary : theme.secondary,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = markDynamic(new THREE.Mesh(geo, mat));
    parent.add(mesh);
    vines.push(mesh);
    vineMats.push(mat);
  }

  const burst = createParticleBurst(44, theme.glow, 0.11);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const grow = Math.min(1.15, 0.2 + p * 1.4);
      vines.forEach((v, i) => {
        v.scale.setScalar(grow);
        vineMats[i].opacity = p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 0.92;
      });
      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + burst.velocities[i * 3] * dt * 0.65,
          posAttr.getY(i) + dt * 0.9,
          posAttr.getZ(i) + burst.velocities[i * 3 + 2] * dt * 0.65
        );
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p * 1.05);
    },
  };
}

function addThunderspeakerVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 4겹 연쇄 확산 황금/진홍 음파 충격파 링 + 중앙 공명 기둥
  const rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; delay: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const rGeo = new THREE.RingGeometry(0.24, 0.36, 32);
    rGeo.rotateX(-Math.PI * 0.5);
    const rMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? theme.primary : theme.secondary,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = markDynamic(new THREE.Mesh(rGeo, rMat));
    mesh.position.y = 0.05 + i * 0.08;
    parent.add(mesh);
    rings.push({ mesh, mat: rMat, delay: i * 0.14 });
  }

  const spireGeo = new THREE.CylinderGeometry(0.06, 0.18, 3.2, 16, 1, true);
  spireGeo.translate(0, 1.6, 0);
  const spireMat = new THREE.MeshBasicMaterial({
    color: theme.glow,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spire = markDynamic(new THREE.Mesh(spireGeo, spireMat));
  parent.add(spire);

  return {
    update: (p) => {
      rings.forEach((r) => {
        const localP = Math.max(0, Math.min(1, (p - r.delay) / (1 - r.delay)));
        const s = 0.5 + localP * 3.1;
        r.mesh.scale.set(s, s, 1);
        r.mat.opacity = localP > 0 ? 0.92 * (1 - localP) : 0;
      });
      spireMat.opacity = 0.55 * Math.sin(p * Math.PI);
    },
  };
}

function addBringerVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 4줄 나선형 공포 소용돌이(Vortex) + 빨려 올라가는 암흑 다면체 파편
  const vortexGroup = new THREE.Group();
  const lineMats: THREE.LineBasicMaterial[] = [];
  for (let s = 0; s < 4; s++) {
    const pts: THREE.Vector3[] = [];
    const baseAng = (s / 4) * Math.PI * 2;
    for (let k = 0; k <= 24; k++) {
      const f = k / 24;
      const rad = 0.95 * (1 - f * 0.65);
      const ang = baseAng + f * Math.PI * 3.0;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, f * 2.1, Math.sin(ang) * rad));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: s % 2 === 0 ? theme.primary : theme.secondary,
      transparent: true,
      opacity: 0.92,
    });
    const line = markDynamic(new THREE.Line(geo, mat));
    vortexGroup.add(line);
    lineMats.push(mat);
  }
  parent.add(vortexGroup);

  const shardMats: THREE.MeshBasicMaterial[] = [];
  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const sGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? theme.glow : theme.primary,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    });
    const m = markDynamic(new THREE.Mesh(sGeo, sMat));
    const ang = (i / 6) * Math.PI * 2;
    m.position.set(Math.cos(ang) * 0.45, 0.25 + (i % 2) * 0.25, Math.sin(ang) * 0.45);
    vortexGroup.add(m);
    shards.push(m);
    shardMats.push(sMat);
  }

  return {
    update: (p, dt) => {
      vortexGroup.rotation.y += dt * 4.2;
      const alpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
      lineMats.forEach((m) => {
        m.opacity = 0.92 * alpha;
      });
      shards.forEach((m, i) => {
        m.rotation.x += dt * 3;
        m.rotation.z += dt * 2.5;
        m.position.y = 0.2 + ((p * 1.8 + i * 0.15) % 1.8);
        shardMats[i].opacity = 0.9 * alpha;
      });
    },
  };
}

function addOceanVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 거대한 원형 해일 벽 확장/수축 + 소용돌이 거품 48개
  const wallGeo = new THREE.CylinderGeometry(0.95, 0.72, 0.95, 28, 1, true);
  wallGeo.translate(0, 0.48, 0);
  const wallMat = new THREE.MeshBasicMaterial({
    color: theme.primary,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wall = markDynamic(new THREE.Mesh(wallGeo, wallMat));
  parent.add(wall);

  const burst = createParticleBurst(48, theme.glow, 0.11);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const surge = Math.sin(p * Math.PI);
      wall.scale.set(0.75 + p * 0.95, 0.5 + surge * 1.15, 0.75 + p * 0.95);
      wall.rotation.y += dt * 3.0;
      wallMat.opacity = 0.52 * surge;

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const pz = posAttr.getZ(i);
        const angle = Math.atan2(pz, px) + dt * 3.8;
        const rad = Math.max(0.08, Math.hypot(px, pz) * (1 - dt * 0.35));
        posAttr.setXYZ(
          i,
          Math.cos(angle) * rad,
          posAttr.getY(i) + dt * 0.7,
          Math.sin(angle) * rad
        );
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p);
    },
  };
}

function addFangsVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 대상을 사선으로 가르는 3줄의 붉은/주황 발톱 베기 아크 + 야성 스파크
  const slashGroup = new THREE.Group();
  const slashMats: THREE.MeshBasicMaterial[] = [];
  for (let i = -1; i <= 1; i++) {
    const arcGeo = new THREE.TorusGeometry(0.68, 0.045, 8, 24, Math.PI * 0.85);
    const arcMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? theme.glow : theme.primary,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arc = markDynamic(new THREE.Mesh(arcGeo, arcMat));
    arc.position.set(i * 0.16, 0.55, 0);
    arc.rotation.set(0.35, 0.25, -Math.PI * 0.22 + i * 0.08);
    slashGroup.add(arc);
    slashMats.push(arcMat);
  }
  parent.add(slashGroup);

  const burst = createParticleBurst(30, theme.secondary, 0.12);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const slashProg = Math.min(1, p / 0.35);
      slashGroup.scale.setScalar(0.5 + slashProg * 0.85);
      slashGroup.rotation.z = -0.3 + slashProg * 0.55;
      const alpha = p > 0.45 ? Math.max(0, 1 - (p - 0.45) / 0.55) : 1;
      slashMats.forEach((m) => {
        m.opacity = 0.95 * alpha;
      });

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        burst.velocities[i * 3 + 1] -= dt * 2.5;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + burst.velocities[i * 3] * dt * 1.25,
          Math.max(0.02, posAttr.getY(i) + burst.velocities[i * 3 + 1] * dt),
          posAttr.getZ(i) + burst.velocities[i * 3 + 2] * dt * 1.25
        );
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p);
    },
  };
}

function addKeeperVfx(
  parent: THREE.Group,
  theme: SpiritVfxTheme
): ExtraUpdater {
  // 태양 황금 기둥 + 8방 자홍 가시/꽃잎 콘 + 회전 성역 마법진
  const spikes: THREE.Mesh[] = [];
  const spikeMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const sGeo = new THREE.ConeGeometry(0.11, 0.78, 6);
    const sMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? theme.primary : theme.secondary,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = markDynamic(new THREE.Mesh(sGeo, sMat));
    m.position.set(Math.cos(ang) * 0.65, 0.3, Math.sin(ang) * 0.65);
    m.lookAt(Math.cos(ang) * 1.6, 0.95, Math.sin(ang) * 1.6);
    m.rotateX(Math.PI * 0.5);
    parent.add(m);
    spikes.push(m);
    spikeMats.push(sMat);
  }

  const sunColGeo = new THREE.CylinderGeometry(0.24, 0.42, 2.8, 20, 1, true);
  sunColGeo.translate(0, 1.4, 0);
  const sunColMat = new THREE.MeshBasicMaterial({
    color: theme.secondary,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunCol = markDynamic(new THREE.Mesh(sunColGeo, sunColMat));
  parent.add(sunCol);

  const burst = createParticleBurst(34, theme.glow, 0.11);
  parent.add(burst.points);

  return {
    update: (p, dt) => {
      const bloom = Math.sin(Math.min(1, p * 1.1) * Math.PI);
      spikes.forEach((m, i) => {
        const s = 0.4 + p * 0.9;
        m.scale.set(s, s, s);
        spikeMats[i].opacity = 0.9 * (1 - p);
      });
      sunCol.rotation.y += dt * 2.2;
      sunColMat.opacity = 0.48 * bloom;

      const posAttr = burst.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setY(i, posAttr.getY(i) + dt * 1.0);
      }
      posAttr.needsUpdate = true;
      burst.mat.opacity = Math.max(0, 1 - p);
    },
  };
}

export function createSpiritPowerVfx(
  targetWorldPos: { x: number; z: number },
  opts: {
    spiritId: SpiritId;
    powerName: string;
    speed: PowerSpeed;
    originWorldPos?: { x: number; z: number };
    showBadge?: boolean;
  }
): Active3DVfx {
  const theme = SPIRIT_VFX_THEMES[opts.spiritId];
  const group = new THREE.Group();
  const isFast = opts.speed === 'fast';
  const duration = isFast ? 1.55 : 2.35;

  const targetAnchor = new THREE.Group();
  targetAnchor.position.set(targetWorldPos.x, 0.03, targetWorldPos.z);
  group.add(targetAnchor);

  // 공통 속도 차별화 마법진 링 (느린 능력은 회전 차징 후 폭발, 빠른 능력은 즉시 섬광)
  const sealGeo = new THREE.RingGeometry(0.55, 0.72, 6);
  sealGeo.rotateX(-Math.PI * 0.5);
  const sealMat = new THREE.MeshBasicMaterial({
    color: isFast ? theme.glow : theme.primary,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const seal = markDynamic(new THREE.Mesh(sealGeo, sealMat));
  seal.position.y = 0.04;
  targetAnchor.add(seal);

  // 정령 고유 조형물 추가
  let spiritUpdater: ExtraUpdater;
  switch (opts.spiritId) {
    case 'earth':
      spiritUpdater = addEarthVfx(targetAnchor, theme);
      break;
    case 'lightning':
      spiritUpdater = addLightningVfx(targetAnchor, theme);
      break;
    case 'river':
      spiritUpdater = addRiverVfx(targetAnchor, theme);
      break;
    case 'shadows':
      spiritUpdater = addShadowsVfx(targetAnchor, theme);
      break;
    case 'green':
      spiritUpdater = addGreenVfx(targetAnchor, theme);
      break;
    case 'thunderspeaker':
      spiritUpdater = addThunderspeakerVfx(targetAnchor, theme);
      break;
    case 'bringer':
      spiritUpdater = addBringerVfx(targetAnchor, theme);
      break;
    case 'ocean':
      spiritUpdater = addOceanVfx(targetAnchor, theme);
      break;
    case 'fangs':
      spiritUpdater = addFangsVfx(targetAnchor, theme);
      break;
    case 'keeper':
      spiritUpdater = addKeeperVfx(targetAnchor, theme);
      break;
  }

  // 출발 현신 구역 → 대상 구역 아치 투사체
  let projectileOrb: THREE.Mesh | null = null;
  let projectileMat: THREE.MeshBasicMaterial | null = null;
  let beamMat: THREE.MeshBasicMaterial | null = null;
  let beamCurve: THREE.QuadraticBezierCurve3 | null = null;

  if (opts.originWorldPos) {
    const start = opts.originWorldPos;
    const end = targetWorldPos;
    const dist = Math.hypot(end.x - start.x, end.z - start.z);
    beamCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(start.x, 0.16, start.z),
      new THREE.Vector3(
        (start.x + end.x) * 0.5,
        1.15 + dist * 0.25,
        (start.z + end.z) * 0.5
      ),
      new THREE.Vector3(end.x, 0.18, end.z)
    );
    const beamGeo = new THREE.TubeGeometry(beamCurve, 24, 0.04, 8, false);
    beamMat = new THREE.MeshBasicMaterial({
      color: theme.primary,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMesh = markDynamic(new THREE.Mesh(beamGeo, beamMat));
    group.add(beamMesh);

    const orbGeo = new THREE.SphereGeometry(0.14, 14, 12);
    projectileMat = new THREE.MeshBasicMaterial({
      color: theme.glow,
      transparent: true,
      opacity: 0.95,
    });
    projectileOrb = markDynamic(new THREE.Mesh(orbGeo, projectileMat));
    group.add(projectileOrb);
  }

  // 상공 능력명 + 속도 배지
  let badge: THREE.Sprite | null = null;
  if (opts.showBadge !== false) {
    const icon = isFast ? '⚡' : '🐢';
    badge = createFloatingBadgeSprite(
      `${icon} ${opts.powerName}`,
      theme.primary,
      theme.badgeBg,
      1.95
    );
    badge.position.set(0, 1.75, 0);
    targetAnchor.add(badge);
  }

  return {
    group,
    elapsed: 0,
    duration,
    update: (p, dt) => {
      // 빠른 능력은 즉시 확산, 느린 능력은 0.25s 응축 차징 후 강렬하게 폭발
      const sealScale = isFast
        ? 0.7 + p * 1.9
        : p < 0.25
          ? 1.3 - (p / 0.25) * 0.45
          : 0.85 + ((p - 0.25) / 0.75) * 2.1;
      seal.scale.set(sealScale, sealScale, 1);
      seal.rotation.z += dt * (isFast ? 4.2 : 2.6);
      sealMat.opacity = 0.88 * Math.max(0, 1 - p * 1.05);

      spiritUpdater.update(p, dt);

      if (beamCurve && projectileOrb && projectileMat && beamMat) {
        const travelEnd = isFast ? 0.28 : 0.45;
        const tp = Math.min(1, p / travelEnd);
        projectileOrb.position.copy(beamCurve.getPoint(tp));
        projectileMat.opacity = p < travelEnd + 0.15 ? 0.95 : 0;
        beamMat.opacity = 0.82 * Math.max(0, 1 - p * 1.45);
      }

      if (badge) {
        badge.position.y = 1.65 + p * 0.72;
        (badge.material as THREE.SpriteMaterial).opacity =
          p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
      }
    },
  };
}
