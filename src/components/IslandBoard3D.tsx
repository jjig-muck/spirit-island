import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BOARDS, TERRAIN_META } from '../data/boards';
import { SPIRITS } from '../data/spirits';
import {
  getEffectiveDefend,
  getSpiritPresence,
  isSacredSite,
  matchesInvaderCard,
} from '../engine/helpers';
import type { GameState, LandState } from '../types/game';
import type { BoardVfxBurst } from '../utils/boardEffects';
import { IslandBoardSvg } from './IslandBoardSvg';
import {
  createBlightMesh,
  createCityMesh,
  createDahanMesh,
  createExplorerMesh,
  createLandLabelSprite,
  createPresenceStackMesh,
  createTokenDiscMesh,
  createTownMesh,
  disposeDynamicGroup,
} from './three/pieceMeshes';
import {
  type Active3DVfx,
  createMoveTrailVfx,
  createSpiritPowerVfx,
  createTokenPulseVfx,
} from './three/vfxEffects';

export type Camera3DMode = '3d' | 'topdown';
export type Camera3DFocus = 'all' | 'left' | 'right';

interface IslandBoard3DProps {
  state: GameState;
  validLandIds: number[];
  selectedLandId: number | null;
  hoveredLandId: number | null;
  cameraMode: Camera3DMode;
  boardFocus: Camera3DFocus;
  resetSignal: number;
  vfxBurst?: BoardVfxBurst | null;
  onSelectLand: (landId: number) => void;
  onHoverLand: (landId: number | null) => void;
}

const PIXEL_SCALE = 0.01; // 100px = 1.0 3D unit
const BOARD_W = 12.0; // 1200px
const BOARD_H = 8.03; // 803px

function toWorldPos(
  px: number,
  py: number,
  isTwoBoards: boolean
): { x: number; z: number } {
  const cx = isTwoBoards ? 950 : 600;
  const cy = isTwoBoards ? 415 : 401.5;
  return {
    x: (px - cx) * PIXEL_SCALE,
    z: (py - cy) * PIXEL_SCALE,
  };
}

function getCameraPreset(
  cameraMode: Camera3DMode,
  boardFocus: Camera3DFocus,
  isTwoBoards: boolean
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  let targetX = 0;
  let targetZ = 0.35; // 하단 부채꼴 손패가 차지하는 공간을 피해 섬을 살짝 위쪽 시야에 배치
  if (isTwoBoards) {
    if (boardFocus === 'left') {
      targetX = -3.5;
      targetZ = 0.15;
    } else if (boardFocus === 'right') {
      targetX = 3.5;
      targetZ = 0.45;
    } else {
      targetX = 0;
      targetZ = 0.45;
    }
  }

  const isZoomedSingleBoard = !isTwoBoards || boardFocus !== 'all';
  if (cameraMode === 'topdown') {
    const height = isZoomedSingleBoard ? 13.6 : 18.8;
    return {
      pos: new THREE.Vector3(targetX, height, targetZ + 0.25),
      target: new THREE.Vector3(targetX, 0, targetZ),
    };
  }

  // 낮은 사선 원근 3D 디오라마 뷰
  const height = isZoomedSingleBoard ? 6.8 : 9.2;
  const zBack = isZoomedSingleBoard ? 7.8 : 10.4;
  return {
    pos: new THREE.Vector3(targetX, height, targetZ + zBack),
    target: new THREE.Vector3(targetX, 0, targetZ),
  };
}

