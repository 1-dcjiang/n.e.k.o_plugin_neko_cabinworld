const PLUGIN_ID = "neko_cabinworld";
const RUNS_URL = "/runs";
const POLL_MS = 240;
const TIMEOUT_MS = 12000;
const WIDTH = 960;
const HEIGHT = 540;

const $ = (selector) => {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

async function unwrapRunResponse(response) {
  const data = await response.json();
  const runId = data.run_id;
  if (!runId) throw new Error("no run_id");
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    const statusResponse = await fetch(`${RUNS_URL}/${runId}`);
    if (!statusResponse.ok) {
      await sleep(POLL_MS);
      continue;
    }
    const record = await statusResponse.json();
    if (record.status === "succeeded") {
      const exportResponse = await fetch(`${RUNS_URL}/${runId}/export`);
      if (!exportResponse.ok) {
        await sleep(POLL_MS);
        continue;
      }
      const exported = await exportResponse.json();
      const items = exported.items || [];
      const item =
        items.find((entry) => entry.label === "trigger_response") ||
        items.find((entry) => entry.type === "json" && entry.json) ||
        items[0] ||
        {};
      const jsonData = item.json || {};
      const pluginResponse = jsonData.plugin_response || jsonData;
      if (pluginResponse && pluginResponse.success) {
        let value = pluginResponse.data;
        while (
          value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          Object.keys(value).length === 1 &&
          value.value !== undefined
        ) {
          value = value.value;
        }
        return value;
      }
      if (pluginResponse && pluginResponse.success === false) {
        throw new Error(pluginResponse.error || pluginResponse.message || "插件错误");
      }
      return pluginResponse;
    }
    if (["failed", "canceled", "timeout"].includes(record.status)) {
      throw new Error(record.error?.message || record.status);
    }
    await sleep(POLL_MS);
  }
  throw new Error("timeout");
}

async function callHostEntry(entryId, args) {
  const response = await fetch(RUNS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plugin_id: PLUGIN_ID, entry_id: entryId, args }),
  });
  if (!response.ok) throw new Error(`runs ${response.status}`);
  return unwrapRunResponse(response);
}

class DemoClient {
  constructor(world) {
    this.world = world;
    const saved = localStorage.getItem("neko-cabin-demo");
    this.state = saved ? JSON.parse(saved) : this.defaultState();
  }

  defaultState() {
    return {
      server_time: Date.now() / 1000,
      clock: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
      day_phase: "白天",
      weather: { name: "晴天", icon: "☀" },
      room: "home",
      room_name: "猫娘的小屋",
      stats: [
        { id: "satiety", label: "饱腹", value: 76 },
        { id: "hydration", label: "水分", value: 72 },
        { id: "joy", label: "开心", value: 68 },
        { id: "energy", label: "精力", value: 82 },
        { id: "calm", label: "平静", value: 70 },
        { id: "warmth", label: "温暖", value: 48 },
      ],
      dominant_stat: "energy",
      wallet: 30,
      bag: [],
      bag_slots: 12,
      activity: null,
      mood_line: "想和你一起在屋里待一会儿。",
      log: [{ text: "搬进了自己的小屋", at: "现在" }],
    };
  }

  persist() {
    localStorage.setItem("neko-cabin-demo", JSON.stringify(this.state));
  }

  room() {
    return this.world.rooms.find((room) => room.id === this.state.room) || this.world.rooms[0];
  }

  getState() {
    if (this.state.activity && Date.now() / 1000 >= this.state.activity.ends_at) {
      const activity = this.state.activity;
      for (const stat of this.state.stats) {
        stat.value = clamp(stat.value + (activity.stats[stat.id] || 0), 0, 100);
      }
      this.state.wallet = clamp(this.state.wallet + (activity.wallet || 0), 0, 160);
      this.state.log.unshift({ text: activity.completion, at: "刚刚" });
      this.state.activity = null;
      this.persist();
    }
    return structuredClone(this.state);
  }

