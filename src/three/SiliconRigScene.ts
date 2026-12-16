import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type FinishId = 'silicon-gold' | 'obsidian-carbon' | 'copper-trace';
export type CameraPresetId = 'overview' | 'die' | 'prober' | 'exploded';

export interface PartInfo {
  id: string;
  name: string;
  layer: string;
  detail: string;
}

export interface SiliconRigCallbacks {
  onSelectPart?: (part: PartInfo | null) => void;
  onHoverPart?: (part: PartInfo | null) => void;
  onContextLost?: (lost: boolean) => void;
}

interface ExplodableLayer {
  group: THREE.Object3D;
  baseY: number;
  offsetY: number;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [4.8, 3.6, 5.2], target: [-0.35, 0.55, 0] },
  die: { pos: [1.85, 2.3, 2.2], target: [0.45, 0.45, 0] },
  prober: { pos: [-3.9, 2.4, 3.3], target: [-1.45, 0.95, -0.2] },
  exploded: { pos: [5.4, 4.1, 5.4], target: [0.15, 1.35, 0] },
};

const FINISH_PALETTES: Record<FinishId, {
  substrateColor: number;
  accentColor: number;
  dieEmissive: number;
  armColor: number;
}> = {
  'silicon-gold': {
    substrateColor: 0x0e2230,
    accentColor: 0xeab308,
    dieEmissive: 0x00d9ff,
    armColor: 0x263244,
  },
  'obsidian-carbon': {
    substrateColor: 0x15181e,
    accentColor: 0x94a3b8,
    dieEmissive: 0x38bdf8,
    armColor: 0x181c24,
  },
  'copper-trace': {
    substrateColor: 0x1e1612,
    accentColor: 0xd97706,
    dieEmissive: 0xf59e0b,
    armColor: 0x2a2420,
  },
};

const PART_CATALOG: Record<string, PartInfo> = {
  optical_cap: {
    id: 'optical_cap',
    name: 'Sapphire Optical Cap',
    layer: 'Thermal & Inspection Lid',
    detail: 'CNC aluminum frame with sapphire viewing window for die-level optical inspection.',
  },
  silicon_die: {
    id: 'silicon_die',
    name: 'VLSI Silicon Die',
    layer: 'RTL-to-GDSII Core',
    detail: 'Photolithography logic array with clock-tree bus, SRAM blocks, and gold I/O pads.',
  },
  interposer: {
    id: 'interposer',
    name: 'Copper Interposer Ring',
    layer: 'High-Speed Interconnect',
    detail: 'Low-inductance redistribution ring and perimeter wirebonds linking die to substrate.',
  },
  substrate: {
    id: 'substrate',
    name: 'FR4 Carrier Substrate',
    layer: 'Differential PCB Routing',
    detail: 'Multi-layer impedance-matched carrier with SMD decoupling capacitors and test vias.',
  },
  bga_array: {
    id: 'bga_array',
    name: 'BGA Contact Matrix',
    layer: 'Package Interconnect (144-Pin)',
    detail: 'Gold-plated ball grid array providing thermal dissipation and power delivery.',
  },
  robotic_prober: {
    id: 'robotic_prober',
    name: '3-Axis Robotic Micro-Prober',
    layer: 'Autonomous Hardware Test Rig',
    detail: 'Articulated stepper-driven actuator sweeping precision needle probes across wafer test pads.',
  },
};

