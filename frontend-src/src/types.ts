export interface WorldUse {
  id: string;
  label: string;
  duration: number;
  stats?: Record<string, number>;
}

export interface WorldObject {
  id: string;
  name: string;
  icon: string;
  x: number;
  y: number;
  uses?: WorldUse[];
  portal?: string;
  shop?: string;
}

export interface WorldRoom {
  id: string;
  name: string;
  subtitle: string;
  theme: "home" | "park" | "shop";
  objects: WorldObject[];
}

export interface Product {
  id: string;
  name: string;
  price: number;
  shelf: string;
  kind: string;
  keep?: boolean;
  satiety?: number;
  hydration?: number;
  joy?: number;
  energy?: number;
  calm?: number;
  warmth?: number;
}

export interface WorldData {
  version: number;
  title: string;
  rooms: WorldRoom[];
  products: Product[];
}

export interface StatValue {
  id: string;
  label: string;
  value: number;
}

export interface BagItem {
  id: string;
  name: string;
  count: number;
  kind: string;
}

export interface Activity {
  kind: string;
  object_id: string;
  object_name: string;
  use: string;
  label: string;
  started_at: number;
  ends_at: number;
  stats: Record<string, number>;
  completion: string;
  progress: number;
}

export interface LogItem {
  text: string;
  at: string;
}

export interface CabinState {
  server_time: number;
  room: string;
  room_name: string;
  stats: StatValue[];
  dominant_stat: string;
  wallet: number;
  bag: BagItem[];
  bag_slots: number;
  activity: Activity | null;
  mood_line: string;
  log: LogItem[];
}

export interface ActionResult {
  ok?: boolean;
  error?: string;
  summary?: string;
  state?: CabinState;
}