  act(args) {
    const action = String(args.action || "");
    if (this.state.activity && action !== "stop") {
      return { ok: false, error: "正在做别的事" };
    }
    if (action === "move") {
      const room = this.world.rooms.find((entry) => entry.id === args.room);
      if (!room) return { ok: false, error: "没有这个房间" };
      this.state.room = room.id;
      this.state.room_name = room.name;
      this.state.log.unshift({ text: `走到了${room.name}`, at: "刚刚" });
      this.persist();
    } else if (action === "use") {
      const object = this.room().objects.find((entry) => entry.id === args.object);
      const use = object?.uses?.find((entry) => entry.id === args.use);
      if (!object || !use) return { ok: false, error: "这个物件不能这样使用" };
      const outcome = use.outcomes?.length
        ? use.outcomes[Math.floor(Math.random() * use.outcomes.length)]
        : null;
      const now = Date.now() / 1000;
      this.state.activity = {
        kind: "use",
        object_id: object.id,
        object_name: object.name,
        use: use.id,
        label: use.label,
        started_at: now,
        ends_at: now + use.duration,
        stats: outcome?.stats || use.stats || {},
        wallet: outcome?.wallet || use.wallet || 0,
        completion: outcome?.text || `在${object.name}${use.label}`,
        progress: 0,
      };
      this.persist();
    } else if (action === "stop") {
      this.state.activity = null;
      this.state.log.unshift({ text: "停下了手边的事", at: "刚刚" });
      this.persist();
    } else if (action === "buy") {
      const product = this.world.products.find((entry) => entry.id === args.product);
      if (!product) return { ok: false, error: "没有这种商品" };
      if (this.state.room !== "shop") return { ok: false, error: "要先到小卖部" };
      if (this.state.wallet < product.price) return { ok: false, error: "零花钱不够" };
      this.state.wallet -= product.price;
      const item = this.state.bag.find((entry) => entry.id === product.id);
      if (item) item.count += 1;
      else this.state.bag.push({ id: product.id, name: product.name, count: 1, kind: product.kind });
      this.state.log.unshift({ text: `买了${product.name}`, at: "刚刚" });
      this.persist();
    } else if (action === "order") {
      const product = this.world.products.find((entry) => entry.id === args.product);
      if (!product || product.shelf !== "restaurant") {
        return { ok: false, error: "菜单里没有这道菜" };
      }
      if (this.state.room !== "restaurant") return { ok: false, error: "要先到餐厅" };
      if (this.state.wallet < product.price) return { ok: false, error: "零花钱不够" };
      this.state.wallet -= product.price;
      const now = Date.now() / 1000;
      this.state.activity = {
        kind: "meal",
        object_id: "restaurant",
        object_name: "公园餐厅",
        use: "eat",
        label: `吃${product.name}`,
        started_at: now,
        ends_at: now + (product.meal_seconds || 5),
        stats: Object.fromEntries(
          ["satiety", "hydration", "joy", "energy", "calm", "warmth"]
            .filter((key) => product[key])
            .map((key) => [key, product[key]]),
        ),
        wallet: 0,
        completion: `在餐厅吃了${product.name}`,
        progress: 0,
      };
      this.persist();
    } else if (action === "eat") {
      const item = this.state.bag.find((entry) => entry.id === args.product);
      const product = this.world.products.find((entry) => entry.id === args.product);
      if (!item || !product) return { ok: false, error: "背包里没有这个" };
      for (const stat of this.state.stats) {
        stat.value = clamp(stat.value + (product[stat.id] || 0), 0, 100);
      }
      if (!product.keep) item.count -= 1;
      this.state.bag = this.state.bag.filter((entry) => entry.count > 0);
      this.state.log.unshift({ text: `吃了${product.name}`, at: "刚刚" });
      this.persist();
    }
    return { ok: true, summary: "已完成", state: this.getState() };
  }
}

let world;
let state;
let demo;
let selectedObject = null;
let selectedObjectId = "";
let toastTimer = 0;
let pollTimer = 0;
let previousFrame = performance.now();
const cat = { x: 480, y: 390, targetX: 480, targetY: 390, busy: false };
let hitAreas = [];

