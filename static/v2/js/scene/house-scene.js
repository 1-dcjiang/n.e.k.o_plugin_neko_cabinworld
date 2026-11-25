import {
  boxGeometry,
  makeStandardMaterial,
  roundedBoxGeometry,
  roundedRectPoints,
} from "./geometry.js";

const THREE = window.THREE;
const WALL_COLOR = 0x394266;
const TRIM_COLOR = 0xe9ddc7;
const OVERVIEW_COLOR = 0xd9d1c3;
const TAU = Math.PI * 2;

const clamp = (value, minimum, maximum) =>
  Math.max(minimum, Math.min(maximum, value));

const lerp = (from, to, amount) => from + (to - from) * amount;

function colorFrom(value, fallback = "#d9c6aa") {
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function makeFloorTexture(baseColor) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  context.fillStyle = baseColor;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(92, 72, 56, 0.08)";
  context.lineWidth = 1;
  for (let y = 0; y <= canvas.height; y += 22) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
    context.stroke();
  }
  context.fillStyle = "rgba(255, 255, 255, 0.035)";
  for (let y = 0; y < canvas.height; y += 44) {
    const offset = (y / 44) % 2 === 0 ? 26 : 82;
    context.fillRect(offset, y + 1, 46, 19);
    context.fillRect(offset + 128, y + 1, 46, 19);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.6, 2.6);
  return texture;
}

function makeShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(48, 48, 5, 48, 48, 45);
  gradient.addColorStop(0, "rgba(36, 31, 38, 0.34)");
  gradient.addColorStop(0.55, "rgba(36, 31, 38, 0.16)");
  gradient.addColorStop(1, "rgba(36, 31, 38, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 96, 96);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function roomKind(id) {
  if (/rug|mat/.test(id)) return "rug";
  if (/bed/.test(id)) return "bed";
  if (/sofa|cushion/.test(id)) return "sofa";
  if (/chair|stool/.test(id)) return "chair";
  if (/table|desk/.test(id)) return "table";
  if (/shelf/.test(id)) return "shelf";
  if (/wardrobe|closet/.test(id)) return "wardrobe";
  if (/tv|screen/.test(id)) return "screen";
  if (/lamp|light/.test(id)) return "lamp";
  if (/plant|tree|flower/.test(id)) return "plant";
  if (/washer/.test(id)) return "washer";
  if (/mirror/.test(id)) return "mirror";
  if (/toilet/.test(id)) return "toilet";
  if (/rack/.test(id)) return "rack";
  return "box";
}

export class HouseScene {
  constructor({
    container,
    labelsLayer,
    layout,
    world,
    onRoomFocus = () => {},
    onRoomHover = () => {},
  }) {
    this.container = container;
    this.labelsLayer = labelsLayer;
    this.layout = layout;
    this.world = world;
    this.onRoomFocus = onRoomFocus;
    this.onRoomHover = onRoomHover;
    this.rooms = new Map(layout.rooms.map((room) => [room.id, room]));
    this.roomVisuals = new Map();
    this.roomLabels = new Map();
    this.floors = [];
    this.furnitureEntries = [];
    this.actorRoomId = null;
    this.state = null;
    this.hoverRoomId = null;
    this.selectedRoomId = null;
    this.wallFade = 1;
    this.clock = new THREE.Clock();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeee8de);
    this.target = new THREE.Vector3(0, 0, 0);
    this.targetGoal = new THREE.Vector3(0, 0, 0);
    this.viewHeight = layout.camera.overview_height;
    this.viewHeightGoal = layout.camera.overview_height;
    this.offset = new THREE.Vector3(...layout.camera.offset);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.labelPosition = new THREE.Vector3();
    this.viewportAspect = 1.6;
    this.renderWidth = 0;
    this.renderHeight = 0;
    this.shadowTexture = makeShadowTexture();
    this.actorFrame = 0;
    this.actorFrameClock = 0;