// 3D 구역 내 입체 말 · 토큰 클러스터 배치
function populateLandPieces(
  landGroup: THREE.Group,
  land: LandState,
  state: GameState
): void {
  const items: { mesh: THREE.Object3D }[] = [];

  // 정령 현신 스택 (성지면 금빛 룬 + 빛기둥)
  for (const sp of state.spirits) {
    const cnt = getSpiritPresence(land, sp.id);
    if (cnt > 0) {
      const def = SPIRITS[sp.id];
      const sacred = isSacredSite(land, sp.id);
      items.push({
        mesh: createPresenceStackMesh(def.themeColor, cnt, sacred),
      });
    }
  }

  // 다한 (최대 5개까지 실제 입체 말 배치, 초과분도 조밀 배치)
  const dahanCount = Math.min(land.dahan.length, 6);
  for (let i = 0; i < dahanCount; i++) {
    items.push({ mesh: createDahanMesh() });
  }

  // 침략자: 도시 → 마을 → 탐험가 순 배치
  const cityCount = Math.min(land.cities.length, 4);
  for (let i = 0; i < cityCount; i++) items.push({ mesh: createCityMesh() });

  const townCount = Math.min(land.towns.length, 5);
  for (let i = 0; i < townCount; i++) items.push({ mesh: createTownMesh() });

  const expCount = Math.min(land.explorers.length, 6);
  for (let i = 0; i < expCount; i++) items.push({ mesh: createExplorerMesh() });

  // 황폐
  const blightCount = Math.min(land.blight, 3);
  for (let i = 0; i < blightCount; i++) items.push({ mesh: createBlightMesh() });

  // 가지와 발톱 4대 토큰
  for (let i = 0; i < Math.min(land.beasts, 3); i++) {
    items.push({ mesh: createTokenDiscMesh('beasts') });
  }
  for (let i = 0; i < Math.min(land.wilds, 3); i++) {
    items.push({ mesh: createTokenDiscMesh('wilds') });
  }
  for (let i = 0; i < Math.min(land.disease, 3); i++) {
    items.push({ mesh: createTokenDiscMesh('disease') });
  }
  for (let i = 0; i < Math.min(land.strife, 3); i++) {
    items.push({ mesh: createTokenDiscMesh('strife') });
  }

  // 구역 중심 주변 나선형/링 격자 오프셋 계산
  const total = items.length;
  items.forEach((item, idx) => {
    if (total === 1) {
      item.mesh.position.set(0, 0.01, 0.05);
    } else {
      const ringCap = 6;
      const ringIdx = Math.floor(idx / ringCap);
      const posInRing = idx % ringCap;
      const countInThisRing = Math.min(ringCap, total - ringIdx * ringCap);
      const radius = ringIdx === 0 ? 0.34 : 0.62;
      const angle = (posInRing / countInThisRing) * Math.PI * 2 + ringIdx * 0.5;
      item.mesh.position.set(
        Math.cos(angle) * radius,
        0.01,
        Math.sin(angle) * radius + 0.04
      );
      item.mesh.rotation.y = -angle * 0.35;
    }
    landGroup.add(item.mesh);
  });
}