const THEMES = {
  home: {
    sky: "#14253b",
    wall: "#ead9bd",
    wallLight: "#f4e9d4",
    floor: "#a66e4c",
    floorAlt: "#93603f",
    curtain: "#d67f8d",
  },
  park: {
    sky: "#8fc9d8",
    wall: "#89b879",
    wallLight: "#b5d58e",
    floor: "#75a25d",
    floorAlt: "#648f50",
    curtain: "#f0a9b8",
  },
  shop: {
    sky: "#263755",
    wall: "#f3dfbd",
    wallLight: "#fff0d7",
    floor: "#7f9f8c",
    floorAlt: "#6e8e7c",
    curtain: "#7db3c9",
  },
  onsen: {
    sky: "#2a3d45",
    wall: "#b38d70",
    wallLight: "#d2b18c",
    floor: "#6f8d8c",
    floorAlt: "#617f80",
    curtain: "#789b9e",
  },
  arcade: {
    sky: "#111a33",
    wall: "#293452",
    wallLight: "#3b4667",
    floor: "#1d2742",
    floorAlt: "#283554",
    curtain: "#7e62bd",
  },
  restaurant: {
    sky: "#3b3040",
    wall: "#e7c49b",
    wallLight: "#f4dec0",
    floor: "#8d6d58",
    floorAlt: "#765746",
    curtain: "#b56d66",
  },
};

function currentRoom() {
  return world.rooms.find((entry) => entry.id === state.room) || world.rooms[0];
}

function showToast(message, danger = false) {
  const node = $("#toast");
  node.textContent = message;
  node.className = `toast show${danger ? " danger" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.className = "toast";
  }, 2600);
}

function renderNavigation() {
  const nav = $("#room-nav");
  nav.innerHTML = "";
  for (const room of world.rooms) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `room-tab${room.id === state.room ? " active" : ""}`;
    button.textContent = room.name;
    button.addEventListener("click", async () => {
      if (room.id !== state.room) await act({ action: "move", room: room.id });
    });
    nav.append(button);
  }
}

function renderStats() {
  const list = $("#stats-list");
  list.innerHTML = "";
  for (const stat of state.stats) {
    const row = document.createElement("div");
    row.className = `stat-row stat-${stat.id}`;
    row.innerHTML = `
      <span class="stat-label">${stat.label}</span>
      <span class="stat-track"><span class="stat-fill" style="width:${stat.value}%"></span></span>
      <strong>${stat.value}</strong>
    `;
    list.append(row);
  }
}

function renderBag() {
  const list = $("#bag-list");
  $("#bag-count").textContent = `${state.bag.length} / ${state.bag_slots}`;
  if (!state.bag.length) {
    list.className = "item-list empty-state";
    list.textContent = "背包空空的";
    return;
  }
  list.className = "item-list";
  list.innerHTML = "";
  for (const item of state.bag) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bag-item";
    button.innerHTML = `<span>${item.name}</span><span>×${item.count}</span>`;
    button.addEventListener("click", async () => {
      const result = await act({ action: "eat", product: item.id });
      if (result?.ok) showToast(`使用：${item.name}`);
    });
    list.append(button);
  }
}

function renderLog() {
  const log = $("#activity-log");
  log.innerHTML = "";
  for (const entry of state.log.slice(0, 8)) {
    const row = document.createElement("div");
    row.className = "log-row";
    row.innerHTML = `<span>${entry.text}</span><time>${entry.at}</time>`;
    log.append(row);
  }
  if (!state.log.length) log.innerHTML = '<div class="empty-state">还没有发生什么</div>';
}

function renderActivity() {
  const chip = $("#activity-chip");
  if (!state.activity) {
    chip.textContent = "正在发呆";
    chip.classList.remove("running");
    return;
  }
  chip.classList.add("running");
  chip.innerHTML = `<span>${state.activity.label}</span><span class="progress"><i style="width:${Math.round(
    state.activity.progress * 100,
  )}%"></i></span>`;
}

function updateCatTarget() {
  if (!state) return;
  const object = currentRoom().objects.find((entry) => entry.id === state.activity?.object_id);
  cat.busy = Boolean(state.activity);
  cat.targetX = object?.x || 480;
  cat.targetY = object ? object.y + 58 : 390;
}

function renderState() {
  $("#room-title").textContent = currentRoom().name;
  $("#room-description").textContent = currentRoom().subtitle;
  $("#world-clock").textContent = `${state.weather?.icon || "☀"} ${state.weather?.name || "晴天"} · ${state.day_phase || "白天"} ${state.clock || ""}`;
  $("#wallet-label").textContent = `¥ ${state.wallet}`;
  $("#mood-line").textContent = state.mood_line;
  renderNavigation();
  renderStats();
  renderBag();
  renderLog();
  renderActivity();
  updateCatTarget();
  if (selectedObject && !currentRoom().objects.some((entry) => entry.id === selectedObject?.id)) {
    closeObjectActions();
  }
}