    this.initRenderer();
    this.initCamera();
    this.initLights();
    this.buildHouse();
    this.buildLabels();
    this.buildActor();
    this.bindEvents();
    this.resize();
    this.frame();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.className = "v2-canvas";
    this.renderer.domElement.setAttribute("aria-label", "猫娘小屋全屋三维场景");
    this.container.append(this.renderer.domElement);
  }

  initCamera() {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 160);
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
  }

  initLights() {
    this.scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8c8293, 1.35));

    const sun = new THREE.DirectionalLight(0xffe2b4, 2.4);
    sun.position.set(-12, 22, 17);
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xbfd2ff, 0.75);
    fill.position.set(15, 12, -16);
    this.scene.add(fill);

    const roomGlow = new THREE.PointLight(0xffbf72, 5, 28, 2);
    roomGlow.position.set(0, 5, 3);
    this.scene.add(roomGlow);
  }

  buildHouse() {
    const { house_bounds: bounds } = this.layout;
    const width = bounds.maxX - bounds.minX;
    const depth = bounds.maxZ - bounds.minZ;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerZ = (bounds.minZ + bounds.maxZ) / 2;

    const base = new THREE.Mesh(
      roundedBoxGeometry(width + 1.4, 0.42, depth + 1.4, 0.55),
      makeStandardMaterial(0x403a46, { roughness: 0.9 }),
    );
    base.position.set(centerX, -0.48, centerZ);
    this.scene.add(base);

    const apron = new THREE.Mesh(
      roundedBoxGeometry(width + 0.6, 0.18, depth + 0.6, 0.32),
      makeStandardMaterial(TRIM_COLOR, { roughness: 0.95 }),
    );
    apron.position.set(centerX, -0.18, centerZ);
    this.scene.add(apron);

    for (const room of this.layout.rooms) this.buildRoom(room);
    for (const connector of this.layout.connections) {
      this.buildConnector(connector);
    }
    this.buildOuterWalls(bounds);
  }

  buildRoom(room) {
    const [width, depth] = room.size;
    const [x, z] = room.center;
    const group = new THREE.Group();
    group.name = `room-${room.id}`;
    group.position.set(x, 0, z);
    this.scene.add(group);

    const floorColor = colorFrom(room.palette.floor);
    const floorMaterial = makeStandardMaterial(floorColor, {
      roughness: 0.92,
      map: makeFloorTexture(room.palette.floor),
    });
    const floor = new THREE.Mesh(
      roundedBoxGeometry(width - 0.12, 0.16, depth - 0.12, 0.16),
      floorMaterial,
    );
    floor.position.y = -0.16;
    floor.userData.roomId = room.id;
    floor.userData.baseEmissive = floorMaterial.emissive.clone();
    group.add(floor);
    this.floors.push(floor);

    const points = roundedRectPoints(width - 0.16, depth - 0.16, 0.16, 3);
    const outlineGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const outline = new THREE.LineLoop(
      outlineGeometry,
      new THREE.LineBasicMaterial({
        color: colorFrom(room.palette.accent),
        transparent: true,
        opacity: room.status === "active" ? 0.62 : 0.34,
      }),
    );
    outline.position.y = 0.018;
    group.add(outline);

    const visual = {
      room,
      group,
      floor,
      outline,
      furniture: [],
    };
    this.roomVisuals.set(room.id, visual);

    if (room.status === "active" && room.scene_room_id) {
      const sourceRoom = this.world.rooms.find(
        (entry) => entry.id === room.scene_room_id,
      );
      for (const object of sourceRoom?.objects || []) {
        if (object.portal || object.to_room) continue;
        const item = this.buildWorldObject(room, object);
        if (item) visual.furniture.push(item);
      }
    }
    for (const object of room.preview_objects || []) {
      const item = this.buildPreviewObject(room, object);
      if (item) visual.furniture.push(item);
    }
    const label = this.roomLabels.get(room.id);
    if (label) label.dataset.furnitureCount = String(visual.furniture.length);
    this.renderer.domElement.dataset.roomCount = String(this.roomVisuals.size);
    this.renderer.domElement.dataset.furnitureCount = String(
      this.furnitureEntries.length,
    );
  }

  buildConnector(connector) {
    const [x, z, width, depth] = connector.box;
    const mesh = new THREE.Mesh(
      roundedBoxGeometry(width, 0.12, depth, 0.08),
      makeStandardMaterial(0xe0cfb5, { roughness: 0.95 }),
    );
    mesh.position.set(x, -0.12, z);
    mesh.userData.connector = true;
    this.scene.add(mesh);
  }

  buildOuterWalls(bounds) {
    const width = bounds.maxX - bounds.minX;
    const depth = bounds.maxZ - bounds.minZ;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerZ = (bounds.minZ + bounds.maxZ) / 2;
    const wallHeight = 0.9;
    const wallThickness = 0.32;
    this.outerWalls = new THREE.Group();
    this.scene.add(this.outerWalls);

    const addWall = (widthValue, depthValue, x, z, opacity = 1) => {
      const material = makeStandardMaterial(WALL_COLOR, {
        roughness: 0.78,
        transparent: opacity < 1,
        opacity,
      });
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(widthValue, wallHeight, depthValue),
        material,
      );
      wall.position.set(x, wallHeight / 2, z);
      this.outerWalls.add(wall);
      return wall;
    };

    addWall(width, wallThickness, centerX, bounds.minZ);
    addWall(width, wallThickness, centerX, bounds.maxZ);
    addWall(wallThickness, depth, bounds.minX, centerZ);
    addWall(wallThickness, depth, bounds.maxX, centerZ);

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xbfe8ed,
      roughness: 0.18,
      metalness: 0,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const balconyGlass = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 1.45, 0.12),
      glassMaterial,
    );
    balconyGlass.position.set(0, 0.72, bounds.minZ + 0.02);
    this.outerWalls.add(balconyGlass);
  }

  buildWorldObject(room, object) {
    const preferred = this.state?.layout?.[object.id] || {};
    const px = Number(preferred.x ?? object.x);
    const py = Number(preferred.y ?? object.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return null;

    const [roomWidth, roomDepth] = room.size;
    const localX = (px / 960 - 0.5) * (roomWidth - 0.7);
    const localZ = (py / 540 - 0.5) * (roomDepth - 0.7);
    const collisionWidth = Number(object.collision?.width) || 100;
    const collisionHeight = Number(object.collision?.height) || 76;
    const width = clamp(collisionWidth / 118, 0.32, 2.25);
    const depth = clamp(collisionHeight / 112, 0.28, 1.9);
    const kind = roomKind(object.id);
    const color = this.furnitureColor(room, object.id);

    return this.addFurniture({
      room,
      id: object.id,
      kind,
      x: localX,
      z: localZ,
      width,
      depth,
      rotation: (Number(preferred.rotation) || 0) * (Math.PI / 2),
      color,
    });
  }

  buildPreviewObject(room, object) {
    return this.addFurniture({
      room,
      id: object.kind,
      kind: object.kind,
      x: object.x,
      z: object.z,
      width: object.w,
      depth: object.d,
      height: object.h,
      rotation: object.rotation || 0,
      color: colorFrom(room.palette.furniture),
      planned: true,
    });
  }

  furnitureColor(room, id) {
    if (/tv|screen|fridge|washer/.test(id)) return new THREE.Color(0x4c5167);
    if (/sofa|bed/.test(id)) return new THREE.Color(0xe6d2b4);
    if (/plant/.test(id)) return new THREE.Color(0x7ca47f);
    if (/rug|mat/.test(id)) return colorFrom(room.palette.accent);
    if (/lamp/.test(id)) return new THREE.Color(0xe6bd7a);
    return colorFrom(room.palette.furniture);
  }

  addFurniture({
    room,
    id,
    kind,
    x,
    z,
    width,
    depth,
    height,
    rotation = 0,
    color,
    planned = false,
  }) {
    const visual = this.roomVisuals.get(room.id);
    if (!visual) return null;
    const group = new THREE.Group();
    group.position.set(x, 0.02, z);
    group.rotation.y = rotation;
    visual.group.add(group);

    const meshMaterial = makeStandardMaterial(color, {
      roughness: 0.82,
      transparent: planned,
      opacity: planned ? 0.78 : 1,
    });
    const addBox = (boxWidth, boxHeight, boxDepth, offsetX, offsetY, offsetZ) => {
      const mesh = new THREE.Mesh(
        boxGeometry(boxWidth, boxHeight, boxDepth, 0.06),
        meshMaterial.clone(),
      );
      mesh.position.set(offsetX, offsetY, offsetZ);
      group.add(mesh);
      return mesh;
    };

    const w = clamp(width, 0.24, 2.8);
    const d = clamp(depth, 0.18, 2.4);
    let h = clamp(height || Math.min(1.25, 0.42 + w * 0.22), 0.08, 1.8);

    if (kind === "rug") {
      h = 0.025;
      addBox(w * 1.18, h, d * 1.12, 0, h / 2, 0);
    } else if (kind === "bed") {
      addBox(w, 0.26, d, 0, 0.13, 0);
      addBox(w * 0.88, 0.18, d * 0.8, 0, 0.35, 0.06);
      addBox(w, 0.1, 0.2, 0, 0.62, -d / 2 + 0.08);
      addBox(w * 0.38, 0.13, 0.3, -w * 0.23, 0.52, -d * 0.24);
    } else if (kind === "sofa") {
      addBox(w, 0.25, d * 0.82, 0, 0.17, 0.04);
      addBox(w, 0.48, 0.18, 0, 0.4, -d / 2 + 0.08);
      addBox(0.14, 0.3, d * 0.8, -w / 2 + 0.07, 0.31, 0.04);
      addBox(0.14, 0.3, d * 0.8, w / 2 - 0.07, 0.31, 0.04);
    } else if (kind === "table") {
      h = clamp(height || 0.58, 0.35, 0.92);
      addBox(w, 0.08, d, 0, h, 0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(0.07, h, 0.07, sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.1));
        }
      }
    } else if (kind === "chair") {
      h = clamp(height || 0.62, 0.35, 0.9);
      addBox(w, 0.08, d, 0, h * 0.58, 0);
      addBox(w, h * 0.45, 0.08, 0, h * 0.78, -d / 2 + 0.04);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(0.05, h * 0.58, 0.05, sx * (w / 2 - 0.05), h * 0.29, sz * (d / 2 - 0.05));
        }
      }
    } else if (kind === "screen") {
      addBox(w, 0.08, d, 0, 0.04, 0);
      addBox(w * 0.84, h * 0.72, 0.08, 0, h * 0.48, 0);
    } else if (kind === "lamp") {
      h = clamp(height || 1.1, 0.7, 1.65);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.15, 0.05, 16),
        meshMaterial,
      );
      base.position.y = 0.03;
      group.add(base);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, h, 8),
        meshMaterial,
      );
      pole.position.y = h / 2;
      group.add(pole);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.27, 0.24, 18, 1, true),
        makeStandardMaterial(0xffdda0, {
          emissive: 0xffbd68,
          emissiveIntensity: 0.45,
          roughness: 0.7,
        }),
      );
      shade.position.y = h + 0.05;
      group.add(shade);
    } else if (kind === "plant") {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.11, 0.24, 12),
        meshMaterial,
      );
      pot.position.y = 0.12;
      group.add(pot);
      const leaves = new THREE.Mesh(
        new THREE.IcosahedronGeometry(Math.max(0.18, w * 0.34), 1),
        makeStandardMaterial(0x78a27a, { roughness: 0.95 }),
      );
      leaves.position.y = 0.55;
      leaves.scale.set(0.9, 1.25, 0.9);
      group.add(leaves);
    } else if (kind === "washer") {
      addBox(w, h, d, 0, h / 2, 0);
      const door = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(w, h) * 0.24, Math.min(w, h) * 0.24, 0.045, 20),
        makeStandardMaterial(0x637386, { roughness: 0.45, metalness: 0.08 }),
      );
      door.rotation.x = Math.PI / 2;
      door.position.set(0, h * 0.48, d / 2 + 0.03);
      group.add(door);
    } else if (kind === "mirror") {
      addBox(w, h, 0.08, 0, h / 2, 0);
      const glass = new THREE.Mesh(
        new THREE.CircleGeometry(Math.min(w, h) * 0.36, 24),
        new THREE.MeshPhysicalMaterial({
          color: 0xd9f2f1,
          roughness: 0.12,
          metalness: 0.04,
          transparent: true,
          opacity: 0.72,
        }),
      );
      glass.position.set(0, h * 0.55, 0.05);
      group.add(glass);
    } else if (kind === "toilet") {
      const bowl = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.16, w * 0.4), 16, 10),
        meshMaterial,
      );
      bowl.scale.y = 0.6;
      bowl.position.y = 0.2;
      group.add(bowl);
    } else if (kind === "shelf" || kind === "wardrobe" || kind === "box") {
      addBox(w, h, d, 0, h / 2, 0);
      addBox(w * 0.78, 0.05, 0.08, 0, h * 0.52, d / 2 + 0.025);
      addBox(w * 0.78, 0.05, 0.08, 0, h * 0.72, d / 2 + 0.025);
    } else if (kind === "rack") {
      addBox(w, 0.06, 0.06, 0, h, -d / 2);
      addBox(w, 0.06, 0.06, 0, h, d / 2);
      addBox(0.06, h, 0.06, -w / 2, h / 2, 0);
      addBox(0.06, h, 0.06, w / 2, h / 2, 0);
    } else {
      addBox(w, h, d, 0, h / 2, 0);
    }

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.5, w * 1.15), Math.max(0.42, d * 1.15)),
      new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: planned ? 0.2 : 0.3,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.019;
    group.add(shadow);

    const entry = {
      id,
      roomId: room.id,
      group,
      baseY: 0.02,
    };
    this.furnitureEntries.push(entry);
    return entry;
  }

  buildLabels() {
    for (const room of this.layout.rooms) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `room-label room-label--${room.status}`;
      button.dataset.roomId = room.id;
      button.innerHTML = `<span>${room.icon}</span><strong>${room.name}</strong>`;
      button.setAttribute("aria-label", `查看${room.name}`);
      button.addEventListener("click", () => this.selectRoom(room.id));
      button.addEventListener("pointerenter", () => this.setHover(room.id));
      button.addEventListener("pointerleave", () => this.setHover(null));
      this.labelsLayer.append(button);
      this.roomLabels.set(room.id, button);
      button.dataset.furnitureCount = String(
        this.roomVisuals.get(room.id)?.furniture.length || 0,
      );
    }
  }

  buildActor() {
    this.actor = new THREE.Group();
    const texture = new THREE.TextureLoader().load("../assets/cat/cat-idle-v2.png");
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.repeat.set(0.25, 1);
    texture.offset.set(0, 0);
    this.actorTexture = texture;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.04,
        depthWrite: false,
      }),
    );
    sprite.scale.set(0.85, 1.45, 1);
    sprite.position.y = 0.85;
    this.actor.add(sprite);
    this.actorSprite = sprite;

    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.42, 36),
      new THREE.MeshBasicMaterial({
        color: 0xe7b95f,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.026;
    this.actor.add(marker);
    this.scene.add(this.actor);
  }

  bindEvents() {
    this.onPointerMove = (event) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.floors, false)[0];
      this.setHover(hit?.object.userData.roomId || null);
      this.renderer.domElement.style.cursor = hit ? "pointer" : "default";
    };
    this.onPointerLeave = () => this.setHover(null);
    this.onPointerDown = (event) => {
      if (event.button !== 0) return;
      this.onPointerMove(event);
      const hit = this.raycaster.intersectObjects(this.floors, false)[0];
      if (hit?.object.userData.roomId) this.selectRoom(hit.object.userData.roomId);
    };
    this.onKeyDown = (event) => {
      if (event.key === "Escape") this.overview();
    };
    this.onResize = () => this.resize();
    this.renderer.domElement.addEventListener("pointermove", this.onPointerMove);
    this.renderer.domElement.addEventListener("pointerleave", this.onPointerLeave);
    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("resize", this.onResize);
    if (window.ResizeObserver) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
  }

  setHover(roomId) {
    if (this.hoverRoomId === roomId) return;
    this.hoverRoomId = roomId;
    for (const [id, visual] of this.roomVisuals) {
      const active = id === roomId || id === this.selectedRoomId;
      visual.floor.material.emissive.copy(visual.floor.userData.baseEmissive);
      visual.floor.material.emissive.set(
        active ? colorFrom(visual.room.palette.accent) : 0x000000,
      );
      visual.floor.material.emissiveIntensity = active ? 0.12 : 0;
      this.roomLabels.get(id)?.classList.toggle(
        "is-hovered",
        id === roomId,
      );
    }
    this.onRoomHover(roomId ? this.rooms.get(roomId) : null);
  }

  selectRoom(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    this.selectedRoomId = roomId;
    document.body.classList.add("v2-room-focused");
    this.focusRoom(room);
    this.onRoomFocus(room);
  }

  focusRoom(room) {
    const [x, z] = room.center;
    const [width, depth] = room.size;
    this.targetGoal.set(x, 0, z);
    const fittedHeight = Math.max(
      depth * 1.82,
      (width / Math.max(1, this.viewportAspect)) * 2.3,
      7.4,
    );
    this.viewHeightGoal = fittedHeight;
    this.wallFade = 0.18;
    for (const [id, visual] of this.roomVisuals) {
      const selected = id === room.id;
      visual.outline.material.opacity = selected ? 1 : 0.22;
      visual.floor.material.emissive.set(
        selected ? colorFrom(room.palette.accent) : 0x000000,
      );
      visual.floor.material.emissiveIntensity = selected ? 0.16 : 0;
      this.roomLabels.get(id)?.classList.toggle("is-selected", selected);
    }
    for (const wall of this.outerWalls?.children || []) {
      if (wall.material?.transparent) wall.material.opacity = 0.08;
    }
  }

  overview() {
    this.selectedRoomId = null;
    document.body.classList.remove("v2-room-focused");
    this.targetGoal.set(0, 0, 0);
    this.viewHeightGoal = this.layout.camera.overview_height;
    this.wallFade = 1;
    for (const visual of this.roomVisuals.values()) {
      visual.outline.material.opacity =
        visual.room.status === "active" ? 0.62 : 0.34;
      visual.floor.material.emissive.set(0x000000);
      visual.floor.material.emissiveIntensity = 0;
    }
    for (const label of this.roomLabels.values()) {
      label.classList.remove("is-selected");
    }
    for (const wall of this.outerWalls?.children || []) {
      if (wall.material?.transparent) wall.material.opacity = 0.32;
    }
    this.onRoomFocus(null);
  }

  setState(state) {
    this.state = state;
    const layoutState = state?.layout || {};
    for (const entry of this.furnitureEntries) {
      const preferred = layoutState[entry.id];
      if (!preferred) continue;
      const room = this.rooms.get(entry.roomId);
      if (!room) continue;
      const px = Number(preferred.x);
      const py = Number(preferred.y);
      if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
      const [width, depth] = room.size;
      entry.group.position.x = (px / 960 - 0.5) * (width - 0.7);
      entry.group.position.z = (py / 540 - 0.5) * (depth - 0.7);
      entry.group.rotation.y = (Number(preferred.rotation) || 0) * (Math.PI / 2);
    }
    this.updateActor(state);
  }

  updateActor(state) {
    const backendRoomId = String(state?.position?.room || state?.room || "living");
    const room =
      [...this.rooms.values()].find(
        (entry) => entry.scene_room_id === backendRoomId,
      ) || this.rooms.get("living");
    if (!room) {
      this.actor.visible = false;
      return;
    }
    this.actorRoomId = room.id;
    const px = Number(state?.position?.x ?? 480);
    const py = Number(state?.position?.y ?? 300);
    const [width, depth] = room.size;
    const [centerX, centerZ] = room.center;
    const localX = (clamp(px, 30, 930) / 960 - 0.5) * (width - 0.8);
    const localZ = (clamp(py, 30, 510) / 540 - 0.5) * (depth - 0.8);
    this.actor.position.set(centerX + localX, 0, centerZ + localZ);
    this.actor.visible = true;
  }

  updateLabels() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    for (const room of this.layout.rooms) {
      const label = this.roomLabels.get(room.id);
      if (!label) continue;
      this.labelPosition.set(
        room.center[0],
        0.55,
        room.center[1] - room.size[1] * 0.25,
      );
      this.labelPosition.project(this.camera);
      label.style.transform = `translate(-50%, -50%) translate(${(this.labelPosition.x * 0.5 + 0.5) * width}px, ${(-this.labelPosition.y * 0.5 + 0.5) * height}px)`;
    }
  }

  resize() {
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(260, this.container.clientHeight);
    if (width !== this.renderWidth || height !== this.renderHeight) {
      this.renderWidth = width;
      this.renderHeight = height;
      this.renderer.setSize(width, height, false);
    }
    const aspect = width / height;
    this.viewportAspect = aspect;
    const projectedHouseWidth =
      (this.layout.house_bounds.maxX -
        this.layout.house_bounds.minX +
        this.layout.house_bounds.maxZ -
        this.layout.house_bounds.minZ) /
      Math.SQRT2;
    const overviewFitHeight =
      this.selectedRoomId == null
        ? (projectedHouseWidth * 1.14) / Math.max(0.5, aspect)
        : 0;
    const effectiveHeight = Math.max(this.viewHeight, overviewFitHeight);
    this.camera.left = (-effectiveHeight * aspect) / 2;
    this.camera.right = (effectiveHeight * aspect) / 2;
    this.camera.top = effectiveHeight / 2;
    this.camera.bottom = -effectiveHeight / 2;
    this.camera.updateProjectionMatrix();
  }

  frame = () => {
    const delta = Math.min(0.05, this.clock.getDelta());
    const smoothing = 1 - Math.exp(-delta * 7.5);
    this.actorFrameClock += delta;
    if (this.actorFrameClock >= 0.42) {
      this.actorFrameClock = 0;
      this.actorFrame = (this.actorFrame + 1) % 4;
      if (this.actorTexture) {
        this.actorTexture.offset.x = this.actorFrame / 4;
      }
    }
    this.target.lerp(this.targetGoal, smoothing);
    this.viewHeight = lerp(this.viewHeight, this.viewHeightGoal, smoothing);
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
    this.resize();
    this.updateLabels();
    this.renderer.render(this.scene, this.camera);
    this.animationFrame = requestAnimationFrame(this.frame);
  };

  dispose() {
    cancelAnimationFrame(this.animationFrame);
    this.renderer.domElement.removeEventListener("pointermove", this.onPointerMove);
    this.renderer.domElement.removeEventListener("pointerleave", this.onPointerLeave);
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("resize", this.onResize);
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
  }
}

