import { HostBridge } from "./host-bridge.js";
import { HouseScene } from "./scene/house-scene.js";

const $ = (selector) => {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
};

const hostStatus = $("#host-status");
const clockLabel = $("#clock-label");
const sceneHost = $("#scene-host");
const labelLayer = $("#room-labels");
const roomFocus = $("#room-focus");
const focusIcon = $("#focus-icon");
const focusStatus = $("#focus-status");
const focusName = $("#focus-name");
const focusDescription = $("#focus-description");
const travelButton = $("#travel-button");
const overviewButton = $("#overview-button");
const focusOverviewButton = $("#focus-overview-button");
const roomList = $("#room-list");
const toast = $("#toast");
const fallback = $("#fallback");

const bridge = new HostBridge();
let layout;
let world;
let state;
let scene;
let focusedRoom = null;
let currentRoom = null;
let pollTimer = null;
let toastTimer = null;

function fallbackState() {
  return {
    clock: new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    day_phase: "白天",
    season: "冬",
    room: "living",
    position: { room: "living", x: 480, y: 300 },
    layout: {},
  };
}

function roomForBackendId(roomId) {
  return layout.rooms.find((room) => room.scene_room_id === roomId) || null;
}

function currentBackendRoom() {
  return String(state?.position?.room || state?.room || "living");
}

function currentSceneRoom() {
  return roomForBackendId(currentBackendRoom()) || layout.rooms.find((room) => room.id === "living");
}

function showToast(text) {
  window.clearTimeout(toastTimer);
  toast.textContent = text;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2500);
}

function setHostStatus(online) {
  hostStatus.classList.toggle("status-pill--online", online);
  hostStatus.classList.toggle("status-pill--preview", !online);
  hostStatus.textContent = online ? "N.E.K.O 已连接" : "浏览器预览";
}

function setClock() {
  if (!state) return;
  const clock = state.clock || new Date().toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  clockLabel.textContent = `${state.season || "现在"} · ${state.day_phase || "白天"} ${clock}`;
}

function applyCurrentLocation() {
  const room = currentSceneRoom();
  currentRoom = room;
  for (const label of document.querySelectorAll(".room-label")) {
    label.classList.toggle("is-current", label.dataset.roomId === room?.id);
  }
  for (const chip of document.querySelectorAll(".room-chip")) {
    chip.classList.toggle("is-current", chip.dataset.roomId === room?.id);
  }
}

function renderRoomFocus(room) {
  focusedRoom = room;
  overviewButton.hidden = !room;
  roomFocus.hidden = !room;
  if (!room) return;

  focusIcon.textContent = room.icon;
  focusStatus.textContent =
    room.status === "active"
      ? room.id === currentRoom?.id
        ? "猫娘现在在这里"
        : "已接入房间"
      : "结构预览 · 尚未接入玩法";
  focusName.textContent = room.name;
  focusDescription.textContent = room.description;

  const navigable =
    room.status === "active" && room.scene_room_id && room.id !== currentRoom?.id;
  travelButton.disabled = !bridge.available || !navigable;
  travelButton.textContent =
    room.id === currentRoom?.id
      ? "她就在这里"
      : room.status === "active"
        ? "让她过去"
        : "尚未接入";
}

function buildRoomList() {
  const fragment = document.createDocumentFragment();
  for (const room of layout.rooms) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "room-chip";
    button.dataset.roomId = room.id;
    button.classList.toggle("is-planned", room.status !== "active");
    button.textContent = `${room.icon} ${room.name}`;
    button.addEventListener("click", () => scene?.selectRoom(room.id));
    fragment.append(button);
  }
  roomList.append(fragment);
  applyCurrentLocation();
}

function returnToOverview() {
  scene?.overview();
}

async function refreshHostState({ announce = false } = {}) {
  try {
    const nextState = await bridge.getState();
    if (nextState) state = nextState;
    setHostStatus(true);
    if (announce) showToast("已同步 N.E.K.O 宿主状态");
  } catch {
    if (!state) state = fallbackState();
    setHostStatus(false);
    if (announce) showToast("浏览器预览模式：宿主不可用");
  }
  scene?.setState(state);
  setClock();
  applyCurrentLocation();
  if (focusedRoom) renderRoomFocus(focusedRoom);
}

async function travelToFocusedRoom() {
  if (!focusedRoom) return;
  if (!bridge.available) {
    showToast("浏览器预览模式不能驱动宿主中的猫娘");
    return;
  }
  if (!focusedRoom.scene_room_id) {
    showToast("这个房间暂时只有结构预览");
    return;
  }
  travelButton.disabled = true;
  travelButton.textContent = "正在前往…";
  try {
    const result = await bridge.act("travel_start", {
      room: focusedRoom.scene_room_id,
    });
    if (result?.ok === false) throw new Error(result.error || "现在不能过去");
    if (result?.state) state = result.state;
    else state = await bridge.getState();
    scene?.setState(state);
    setClock();
    applyCurrentLocation();
    renderRoomFocus(focusedRoom);
    showToast(result?.summary || `猫娘正在前往${focusedRoom.name}`);
  } catch (error) {
    showToast(error instanceof Error ? error.message : "操作失败");
    renderRoomFocus(focusedRoom);
  }
}

function bindUi() {
  overviewButton.addEventListener("click", returnToOverview);
  focusOverviewButton.addEventListener("click", returnToOverview);
  travelButton.addEventListener("click", () => void travelToFocusedRoom());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refreshHostState();
  });
}

async function boot() {
  try {
    const [layoutResponse, worldResponse] = await Promise.all([
      fetch("./data/home-layout.json?v=2"),
      fetch("../world.json?v=iso3d-1"),
    ]);
    if (!layoutResponse.ok) throw new Error("全屋布局加载失败");
    if (!worldResponse.ok) throw new Error("房间数据加载失败");
    layout = await layoutResponse.json();
    world = await worldResponse.json();
    state = fallbackState();

    try {
      await refreshHostState();
    } catch {
      setHostStatus(false);
    }

    scene = new HouseScene({
      container: sceneHost,
      labelsLayer: labelLayer,
      layout,
      world,
      onRoomFocus: renderRoomFocus,
    });
    window.__NEKO_V2__ = { bridge, layout, world, scene, state };
    scene.setState(state);
    buildRoomList();
    bindUi();
    renderRoomFocus(null);
    const requestedRoom = new URLSearchParams(window.location.search).get("room");
    if (requestedRoom && layout.rooms.some((room) => room.id === requestedRoom)) {
      scene.selectRoom(requestedRoom);
    }

    if (bridge.available) {
      pollTimer = window.setInterval(() => {
        if (document.visibilityState === "visible") void refreshHostState();
      }, 2200);
    }
  } catch (error) {
    fallback.hidden = false;
    setHostStatus(false);
    setClock();
    console.error(error);
  }
}

window.addEventListener("pagehide", () => {
  window.clearInterval(pollTimer);
  scene?.dispose();
});

void boot();

