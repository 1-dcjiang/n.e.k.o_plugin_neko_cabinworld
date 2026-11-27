const WIDTH = 960;
const topViewImages = new Map();
const TOPVIEW_ALIASES = {
  mirror: "vanity",
};
const NO_TOPVIEW = new Set([
  "private_keepsake_box",
  "pet_cat",
  "home_window",
]);


export const TOPDOWN_LAYOUTS = {
  home: {
    floor: { x: 62, y: 112, width: 836, height: 386 },
    spawn: { x: 480, y: 455 },
    objects: {
      door_living: { x: 125, y: 490, width: 74, height: 24 },
      door_park: { x: 835, y: 490, width: 74, height: 24 },
      shoe_cabinet: { x: 170, y: 190, width: 210, height: 76 },
      coat_rack: { x: 330, y: 195, width: 70, height: 70 },
      entry_mirror: { x: 475, y: 155, width: 130, height: 34 },
      umbrella_stand: { x: 620, y: 210, width: 58, height: 58 },
      entry_bench: { x: 790, y: 250, width: 170, height: 70 },
    },
  },
  living: {
    floor: { x: 62, y: 112, width: 836, height: 386 },
    spawn: { x: 480, y: 455 },
    objects: {
      door_entry: { x: 110, y: 490, width: 62, height: 24 },
      door_bedroom: { x: 275, y: 490, width: 62, height: 24 },
      door_kitchen: { x: 445, y: 490, width: 62, height: 24 },
      door_bathroom: { x: 615, y: 490, width: 62, height: 24 },
      door_balcony: { x: 820, y: 490, width: 62, height: 24 },
      bookshelf: { x: 215, y: 190, width: 180, height: 48 },
      record_player: { x: 455, y: 185, width: 160, height: 54 },
      living_tv: { x: 710, y: 185, width: 170, height: 58 },
      fish_tank: { x: 860, y: 320, width: 90, height: 125 },
      sofa: { x: 190, y: 350, width: 240, height: 112 },
      tea_table: { x: 420, y: 360, width: 138, height: 100 },
      soft_rug: { x: 420, y: 405, width: 250, height: 140 },
      floor_lamp: { x: 82, y: 410, width: 50, height: 50 },
      living_plant: { x: 890, y: 430, width: 60, height: 60 },
      floor_cushion: { x: 555, y: 405, width: 86, height: 72 },
      air_purifier: { x: 700, y: 445, width: 62, height: 70 },
      robot_vacuum: { x: 610, y: 460, width: 64, height: 64 },
    },
  },
  bedroom: {
    floor: { x: 62, y: 112, width: 836, height: 386 },
    spawn: { x: 480, y: 455 },
    objects: {
      door_living: { x: 125, y: 490, width: 74, height: 24 },
      cat_bed: { x: 220, y: 300, width: 250, height: 150 },
      wardrobe: { x: 390, y: 180, width: 210, height: 64 },
      mirror: { x: 615, y: 170, width: 135, height: 54 },
      desk: { x: 780, y: 225, width: 170, height: 92 },
      table_lamp: { x: 828, y: 198, width: 54, height: 48, elevation: 0.82 },
      humidifier: { x: 650, y: 405, width: 64, height: 70 },
      yarn_basket: { x: 820, y: 415, width: 78, height: 78 },
      private_keepsake_box: { x: 520, y: 385, width: 72, height: 55 },
    },
  },
  kitchen: {
    floor: { x: 62, y: 112, width: 836, height: 386 },
    spawn: { x: 480, y: 455 },
    objects: {
      door_living: { x: 125, y: 490, width: 74, height: 24 },
      fridge: { x: 130, y: 205, width: 110, height: 125 },
      kitchen_counter: { x: 360, y: 175, width: 285, height: 88 },
      microwave: { x: 300, y: 155, width: 92, height: 58, elevation: 0.84 },
      rice_cooker: { x: 380, y: 155, width: 58, height: 58, elevation: 0.84 },
      coffee_machine: { x: 448, y: 155, width: 68, height: 72, elevation: 0.84 },
      stove: { x: 590, y: 180, width: 150, height: 92 },
      electric_kettle: { x: 665, y: 158, width: 48, height: 58, elevation: 0.84 },
      kitchen_sink: { x: 770, y: 180, width: 165, height: 88 },
      pantry: { x: 870, y: 205, width: 80, height: 126 },
      dining_table: { x: 760, y: 400, width: 175, height: 125 },
      air_fryer: { x: 805, y: 370, width: 62, height: 72, elevation: 0.74 },
    },
  },
  bathroom: {
    floor: { x: 62, y: 112, width: 836, height: 386 },
    spawn: { x: 480, y: 455 },
    objects: {
      door_living: { x: 125, y: 490, width: 74, height: 24 },
      bathtub: { x: 190, y: 355, width: 235, height: 112 },
      bathroom_shower: { x: 420, y: 220, width: 150, height: 145 },
      bathroom_sink: { x: 640, y: 175, width: 175, height: 88 },
      hair_dryer: { x: 665, y: 150, width: 58, height: 42, elevation: 0.84 },
      washing_machine: { x: 810, y: 235, width: 105, height: 110 },
      cleaning_cabinet: { x: 890, y: 205, width: 68, height: 116 },
    },
  },
  balcony: {
    floor: { x: 62, y: 112, width: 836, height: 386 },
    spawn: { x: 480, y: 455 },
    objects: {
      door_living: { x: 125, y: 490, width: 74, height: 24 },
      home_window: { x: 820, y: 145, width: 120, height: 30 },
      flower_box: { x: 150, y: 190, width: 195, height: 78 },
      drying_rack: { x: 380, y: 220, width: 185, height: 105 },
      balcony_chair: { x: 610, y: 305, width: 115, height: 110 },
      cat_tree: { x: 835, y: 230, width: 110, height: 130 },
      pet_cat: { x: 725, y: 350, width: 56, height: 44 },
      watering_can: { x: 280, y: 395, width: 58, height: 58 },
    },
  },
};

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function project(x, y) {
  return {
    x: Number(x),
    y: Number(y),
    u: clamp((Number(x) - 76) / (WIDTH - 152), 0, 1),
    v: clamp((Number(y) - 145) / 340, 0, 1),
  };
}

