import * as THREE from "three";
import type { GameState, Side, Tile } from "../game/types";
import { openings } from "../game/tiles";
import { FACTION_HEX } from "../game/types";
import { createMaterials, type MaterialKit } from "./textures";
import { createPawn } from "./pawns";
import { treasureCanvas } from "./icons";
import { arrowPos, arrowYaw, cellX, cellZ, PITCH, TILE } from "./layout";

export type ViewMode = "moody" | "tactical";

interface CellView {
  root: THREE.Group;
  visual: THREE.Group;
  walls: Record<"N" | "E" | "S" | "W", THREE.Mesh>;
  arms: Record<"N" | "E" | "S" | "W", THREE.Mesh>;
  glow: THREE.Mesh;
  treasure: THREE.Sprite;
  treasureId: number | null;
}

const ARROWS: { side: Side; index: number }[] = (
  ["top", "bottom", "left", "right"] as Side[]
).flatMap((side) => [1, 3, 5].map((index) => ({ side, index })));

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  readonly mats: MaterialKit;
  readonly raycaster = new THREE.Raycaster();
  readonly pointer = new THREE.Vector2();

  view: ViewMode = "moody";
  private spherical = new THREE.Spherical(9.5, 0.9, 0.62);
  targetSpherical = this.spherical.clone();
  private look = new THREE.Vector3(0, 0.2, 0);
  private userZoom = false;
  private lastFitKey = "";
  private framePoints: THREE.Vector3[] | null = null;
  private cells: CellView[][] = [];
  private pawns: THREE.Group[] = [];
  private arrowGroups: { side: Side; index: number; group: THREE.Group; mat: THREE.MeshStandardMaterial }[] = [];
  private torches: THREE.PointLight[] = [];
  private dust: THREE.Points;
  private embers: THREE.Points;
  private extraIncoming: THREE.Group | null = null;
  private anims: { t: number; dur: number; step: (u: number) => void; done?: () => void }[] = [];
  private collected = new Set<number>();
  private clock = new THREE.Clock();
  private pointers = new Map<number, { x: number; y: number }>();
  private lastPinch = 0;
  private dragging = false;
  private dragStart = { x: 0, y: 0 };
  private orbiting = false;
  onTap: ((hit: { kind: "tile"; r: number; c: number } | { kind: "arrow"; side: Side; index: number }) => void) | null =
    null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene.background = new THREE.Color(0x100c14);
    this.scene.fog = new THREE.FogExp2(0x100c14, 0.0085);

    this.mats = createMaterials();
    this.buildLights();
    this.buildTable();
    this.cells = this.buildCells();
    this.arrowGroups = this.buildArrows();
    this.dust = this.makePoints(280, 0xe8c878, 0.035, 7);
    this.embers = this.makePoints(70, 0xff8844, 0.05, 5);
    this.scene.add(this.dust, this.embers);
    this.bindInput(canvas);
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.applyCamera(1);
  }

  private buildLights(): void {
    this.scene.add(new THREE.AmbientLight(0x4a3e52, 0.55));
    const hemi = new THREE.HemisphereLight(0x8aa4c8, 0x2a1a10, 0.62);
    this.scene.add(hemi);
    const fill = new THREE.PointLight(0xffcc88, 1.35, 16, 1.4);
    fill.position.set(0, 6.5, 0);
    this.scene.add(fill);
    const moon = new THREE.DirectionalLight(0xd8e4f4, 0.95);
    moon.position.set(5.5, 13, 3.5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.near = 1;
    moon.shadow.camera.far = 28;
    moon.shadow.camera.left = moon.shadow.camera.bottom = -8;
    moon.shadow.camera.right = moon.shadow.camera.top = 8;
    this.scene.add(moon);

    const spots: [number, number, number][] = [
      [-5.2, 1.6, -5.2],
      [5.2, 1.6, -5.2],
      [-5.2, 1.6, 5.2],
      [5.2, 1.6, 5.2],
      [0, 1.8, -6.2],
      [0, 1.8, 6.2],
    ];
    for (const [x, y, z] of spots) {
      const l = new THREE.PointLight(0xff9944, 1.8, 10, 1.8);
      l.position.set(x, y, z);
      this.scene.add(l);
      this.torches.push(l);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffcc66 })
      );
      flame.position.set(x, y - 0.15, z);
      this.scene.add(flame);
      const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 8), this.mats.brass);
      sconce.position.set(x, y - 0.4, z);
      this.scene.add(sconce);
    }
  }

  private buildTable(): void {
    const table = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.35, 11.6), this.mats.table);
    table.position.y = -0.28;
    table.receiveShadow = true;
    this.scene.add(table);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.5, 12.2), this.mats.brass);
    rim.position.y = -0.48;
    this.scene.add(rim);
  }

  private makeTileVisual(): {
    visual: THREE.Group;
    walls: CellView["walls"];
    arms: CellView["arms"];
    treasure: THREE.Sprite;
  } {
    const visual = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.12, TILE), this.mats.floor);
    floor.position.y = 0.06;
    floor.castShadow = true;
    floor.receiveShadow = true;
    visual.add(floor);

    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xe2c48a,
      emissive: 0x7a4e16,
      emissiveIntensity: 0.4,
      roughness: 0.62,
      metalness: 0.08,
    });
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.034, 0.44), pathMat);
    hub.position.y = 0.132;
    visual.add(hub);
    const mkArm = (w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.034, d), pathMat);
      m.position.y = 0.132;
      visual.add(m);
      return m;
    };
    const arms: CellView["arms"] = {
      N: mkArm(0.32, 0.42),
      S: mkArm(0.32, 0.42),
      W: mkArm(0.42, 0.32),
      E: mkArm(0.42, 0.32),
    };
    arms.N.position.z = -0.26;
    arms.S.position.z = 0.26;
    arms.W.position.x = -0.26;
    arms.E.position.x = 0.26;

    const pillarGeo = new THREE.BoxGeometry(0.13, 0.62, 0.13);
    const inset = TILE * 0.44;
    for (const [x, z] of [
      [-inset, -inset],
      [inset, -inset],
      [-inset, inset],
      [inset, inset],
    ] as const) {
      const p = new THREE.Mesh(pillarGeo, this.mats.wall);
      p.position.set(x, 0.37, z);
      p.castShadow = true;
      visual.add(p);
    }

    const wallH = 0.52;
    const wallLen = TILE * 0.78;
    const wallTh = 0.12;
    const mkWall = (w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), this.mats.wall);
      m.position.y = 0.32;
      m.castShadow = true;
      visual.add(m);
      return m;
    };
    const walls: CellView["walls"] = {
      N: mkWall(wallLen, wallTh),
      S: mkWall(wallLen, wallTh),
      W: mkWall(wallTh, wallLen),
      E: mkWall(wallTh, wallLen),
    };
    walls.N.position.z = -TILE * 0.44;
    walls.S.position.z = TILE * 0.44;
    walls.W.position.x = -TILE * 0.44;
    walls.E.position.x = TILE * 0.44;

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0 })
    );
    sprite.position.y = 0.5;
    sprite.scale.set(0.36, 0.36, 1);
    visual.add(sprite);
    return { visual, walls, arms, treasure: sprite };
  }

  private buildCells(): CellView[][] {
    const cells: CellView[][] = [];
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffd56a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let r = 0; r < 7; r++) {
      const row: CellView[] = [];
      for (let c = 0; c < 7; c++) {
        const root = new THREE.Group();
        root.position.set(cellX(c), 0, cellZ(r));
        const { visual, walls, arms, treasure } = this.makeTileVisual();
        root.add(visual);
        const glow = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.48, 28), glowMat.clone());
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.2;
        root.add(glow);
        const hit = new THREE.Mesh(
          new THREE.PlaneGeometry(PITCH * 0.95, PITCH * 0.95),
          new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
        );
        hit.rotation.x = -Math.PI / 2;
        hit.position.y = 0.16;
        hit.userData = { kind: "tile", r, c };
        root.add(hit);
        this.scene.add(root);
        row.push({ root, visual, walls, arms, glow, treasure, treasureId: null });
      }
      cells.push(row);
    }
    return cells;
  }

  private buildArrows() {
    const out: World["arrowGroups"] = [];
    const geo = new THREE.ConeGeometry(0.2, 0.48, 4);
    for (const a of ARROWS) {
      const group = new THREE.Group();
      const p = arrowPos(a.side, a.index);
      group.position.set(p.x, p.y, p.z);
      group.rotation.y = arrowYaw(a.side);
      const mat = this.mats.brass.clone();
      const cone = new THREE.Mesh(geo, mat);
      cone.rotation.x = Math.PI / 2;
      cone.castShadow = true;
      group.add(cone);
      const hit = new THREE.Mesh(
        new THREE.CircleGeometry(0.38, 12),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hit.rotation.x = -Math.PI / 2;
      hit.userData = { kind: "arrow", side: a.side, index: a.index };
      group.add(hit);
      this.scene.add(group);
      out.push({ ...a, group, mat });
    }
    return out;
  }

  private makePoints(count: number, color: number, size: number, spread: number): THREE.Points {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * 3.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
      vel[i * 3] = (Math.random() - 0.5) * 0.15;
      vel[i * 3 + 1] = 0.05 + Math.random() * 0.12;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("vel", new THREE.BufferAttribute(vel, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return new THREE.Points(geo, mat);
  }

  private applyWalls(cell: CellView, tile: Tile): void {
    const o = openings(tile);
    cell.walls.N.visible = !o.N;
    cell.walls.S.visible = !o.S;
    cell.walls.W.visible = !o.W;
    cell.walls.E.visible = !o.E;
    cell.arms.N.visible = o.N;
    cell.arms.S.visible = o.S;
    cell.arms.W.visible = o.W;
    cell.arms.E.visible = o.E;
  }

  private applyTreasure(cell: CellView, tile: Tile): void {
    const id = tile.treasure;
    const mat = cell.treasure.material as THREE.SpriteMaterial;
    if (id === null) {
      mat.opacity = 0;
      cell.treasureId = null;
      return;
    }
    if (cell.treasureId !== id) {
      const cnv = treasureCanvas(id, 128);
      const tex = new THREE.CanvasTexture(cnv);
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.map = tex;
      mat.needsUpdate = true;
      cell.treasureId = id;
    }
    const dim = this.collected.has(id);
    mat.opacity = dim ? 0.28 : 1;
    cell.treasure.scale.setScalar(dim ? 0.26 : 0.38);
  }

  sync(state: GameState): void {
    this.collected = new Set(state.players.flatMap((p) => p.collected));
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const tile = state.board[r][c];
        const cell = this.cells[r][c];
        this.applyWalls(cell, tile);
        this.applyTreasure(cell, tile);
      }
    }
    const reach = new Set(state.reachable.map((p) => `${p.r},${p.c}`));
    const showGlow = state.phase === "move";
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const on = showGlow && reach.has(`${r},${c}`);
        (this.cells[r][c].glow.material as THREE.MeshBasicMaterial).opacity = on ? 0.85 : 0;
      }
    }
    this.syncPawns(state);
    this.syncArrows(state);
  }

  private syncPawns(state: GameState): void {
    while (this.pawns.length < state.players.length) {
      const p = state.players[this.pawns.length];
      const mesh = createPawn(p.faction);
      this.scene.add(mesh);
      this.pawns.push(mesh);
    }
    for (let i = 0; i < this.pawns.length; i++) {
      const mesh = this.pawns[i];
      if (i >= state.players.length) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const p = state.players[i];
      if (!mesh.userData.walking) {
        mesh.position.set(cellX(p.pos.c), 0.12, cellZ(p.pos.r));
      }
    }
  }

  private syncArrows(state: GameState): void {
    for (const a of this.arrowGroups) {
      const locked =
        state.phase !== "slide" ||
        (state.lastSlide !== null &&
          ((state.lastSlide.side === "top" && a.side === "bottom" && state.lastSlide.index === a.index) ||
            (state.lastSlide.side === "bottom" && a.side === "top" && state.lastSlide.index === a.index) ||
            (state.lastSlide.side === "left" && a.side === "right" && state.lastSlide.index === a.index) ||
            (state.lastSlide.side === "right" && a.side === "left" && state.lastSlide.index === a.index)));
      a.mat.color.set(locked ? 0x3a3228 : 0xe0b85a);
      a.mat.emissive.set(locked ? 0x000000 : 0x6a4010);
      a.mat.emissiveIntensity = locked ? 0 : 0.35;
      a.group.scale.setScalar(state.phase === "slide" && !locked ? 1 : 0.82);
    }
  }

  animateSlide(side: Side, index: number, incoming: Tile, onDone?: () => void): void {
    const dir =
      side === "top"
        ? { x: 0, z: PITCH }
        : side === "bottom"
          ? { x: 0, z: -PITCH }
          : side === "left"
            ? { x: PITCH, z: 0 }
            : { x: -PITCH, z: 0 };
    const affected: CellView[] = [];
    for (let i = 0; i < 7; i++) {
      affected.push(side === "top" || side === "bottom" ? this.cells[i][index] : this.cells[index][i]);
    }
    if (this.extraIncoming) this.scene.remove(this.extraIncoming);
    const extra = this.makeTileVisual();
    const extraCell: CellView = {
      root: extra.visual,
      visual: extra.visual,
      walls: extra.walls,
      arms: extra.arms,
      glow: this.cells[0][0].glow,
      treasure: extra.treasure,
      treasureId: null,
    };
    this.applyWalls(extraCell, incoming);
    this.applyTreasure(extraCell, incoming);
    const insertR = side === "top" ? 0 : side === "bottom" ? 6 : index;
    const insertC = side === "left" ? 0 : side === "right" ? 6 : index;
    extra.visual.position.set(cellX(insertC) - dir.x, 0, cellZ(insertR) - dir.z);
    this.scene.add(extra.visual);
    this.extraIncoming = extra.visual;

    this.anims.push({
      t: 0,
      dur: 0.48,
      step: (u) => {
        const e = 1 - Math.pow(1 - u, 3);
        for (const cell of affected) cell.visual.position.set(dir.x * e, 0, dir.z * e);
        extra.visual.position.set(cellX(insertC) - dir.x + dir.x * e, 0, cellZ(insertR) - dir.z + dir.z * e);
      },
      done: () => {
        for (const cell of affected) cell.visual.position.set(0, 0, 0);
        this.scene.remove(extra.visual);
        this.extraIncoming = null;
        onDone?.();
      },
    });
  }

  animateWalk(path: { r: number; c: number }[], pawnIndex: number, onStep?: () => void, onDone?: () => void): void {
    const mesh = this.pawns[pawnIndex];
    if (!mesh || path.length < 2) {
      onDone?.();
      return;
    }
    mesh.userData.walking = true;
    const segs = path.slice(1);
    const run = (i: number) => {
      if (i >= segs.length) {
        mesh.userData.walking = false;
        onDone?.();
        return;
      }
      const from = i === 0 ? path[0] : segs[i - 1];
      const to = segs[i];
      const x0 = cellX(from.c);
      const z0 = cellZ(from.r);
      const x1 = cellX(to.c);
      const z1 = cellZ(to.r);
      const yaw = Math.atan2(-(x1 - x0), -(z1 - z0));
      mesh.rotation.y = yaw;
      this.anims.push({
        t: 0,
        dur: 0.22,
        step: (u) => {
          const e = u * u * (3 - 2 * u);
          mesh.position.set(x0 + (x1 - x0) * e, 0.12 + Math.sin(u * Math.PI) * 0.06, z0 + (z1 - z0) * e);
        },
        done: () => {
          onStep?.();
          run(i + 1);
        },
      });
    };
    run(0);
  }

  toggleView(): ViewMode {
    this.view = this.view === "moody" ? "tactical" : "moody";
    this.userZoom = false;
    this.lastFitKey = "";
    if (this.view === "tactical") {
      this.targetSpherical.phi = 0.22;
      this.targetSpherical.theta = 0;
    } else {
      this.targetSpherical.phi = 0.9;
      this.targetSpherical.theta = 0.62;
    }
    this.ensureFit(true);
    return this.view;
  }

  project(x: number, y: number, z: number): { x: number; y: number } {
    this.camera.updateMatrixWorld();
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-v.y * 0.5 + 0.5) * rect.height + rect.top,
    };
  }

  screenToTile(r: number, c: number): { x: number; y: number } {
    return this.project(cellX(c), 0.2, cellZ(r));
  }

  screenToArrow(side: Side, index: number): { x: number; y: number } {
    const p = arrowPos(side, index);
    return this.project(p.x, p.y, p.z);
  }

  private ndcFromClient(cx: number, cy: number): THREE.Vector2 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    return this.pointer;
  }

  pick(cx: number, cy: number): { kind: "tile"; r: number; c: number } | { kind: "arrow"; side: Side; index: number } | null {
    this.ndcFromClient(cx, cy);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        const u = o.userData;
        if (u?.kind === "tile") return { kind: "tile", r: u.r, c: u.c };
        if (u?.kind === "arrow") return { kind: "arrow", side: u.side, index: u.index };
        o = o.parent;
      }
    }
    return null;
  }

  private bindInput(canvas: HTMLCanvasElement): void {
    canvas.addEventListener("pointerdown", (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        this.dragging = true;
        this.orbiting = false;
        this.dragStart = { x: e.clientX, y: e.clientY };
      }
      if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this.lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const delta = d - this.lastPinch;
        this.lastPinch = d;
        this.userZoom = true;
        this.targetSpherical.radius = THREE.MathUtils.clamp(
          this.targetSpherical.radius - delta * 0.02,
          7,
          36
        );
        this.spherical.radius = this.targetSpherical.radius;
        return;
      }
      if (this.dragging && this.view === "moody") {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        if (Math.hypot(dx, dy) > 10) this.orbiting = true;
        if (this.orbiting) {
          this.targetSpherical.theta -= dx * 0.007;
          this.targetSpherical.phi = THREE.MathUtils.clamp(this.targetSpherical.phi + dy * 0.005, 0.35, 1.25);
          this.dragStart = { x: e.clientX, y: e.clientY };
        }
      }
    });
    const end = (e: PointerEvent) => {
      const wasOrbit = this.orbiting;
      const start = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 0) this.dragging = false;
      if (!wasOrbit && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
        const hit = this.pick(e.clientX, e.clientY);
        if (hit) this.onTap?.(hit);
      }
      this.orbiting = this.pointers.size > 0 && this.orbiting;
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.userZoom = true;
        this.targetSpherical.radius = THREE.MathUtils.clamp(
          this.targetSpherical.radius + e.deltaY * 0.01,
          7,
          36
        );
      },
      { passive: false }
    );
  }

  private applyCamera(alpha: number): void {
    this.spherical.theta = THREE.MathUtils.lerp(this.spherical.theta, this.targetSpherical.theta, alpha);
    this.spherical.phi = THREE.MathUtils.lerp(this.spherical.phi, this.targetSpherical.phi, alpha);
    this.spherical.radius = THREE.MathUtils.lerp(this.spherical.radius, this.targetSpherical.radius, alpha);
    const pos = new THREE.Vector3().setFromSpherical(this.spherical);
    pos.add(this.look);
    this.camera.position.copy(pos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.look);
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.userZoom = false;
    this.lastFitKey = "";
    this.ensureFit(true);
  }

  /**
   * Pull the camera back until the 7×7 board and all 12 slide arrows sit inside the viewport.
   * Radius is the worst case over a quarter-turn so orbiting in theta cannot clip a corner.
   */
  private ensureFit(snap: boolean): void {
    if (this.userZoom) return;
    const aspect = this.camera.aspect;
    const phiKey = this.targetSpherical.phi.toFixed(3);
    const key = `${aspect.toFixed(3)}|${phiKey}|${this.view}`;
    if (key === this.lastFitKey) return;
    this.lastFitKey = key;
    const phi = this.targetSpherical.phi;
    const theta = this.targetSpherical.theta;
    let radius = 0;
    for (let k = 0; k < 4; k++) {
      radius = Math.max(radius, this.radiusToFit(phi, theta + (k * Math.PI) / 4));
    }
    this.targetSpherical.radius = radius;
    if (snap) this.spherical.radius = radius;
  }

  private contentPoints(): THREE.Vector3[] {
    if (this.framePoints) return this.framePoints;
    const pts: THREE.Vector3[] = [];
    const min = cellX(0) - TILE * 0.62;
    const max = cellX(6) + TILE * 0.62;
    for (const x of [min, max]) {
      for (const z of [min, max]) {
        pts.push(new THREE.Vector3(x, 0.95, z));
        pts.push(new THREE.Vector3(x, 0.02, z));
      }
    }
    const pad = 0.5;
    for (const a of ARROWS) {
      const p = arrowPos(a.side, a.index);
      let x = p.x;
      let z = p.z;
      if (a.side === "left") x -= pad;
      else if (a.side === "right") x += pad;
      else if (a.side === "top") z -= pad;
      else z += pad;
      pts.push(new THREE.Vector3(x, p.y + 0.28, z));
    }
    this.framePoints = pts;
    return pts;
  }

  private radiusToFit(phi: number, theta: number): number {
    const pts = this.contentPoints();
    const cam = this.camera;
    const margin = this.frameMargin();
    let lo = 7;
    let hi = 42;
    const savedPos = cam.position.clone();
    const savedQuat = cam.quaternion.clone();
    cam.updateProjectionMatrix();
    const scratch = new THREE.Vector3();
    const sph = new THREE.Spherical();
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      sph.set(mid, phi, theta);
      scratch.setFromSpherical(sph).add(this.look);
      cam.position.copy(scratch);
      cam.up.set(0, 1, 0);
      cam.lookAt(this.look);
      cam.updateMatrixWorld(true);
      let ok = true;
      for (const p of pts) {
        scratch.copy(p).project(cam);
        if (
          scratch.z < -1 ||
          scratch.z > 1 ||
          scratch.x < -1 + margin.x ||
          scratch.x > 1 - margin.x ||
          scratch.y < -1 + margin.y ||
          scratch.y > 1 - margin.y
        ) {
          ok = false;
          break;
        }
      }
      if (ok) hi = mid;
      else lo = mid;
    }
    cam.position.copy(savedPos);
    cam.quaternion.copy(savedQuat);
    cam.up.set(0, 1, 0);
    cam.updateMatrixWorld(true);
    return hi;
  }

  private frameMargin(): { x: number; y: number } {
    const aspect = this.camera.aspect;
    if (aspect < 1) return { x: 0.055, y: 0.07 };
    return { x: 0.05, y: 0.08 };
  }

  render(): void {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.ensureFit(false);
    this.applyCamera(1 - Math.pow(0.001, dt));
    const t = this.clock.elapsedTime;
    for (let i = 0; i < this.torches.length; i++) {
      this.torches[i].intensity = 1.05 + Math.sin(t * 7 + i) * 0.18 + Math.sin(t * 13 + i * 2) * 0.1;
    }
    this.tickPoints(this.dust, dt, 3.4, 0.2);
    this.tickPoints(this.embers, dt, 2.2, 0.55);
    for (const p of this.pawns) {
      if (p.visible && !p.userData.walking) {
        p.position.y = 0.12 + Math.sin(t * 2 + (p.userData.bob ?? 0)) * 0.012;
      }
    }
    const pulse = 0.55 + Math.sin(t * 4.2) * 0.3;
    for (const row of this.cells) {
      for (const cell of row) {
        const mat = cell.glow.material as THREE.MeshBasicMaterial;
        if (mat.opacity > 0.05) mat.opacity = pulse;
      }
    }
    const still: typeof this.anims = [];
    for (const a of this.anims) {
      a.t += dt;
      const u = Math.min(1, a.t / a.dur);
      a.step(u);
      if (u >= 1) a.done?.();
      else still.push(a);
    }
    this.anims = still;
    this.renderer.render(this.scene, this.camera);
  }

  private tickPoints(pts: THREE.Points, dt: number, maxY: number, rise: number): void {
    const pos = pts.geometry.getAttribute("position") as THREE.BufferAttribute;
    const vel = pts.geometry.getAttribute("vel") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, pos.getY(i) + (vel.getY(i) + rise) * dt * 0.25);
      pos.setX(i, pos.getX(i) + vel.getX(i) * dt);
      pos.setZ(i, pos.getZ(i) + vel.getZ(i) * dt);
      if (pos.getY(i) > maxY) {
        pos.setY(i, 0.1);
        pos.setX(i, (Math.random() - 0.5) * 8);
        pos.setZ(i, (Math.random() - 0.5) * 8);
      }
    }
    pos.needsUpdate = true;
  }
}