export const IslandBoard3D: React.FC<IslandBoard3DProps> = ({
  state,
  validLandIds,
  selectedLandId,
  hoveredLandId,
  cameraMode,
  boardFocus,
  resetSignal,
  vfxBurst,
  onSelectLand,
  onHoverLand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // 최신 props/콜백을 애니메이션 루프와 이벤트에서 참조하기 위한 Ref
  const onSelectRef = useRef(onSelectLand);
  const onHoverRef = useRef(onHoverLand);

  useEffect(() => {
    onSelectRef.current = onSelectLand;
    onHoverRef.current = onHoverLand;
  }, [onSelectLand, onHoverLand]);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    boardsGroup: THREE.Group;
    landsGroup: THREE.Group;
    arcGroup: THREE.Group;
    vfxGroup: THREE.Group;
    hitMeshes: THREE.Mesh[];
    boardTextureCache: Map<string, THREE.Texture>;
    cameraTween: {
      active: boolean;
      goalPos: THREE.Vector3;
      goalTarget: THREE.Vector3;
    };
    pulsingRings: { mesh: THREE.Mesh; baseOpacity: number }[];
    activeVfx: Active3DVfx[];
    lastBurstId: number;
    landPiecesGroups: Map<number, THREE.Group>;
    landPopAnimations: Map<number, { elapsed: number; duration: number }>;
  } | null>(null);

  // 1. WebGL 씬 초기화 (1회 실행)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#061219');
    scene.fog = new THREE.FogExp2('#061219', 0.017);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 80);
    const isTwoBoardsInit = state.boardIds.length > 1;
    const initialPreset = getCameraPreset(cameraMode, boardFocus, isTwoBoardsInit);
    camera.position.copy(initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialPreset.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    controls.panSpeed = 0.85;
    controls.rotateSpeed = 0.72;
    controls.update();

    // 분위기 조명 (정령의 모닥불 금빛 + 정글 에메랄드빛 + 메인 그림자광)
    const hemiLight = new THREE.HemisphereLight('#bfe9ff', '#1b2719', 0.92);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#fff5de', 1.45);
    dirLight.position.set(7.5, 13.5, 8.5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 36;
    const d = 13;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const amberTorch = new THREE.PointLight('#f59e0b', 18, 24, 1.5);
    amberTorch.position.set(-7.5, 3.6, 5.8);
    scene.add(amberTorch);

    const emeraldGlow = new THREE.PointLight('#14b8a6', 14, 24, 1.5);
    emeraldGlow.position.set(8.2, 3.4, -5.2);
    scene.add(emeraldGlow);

    // 출렁이는 3D 심해 평면 (정점 물결 애니메이션)
    const oceanGeo = new THREE.PlaneGeometry(58, 42, 48, 36);
    oceanGeo.rotateX(-Math.PI * 0.5);
    const oceanBasePos = Float32Array.from(
      (oceanGeo.attributes.position as THREE.BufferAttribute).array
    );
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#0a2b3d',
      emissive: '#041621',
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.45,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = -0.22;
    oceanMesh.receiveShadow = true;
    scene.add(oceanMesh);

    // 부유 정령 빛가루 파티클 180개
    const particleCount = 180;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 24;
      pPositions[i * 3 + 1] = 0.2 + Math.random() * 4.5;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
      pSpeeds[i] = 0.2 + Math.random() * 0.45;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: '#fde68a',
      size: 0.085,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const boardsGroup = new THREE.Group();
    const landsGroup = new THREE.Group();
    const arcGroup = new THREE.Group();
    const vfxGroup = new THREE.Group();
    scene.add(boardsGroup);
    scene.add(landsGroup);
    scene.add(arcGroup);
    scene.add(vfxGroup);

    const cameraTween = {
      active: false,
      goalPos: initialPreset.pos.clone(),
      goalTarget: initialPreset.target.clone(),
    };

    const handleControlStart = () => {
      // 사용자가 직접 회전/이동하면 자동 카메라 보간 즉시 양보
      cameraTween.active = false;
    };
    controls.addEventListener('start', handleControlStart);

    sceneRefs.current = {
      scene,
      camera,
      controls,
      boardsGroup,
      landsGroup,
      arcGroup,
      vfxGroup,
      hitMeshes: [],
      boardTextureCache: new Map(),
      cameraTween,
      pulsingRings: [],
      activeVfx: [],
      lastBurstId: 0,
      landPiecesGroups: new Map(),
      landPopAnimations: new Map(),
    };

    // 포인터 Raycaster (드래그 vs 클릭 구분)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos: { x: number; y: number } | null = null;
    let lastHoverId: number | null = null;

    const getHitLandId = (clientX: number, clientY: number): number | null => {
      const refs = sceneRefs.current;
      if (!refs || refs.hitMeshes.length === 0) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(refs.hitMeshes, false);
      if (hits.length > 0 && typeof hits[0].object.userData.landId === 'number') {
        return hits[0].object.userData.landId as number;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist > 6) return; // 카메라 회전 드래그는 클릭 무시
      const hitId = getHitLandId(e.clientX, e.clientY);
      if (hitId !== null) {
        onSelectRef.current(hitId);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hitId = getHitLandId(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId !== null ? 'pointer' : 'grab';
      if (hitId !== lastHoverId) {
        lastHoverId = hitId;
        onHoverRef.current(hitId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 애니메이션 루프 (Three.js Clock: getDelta와 getElapsedTime 혼용 금지)
    const clock = new THREE.Clock();
    let totalTime = 0;
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      totalTime += dt;
      const t = totalTime;

      // 바다 물결 정점 애니메이션
      const posAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = oceanBasePos[i * 3];
        const bz = oceanBasePos[i * 3 + 2];
        posAttr.setY(
          i,
          Math.sin(bx * 0.42 + t * 0.9) * 0.045 +
            Math.cos(bz * 0.55 + t * 0.7) * 0.035
        );
      }
      posAttr.needsUpdate = true;

      // 빛가루 파티클 부유
      const pAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let py = pAttr.getY(i) + pSpeeds[i] * 0.008;
        if (py > 5.0) py = 0.15;
        pAttr.setY(i, py);
        pAttr.setX(i, pAttr.getX(i) + Math.sin(t * 0.4 + i) * 0.002);
      }
      pAttr.needsUpdate = true;

      // 모닥불 미세 깜빡임
      amberTorch.intensity = 17.5 + Math.sin(t * 4.3) * 1.4;

      // 유효 타겟·약탈 링 맥동
      const refs = sceneRefs.current;
      if (refs) {
        if (refs.cameraTween.active) {
          camera.position.lerp(refs.cameraTween.goalPos, 0.16);
          controls.target.lerp(refs.cameraTween.goalTarget, 0.16);
          if (
            camera.position.distanceTo(refs.cameraTween.goalPos) < 0.05 &&
            controls.target.distanceTo(refs.cameraTween.goalTarget) < 0.05
          ) {
            refs.cameraTween.active = false;
          }
        }
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.0);
        for (const item of refs.pulsingRings) {
          const mat = item.mesh.material;
          if (mat instanceof THREE.MeshBasicMaterial) {
            mat.opacity = item.baseOpacity * (0.55 + 0.45 * pulse);
          }
          const s = 0.96 + 0.07 * pulse;
          item.mesh.scale.set(s, s, 1);
        }

        // 활성 3D VFX 업데이트 및 종료 시 메모리 해제
        for (let i = refs.activeVfx.length - 1; i >= 0; i--) {
          const vfx = refs.activeVfx[i];
          vfx.elapsed += dt;
          const progress = Math.min(1, vfx.elapsed / vfx.duration);
          vfx.update(progress, dt);
          if (vfx.elapsed >= vfx.duration) {
            refs.vfxGroup.remove(vfx.group);
            disposeDynamicGroup(vfx.group);
            refs.activeVfx.splice(i, 1);
          }
        }

        // 토큰/말 배치 구역 탄성 착지 바운스 애니메이션
        refs.landPopAnimations.forEach((anim, landId) => {
          anim.elapsed += dt;
          const pGroup = refs.landPiecesGroups.get(landId);
          if (anim.elapsed >= anim.duration) {
            if (pGroup) {
              pGroup.position.y = 0;
              pGroup.scale.setScalar(1);
            }
            refs.landPopAnimations.delete(landId);
          } else if (pGroup) {
            const p = anim.elapsed / anim.duration;
            const bounce = Math.sin(p * Math.PI) * (1 - p * 0.4);
            pGroup.position.y = bounce * 0.14;
            const s = 1 + bounce * 0.22;
            pGroup.scale.setScalar(s);
          }
        });
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);

      const refs = sceneRefs.current;
      if (refs) {
        disposeDynamicGroup(refs.boardsGroup);
        disposeDynamicGroup(refs.landsGroup);
        disposeDynamicGroup(refs.arcGroup);
        disposeDynamicGroup(refs.vfxGroup);
        refs.activeVfx = [];
        refs.landPiecesGroups.clear();
        refs.landPopAnimations.clear();
        refs.boardTextureCache.forEach((tex) => tex.dispose());
        refs.boardTextureCache.clear();
        sceneRefs.current = null;
      }

      oceanGeo.dispose();
      oceanMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      controls.dispose();
      renderer.dispose();
    };
    // 씬 1회 초기화 전용
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. 카메라 모드 / 보드 포커스 / 리셋 신호 변경 시 부드럽게 이동
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const isTwoBoards = state.boardIds.length > 1;
    const preset = getCameraPreset(cameraMode, boardFocus, isTwoBoards);
    refs.cameraTween.goalPos.copy(preset.pos);
    refs.cameraTween.goalTarget.copy(preset.target);
    refs.cameraTween.active = true;
  }, [cameraMode, boardFocus, resetSignal, state.boardIds.length]);

  // 3. 섬 보드 입체 타일 생성 (boardIds 변경 시)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    disposeDynamicGroup(refs.boardsGroup);

    const loader = new THREE.TextureLoader();
    const isTwoBoards = state.boardIds.length > 1;

    const getBoardTex = (url: string): THREE.Texture => {
      const existing = refs.boardTextureCache.get(url);
      if (existing) return existing;
      const tex = loader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      refs.boardTextureCache.set(url, tex);
      return tex;
    };

    const addBoardSlab = (
      imgUrl: string,
      pxCenter: number,
      pyCenter: number,
      rotate180: boolean
    ) => {
      const tex = getBoardTex(imgUrl);
      const wPos = toWorldPos(pxCenter, pyCenter, isTwoBoards);
      const slabGroup = new THREE.Group();
      slabGroup.position.set(wPos.x, 0, wPos.z);
      if (rotate180) slabGroup.rotation.y = Math.PI;

      // 상단 실물 보드 표면
      const topGeo = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
      topGeo.rotateX(-Math.PI * 0.5);
      const topMat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.18,
        roughness: 0.72,
        metalness: 0.05,
      });
      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.receiveShadow = true;
      topMesh.userData.disposeDynamic = true;
      slabGroup.add(topMesh);

      // 지그소 윤곽 그대로 입체 두께를 주는 3단 절벽 스커트 레이어
      const skirtHeights = [-0.045, -0.095, -0.15];
      const skirtColors = ['#3b2e22', '#2b2219', '#1d1711'];
      skirtHeights.forEach((sy, idx) => {
        const sGeo = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
        sGeo.rotateX(-Math.PI * 0.5);
        const sMat = new THREE.MeshStandardMaterial({
          map: tex,
          color: skirtColors[idx],
          transparent: true,
          alphaTest: 0.2,
          roughness: 0.9,
        });
        const sMesh = new THREE.Mesh(sGeo, sMat);
        sMesh.position.y = sy;
        sMesh.userData.disposeDynamic = true;
        slabGroup.add(sMesh);
      });

      refs.boardsGroup.add(slabGroup);
    };

    if (!isTwoBoards) {
      addBoardSlab(BOARDS[state.boardId].image, 600, 401.5, false);
    } else {
      addBoardSlab(BOARDS[state.boardIds[0]].image, 600, 401.5, false);
      addBoardSlab(BOARDS[state.boardIds[1]].image, 1300, 428.5, true);
    }
  }, [state.boardId, state.boardIds]);

  // 4. 구역 상태 · 말 · 토큰 · 라벨 · 타겟 링 동기화
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    disposeDynamicGroup(refs.landsGroup);
    refs.hitMeshes = [];
    refs.pulsingRings = [];
    refs.landPiecesGroups.clear();

    const isTwoBoards = state.boardIds.length > 1;
    const isTargetingMode =
      state.pendingInteraction?.type === 'select_power_target' ||
      state.pendingInteraction?.type === 'select_presence_land';

    const focusLandId = hoveredLandId ?? selectedLandId;
    const focusLand = state.lands.find((l) => l.id === focusLandId) ?? null;

    for (const land of state.lands) {
      const world = toWorldPos(land.center.x, land.center.y, isTwoBoards);
      const landGroup = new THREE.Group();
      landGroup.position.set(world.x, 0, world.z);

      const isValid = validLandIds.includes(land.id);
      const isSelected = selectedLandId === land.id;
      const isHovered = hoveredLandId === land.id;
      const isAdj = focusLand?.adjacentIds.includes(land.id) ?? false;

      const willRavage = state.ravageSlot
        ? matchesInvaderCard(land, state.ravageSlot)
        : false;
      const willBuild = state.buildSlot
        ? matchesInvaderCard(land, state.buildSlot)
        : false;
      const defend = getEffectiveDefend(land, state.spirits);

      // 클릭/호버 판정용 투명 원형 메쉬
      const hitGeo = new THREE.CircleGeometry(0.92, 24);
      hitGeo.rotateX(-Math.PI * 0.5);
      const hitMat = new THREE.MeshBasicMaterial({
        color: isTargetingMode && !isValid ? '#020617' : '#ffffff',
        transparent: true,
        opacity: isTargetingMode && !isValid ? 0.36 : 0.001,
        depthWrite: false,
      });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.012;
      hitMesh.userData.landId = land.id;
      hitMesh.userData.disposeDynamic = true;
      landGroup.add(hitMesh);
      refs.hitMeshes.push(hitMesh);

      // 상태 링 표시 (유효 타겟 > 선택 > 약탈 경고 > 인접 > 호버)
      let ringColor: string | null = null;
      let ringOpacity = 0;
      let shouldPulse = false;

      if (isTargetingMode && isValid) {
        ringColor = '#facc15';
        ringOpacity = 0.92;
        shouldPulse = true;
      } else if (isSelected) {
        ringColor = '#38bdf8';
        ringOpacity = 0.92;
      } else if (willRavage) {
        ringColor = '#ef4444';
        ringOpacity = 0.72;
        shouldPulse = true;
      } else if (isAdj) {
        ringColor = '#fbbf24';
        ringOpacity = 0.65;
      } else if (isHovered) {
        ringColor = '#f8fafc';
        ringOpacity = 0.55;
      } else if (defend > 0) {
        ringColor = '#2dd4bf';
        ringOpacity = 0.58;
      }

      if (ringColor) {
        const ringGeo = new THREE.RingGeometry(0.72, 0.84, 32);
        ringGeo.rotateX(-Math.PI * 0.5);
        const ringMat = new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: ringOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.y = 0.016;
        ringMesh.userData.disposeDynamic = true;
        landGroup.add(ringMesh);

        if (shouldPulse) {
          refs.pulsingRings.push({ mesh: ringMesh, baseOpacity: ringOpacity });
        }
      }

      // 3D 입체 말·토큰 배치 (착지 바운스 애니메이션을 위해 별도 그룹으로 분리)
      const piecesGroup = new THREE.Group();
      populateLandPieces(piecesGroup, land, state);
      landGroup.add(piecesGroup);
      refs.landPiecesGroups.set(land.id, piecesGroup);

      // 플로팅 한국어 빌보드 라벨
      const labelSprite = createLandLabelSprite({
        title: `${land.shortLabel}·${TERRAIN_META[land.terrain].short}`,
        isCoastal: land.isCoastal,
        willRavage,
        willBuild,
        blocked: land.skipInvaderActions,
        defend,
        isSelected,
        isValidTarget: isTargetingMode && isValid,
      });
      labelSprite.position.set(0, 0.66, -0.32);
      landGroup.add(labelSprite);

      refs.landsGroup.add(landGroup);
    }
  }, [state, validLandIds, selectedLandId, hoveredLandId]);

  // 5. 포커스 구역의 인접 3D 아치 빛줄기 표시
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    disposeDynamicGroup(refs.arcGroup);

    const focusLandId = hoveredLandId ?? selectedLandId;
    if (focusLandId === null) return;
    const focusLand = state.lands.find((l) => l.id === focusLandId);
    if (!focusLand) return;

    const isTwoBoards = state.boardIds.length > 1;
    const startW = toWorldPos(focusLand.center.x, focusLand.center.y, isTwoBoards);

    for (const adjId of focusLand.adjacentIds) {
      const adj = state.lands.find((l) => l.id === adjId);
      if (!adj) continue;
      const endW = toWorldPos(adj.center.x, adj.center.y, isTwoBoards);
      const midX = (startW.x + endW.x) * 0.5;
      const midZ = (startW.z + endW.z) * 0.5;
      const dist = Math.hypot(endW.x - startW.x, endW.z - startW.z);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(startW.x, 0.08, startW.z),
        new THREE.Vector3(midX, 0.48 + dist * 0.14, midZ),
        new THREE.Vector3(endW.x, 0.08, endW.z)
      );
      const pts = curve.getPoints(20);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.88,
      });
      const line = new THREE.Line(geo, mat);
      line.userData.disposeDynamic = true;
      refs.arcGroup.add(line);
    }
  }, [state.lands, state.boardIds.length, hoveredLandId, selectedLandId]);

  // 6. 상태 변화에 따른 실시간 3D VFX (토큰 배치 비콘 · 이동 궤적 · 정령 고유 이펙트)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !vfxBurst) return;
    if (vfxBurst.id === refs.lastBurstId) return;
    refs.lastBurstId = vfxBurst.id;

    const isTwoBoards = state.boardIds.length > 1;
    const findWorld = (landId: number): { x: number; z: number } | null => {
      const land = state.lands.find((l) => l.id === landId);
      if (!land) return null;
      return toWorldPos(land.center.x, land.center.y, isTwoBoards);
    };

    // 구역별 펄스 스폰 (같은 구역 내 여러 변화는 수직 스택 오프셋)
    const stackCounter = new Map<number, number>();
    for (const pulse of vfxBurst.pulses) {
      const world = findWorld(pulse.landId);
      if (!world) continue;
      const idx = stackCounter.get(pulse.landId) ?? 0;
      stackCounter.set(pulse.landId, idx + 1);

      const vfx = createTokenPulseVfx(world, pulse, idx);
      refs.vfxGroup.add(vfx.group);
      refs.activeVfx.push(vfx);

      if (pulse.delta > 0) {
        refs.landPopAnimations.set(pulse.landId, { elapsed: 0, duration: 0.72 });
      }
    }

    // 이동 궤적 아치 스폰
    for (const trail of vfxBurst.trails) {
      const fromW = findWorld(trail.fromLandId);
      const toW = findWorld(trail.toLandId);
      if (!fromW || !toW) continue;
      const vfx = createMoveTrailVfx(fromW, toW, trail);
      refs.vfxGroup.add(vfx.group);
      refs.activeVfx.push(vfx);
    }

    // 정령 빠른/느린 고유 시전 이펙트 스폰
    if (vfxBurst.spiritCast) {
      const cast = vfxBurst.spiritCast;
      const originW = cast.originLandId ? findWorld(cast.originLandId) ?? undefined : undefined;
      cast.targetLandIds.forEach((tid, idx) => {
        const targetW = findWorld(tid);
        if (!targetW) return;
        const vfx = createSpiritPowerVfx(targetW, {
          spiritId: cast.spiritId,
          powerName: cast.powerName,
          speed: cast.speed,
          originWorldPos: idx === 0 ? originW : undefined,
          showBadge: idx === 0,
        });
        refs.vfxGroup.add(vfx.group);
        refs.activeVfx.push(vfx);
        refs.landPopAnimations.set(tid, { elapsed: 0, duration: 0.72 });
      });
    }
  }, [vfxBurst, state.lands, state.boardIds.length]);

  if (webglFailed) {
    return (
      <div style={{ padding: '16px', maxWidth: '1080px', margin: '64px auto 0' }}>
        <IslandBoardSvg
          state={state}
          validLandIds={validLandIds}
          selectedLandId={selectedLandId}
          vfxBurst={vfxBurst}
          onSelectLand={onSelectLand}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="island-3d-viewport"
      aria-label="정령섬 3D 디오라마 보드"
    />
  );
};
