import Phaser from "phaser";
import "./styles.css";
import { cabinAction, configureDemo, getCabinState, productsByShelf } from "./api";
import { CabinScene } from "./scene/CabinScene";
import type {
  ActionResult,
  CabinState,
  StatValue,
  WorldData,
  WorldObject,
  WorldRoom,
} from "./types";

const $ = <T extends HTMLElement>(selector: string) => {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
};

let world: WorldData;
let state: CabinState;
let scene: CabinScene;
let pollTimer = 0;
let toastTimer = 0;
let selectedObject: WorldObject | null = null;

function toast(message: string, danger = false) {
  const node = $("#toast");
  node.textContent = message;
  node.className = `toast show${danger ? " danger" : ""}`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    node.className = "toast";
  }, 2600);
}

function room(): WorldRoom {
  return world.rooms.find((entry) => entry.id === state.room) || world.rooms[0];
}

function renderNavigation() {
  const nav = $("#room-nav");
  nav.innerHTML = "";
  for (const entry of world.rooms) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `room-tab${entry.id === state.room ? " active" : ""}`;
    button.textContent = entry.name;
    button.addEventListener("click", async () => {
      if (entry.id === state.room) return;
      await act({ action: "move", room: entry.id });
    });
    nav.append(button);
  }
}

function renderStats(stats: StatValue[]) {
  const list = $("#stats-list");
  list.innerHTML = "";
  for (const stat of stats) {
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
      if (result?.ok) toast(`使用：${item.name}`);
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

function closeObjectActions() {
  selectedObject = null;
  const box = $("#object-actions");
  box.hidden = true;
  box.innerHTML = "";
}

function showObjectActions(object: WorldObject) {
  selectedObject = object;
  scene.selectObject(object.id);
  const box = $("#object-actions");
  box.hidden = false;
  box.innerHTML = "";
  const title = document.createElement("div");
  title.className = "object-title";
  title.innerHTML = `<strong>${object.icon} ${object.name}</strong><span>${room().name}</span>`;
  box.append(title);
  if (object.portal) {
    const button = actionButton("走过去", async () => {
      await act({ action: "move", room: object.portal });
    });
    box.append(button);
  }
  if (object.shop) {
    const button = actionButton("打开商品", () => openShop(object.shop || ""));
    box.append(button);
  }
  for (const use of object.uses || []) {
    box.append(actionButton(use.label, async () => {
      const result = await act({ action: "use", object: object.id, use: use.id });
      if (result?.ok) toast(result.summary || use.label);
    }));
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close-actions";
  close.textContent = "×";
  close.addEventListener("click", closeObjectActions);
  box.append(close);
}

function actionButton(label: string, handler: () => void | Promise<void>) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-button";
  button.textContent = label;
  button.addEventListener("click", () => void handler());
  return button;
}

function openShop(shelf: string) {
  const existing = document.querySelector(".shop-drawer");
  existing?.remove();
  const products = productsByShelf(world, shelf);
  const drawer = document.createElement("section");
  drawer.className = "shop-drawer";
  drawer.innerHTML = `
    <div class="shop-head">
      <div><span class="eyebrow">SMALL SHOP</span><h2>今天买点什么</h2></div>
      <button type="button" class="close-shop">×</button>
    </div>
    <div class="shop-products"></div>
  `;
  const productList = drawer.querySelector(".shop-products") as HTMLElement;
  for (const product of products) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "product-card";
    button.innerHTML = `<span class="product-name">${product.name}</span><span class="product-meta">${product.kind === "drink" ? "饮料" : product.kind === "eat" ? "食物" : "用品"}</span><strong>¥${product.price}</strong>`;
    button.addEventListener("click", async () => {
      const result = await act({ action: "buy", product: product.id });
      if (result?.ok) toast(`买到了${product.name}`);
    });
    productList.append(button);
  }
  drawer.querySelector(".close-shop")?.addEventListener("click", () => drawer.remove());
  document.body.append(drawer);
}

function renderState() {
  $("#room-title").textContent = room().name;
  $("#room-description").textContent = room().subtitle;
  $("#wallet-label").textContent = `¥ ${state.wallet}`;
  $("#mood-line").textContent = state.mood_line;
  renderNavigation();
  renderStats(state.stats);
  renderBag();
  renderLog();
  renderActivity();
  scene.renderState(state);
  if (selectedObject && !room().objects.some((entry) => entry.id === selectedObject?.id)) {
    closeObjectActions();
  }
}

async function refresh() {
  try {
    const next = await getCabinState();
    state = next;
    $("#connection-pill").textContent = import.meta.env.DEV ? "浏览器预览" : "小屋在线";
    renderState();
  } catch (error) {
    $("#connection-pill").textContent = "后端未连接";
    console.error(error);
  }
}

async function act(payload: Record<string, unknown>): Promise<ActionResult | null> {
  try {
    const result = await cabinAction(payload);
    if (!result.ok) {
      toast(result.error || "现在不能这样做", true);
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
    toast(error instanceof Error ? error.message : "操作失败", true);
    return null;
  }
}

async function boot() {
  world = await fetch("./world.json").then((response) => {
    if (!response.ok) throw new Error("world.json 加载失败");
    return response.json();
  });
  configureDemo(world);
  state = await getCabinState();

  scene = new CabinScene(world, showObjectActions);
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game-root",
    width: 960,
    height: 540,
    backgroundColor: "#14253b",
    render: { pixelArt: true, antialias: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene,
  });

  $("#reset-view").addEventListener("click", () => {
    scene.renderState(state);
    toast("猫娘回到房间中间");
  });
  $("#toggle-log").addEventListener("click", () => {
    const panel = document.querySelector(".log-panel");
    panel?.classList.toggle("collapsed");
    $("#toggle-log").textContent = panel?.classList.contains("collapsed") ? "展开" : "收起";
  });

  renderState();
  pollTimer = window.setInterval(refresh, 900);
  window.addEventListener("beforeunload", () => window.clearInterval(pollTimer));
}

void boot();
