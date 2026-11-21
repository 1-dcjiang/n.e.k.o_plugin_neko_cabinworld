import type { ActionResult, CabinState, Product, WorldData } from "./types";

const PLUGIN_ID = "neko_cabinworld";
const RUNS_URL = "/runs";
const POLL_MS = 240;
const TIMEOUT_MS = 12000;

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

async function unwrapRunResponse(response: Response): Promise<unknown> {
  const data = await response.json();
  const runId = data.run_id;
  if (!runId) throw new Error("no run_id");
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    const statusResponse = await fetch(`${RUNS_URL}/${runId}`);
    if (!statusResponse.ok) {
      await delay(POLL_MS);
      continue;
    }
    const record = await statusResponse.json();
    if (record.status === "succeeded") {
      const exportResponse = await fetch(`${RUNS_URL}/${runId}/export`);
      if (!exportResponse.ok) {
        await delay(POLL_MS);
        continue;
      }
      const exported = await exportResponse.json();
      const items = exported.items || [];
      const item =
        items.find((entry: { label?: string }) => entry.label === "trigger_response") ||
        items.find((entry: { type?: string; json?: unknown }) => entry.type === "json" && entry.json) ||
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
    await delay(POLL_MS);
  }
  throw new Error("timeout");
}

async function callHostEntry(entryId: string, args: Record<string, unknown>) {
  const response = await fetch(RUNS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plugin_id: PLUGIN_ID, entry_id: entryId, args }),
  });
  if (!response.ok) throw new Error(`runs ${response.status}`);
  return unwrapRunResponse(response);
}

class DemoClient {
  private state: CabinState;

  constructor(private readonly world: WorldData) {
    const saved = localStorage.getItem("neko-cabin-demo");
    this.state = saved ? JSON.parse(saved) : this.defaultState();
  }

  private defaultState(): CabinState {
    return {
      server_time: Date.now() / 1000,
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

  private persist() {
    localStorage.setItem("neko-cabin-demo", JSON.stringify(this.state));
  }

  private room() {
    return this.world.rooms.find((room) => room.id === this.state.room) || this.world.rooms[0];
  }

  getState(): CabinState {
    if (this.state.activity && Date.now() / 1000 >= this.state.activity.ends_at) {
      const activity = this.state.activity;
      for (const stat of this.state.stats) {
        stat.value = Math.max(0, Math.min(100, stat.value + (activity.stats[stat.id] || 0)));
      }
      this.state.log.unshift({ text: activity.completion, at: "刚刚" });
      this.state.activity = null;
      this.persist();
    }
    return structuredClone(this.state);
  }

  act(args: Record<string, unknown>): ActionResult {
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
      const now = Date.now() / 1000;
      this.state.activity = {
        kind: "use",
        object_id: object.id,
        object_name: object.name,
        use: use.id,
        label: use.label,
        started_at: now,
        ends_at: now + use.duration,
        stats: use.stats || {},
        completion: `在${object.name}${use.label}`,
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
    } else if (action === "eat") {
      const item = this.state.bag.find((entry) => entry.id === args.product);
      const product = this.world.products.find((entry) => entry.id === args.product);
      if (!item || !product) return { ok: false, error: "背包里没有这个" };
      for (const stat of this.state.stats) {
        stat.value = Math.max(0, Math.min(100, stat.value + ((product as unknown as Record<string, number>)[stat.id] || 0)));
      }
      if (!product.keep) item.count -= 1;
      this.state.bag = this.state.bag.filter((entry) => entry.count > 0);
      this.state.log.unshift({ text: `吃了${product.name}`, at: "刚刚" });
      this.persist();
    }
    return { ok: true, summary: "已完成", state: this.getState() };
  }
}

let demo: DemoClient | null = null;

export function configureDemo(world: WorldData) {
  demo = new DemoClient(world);
}

export async function getCabinState(): Promise<CabinState> {
  try {
    return (await callHostEntry("get_cabin_state", {})) as CabinState;
  } catch (error) {
    if (!import.meta.env.DEV || !demo) throw error;
    return demo.getState();
  }
}

export async function cabinAction(args: Record<string, unknown>): Promise<ActionResult> {
  try {
    return (await callHostEntry("cabin_action", args)) as ActionResult;
  } catch (error) {
    if (!import.meta.env.DEV || !demo) throw error;
    return demo.act(args);
  }
}

export function productsByShelf(world: WorldData, shelf: string): Product[] {
  return world.products.filter((product) => product.shelf === shelf);
}
