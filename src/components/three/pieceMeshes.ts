import * as THREE from 'three';
import type { TokenType } from '../../types/game';

interface SharedPieceAssets {
  invaderMat: THREE.MeshStandardMaterial;
  invaderBaseMat: THREE.MeshStandardMaterial;
  invaderRoofMat: THREE.MeshStandardMaterial;
  dahanWoodMat: THREE.MeshStandardMaterial;
  dahanRoofMat: THREE.MeshStandardMaterial;
  blightMat: THREE.MeshStandardMaterial;
  sacredGoldMat: THREE.MeshStandardMaterial;
  sacredBeamMat: THREE.MeshBasicMaterial;
  tokenRimMat: Record<TokenType, THREE.MeshStandardMaterial>;
  tokenTopMat: Record<TokenType, THREE.MeshStandardMaterial>;
  tokenGlowMat: Record<TokenType, THREE.MeshBasicMaterial>;
  // 공용 지오메트리
  expBaseGeo: THREE.CylinderGeometry;
  expBodyGeo: THREE.CylinderGeometry;
  expHeadGeo: THREE.SphereGeometry;
  expStaffGeo: THREE.CylinderGeometry;
  townBaseGeo: THREE.BoxGeometry;
  townRoofGeo: THREE.ConeGeometry;
  cityBaseGeo: THREE.BoxGeometry;
  cityTowerGeo: THREE.BoxGeometry;
  citySpireGeo: THREE.ConeGeometry;
  dahanStemGeo: THREE.CylinderGeometry;
  dahanCapGeo: THREE.SphereGeometry;
  presenceDiskGeo: THREE.CylinderGeometry;
  sacredRingGeo: THREE.TorusGeometry;
  sacredBeamGeo: THREE.CylinderGeometry;
  blightCoreGeo: THREE.ConeGeometry;
  blightShardGeo: THREE.DodecahedronGeometry;
  tokenDiscGeo: THREE.CylinderGeometry;
  tokenFaceGeo: THREE.CircleGeometry;
  tokenGlowRingGeo: THREE.TorusGeometry;
}

let cachedAssets: SharedPieceAssets | null = null;
const presenceMatCache = new Map<string, THREE.MeshStandardMaterial>();
const textureLoader = new THREE.TextureLoader();

const TOKEN_COLORS: Record<TokenType, { rim: string; bg: string; icon: string }> = {
  beasts: { rim: '#92400e', bg: '#f59e0b', icon: './assets/icons/beasts.png' },
  wilds: { rim: '#166534', bg: '#22c55e', icon: './assets/icons/wilds.png' },
  disease: { rim: '#4d7c0f', bg: '#a3e635', icon: './assets/icons/disease.png' },
  strife: { rim: '#075985', bg: '#38bdf8', icon: './assets/icons/strife.png' },
};

function getPresenceMaterial(themeColor: string): THREE.MeshStandardMaterial {
  const existing = presenceMatCache.get(themeColor);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(themeColor),
    roughness: 0.42,
    metalness: 0.12,
    emissive: new THREE.Color(themeColor),
    emissiveIntensity: 0.12,
  });
  presenceMatCache.set(themeColor, mat);
  return mat;
}