export function projectTopDownPoint(x, y) {
  return project(x, y);
}

export function unprojectTopDownPoint(x, y) {
  return { x: Number(x), y: Number(y) };
}

function footprint(object, lift = 0) {
  const width = Number(object.topdown_width) || 80;
  const height = Number(object.topdown_height) || 56;
  const quarterTurns = ((Number(object.rotation) || 0) % 4 + 4) % 4;
  const localCorners = [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ];
  const rotated = localCorners.map(([x, y]) => {
    if (quarterTurns === 1) return [-y, x];
    if (quarterTurns === 2) return [-x, -y];
    if (quarterTurns === 3) return [y, -x];
    return [x, y];
  });
  return [
    ...rotated,
  ].map(([dx, dy]) => {
    const point = project(object.x + dx, object.y + dy);
    return { x: point.x, y: point.y - lift };
  });
}

function pathPolygon(ctx, points) {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
}

function fillPolygon(ctx, points, fill, stroke = "") {
  pathPolygon(ctx, points);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function topRect(points, left, top, right, bottom) {
  const pick = (u, v) => {
    const backX = points[0].x + (points[1].x - points[0].x) * u;
    const backY = points[0].y + (points[1].y - points[0].y) * u;
    const frontX = points[3].x + (points[2].x - points[3].x) * u;
    const frontY = points[3].y + (points[2].y - points[3].y) * u;
    return {
      x: backX + (frontX - backX) * v,
      y: backY + (frontY - backY) * v,
    };
  };
  return [pick(left, top), pick(right, top), pick(right, bottom), pick(left, bottom)];
}

function liftFor(id) {
  const heights = {
    wardrobe: 90,
    pantry: 88,
    cleaning_cabinet: 76,
    fridge: 92,
    kitchen_counter: 43,
    stove: 44,
    kitchen_sink: 43,
    bathroom_sink: 40,
    washing_machine: 46,
    bookshelf: 84,
    record_player: 38,
    living_tv: 44,
    fish_tank: 58,
    sofa: 46,
    cat_bed: 34,
    desk: 38,
    mirror: 34,
    dining_table: 30,
    tea_table: 28,
    bathtub: 38,
    bathroom_shower: 72,
    cat_tree: 72,
    flower_box: 28,
    drying_rack: 48,
    balcony_chair: 36,
    shoe_cabinet: 34,
    entry_bench: 24,
    entry_mirror: 44,
    coat_rack: 46,
    umbrella_stand: 24,
    living_plant: 34,
    floor_lamp: 54,
    microwave: 20,
    rice_cooker: 18,
    electric_kettle: 20,
    air_fryer: 21,
    coffee_machine: 23,
    air_purifier: 36,
    robot_vacuum: 10,
    hair_dryer: 12,
    table_lamp: 26,
    humidifier: 25,
    private_keepsake_box: 14,
    yarn_basket: 18,
    floor_cushion: 12,
    soft_rug: 3,
    pet_cat: 12,
    watering_can: 16,
    home_window: 32,
  };
  return heights[id] ?? 18;
}

function colorsFor(object, theme) {
  if ([
    "microwave", "rice_cooker", "air_fryer", "coffee_machine",
    "air_purifier", "robot_vacuum", "hair_dryer", "humidifier",
  ].includes(object.id)) {
    return { top: "#f2eadf", side: "#bcb3a8", edge: "#8b8177" };
  }
  if (object.id === "electric_kettle" || object.id === "table_lamp") {
    return { top: "#d9c6a6", side: "#9c866e", edge: "#6f5d4e" };
  }
  if (["fridge", "wardrobe", "entry_mirror"].includes(object.id)) {
    return { top: "#f1ece4", side: "#b4aea5", edge: "#625d58" };
  }
  if ([
    "kitchen_counter", "stove", "kitchen_sink", "pantry",
    "bathroom_sink", "washing_machine", "cleaning_cabinet",
    "fish_tank", "desk", "mirror",
  ].includes(object.id)) {
    return { top: "#657584", side: "#43515d", edge: "#26323d" };
  }
  if (["sofa", "cat_bed", "balcony_chair"].includes(object.id)) {
    return { top: "#eee8de", side: "#b8b0a6", edge: "#5e554d" };
  }
  if (object.id === "soft_rug" || object.id === "floor_cushion") {
    return { top: "#cbd5ce", side: "#b7c4bc", edge: "#87968d" };
  }
  if (["living_plant", "cat_tree", "flower_box"].includes(object.id)) {
    return { top: "#88a179", side: "#5e7357", edge: "#3d4c3b" };
  }
  if (["bathtub", "bathroom_shower"].includes(object.id)) {
    return { top: "#edf1ed", side: "#bfd0cc", edge: "#78938f" };
  }
  return {
    top: theme.wallLight || "#ead9bd",
    side: theme.wall || "#d7c5a9",
    edge: theme.trim || "#7b6753",
  };
}

function drawLabel(ctx, label, x, y) {
  ctx.save();
  ctx.font = '13px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = Math.max(58, ctx.measureText(label).width + 20);
  ctx.fillStyle = "rgba(20,31,41,.9)";
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 12, width, 24, 7);
  ctx.fill();
  ctx.fillStyle = "#fff1d4";
  ctx.fillText(label, x, y);
  ctx.restore();
}