// Reusable math objects (zero GC in animation loop)
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _pulseDummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBreadboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal grain
  ctx.strokeStyle = 'rgba(255,255,255,0.018)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 2) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Optical breadboard metric grid + tapped holes
  const step = 64;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  for (let x = step / 2; x < 512; x += step) {
    for (let y = step / 2; y < 512; y += step) {
      ctx.fillStyle = '#05070a';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSubstrateTraceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1f2e';
  ctx.fillRect(0, 0, 512, 512);

  // Differential copper/gold trace fan-out from center die socket
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 16; i++) {
    const offset = (i - 7.5) * 26;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(0, 217, 255, 0.5)' : 'rgba(234, 179, 8, 0.55)';

    // Top/Bottom fan-out
    ctx.beginPath();
    ctx.moveTo(256 + offset * 0.45, 165);
    ctx.lineTo(256 + offset * 0.9, 100);
    ctx.lineTo(256 + offset * 1.15, 36);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(256 + offset * 0.45, 347);
    ctx.lineTo(256 + offset * 0.9, 412);
    ctx.lineTo(256 + offset * 1.15, 476);
    ctx.stroke();

    // Left/Right fan-out
    ctx.beginPath();
    ctx.moveTo(165, 256 + offset * 0.45);
    ctx.lineTo(100, 256 + offset * 0.9);
    ctx.lineTo(36, 256 + offset * 1.15);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(347, 256 + offset * 0.45);
    ctx.lineTo(412, 256 + offset * 0.9);
    ctx.lineTo(476, 256 + offset * 1.15);
    ctx.stroke();
  }

  // Gold fiducial & test pads
  ctx.fillStyle = '#facc15';
  const corners = [[42, 42], [470, 42], [42, 470], [470, 470]];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSiliconDieTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#072436');
  grad.addColorStop(0.5, '#0b384f');
  grad.addColorStop(1, '#102145');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Macro logic blocks (SRAM, ALU, Control Core, SerDes)
  const blocks = [
    [40, 40, 190, 120, 'rgba(0, 217, 255, 0.22)'],
    [250, 40, 222, 120, 'rgba(56, 189, 248, 0.16)'],
    [40, 180, 130, 160, 'rgba(234, 179, 8, 0.14)'],
    [190, 180, 150, 150, 'rgba(0, 217, 255, 0.28)'],
    [360, 180, 112, 150, 'rgba(56, 189, 248, 0.18)'],
    [40, 358, 220, 114, 'rgba(56, 189, 248, 0.18)'],
    [280, 358, 192, 114, 'rgba(234, 179, 8, 0.16)'],
  ] as const;

  for (const [x, y, w, h, fill] of blocks) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    // Sub-cell lithography stripes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let sx = x + 10; sx < x + w; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, y + 4);
      ctx.lineTo(sx, y + h - 4);
      ctx.stroke();
    }
  }

  // Gold perimeter bond pads
  ctx.fillStyle = '#fbbf24';
  for (let p = 24; p <= 488; p += 24) {
    ctx.fillRect(p - 4, 10, 8, 14);
    ctx.fillRect(p - 4, 488, 8, 14);
    ctx.fillRect(10, p - 4, 14, 8);
    ctx.fillRect(488, p - 4, 14, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const radial = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  radial.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  radial.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChamferedRectShape(w: number, h: number, chamfer: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const c = Math.min(chamfer, hw * 0.4, hh * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();
  return shape;
}

function tagInteractive(root: THREE.Object3D, partId: string) {
  root.traverse((obj) => {
    obj.userData.partId = partId;
    if ((obj as THREE.Mesh).isMesh) {
      obj.layers.enable(1);
    }
  });
}

export class SiliconRigScene {
  private container: HTMLElement;
  private callbacks: SiliconRigCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // Interactive parameters
  private targetExplode = 0.22;
  private currentExplode = 0.22;
  private autoProbe = true;
  private activeCameraTransition = false;
  private activePreset: CameraPresetId = 'overview';

  // Scene hierarchy refs
  private layers: ExplodableLayer[] = [];
  private robotTurret!: THREE.Group;
  private robotLowerArm!: THREE.Group;
  private robotUpperArm!: THREE.Group;
  private probeLaser!: THREE.Mesh;
  private signalPulses!: THREE.InstancedMesh;
  private signalPaths: THREE.CatmullRomCurve3[] = [];
  private raycaster = new THREE.Raycaster();
  private interactiveMeshes: THREE.Object3D[] = [];
  private hoveredPartId: string | null = null;
  private selectedPartId: string | null = null;

  // Mutable finish materials
  private substrateMat!: THREE.MeshStandardMaterial;
  private accentMetalMat!: THREE.MeshStandardMaterial;
  private dieSurfaceMat!: THREE.MeshPhysicalMaterial;
  private armMetalMat!: THREE.MeshStandardMaterial;

  // Disposable resources
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement, callbacks: SiliconRigCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090b0f);
    this.scene.fog = new THREE.FogExp2(0x090b0f, 0.042);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 12;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.activeCameraTransition = false;
    });

    // Studio RoomEnvironment reflection on every device
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmremGenerator.dispose();

    this.setupLighting();
    this.buildEnvironment();
    this.buildVlsiPackageStack();
    this.buildRoboticProber();
    this.buildSignalPulses();

    this.raycaster.layers.set(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private setupLighting() {
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.1);
    keyLight.position.set(5, 7, 4);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.95);
    this.scene.add(hemi);

    const rimLight = new THREE.DirectionalLight(0x00d9ff, 1.35);
    rimLight.position.set(-5, 3.5, -4);
    this.scene.add(rimLight);
  }

  private buildEnvironment() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const breadboardTex = createBreadboardTexture(maxAniso);
    const contactTex = createContactShadowTexture();
    this.disposables.push(breadboardTex, contactTex);

    // Optical aluminum breadboard base
    const boardGeo = new THREE.PlaneGeometry(24, 24);
    const boardMat = new THREE.MeshStandardMaterial({
      map: breadboardTex,
      roughness: 0.58,
      metalness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.rotation.x = -Math.PI / 2;
    board.receiveShadow = !this.isSoftwareGl;
    this.scene.add(board);
    this.disposables.push(boardGeo, boardMat);

    // Contact shadow planes under IC stack and Robotic Prober
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const icShadowGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const icShadow = new THREE.Mesh(icShadowGeo, shadowMat);
    icShadow.rotation.x = -Math.PI / 2;
    icShadow.position.set(0.55, 0.012, 0);
    this.scene.add(icShadow);

    const armShadowGeo = new THREE.PlaneGeometry(2.4, 2.4);
    const armShadow = new THREE.Mesh(armShadowGeo, shadowMat);
    armShadow.rotation.x = -Math.PI / 2;
    armShadow.position.set(-2.2, 0.012, -0.45);
    this.scene.add(armShadow);

    this.disposables.push(shadowMat, icShadowGeo, armShadowGeo);
  }

  private buildVlsiPackageStack() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const traceTex = createSubstrateTraceTexture(maxAniso);
    const dieTex = createSiliconDieTexture(maxAniso);
    this.disposables.push(traceTex, dieTex);

    const palette = FINISH_PALETTES['silicon-gold'];

    this.accentMetalMat = new THREE.MeshStandardMaterial({
      color: palette.accentColor,
      metalness: 0.92,
      roughness: 0.2,
    });

    this.substrateMat = new THREE.MeshStandardMaterial({
      color: palette.substrateColor,
      map: traceTex,
      metalness: 0.28,
      roughness: 0.48,
    });

    this.dieSurfaceMat = new THREE.MeshPhysicalMaterial({
      map: dieTex,
      metalness: 0.65,
      roughness: 0.16,
      iridescence: 0.85,
      iridescenceIOR: 1.4,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      emissive: new THREE.Color(palette.dieEmissive),
      emissiveIntensity: 0.14,
    });

    this.disposables.push(this.accentMetalMat, this.substrateMat, this.dieSurfaceMat);

    const stackOriginX = 0.55;

    // Layer 0: BGA Contact Matrix (144 gold solder balls + socket frame)
    const bgaGroup = new THREE.Group();
    bgaGroup.position.set(stackOriginX, 0.06, 0);
    const ballGeo = new THREE.SphereGeometry(0.042, 12, 10);
    const bgaInstanced = new THREE.InstancedMesh(ballGeo, this.accentMetalMat, 144);
    bgaInstanced.castShadow = !this.isSoftwareGl;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let ix = 0; ix < 12; ix++) {
      for (let iz = 0; iz < 12; iz++) {
        dummy.position.set((ix - 5.5) * 0.19, 0, (iz - 5.5) * 0.19);
        dummy.updateMatrix();
        bgaInstanced.setMatrixAt(idx++, dummy.matrix);
      }
    }
    bgaInstanced.instanceMatrix.needsUpdate = true;
    bgaInstanced.computeBoundingSphere();
    bgaGroup.add(bgaInstanced);
    tagInteractive(bgaGroup, 'bga_array');
    this.interactiveMeshes.push(bgaGroup);
    this.scene.add(bgaGroup);
    this.layers.push({ group: bgaGroup, baseY: 0.06, offsetY: 0.0 });
    this.disposables.push(ballGeo);

    // Layer 1: FR4 Carrier Substrate + SMD Decoupling Capacitors
    const subGroup = new THREE.Group();
    subGroup.position.set(stackOriginX, 0.17, 0);
    const subShape = createChamferedRectShape(2.55, 2.55, 0.16);
    const subGeo = new THREE.ExtrudeGeometry(subShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    subGeo.rotateX(-Math.PI / 2);
    subGeo.computeBoundingBox();
    const subMesh = new THREE.Mesh(subGeo, this.substrateMat);
    subMesh.castShadow = !this.isSoftwareGl;
    subMesh.receiveShadow = !this.isSoftwareGl;
    subGroup.add(subMesh);

    // 16 SMD decoupling capacitors around perimeter via InstancedMesh
    const capGeo = new THREE.BoxGeometry(0.11, 0.055, 0.06);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.25 });
    const caps = new THREE.InstancedMesh(capGeo, capMat, 16);
    let cIdx = 0;
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < 4; k++) {
        const span = (k - 1.5) * 0.42;
        if (side === 0) dummy.position.set(span, 0.145, 1.05);
        else if (side === 1) dummy.position.set(span, 0.145, -1.05);
        else if (side === 2) dummy.position.set(1.05, 0.145, span);
        else dummy.position.set(-1.05, 0.145, span);
        dummy.rotation.set(0, side >= 2 ? Math.PI / 2 : 0, 0);
        dummy.updateMatrix();
        caps.setMatrixAt(cIdx++, dummy.matrix);
      }
    }
    caps.instanceMatrix.needsUpdate = true;
    caps.computeBoundingSphere();
    subGroup.add(caps);
    tagInteractive(subGroup, 'substrate');
    this.interactiveMeshes.push(subGroup);
    this.scene.add(subGroup);
    this.layers.push({ group: subGroup, baseY: 0.17, offsetY: 0.45 });
    this.disposables.push(subGeo, capGeo, capMat);

    // Layer 2: Copper Interposer Ring + Gold Wirebonds
    const interGroup = new THREE.Group();
    interGroup.position.set(stackOriginX, 0.34, 0);
    const outerRing = createChamferedRectShape(1.75, 1.75, 0.1);
    const innerHole = createChamferedRectShape(1.22, 1.22, 0.06);
    outerRing.holes.push(innerHole);
    const interGeo = new THREE.ExtrudeGeometry(outerRing, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    interGeo.rotateX(-Math.PI / 2);
    const interMesh = new THREE.Mesh(interGeo, this.accentMetalMat);
    interMesh.castShadow = !this.isSoftwareGl;
    interGroup.add(interMesh);

    // Fine gold bond wires connecting ring to die perimeter
    const wireMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.95, roughness: 0.15 });
    const wireGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.24, 6);
    const wires = new THREE.InstancedMesh(wireGeo, wireMat, 24);
    let wIdx = 0;
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 6; i++) {
        const pos = (i - 2.5) * 0.18;
        dummy.rotation.set(0, 0, 0);
        if (s === 0) {
          dummy.position.set(pos, 0.075, 0.61);
          dummy.rotation.x = Math.PI / 2.4;
        } else if (s === 1) {
          dummy.position.set(pos, 0.075, -0.61);
          dummy.rotation.x = -Math.PI / 2.4;
        } else if (s === 2) {
          dummy.position.set(0.61, 0.075, pos);
          dummy.rotation.z = -Math.PI / 2.4;
        } else {
          dummy.position.set(-0.61, 0.075, pos);
          dummy.rotation.z = Math.PI / 2.4;
        }
        dummy.updateMatrix();
        wires.setMatrixAt(wIdx++, dummy.matrix);
      }
    }
    wires.instanceMatrix.needsUpdate = true;
    wires.computeBoundingSphere();
    interGroup.add(wires);
    tagInteractive(interGroup, 'interposer');
    this.interactiveMeshes.push(interGroup);
    this.scene.add(interGroup);
    this.layers.push({ group: interGroup, baseY: 0.34, offsetY: 0.95 });
    this.disposables.push(interGeo, wireGeo, wireMat);

    // Layer 3: VLSI Silicon Die
    const dieGroup = new THREE.Group();
    dieGroup.position.set(stackOriginX, 0.43, 0);
    const dieShape = createChamferedRectShape(1.08, 1.08, 0.04);
    const dieGeo = new THREE.ExtrudeGeometry(dieShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    dieGeo.rotateX(-Math.PI / 2);
    const dieMesh = new THREE.Mesh(dieGeo, this.dieSurfaceMat);
    dieMesh.castShadow = !this.isSoftwareGl;
    dieGroup.add(dieMesh);

    // Subtle glowing clock-tree core halo
    const haloGeo = new THREE.RingGeometry(0.18, 0.22, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.088;
    dieGroup.add(halo);

    tagInteractive(dieGroup, 'silicon_die');
    this.interactiveMeshes.push(dieGroup);
    this.scene.add(dieGroup);
    this.layers.push({ group: dieGroup, baseY: 0.43, offsetY: 1.5 });
    this.disposables.push(dieGeo, haloGeo, haloMat);

    // Layer 4: Optical Sapphire Cap & Machined Heat Spreader
    const capGroup = new THREE.Group();
    capGroup.position.set(stackOriginX, 0.56, 0);
    const ihsOuter = createChamferedRectShape(1.92, 1.92, 0.14);
    const ihsWindow = createChamferedRectShape(1.12, 1.12, 0.08);
    ihsOuter.holes.push(ihsWindow);
    const ihsGeo = new THREE.ExtrudeGeometry(ihsOuter, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    ihsGeo.rotateX(-Math.PI / 2);
    const ihsMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.24,
    });
    const ihsMesh = new THREE.Mesh(ihsGeo, ihsMat);
    ihsMesh.castShadow = !this.isSoftwareGl;
    capGroup.add(ihsMesh);

    const lensGeo = new THREE.BoxGeometry(1.14, 0.03, 1.14);
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.05,
      roughness: 0.06,
      transmission: this.isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.32 : 1,
      ior: 1.76,
      thickness: 0.35,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.position.y = 0.048;
    lensMesh.renderOrder = 2;
    capGroup.add(lensMesh);

    tagInteractive(capGroup, 'optical_cap');
    this.interactiveMeshes.push(capGroup);
    this.scene.add(capGroup);
    this.layers.push({ group: capGroup, baseY: 0.56, offsetY: 2.15 });
    this.disposables.push(ihsGeo, ihsMat, lensGeo, lensMat);
  }

  private buildRoboticProber() {
    const palette = FINISH_PALETTES['silicon-gold'];
    this.armMetalMat = new THREE.MeshStandardMaterial({
      color: palette.armColor,
      metalness: 0.78,
      roughness: 0.28,
    });
    const darkJointMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.85,
      roughness: 0.35,
    });
    const probeTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.96,
      roughness: 0.14,
    });

    const armRoot = new THREE.Group();
    armRoot.position.set(-2.2, 0, -0.45);

    // 1. Stepped Lathe Pedestal Base (bottom-center grounded at y=0)
    const lathePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.72, 0),
      new THREE.Vector2(0.72, 0.1),
      new THREE.Vector2(0.56, 0.14),
      new THREE.Vector2(0.54, 0.32),
      new THREE.Vector2(0.4, 0.36),
      new THREE.Vector2(0, 0.36),
    ];
    const baseGeo = new THREE.LatheGeometry(lathePts, 32);
    const baseMesh = new THREE.Mesh(baseGeo, darkJointMat);
    baseMesh.castShadow = !this.isSoftwareGl;
    baseMesh.receiveShadow = !this.isSoftwareGl;
    armRoot.add(baseMesh);

    // 2. Rotating Turret
    this.robotTurret = new THREE.Group();
    this.robotTurret.position.set(0, 0.36, 0);
    armRoot.add(this.robotTurret);

    const turretGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.32, 24);
    const turretMesh = new THREE.Mesh(turretGeo, this.armMetalMat);
    turretMesh.position.y = 0.16;
    turretMesh.castShadow = !this.isSoftwareGl;
    this.robotTurret.add(turretMesh);

    const collarGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.46, 20);
    collarGeo.rotateZ(Math.PI / 2);
    const collarMesh = new THREE.Mesh(collarGeo, this.accentMetalMat);
    collarMesh.position.y = 0.4;
    this.robotTurret.add(collarMesh);

    // 3. Lower Arm Linkage (pivoting at shoulder y=0.4)
    this.robotLowerArm = new THREE.Group();
    this.robotLowerArm.position.set(0, 0.4, 0);
    this.robotTurret.add(this.robotLowerArm);

    const lowerShape = new THREE.Shape();
    lowerShape.absarc(0, 0, 0.18, Math.PI * 0.5, Math.PI * 1.5, false);
    lowerShape.lineTo(1.35, -0.14);
    lowerShape.absarc(1.35, 0, 0.14, -Math.PI * 0.5, Math.PI * 0.5, false);
    lowerShape.closePath();

    const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    lowerGeo.translate(0, 0, -0.09);
    const lowerMesh = new THREE.Mesh(lowerGeo, this.armMetalMat);
    lowerMesh.castShadow = !this.isSoftwareGl;
    this.robotLowerArm.add(lowerMesh);

    // Elbow brass cap
    const elbowCapGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.28, 20);
    elbowCapGeo.rotateX(Math.PI / 2);
    const elbowCap = new THREE.Mesh(elbowCapGeo, this.accentMetalMat);
    elbowCap.position.set(1.35, 0, 0);
    this.robotLowerArm.add(elbowCap);

    // 4. Upper Arm + Precision Micro-Probe Head
    this.robotUpperArm = new THREE.Group();
    this.robotUpperArm.position.set(1.35, 0, 0);
    this.robotLowerArm.add(this.robotUpperArm);

    const upperShape = new THREE.Shape();
    upperShape.absarc(0, 0, 0.12, Math.PI * 0.5, Math.PI * 1.5, false);
    upperShape.lineTo(1.45, -0.08);
    upperShape.absarc(1.45, 0, 0.08, -Math.PI * 0.5, Math.PI * 0.5, false);
    upperShape.closePath();

    const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    upperGeo.translate(0, 0, -0.06);
    const upperMesh = new THREE.Mesh(upperGeo, this.armMetalMat);
    upperMesh.castShadow = !this.isSoftwareGl;
    this.robotUpperArm.add(upperMesh);

    // End-effector probe housing + tungsten needle
    const headGeo = new THREE.CylinderGeometry(0.1, 0.07, 0.24, 16);
    const headMesh = new THREE.Mesh(headGeo, darkJointMat);
    headMesh.position.set(1.45, -0.1, 0);
    this.robotUpperArm.add(headMesh);

    const needleGeo = new THREE.ConeGeometry(0.025, 0.28, 12);
    needleGeo.rotateX(Math.PI);
    const needleMesh = new THREE.Mesh(needleGeo, probeTipMat);
    needleMesh.position.set(1.45, -0.34, 0);
    this.robotUpperArm.add(needleMesh);

    // Subtle laser optical alignment beam from probe tip
    const beamGeo = new THREE.ConeGeometry(0.09, 0.45, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.probeLaser = new THREE.Mesh(beamGeo, beamMat);
    this.probeLaser.position.set(1.45, -0.68, 0);
    this.robotUpperArm.add(this.probeLaser);

    // Initial kinematic pose aimed toward silicon die
    this.robotTurret.rotation.y = -0.16;
    this.robotLowerArm.rotation.z = 0.78;
    this.robotUpperArm.rotation.z = -1.12;

    tagInteractive(armRoot, 'robotic_prober');
    this.interactiveMeshes.push(armRoot);
    this.scene.add(armRoot);

    this.disposables.push(
      this.armMetalMat,
      darkJointMat,
      probeTipMat,
      baseGeo,
      turretGeo,
      collarGeo,
      lowerGeo,
      elbowCapGeo,
      upperGeo,
      headGeo,
      needleGeo,
      beamGeo,
      beamMat,
    );
  }

  private buildSignalPulses() {
    // 3D bus traces on the breadboard feeding the IC socket
    const curves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.2, 0.03, 1.5),
        new THREE.Vector3(-1.8, 0.03, 1.5),
        new THREE.Vector3(-0.75, 0.03, 0.9),
        new THREE.Vector3(0.55, 0.03, 0.9),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.2, 0.03, -1.6),
        new THREE.Vector3(2.2, 0.03, -1.6),
        new THREE.Vector3(1.5, 0.03, -0.8),
        new THREE.Vector3(0.55, 0.03, -0.8),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.2, 0.03, -0.45),
        new THREE.Vector3(-1.3, 0.03, -0.45),
        new THREE.Vector3(-0.85, 0.03, 0.0),
        new THREE.Vector3(0.0, 0.03, 0.0),
      ]),
    ];
    this.signalPaths = curves;

    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.7,
      roughness: 0.4,
    });
    for (const c of curves) {
      const tubeGeo = new THREE.TubeGeometry(c, 32, 0.022, 8, false);
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      this.scene.add(tube);
      this.disposables.push(tubeGeo);
    }

    const pulseGeo = new THREE.BoxGeometry(0.11, 0.035, 0.05);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff });
    this.signalPulses = new THREE.InstancedMesh(pulseGeo, pulseMat, curves.length * 3);
    this.signalPulses.frustumCulled = false;
    this.scene.add(this.signalPulses);

    this.disposables.push(tubeMat, pulseGeo, pulseMat);
  }

  public setExplode(amount: number) {
    this.targetExplode = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setFinish(finish: FinishId) {
    const p = FINISH_PALETTES[finish];
    this.substrateMat.color.setHex(p.substrateColor);
    this.accentMetalMat.color.setHex(p.accentColor);
    this.dieSurfaceMat.emissive.setHex(p.dieEmissive);
    this.armMetalMat.color.setHex(p.armColor);
  }

  public setCameraPreset(preset: CameraPresetId) {
    this.activePreset = preset;
    this.activeCameraTransition = true;
    if (preset === 'exploded') {
      this.setExplode(0.85);
    }
  }

  public setAutoProbe(enabled: boolean) {
    this.autoProbe = enabled;
    this.probeLaser.visible = enabled;
  }

  private getPartFromEvent(event: PointerEvent): PartInfo | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveMeshes, true);
    if (hits.length === 0) return null;
    const partId = hits[0].object.userData.partId as string | undefined;
    return partId && PART_CATALOG[partId] ? PART_CATALOG[partId] : null;
  }

  private onPointerMove = (() => {
    let last = 0;
    return (e: PointerEvent) => {
      const now = performance.now();
      if (now - last < 45) return;
      last = now;
      const part = this.getPartFromEvent(e);
      const nextId = part?.id ?? null;
      if (nextId !== this.hoveredPartId) {
        this.hoveredPartId = nextId;
        this.renderer.domElement.style.cursor = part ? 'pointer' : 'grab';
        this.callbacks.onHoverPart?.(part);
      }
    };
  })();

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const part = this.getPartFromEvent(e);
    const nextId = part?.id ?? null;
    if (nextId !== this.selectedPartId) {
      this.selectedPartId = nextId;
      this.callbacks.onSelectPart?.(part);
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost?.(false);
    this.tick();
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // Smooth exploded-view layer damping
    this.currentExplode = THREE.MathUtils.damp(this.currentExplode, this.targetExplode, 6.5, delta);
    for (const layer of this.layers) {
      layer.group.position.y = layer.baseY + layer.offsetY * this.currentExplode;
    }

    // Robotic micro-prober smooth kinematics
    if (this.autoProbe) {
      const targetTurret = -0.16 + Math.sin(elapsed * 0.65) * 0.14;
      const targetLower = 0.78 + Math.sin(elapsed * 1.1) * 0.06;
      const targetUpper = -1.12 - Math.cos(elapsed * 1.1) * 0.08 + this.currentExplode * 0.18;
      this.robotTurret.rotation.y = THREE.MathUtils.damp(this.robotTurret.rotation.y, targetTurret, 5, delta);
      this.robotLowerArm.rotation.z = THREE.MathUtils.damp(this.robotLowerArm.rotation.z, targetLower, 5, delta);
      this.robotUpperArm.rotation.z = THREE.MathUtils.damp(this.robotUpperArm.rotation.z, targetUpper, 5, delta);
    }

    // Signal bus pulses along 3D paths
    let pIdx = 0;
    for (let c = 0; c < this.signalPaths.length; c++) {
      const curve = this.signalPaths[c];
      for (let k = 0; k < 3; k++) {
        const t = (elapsed * 0.28 + k * 0.33 + c * 0.17) % 1;
        curve.getPointAt(t, _pulseDummy.position);
        curve.getTangentAt(t, _camGoal);
        _pulseDummy.lookAt(_pulseDummy.position.x + _camGoal.x, _pulseDummy.position.y, _pulseDummy.position.z + _camGoal.z);
        _pulseDummy.updateMatrix();
        this.signalPulses.setMatrixAt(pIdx++, _pulseDummy.matrix);
      }
    }
    this.signalPulses.instanceMatrix.needsUpdate = true;

    // Scripted camera preset transition
    if (this.activeCameraTransition) {
      const preset = CAMERA_PRESETS[this.activePreset];
      _camGoal.set(...preset.pos);
      _targetGoal.set(...preset.target);

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 5.5, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 5.5, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 5.5, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetGoal.x, 5.5, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetGoal.y, 5.5, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetGoal.z, 5.5, delta);

      if (this.camera.position.distanceTo(_camGoal) < 0.03) {
        this.activeCameraTransition = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