function getSharedAssets(): SharedPieceAssets {
  if (cachedAssets) return cachedAssets;

  const invaderMat = new THREE.MeshStandardMaterial({
    color: '#f4f7fb',
    roughness: 0.32,
    metalness: 0.08,
  });
  const invaderBaseMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.45,
    metalness: 0.12,
  });
  const invaderRoofMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.36,
    metalness: 0.1,
  });

  const dahanWoodMat = new THREE.MeshStandardMaterial({
    color: '#a97142',
    roughness: 0.65,
    metalness: 0.04,
  });
  const dahanRoofMat = new THREE.MeshStandardMaterial({
    color: '#8b5a2b',
    roughness: 0.6,
    metalness: 0.05,
  });

  const blightMat = new THREE.MeshStandardMaterial({
    color: '#28133a',
    emissive: '#6b21a8',
    emissiveIntensity: 0.48,
    roughness: 0.28,
    metalness: 0.35,
  });

  const sacredGoldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#eab308',
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.6,
  });

  const sacredBeamMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const tokenRimMat = {} as Record<TokenType, THREE.MeshStandardMaterial>;
  const tokenTopMat = {} as Record<TokenType, THREE.MeshStandardMaterial>;
  const tokenGlowMat = {} as Record<TokenType, THREE.MeshBasicMaterial>;

  (['beasts', 'wilds', 'disease', 'strife'] as TokenType[]).forEach((tt) => {
    const info = TOKEN_COLORS[tt];
    tokenRimMat[tt] = new THREE.MeshStandardMaterial({
      color: info.rim,
      emissive: info.bg,
      emissiveIntensity: 0.24,
      roughness: 0.45,
      metalness: 0.14,
    });
    const tex = textureLoader.load(info.icon);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tokenTopMat[tt] = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#ffffff',
      emissive: info.bg,
      emissiveIntensity: 0.16,
      roughness: 0.36,
      metalness: 0.06,
      transparent: true,
      alphaTest: 0.05,
    });
    tokenGlowMat[tt] = new THREE.MeshBasicMaterial({
      color: info.bg,
      transparent: true,
      opacity: 0.72,
    });
  });

  cachedAssets = {
    invaderMat,
    invaderBaseMat,
    invaderRoofMat,
    dahanWoodMat,
    dahanRoofMat,
    blightMat,
    sacredGoldMat,
    sacredBeamMat,
    tokenRimMat,
    tokenTopMat,
    tokenGlowMat,
    expBaseGeo: new THREE.CylinderGeometry(0.085, 0.095, 0.028, 16),
    expBodyGeo: new THREE.CylinderGeometry(0.036, 0.052, 0.145, 12),
    expHeadGeo: new THREE.SphereGeometry(0.044, 12, 10),
    expStaffGeo: new THREE.CylinderGeometry(0.01, 0.01, 0.21, 8),
    townBaseGeo: new THREE.BoxGeometry(0.11, 0.1, 0.11),
    townRoofGeo: new THREE.ConeGeometry(0.09, 0.075, 4),
    cityBaseGeo: new THREE.BoxGeometry(0.24, 0.11, 0.18),
    cityTowerGeo: new THREE.BoxGeometry(0.11, 0.22, 0.11),
    citySpireGeo: new THREE.ConeGeometry(0.085, 0.12, 4),
    dahanStemGeo: new THREE.CylinderGeometry(0.062, 0.072, 0.09, 14),
    dahanCapGeo: new THREE.SphereGeometry(0.112, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    presenceDiskGeo: new THREE.CylinderGeometry(0.12, 0.12, 0.046, 22),
    sacredRingGeo: new THREE.TorusGeometry(0.155, 0.016, 8, 28),
    sacredBeamGeo: new THREE.CylinderGeometry(0.06, 0.14, 0.58, 18, 1, true),
    blightCoreGeo: new THREE.ConeGeometry(0.095, 0.23, 6),
    blightShardGeo: new THREE.DodecahedronGeometry(0.065, 0),
    tokenDiscGeo: new THREE.CylinderGeometry(0.148, 0.155, 0.056, 22),
    tokenFaceGeo: new THREE.CircleGeometry(0.136, 22),
    tokenGlowRingGeo: new THREE.TorusGeometry(0.156, 0.013, 8, 24),
  };

  return cachedAssets;
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

// 탐험가 3D 미니어처 (흰색 플라스틱 인물 + 지팡이)
export function createExplorerMesh(): THREE.Group {
  const a = getSharedAssets();
  const group = new THREE.Group();

  const base = new THREE.Mesh(a.expBaseGeo, a.invaderBaseMat);
  base.position.y = 0.014;
  group.add(base);

  const body = new THREE.Mesh(a.expBodyGeo, a.invaderMat);
  body.position.y = 0.098;
  group.add(body);

  const head = new THREE.Mesh(a.expHeadGeo, a.invaderMat);
  head.position.y = 0.195;
  group.add(head);

  const staff = new THREE.Mesh(a.expStaffGeo, a.invaderBaseMat);
  staff.position.set(0.055, 0.125, 0.015);
  staff.rotation.z = -0.22;
  group.add(staff);

  enableShadows(group);
  return group;
}

// 마을 3D 미니어처 (맞붙은 2채 집 + 박공지붕)
export function createTownMesh(): THREE.Group {
  const a = getSharedAssets();
  const group = new THREE.Group();

  const house1 = new THREE.Mesh(a.townBaseGeo, a.invaderMat);
  house1.position.set(-0.045, 0.05, 0);
  group.add(house1);

  const roof1 = new THREE.Mesh(a.townRoofGeo, a.invaderRoofMat);
  roof1.position.set(-0.045, 0.135, 0);
  roof1.rotation.y = Math.PI * 0.25;
  group.add(roof1);

  const house2 = new THREE.Mesh(a.townBaseGeo, a.invaderMat);
  house2.position.set(0.05, 0.045, 0.035);
  house2.scale.set(0.85, 0.85, 0.85);
  group.add(house2);

  const roof2 = new THREE.Mesh(a.townRoofGeo, a.invaderRoofMat);
  roof2.position.set(0.05, 0.118, 0.035);
  roof2.rotation.y = Math.PI * 0.25;
  roof2.scale.set(0.85, 0.85, 0.85);
  group.add(roof2);

  enableShadows(group);
  return group;
}

// 도시 3D 미니어처 (다층 성채 블록 + 첨탑)
export function createCityMesh(): THREE.Group {
  const a = getSharedAssets();
  const group = new THREE.Group();

  const base = new THREE.Mesh(a.cityBaseGeo, a.invaderMat);
  base.position.y = 0.055;
  group.add(base);

  const tower1 = new THREE.Mesh(a.cityTowerGeo, a.invaderMat);
  tower1.position.set(-0.055, 0.16, -0.02);
  group.add(tower1);

  const spire1 = new THREE.Mesh(a.citySpireGeo, a.invaderRoofMat);
  spire1.position.set(-0.055, 0.325, -0.02);
  spire1.rotation.y = Math.PI * 0.25;
  group.add(spire1);

  const tower2 = new THREE.Mesh(a.cityTowerGeo, a.invaderRoofMat);
  tower2.position.set(0.06, 0.13, 0.025);
  tower2.scale.set(0.88, 0.72, 0.88);
  group.add(tower2);

  enableShadows(group);
  return group;
}

// 다한 3D 나무 말 (버섯 오두막 형태)
export function createDahanMesh(): THREE.Group {
  const a = getSharedAssets();
  const group = new THREE.Group();

  const stem = new THREE.Mesh(a.dahanStemGeo, a.dahanWoodMat);
  stem.position.y = 0.045;
  group.add(stem);

  const cap = new THREE.Mesh(a.dahanCapGeo, a.dahanRoofMat);
  cap.position.y = 0.072;
  group.add(cap);

  enableShadows(group);
  return group;
}

// 정령 현신 나무 원반 스택 + 성지 금빛 룬/빛기둥
export function createPresenceStackMesh(
  themeColor: string,
  count: number,
  isSacred: boolean
): THREE.Group {
  const a = getSharedAssets();
  const mat = getPresenceMaterial(themeColor);
  const group = new THREE.Group();

  const stackCnt = Math.min(Math.max(1, count), 6);
  for (let i = 0; i < stackCnt; i++) {
    const disk = new THREE.Mesh(a.presenceDiskGeo, mat);
    disk.position.y = 0.023 + i * 0.048;
    disk.castShadow = true;
    disk.receiveShadow = true;
    group.add(disk);
  }

  if (isSacred) {
    const ring = new THREE.Mesh(a.sacredRingGeo, a.sacredGoldMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.018;
    group.add(ring);

    const beam = new THREE.Mesh(a.sacredBeamGeo, a.sacredBeamMat);
    beam.position.y = 0.31;
    group.add(beam);
  }

  return group;
}

// 황폐 3D 결정 말
export function createBlightMesh(): THREE.Group {
  const a = getSharedAssets();
  const group = new THREE.Group();

  const core = new THREE.Mesh(a.blightCoreGeo, a.blightMat);
  core.position.y = 0.115;
  core.rotation.z = 0.14;
  group.add(core);

  const shard = new THREE.Mesh(a.blightShardGeo, a.blightMat);
  shard.position.set(0.055, 0.06, 0.04);
  group.add(shard);

  enableShadows(group);
  return group;
}

// 가지와 발톱 4대 토큰 (확대 원반 + 공식 아이콘 텍스처 + 발광 테두리)
export function createTokenDiscMesh(tokenType: TokenType): THREE.Group {
  const a = getSharedAssets();
  const group = new THREE.Group();

  const disc = new THREE.Mesh(a.tokenDiscGeo, a.tokenRimMat[tokenType]);
  disc.position.y = 0.028;
  disc.castShadow = true;
  disc.receiveShadow = true;
  group.add(disc);

  const top = new THREE.Mesh(a.tokenFaceGeo, a.tokenTopMat[tokenType]);
  top.rotation.x = -Math.PI * 0.5;
  top.position.y = 0.058;
  group.add(top);

  const ring = new THREE.Mesh(a.tokenGlowRingGeo, a.tokenGlowMat[tokenType]);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = 0.054;
  group.add(ring);

  return group;
}

export interface LandLabelOptions {
  title: string;
  isCoastal: boolean;
  willRavage: boolean;
  willBuild: boolean;
  blocked: boolean;
  defend: number;
  isSelected: boolean;
  isValidTarget: boolean;
}

// 3D 구역 상단 플로팅 한국어 빌보드 라벨 스프라이트 (메모리 정리를 위해 dispose 대상)
export function createLandLabelSprite(opts: LandLabelOptions): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1줄: 구역 번호·지형 라벨
    const pillW = 216;
    const pillH = 44;
    const pillX = (canvas.width - pillW) / 2;
    const pillY = 6;

    ctx.fillStyle = opts.isValidTarget
      ? 'rgba(133, 77, 14, 0.94)'
      : opts.isSelected
        ? 'rgba(12, 74, 110, 0.94)'
        : 'rgba(12, 20, 30, 0.88)';
    roundRect(ctx, pillX, pillY, pillW, pillH, 22);
    ctx.fill();

    ctx.lineWidth = opts.isValidTarget || opts.isSelected ? 4 : 2.5;
    ctx.strokeStyle = opts.isValidTarget
      ? '#facc15'
      : opts.isSelected
        ? '#38bdf8'
        : opts.isCoastal
          ? '#38bdf8'
          : 'rgba(226, 232, 240, 0.45)';
    ctx.stroke();

    ctx.font = '800 24px "Pretendard", "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${opts.title}${opts.isCoastal ? ' 🌊' : ''}`,
      canvas.width / 2,
      pillY + pillH / 2 + 1
    );

    // 2줄: 상태 배지들 (약탈 / 건설 / 차단 / 방어)
    const badges: { text: string; bg: string; color: string }[] = [];
    if (opts.willRavage) badges.push({ text: '🔥약탈', bg: '#dc2626', color: '#ffffff' });
    if (opts.willBuild) badges.push({ text: '🔨건설', bg: '#ea580c', color: '#ffffff' });
    if (opts.blocked) badges.push({ text: '🚫차단', bg: '#0284c7', color: '#ffffff' });
    if (opts.defend > 0) {
      badges.push({ text: `🛡️${opts.defend}`, bg: '#0f766e', color: '#ffffff' });
    }

    if (badges.length > 0) {
      const bWidth = 98;
      const bGap = 8;
      const totalW = badges.length * bWidth + (badges.length - 1) * bGap;
      let startX = (canvas.width - totalW) / 2;
      const bY = 58;
      const bH = 38;

      ctx.font = '800 20px "Pretendard", "Noto Sans KR", sans-serif';
      for (const b of badges) {
        ctx.fillStyle = b.bg;
        roundRect(ctx, startX, bY, bWidth, bH, 12);
        ctx.fill();
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, startX + bWidth / 2, bY + bH / 2 + 1);
        startX += bWidth + bGap;
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.52, 0.44, 1);
  sprite.renderOrder = 20;
  sprite.userData.disposeDynamic = true;
  return sprite;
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

// 동적으로 생성된 스프라이트/라인 그룹만 안전하게 GPU 메모리 해제
export function disposeDynamicGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Sprite && obj.userData.disposeDynamic) {
      obj.material.map?.dispose();
      obj.material.dispose();
    } else if (obj instanceof THREE.Mesh && obj.userData.disposeDynamic) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    } else if (obj instanceof THREE.Line && obj.userData.disposeDynamic) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    } else if (obj instanceof THREE.Points && obj.userData.disposeDynamic) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  group.clear();
}