function actionButton(label, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-button";
  button.textContent = label;
  button.addEventListener("click", () => void handler());
  return button;
}

function closeObjectActions() {
  selectedObject = null;
  selectedObjectId = "";
  const box = $("#object-actions");
  box.hidden = true;
  box.innerHTML = "";
}

function showObjectActions(object) {
  selectedObject = object;
  selectedObjectId = object.id;
  cat.targetX = object.x;
  cat.targetY = object.y + 58;
  const box = $("#object-actions");
  box.hidden = false;
  box.innerHTML = "";
  const title = document.createElement("div");
  title.className = "object-title";
  title.innerHTML = `<strong>${object.icon} ${object.name}</strong><span>${currentRoom().name}</span>`;
  box.append(title);
  if (object.portal) {
    box.append(actionButton("走过去", () => act({ action: "move", room: object.portal })));
  }
  if (object.shop) {
    box.append(actionButton("打开商品", () => openShop(object.shop)));
  }
  if (object.menu) {
    box.append(actionButton("看看菜单", () => openShop(object.menu)));
  }
  for (const use of object.uses || []) {
    if (object.menu && use.id === "look") continue;
    box.append(actionButton(use.label, async () => {
      const result = await act({ action: "use", object: object.id, use: use.id });
      if (result?.ok) showToast(result.summary || use.label);
    }));
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close-actions";
  close.textContent = "×";
  close.addEventListener("click", closeObjectActions);
  box.append(close);
}

function openShop(shelf) {
  document.querySelector(".shop-drawer")?.remove();
  const isRestaurant = shelf === "restaurant";
  const drawer = document.createElement("section");
  drawer.className = "shop-drawer";
  drawer.innerHTML = `
    <div class="shop-head">
      <div><span class="eyebrow">${isRestaurant ? "RESTAURANT MENU" : "SMALL SHOP"}</span><h2>${isRestaurant ? "今天想吃什么" : "今天买点什么"}</h2></div>
      <button type="button" class="close-shop">×</button>
    </div>
    <div class="shop-products"></div>
  `;
  const productList = drawer.querySelector(".shop-products");
  for (const product of world.products.filter((entry) => entry.shelf === shelf)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "product-card";
    const kind = isRestaurant
      ? "餐厅现做"
      : product.kind === "drink"
        ? "饮料"
        : product.kind === "eat"
          ? "食物"
          : "用品";
    button.innerHTML = `<span class="product-name">${product.name}</span><span class="product-meta">${kind}</span><strong>¥${product.price}</strong>`;
    button.addEventListener("click", async () => {
      const result = await act({ action: isRestaurant ? "order" : "buy", product: product.id });
      if (result?.ok) showToast(isRestaurant ? `点好了${product.name}` : `买到了${product.name}`);
    });
    productList.append(button);
  }
  drawer.querySelector(".close-shop").addEventListener("click", () => drawer.remove());
  document.body.append(drawer);
}

async function refresh() {
  try {
    state = await getCabinState();
    $("#connection-pill").textContent = isStandalonePreview() ? "浏览器预览" : "小屋在线";
    renderState();
  } catch (error) {
    $("#connection-pill").textContent = "后端未连接";
    console.error(error);
  }
}

async function act(payload) {
  try {
    const result = await cabinAction(payload);
    if (!result.ok) {
      showToast(result.error || "现在不能这样做", true);
      return result;
    }
    if (result.state) {
      state = result.state;
      renderState();
    } else {
      await refresh();
    }
    return result;
  } catch (error) {
    showToast(error instanceof Error ? error.message : "操作失败", true);
    return null;
  }
}

function isStandalonePreview() {
  return location.hostname === "127.0.0.1" || location.hostname === "localhost";
}

async function getCabinState() {
  try {
    return await callHostEntry("get_cabin_state", {});
  } catch (error) {
    if (!demo) throw error;
    return demo.getState();
  }
}

async function cabinAction(args) {
  try {
    return await callHostEntry("cabin_action", args);
  } catch (error) {
    if (!demo) throw error;
    return demo.act(args);
  }
}

function drawRoom(ctx, room) {
  const theme = THEMES[room.theme];
  ctx.fillStyle = theme.sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (room.theme === "park") {
    ctx.fillStyle = "#6ba8bd";
    ctx.fillRect(0, 0, WIDTH, 130);
    ctx.fillStyle = "rgba(233,242,207,.75)";
    for (const [x, y, r] of [[120, 72, 34], [157, 64, 27], [76, 71, 22]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let index = 0; index < 12; index += 1) {
      ctx.fillStyle = index % 2 ? "#4d8554" : "#3e7448";
      ctx.beginPath();
      ctx.arc(35 + index * 90, 145, 38, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = theme.wall;
    ctx.fillRect(0, 0, WIDTH, 320);
    ctx.fillStyle = theme.wallLight;
    ctx.fillRect(0, 0, WIDTH, 38);
    ctx.strokeStyle = "rgba(255,255,255,.12)";
    ctx.lineWidth = 2;
    for (let y = 62; y < 300; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    ctx.fillStyle = theme.curtain;
    roundRect(ctx, 56, 58, 152, 174, 12);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.fillRect(68, 70, 128, 150);
    ctx.strokeStyle = theme.wall;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(132, 70);
    ctx.lineTo(132, 220);
    ctx.moveTo(68, 145);
    ctx.lineTo(196, 145);
    ctx.stroke();
    if (room.theme === "shop") {
      ctx.fillStyle = "#263755";
      roundRect(ctx, 635, 58, 220, 168, 10);
      ctx.fill();
      ctx.fillStyle = "#f4d27a";
      ctx.beginPath();
      ctx.arc(745, 138, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#263755";
      ctx.beginPath();
      ctx.arc(780, 120, 62, 0, Math.PI * 2);
      ctx.fill();
    }
    if (room.theme === "onsen") {
      ctx.fillStyle = "rgba(238,247,242,.24)";
      for (const [x, y, r] of [[260, 110, 40], [315, 86, 30], [590, 120, 45], [650, 90, 28]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,.24)";
      ctx.lineWidth = 2;
      for (let y = 250; y < 300; y += 14) {
        ctx.beginPath();
        ctx.moveTo(205, y);
        ctx.bezierCurveTo(300, y - 8, 410, y + 8, 525, y);
        ctx.stroke();
      }
    }
    if (room.theme === "arcade") {
      ctx.fillStyle = "rgba(240,183,93,.16)";
      for (const [x, y, r] of [[110, 85, 4], [250, 125, 3], [510, 92, 5], [720, 145, 3], [825, 78, 4]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(126,98,189,.65)";
      ctx.lineWidth = 5;
      ctx.strokeRect(230, 60, 480, 178);
    }
    if (room.theme === "restaurant") {
      ctx.fillStyle = "#2e3f48";
      roundRect(ctx, 610, 62, 230, 100, 8);
      ctx.fill();
      ctx.fillStyle = "#f6e7c8";
      ctx.font = '20px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("今日菜单", 725, 100);
      ctx.font = '13px "Microsoft YaHei", sans-serif';
      ctx.fillText("热汤 · 米饭 · 小食", 725, 132);
    }
  }

  ctx.fillStyle = theme.floor;
  ctx.fillRect(0, 320, WIDTH, 220);
  if (room.theme === "restaurant") {
    for (let x = -40; x < WIDTH + 40; x += 80) {
      for (let y = 320; y < HEIGHT; y += 44) {
        if (((x / 80) + (y / 44)) % 2 === 0) {
          ctx.fillStyle = "rgba(255,246,224,.12)";
          ctx.fillRect(x, y, 40, 22);
        }
      }
    }
  }
  for (let x = -40; x < WIDTH + 40; x += 80) {
    ctx.fillStyle = theme.floorAlt;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x, 320, 40, 220);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(12,23,40,.16)";
  ctx.fillRect(0, 314, WIDTH, 18);
}

function drawObject(ctx, object) {
  const selected = object.id === selectedObjectId;
  ctx.fillStyle = selected ? "#fff3cb" : "#f6ead3";
  ctx.strokeStyle = selected ? "#f0b35a" : "#2c4153";
  ctx.lineWidth = 3;
  roundRect(ctx, object.x - 42, object.y - 48, 84, 84, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = selected ? "#f0b35a" : "#7ba99a";
  roundRect(ctx, object.x - 32, object.y + 25, 64, 6, 3);
  ctx.fill();
  ctx.fillStyle = "#26384b";
  ctx.font = '34px "Segoe UI Emoji", "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(object.icon, object.x, object.y - 18);
  ctx.font = '14px "Microsoft YaHei", sans-serif';
  const labelWidth = Math.max(48, ctx.measureText(object.name).width + 16);
  ctx.fillStyle = "rgba(26,43,61,.8)";
  roundRect(ctx, object.x - labelWidth / 2, object.y + 59, labelWidth, 24, 5);
  ctx.fill();
  ctx.fillStyle = "#f8f2df";
  ctx.fillText(object.name, object.x, object.y + 71);
  hitAreas.push({ object, x: object.x, y: object.y + 14, width: 104, height: 132 });
}

function drawCat(ctx, time) {
  const bob = cat.busy ? Math.sin(time / 180) * 4 : Math.sin(time / 650) * 1.5;
  const x = cat.x;
  const y = cat.y + bob;
  ctx.fillStyle = "rgba(12,23,40,.26)";
  ctx.beginPath();
  ctx.ellipse(x, cat.y + 42, 23, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4efe6";
  roundRect(ctx, x - 20, y - 22, 40, 54, 16);
  ctx.fill();
  ctx.fillStyle = "#d98898";
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 18);
  ctx.lineTo(x - 11, y - 38);
  ctx.lineTo(x - 2, y - 18);
  ctx.moveTo(x + 2, y - 18);
  ctx.lineTo(x + 11, y - 38);
  ctx.lineTo(x + 20, y - 18);
  ctx.fill();
  ctx.fillStyle = "#26384b";
  ctx.beginPath();
  ctx.arc(x - 8, y - 6, 3, 0, Math.PI * 2);
  ctx.arc(x + 8, y - 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7ba99a";
  roundRect(ctx, x - 12, y + 3, 24, 20, 8);
  ctx.fill();
  ctx.fillStyle = "#26384b";
  ctx.font = '11px "Microsoft YaHei", sans-serif';
  ctx.fillText("• ᴗ •", x, y - 7);
  ctx.font = '14px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = "#fff3d3";
  roundRect(ctx, x - 28, y - 58, 56, 24, 5);
  ctx.fill();
  ctx.fillStyle = "#26384b";
  ctx.fillText("猫娘", x, y - 46);
}

function drawFrame(time) {
  const ctx = canvas.getContext("2d");
  const elapsed = Math.min(80, time - previousFrame);
  previousFrame = time;
  const smoothing = clamp(elapsed / 180, 0.04, 0.2);
  cat.x += (cat.targetX - cat.x) * smoothing;
  cat.y += (cat.targetY - cat.y) * smoothing;
  hitAreas = [];
  drawRoom(ctx, currentRoom());
  for (const object of currentRoom().objects) drawObject(ctx, object);
  drawCat(ctx, time);
  requestAnimationFrame(drawFrame);
}

const gameRoot = $("#game-root");
const canvas = document.createElement("canvas");
canvas.width = WIDTH;
canvas.height = HEIGHT;
canvas.setAttribute("aria-label", "猫娘的小屋像素场景");
gameRoot.append(canvas);
canvas.addEventListener("pointerdown", (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
  const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
  const hit = hitAreas.find(
    (area) =>
      x >= area.x - area.width / 2 &&
      x <= area.x + area.width / 2 &&
      y >= area.y - area.height / 2 &&
      y <= area.y + area.height / 2,
  );
  if (hit) showObjectActions(hit.object);
});

async function boot() {
  world = await fetch("./world.json").then((response) => {
    if (!response.ok) throw new Error("world.json 加载失败");
    return response.json();
  });
  demo = new DemoClient(world);
  state = await getCabinState();

  $("#reset-view").addEventListener("click", () => {
    cat.targetX = 480;
    cat.targetY = 390;
    showToast("猫娘回到房间中间");
  });
  $("#toggle-log").addEventListener("click", () => {
    const panel = document.querySelector(".log-panel");
    panel?.classList.toggle("collapsed");
    $("#toggle-log").textContent = panel?.classList.contains("collapsed") ? "展开" : "收起";
  });

  renderState();
  pollTimer = setInterval(refresh, 900);
  window.addEventListener("beforeunload", () => clearInterval(pollTimer));
  requestAnimationFrame(drawFrame);
}

void boot();
