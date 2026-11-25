const PLUGIN_ID = "neko_cabinworld";
const RUNS_URL = "/runs";
const POLL_MS = 220;
const TIMEOUT_MS = 12000;

const sleep = (milliseconds) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

async function unwrapRunResponse(response) {
  const data = await response.json();
  const runId = data.run_id;
  if (!runId) throw new Error("宿主没有返回 run_id");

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
      if (pluginResponse && pluginResponse.success === false) {
        throw new Error(
          pluginResponse.error || pluginResponse.message || "插件操作失败",
        );
      }

      let value = pluginResponse?.success ? pluginResponse.data : pluginResponse;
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

    if (["failed", "canceled", "timeout"].includes(record.status)) {
      throw new Error(record.error?.message || record.status);
    }
    await sleep(POLL_MS);
  }
  throw new Error("宿主响应超时");
}

export class HostBridge {
  constructor() {
    this.available = false;
    this.lastError = null;
    this.stateRequest = null;
  }

  async callEntry(entryId, args = {}) {
    const response = await fetch(RUNS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plugin_id: PLUGIN_ID,
        entry_id: entryId,
        args,
      }),
    });
    if (!response.ok) throw new Error(`宿主入口不可用 (${response.status})`);
    return unwrapRunResponse(response);
  }

  async getState() {
    if (this.stateRequest) return this.stateRequest;
    this.stateRequest = this.callEntry("get_cabin_state")
      .then((state) => {
        this.available = true;
        this.lastError = null;
        return state;
      })
      .catch((error) => {
        this.available = false;
        this.lastError = error;
        throw error;
      })
      .finally(() => {
        this.stateRequest = null;
      });
    return this.stateRequest;
  }

  async act(action, payload = {}) {
    if (!this.available) throw new Error("当前处于浏览器预览，宿主动作不可用");
    return this.callEntry("cabin_action", { action, ...payload });
  }
}