function drawPrism(ctx, object, theme) {
  const lift = liftFor(object.id);
  const bottom = footprint(object);
  const top = footprint(object, lift);
  const colors = colorsFor(object, theme);
  const shadow = bottom.map((point) => ({ x: point.x + 11, y: point.y + 12 }));
  fillPolygon(ctx, shadow, "rgba(22,25,29,.22)");
  fillPolygon(ctx, [bottom[3], bottom[2], top[2], top[3]], colors.side, colors.edge);
  fillPolygon(ctx, [bottom[1], bottom[2], top[2], top[1]], colors.side, colors.edge);
  fillPolygon(ctx, top, colors.top, colors.edge);
  return { bottom, top, lift, colors };
}

function topViewImage(object) {
  if (NO_TOPVIEW.has(object.id)) return null;
  const name = TOPVIEW_ALIASES[object.id] || object.id;
  let image = topViewImages.get(name);
  if (!image) {
    image = new Image();
    image.decoding = "async";
    image.src = `./assets/props/topdown-v1/${name}.webp`;
    topViewImages.set(name, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

function drawTopViewImage(ctx, image, top) {
  const origin = top[0];
  const horizontal = {
    x: top[1].x - top[0].x,
    y: top[1].y - top[0].y,
  };
  const vertical = {
    x: top[3].x - top[0].x,
    y: top[3].y - top[0].y,
  };
  const projectedWidth = Math.max(1, Math.hypot(horizontal.x, horizontal.y));
  const projectedHeight = Math.max(1, Math.hypot(vertical.x, vertical.y));
  const scale = Math.min(
    projectedWidth / image.naturalWidth,
    projectedHeight / image.naturalHeight,
  );
  const drawWidth = (image.naturalWidth * scale) / projectedWidth * 100;
  const drawHeight = (image.naturalHeight * scale) / projectedHeight * 100;
  ctx.save();
  ctx.transform(
    horizontal.x / 100,
    horizontal.y / 100,
    vertical.x / 100,
    vertical.y / 100,
    origin.x,
    origin.y,
  );
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    (100 - drawWidth) / 2,
    (100 - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  ctx.restore();
}

function drawTopDownDetails(ctx, object, visual) {
  const top = visual.top;
  const center = topRect(top, 0.5, 0.5, 0.5, 0.5)[0];
  const width = Number(object.topdown_width) || 80;
  const height = Number(object.topdown_height) || 56;
  if (object.id === "soft_rug") {
    fillPolygon(ctx, top, "#c9d3cc", "rgba(103,124,112,.45)");
    fillPolygon(ctx, topRect(top, 0.16, 0.08, 0.38, 0.92), "rgba(255,255,255,.12)");
    fillPolygon(ctx, topRect(top, 0.62, 0.08, 0.84, 0.92), "#aebdb4");
    return;
  }
  if (object.id === "cat_bed") {
    fillPolygon(ctx, topRect(top, 0.08, 0.12, 0.92, 0.88), "#f0e8dd", "rgba(113,91,75,.65)");
    fillPolygon(ctx, topRect(top, 0.18, 0.2, 0.43, 0.5), "#fff9ee");
    fillPolygon(ctx, topRect(top, 0.57, 0.2, 0.82, 0.5), "#fff9ee");
    fillPolygon(ctx, topRect(top, 0.13, 0.64, 0.88, 0.9), "#b9d1c1");
    const left = top[0];
    const right = top[1];
    ctx.fillStyle = "#665044";
    for (const [a, b] of [[0.24, 0.38], [0.62, 0.76]]) {
      ctx.beginPath();
      ctx.moveTo(left.x + (right.x - left.x) * a, left.y);
      ctx.lineTo(left.x + (right.x - left.x) * ((a + b) / 2), left.y - 18);
      ctx.lineTo(left.x + (right.x - left.x) * b, left.y);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }
  if (["wardrobe", "fridge", "pantry", "cleaning_cabinet"].includes(object.id)) {
    ctx.strokeStyle = "rgba(71,67,62,.55)";
    ctx.lineWidth = 1;
    for (const u of [0.34, 0.67]) {
      const line = topRect(top, u, 0.06, u, 0.94);
      ctx.beginPath();
      ctx.moveTo(line[0].x, line[0].y);
      ctx.lineTo(line[3].x, line[3].y);
      ctx.stroke();
    }
    for (const u of [0.2, 0.42, 0.64, 0.84]) {
      fillPolygon(ctx, topRect(top, u - 0.015, 0.48, u + 0.015, 0.66), "#d5b271");
    }
    return;
  }
  if (["kitchen_counter", "stove", "kitchen_sink", "bathroom_sink"].includes(object.id)) {
    fillPolygon(ctx, topRect(top, 0.04, 0.06, 0.96, 0.94), "#f2ece2", "rgba(103,91,80,.35)");
    if (object.id === "stove") {
      for (const [u, v] of [[0.3, 0.34], [0.7, 0.34], [0.3, 0.7], [0.7, 0.7]]) {
        fillPolygon(ctx, topRect(top, u - 0.08, v - 0.11, u + 0.08, v + 0.11), "#3f4547", "#252b2e");
      }
    }
    if (object.id === "kitchen_sink" || object.id === "bathroom_sink") {
      fillPolygon(ctx, topRect(top, 0.23, 0.22, 0.69, 0.75), "#a9a59d", "#6d6b68");
      fillPolygon(ctx, topRect(top, 0.68, 0.16, 0.75, 0.32), "#d1b171");
    }
    return;
  }
  if (object.id === "sofa") {
    const patches = [[0.08, 0.35], [0.37, 0.64], [0.66, 0.92]];
    for (const [left, right] of patches) {
      fillPolygon(ctx, topRect(top, left, 0.18, right, 0.83), "#f0ece3", "rgba(115,101,87,.34)");
    }
    fillPolygon(ctx, topRect(top, 0.17, 0.64, 0.4, 0.88), "#bed0c3");
    return;
  }
  if (["dining_table", "tea_table"].includes(object.id)) {
    fillPolygon(ctx, topRect(top, 0.08, 0.08, 0.92, 0.92), "#f1ebdf", "#aaa094");
    ctx.fillStyle = "#d8b16f";
    for (const [u, v] of [[0.3, 0.37], [0.57, 0.4], [0.47, 0.64]]) {
      const point = topRect(top, u, v, u, v)[0];
      ctx.beginPath();
      ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (["bookshelf", "record_player", "living_tv"].includes(object.id)) {
    fillPolygon(ctx, topRect(top, 0.06, 0.1, 0.94, 0.9), "#536577", "#2d3d4a");
    if (object.id === "living_tv") {
      fillPolygon(ctx, topRect(top, 0.18, 0.18, 0.82, 0.65), "#1a2933", "#89a8af");
    } else {
      for (let index = 0; index < 6; index += 1) {
        fillPolygon(
          ctx,
          topRect(top, 0.1 + index * 0.12, 0.22, 0.16 + index * 0.12, 0.78),
          ["#bc7e6e", "#83a59d", "#d7b77c", "#71879d"][index % 4],
        );
      }
    }
    return;
  }
  if (object.id === "mirror" || object.id === "entry_mirror") {
    fillPolygon(ctx, topRect(top, 0.12, 0.08, 0.88, 0.84), "#bed2d2", "#746959");
    ctx.fillStyle = "#6b5b4c";
    ctx.beginPath();
    ctx.moveTo(top[0].x + (top[1].x - top[0].x) * 0.24, top[0].y);
    ctx.lineTo(top[0].x + (top[1].x - top[0].x) * 0.34, top[0].y - 16);
    ctx.lineTo(top[0].x + (top[1].x - top[0].x) * 0.44, top[0].y);
    ctx.moveTo(top[0].x + (top[1].x - top[0].x) * 0.56, top[0].y);
    ctx.lineTo(top[0].x + (top[1].x - top[0].x) * 0.66, top[0].y - 16);
    ctx.lineTo(top[0].x + (top[1].x - top[0].x) * 0.76, top[0].y);
    ctx.fill();
    return;
  }
  if (["floor_lamp", "table_lamp"].includes(object.id)) {
    ctx.fillStyle = "#dbad68";
    ctx.beginPath();
    ctx.arc(center.x, center.y, object.id === "table_lamp" ? 13 : 21, 0, Math.PI * 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(center.x, center.y, 2, center.x, center.y, 34);
    glow.addColorStop(0, "rgba(255,218,143,.38)");
    glow.addColorStop(1, "rgba(255,218,143,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(center.x - 34, center.y - 34, 68, 68);
    return;
  }
  if (["living_plant", "cat_tree", "flower_box"].includes(object.id)) {
    fillPolygon(ctx, topRect(top, 0.1, 0.12, 0.9, 0.88), "#78966f", "#4e674c");
    for (let index = 0; index < 5; index += 1) {
      const point = topRect(top, 0.18 + index * 0.15, 0.36, 0.18 + index * 0.15, 0.36)[0];
      ctx.fillStyle = index % 2 ? "#99b586" : "#6f906a";
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 13, 8, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (object.id === "bathtub") {
    fillPolygon(ctx, topRect(top, 0.08, 0.12, 0.92, 0.88), "#f4f1e8", "#a5b7b3");
    fillPolygon(ctx, topRect(top, 0.18, 0.25, 0.82, 0.75), "#b9ded8", "#8eb9b5");
    return;
  }
  if (object.id === "bathroom_shower") {
    fillPolygon(ctx, topRect(top, 0.08, 0.08, 0.92, 0.92), "rgba(188,223,219,.45)", "#7fa8a3");
    fillPolygon(ctx, topRect(top, 0.44, 0.15, 0.56, 0.48), "#c4b17f", "#8d7b5d");
    return;
  }
  if (object.id === "washing_machine") {
    fillPolygon(ctx, topRect(top, 0.13, 0.13, 0.87, 0.87), "#f1ede5", "#8c8981");
    ctx.strokeStyle = "#899692";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(center.x, center.y + 2, Math.min(width, height) * 0.27, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  if (object.id === "desk") {
    fillPolygon(ctx, topRect(top, 0.06, 0.1, 0.94, 0.9), "#f1ebe0", "#7b6f62");
    fillPolygon(ctx, topRect(top, 0.65, 0.18, 0.86, 0.43), "#e5d9c7");
    return;
  }
  if (["microwave", "rice_cooker", "electric_kettle", "air_fryer", "coffee_machine", "hair_dryer"].includes(object.id)) {
    fillPolygon(ctx, topRect(top, 0.1, 0.12, 0.9, 0.88), "#f3ece0", "#8b837a");
    ctx.fillStyle = object.id === "air_fryer" ? "#6a665f" : "#514b46";
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, Math.max(5, Math.min(width, height) * 0.12), Math.max(3, Math.min(width, height) * 0.07), 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (object.id === "air_purifier") {
    ctx.strokeStyle = "#b9b1a8";
    ctx.lineWidth = 2;
    for (let index = 0; index < 5; index += 1) {
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, 14 - index * 1.5, 8 - index * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  if (object.id === "robot_vacuum") {
    ctx.fillStyle = "#ebe6dd";
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, 22, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6f716e";
    ctx.stroke();
    ctx.fillStyle = "#62615e";
    ctx.beginPath();
    ctx.arc(center.x, center.y, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (object.id === "humidifier") {
    ctx.fillStyle = "#ebf2ed";
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, 19, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b5cbc4";
    ctx.stroke();
    return;
  }
  if (object.id === "yarn_basket") {
    ctx.fillStyle = "#c0a477";
    ctx.beginPath();
    ctx.arc(center.x, center.y, 24, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy, color] of [[-9, -4, "#d79a9b"], [9, -1, "#8db5aa"], [0, 9, "#d9c27f"]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(center.x + dx, center.y + dy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (object.id === "private_keepsake_box") {
    fillPolygon(ctx, topRect(top, 0.08, 0.1, 0.92, 0.9), "#cbb892", "#806f58");
    fillPolygon(ctx, topRect(top, 0.44, 0.08, 0.56, 0.9), "#e3ce9b");
    return;
  }
  if (object.id === "pet_cat") {
    ctx.fillStyle = "#e6dacb";
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, 16, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(center.x + 13, center.y - 5, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d3a77e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(center.x - 14, center.y + 2);
    ctx.quadraticCurveTo(center.x - 27, center.y - 4, center.x - 18, center.y - 12);
    ctx.stroke();
    return;
  }
  if (object.id === "watering_can") {
    ctx.fillStyle = "#9ab7b0";
    ctx.beginPath();
    ctx.arc(center.x, center.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#7b9992";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x - 22, center.y + 7);
    ctx.stroke();
    return;
  }
  fillPolygon(ctx, topRect(top, 0.12, 0.14, 0.88, 0.86), "rgba(255,255,255,.18)");
}

export function drawTopDownRoom(ctx, room, theme) {
  ctx.fillStyle = "#111925";
  ctx.fillRect(0, 0, WIDTH, 540);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.4)";
  ctx.shadowBlur = 26;
  ctx.fillStyle = "#4f506d";
  ctx.beginPath();
  ctx.roundRect(42, 42, 876, 472, 18);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = theme.wallLight;
  ctx.beginPath();
  ctx.roundRect(64, 64, 832, 430, 10);
  ctx.fill();
  ctx.fillStyle = "#d7d0c3";
  ctx.fillRect(78, 112, 804, 376);

  const tile = room.id === "kitchen" || room.id === "bathroom";
  for (let x = 78; x <= 882; x += 48) {
    ctx.strokeStyle = "rgba(117,104,91,.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 112);
    ctx.lineTo(x, 488);
    ctx.stroke();
  }
  for (let y = 112; y <= 488; y += 48) {
    ctx.strokeStyle = "rgba(117,104,91,.14)";
    ctx.beginPath();
    ctx.moveTo(78, y);
    ctx.lineTo(882, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#4b506b";
  ctx.fillRect(42, 42, 876, 28);
  ctx.fillRect(42, 42, 28, 472);
  ctx.fillRect(42, 486, 876, 28);
  ctx.fillRect(890, 42, 28, 472);
  ctx.fillStyle = "#f1dfc2";
  ctx.fillRect(64, 64, 832, 10);
  ctx.fillRect(64, 64, 10, 430);
  ctx.fillRect(886, 64, 10, 430);
  ctx.fillRect(64, 484, 832, 10);

  const windowX = room.id === "kitchen" || room.id === "bathroom" ? 680 : 590;
  const panel = ctx.createLinearGradient(windowX, 70, windowX, 112);
  panel.addColorStop(0, "#d9eff1");
  panel.addColorStop(1, "#9dcdd4");
  ctx.fillStyle = panel;
  ctx.fillRect(windowX - 80, 74, 160, 34);
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(windowX, 74);
  ctx.lineTo(windowX, 108);
  ctx.moveTo(windowX - 80, 91);
  ctx.lineTo(windowX + 80, 91);
  ctx.stroke();

  // Door thresholds are integrated into the lower wall.
  for (const object of room.objects || []) {
    if (!object.portal && !object.to_room) continue;
    const x = Number(object.x);
    const width = TOPDOWN_LAYOUTS[room.id]?.objects?.[object.id]?.width || 62;
    ctx.fillStyle = "#242b38";
    ctx.fillRect(x - width / 2, 482, width, 18);
    ctx.strokeStyle = "#d4ad70";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - width / 2, 481);
    ctx.lineTo(x - width / 2, 499);
    ctx.moveTo(x + width / 2, 481);
    ctx.lineTo(x + width / 2, 499);
    ctx.stroke();
  }

  const lampGlow = ctx.createRadialGradient(480, 104, 10, 480, 104, 150);
  lampGlow.addColorStop(0, "rgba(255,219,151,.24)");
  lampGlow.addColorStop(1, "rgba(255,219,151,0)");
  ctx.fillStyle = lampGlow;
  ctx.fillRect(300, 0, 360, 260);
}

export function drawTopDownObject(
  ctx,
  object,
  { selected, theme, drawVisual = true },
) {
  if (object.portal || object.to_room) {
    if (drawVisual) {
      const threshold = footprint(object, 1);
      fillPolygon(ctx, threshold, "rgba(34,43,50,.92)", "rgba(230,189,111,.8)");
    }
    const center = project(object.x, object.y);
    if (drawVisual) {
      ctx.strokeStyle = "rgba(255,226,164,.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(center.x - 10, center.y + 5);
      ctx.lineTo(center.x, center.y - 2);
      ctx.lineTo(center.x + 10, center.y + 5);
      ctx.stroke();
    }
    if (selected) drawLabel(ctx, object.name, center.x, center.y - 34);
    return {
      x: center.x,
      y: center.y,
      width: 96,
      height: 72,
    };
  }
  if (!drawVisual) {
    const points = [...footprint(object), ...footprint(object, liftFor(object.id))];
    const minX = Math.min(...points.map((point) => point.x));
    const maxX = Math.max(...points.map((point) => point.x));
    const minY = Math.min(...points.map((point) => point.y));
    const maxY = Math.max(...points.map((point) => point.y));
    if (selected) {
      ctx.save();
      ctx.strokeStyle = "rgba(240,183,93,.95)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(
        (minX + maxX) / 2,
        maxY + 6,
        Math.max(18, (maxX - minX) * 0.36),
        8,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
      drawLabel(ctx, object.name, (minX + maxX) / 2, minY - 18);
    }
    return {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      width: Math.max(52, maxX - minX),
      height: Math.max(40, maxY - minY),
    };
  }
  const topView = topViewImage(object);
  let visual;
  if (topView) {
    const ground = footprint(object);
    const shadow = ground.map((point) => ({
      x: point.x + 7,
      y: point.y + 8,
    }));
    fillPolygon(ctx, shadow, "rgba(21,25,28,.16)");
    drawTopViewImage(ctx, topView, ground);
    visual = {
      bottom: ground,
      top: ground,
      lift: 0,
      colors: colorsFor(object, theme),
    };
  } else {
    visual = object.id === "soft_rug"
      ? {
        bottom: footprint(object),
        top: footprint(object),
        lift: 1,
        colors: colorsFor(object, theme),
      }
      : drawPrism(ctx, object, theme);
    drawTopDownDetails(ctx, object, visual);
  }
  const points = [...visual.bottom, ...visual.top];
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));
  if (selected) {
    ctx.save();
    ctx.strokeStyle = "rgba(240,183,93,.95)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(
      (minX + maxX) / 2,
      maxY + 6,
      Math.max(18, (maxX - minX) * 0.36),
      8,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, object.name, (minX + maxX) / 2, minY - 18);
  }
  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    width: Math.max(52, maxX - minX),
    height: Math.max(40, maxY - minY),
  };
}
