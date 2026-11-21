import Phaser from "phaser";
import type { CabinState, WorldData, WorldObject, WorldRoom } from "../types";

type ObjectSelectHandler = (object: WorldObject) => void;

const THEMES = {
  home: {
    sky: 0x14253b,
    wall: 0xead9bd,
    wallLight: 0xf4e9d4,
    floor: 0xa66e4c,
    floorAlt: 0x93603f,
    accent: 0x88c9b4,
    curtain: 0xd67f8d,
  },
  park: {
    sky: 0x8fc9d8,
    wall: 0x89b879,
    wallLight: 0xb5d58e,
    floor: 0x75a25d,
    floorAlt: 0x648f50,
    accent: 0xf1c86b,
    curtain: 0xf0a9b8,
  },
  shop: {
    sky: 0x263755,
    wall: 0xf3dfbd,
    wallLight: 0xfff0d7,
    floor: 0x7f9f8c,
    floorAlt: 0x6e8e7c,
    accent: 0xe49b5d,
    curtain: 0x7db3c9,
  },
} as const;

export class CabinScene extends Phaser.Scene {
  private world: WorldData;
  private readonly onObjectSelect: ObjectSelectHandler;
  private roomLayer: Phaser.GameObjects.Container | null = null;
  private cat: Phaser.GameObjects.Container | null = null;
  private selectedRoom = "home";
  private focusedObjectId = "";

  constructor(world: WorldData, onObjectSelect: ObjectSelectHandler) {
    super("cabin");
    this.world = world;
    this.onObjectSelect = onObjectSelect;
  }

  create() {
    this.cameras.main.setBackgroundColor("#14253b");
    this.buildRoom("home");
  }

  renderState(state: CabinState) {
    const roomChanged = state.room !== this.selectedRoom;
    this.focusedObjectId = state.activity?.object_id || "";
    if (roomChanged) {
      this.buildRoom(state.room);
    }
    if (this.cat) {
      const target =
        this.currentRoom()?.objects.find((object) => object.id === this.focusedObjectId) || null;
      if (target) {
        this.walkCatTo(target.x, target.y + 58, Boolean(state.activity));
      } else {
        this.walkCatTo(480, 390, false);
      }
    }
  }

  selectObject(objectId: string) {
    const object = this.currentRoom()?.objects.find((entry) => entry.id === objectId);
    if (object) this.walkCatTo(object.x, object.y + 58, Boolean(object.uses?.length));
  }

  private currentRoom(): WorldRoom | undefined {
    return this.world.rooms.find((room) => room.id === this.selectedRoom);
  }

  private buildRoom(roomId: string) {
    this.selectedRoom = roomId;
    this.roomLayer?.destroy(true);
    this.cat?.destroy(true);
    const room = this.currentRoom() || this.world.rooms[0];
    const theme = THEMES[room.theme];
    const layer = this.add.container(0, 0);
    this.roomLayer = layer;

    this.drawRoom(layer, theme, room.theme);
    for (const object of room.objects) {
      this.drawObject(layer, object);
    }
    this.drawCat(layer);
  }

  private drawRoom(
    layer: Phaser.GameObjects.Container,
    theme: (typeof THEMES)[keyof typeof THEMES],
    roomTheme: WorldRoom["theme"],
  ) {
    const g = this.add.graphics();
    g.fillStyle(theme.sky, 1).fillRect(0, 0, 960, 540);
    if (roomTheme === "park") {
      g.fillStyle(0x6ba8bd, 1).fillRect(0, 0, 960, 130);
      g.fillStyle(0xe9f2cf, 0.75).fillCircle(120, 72, 34);
      g.fillStyle(0xf8f5e9, 0.8).fillCircle(157, 64, 27);
      g.fillStyle(0xf8f5e9, 0.8).fillCircle(76, 71, 22);
      for (let i = 0; i < 12; i += 1) {
        g.fillStyle(i % 2 ? 0x4d8554 : 0x3e7448, 1).fillCircle(35 + i * 90, 145, 38);
      }
    } else {
      g.fillStyle(theme.wall, 1).fillRect(0, 0, 960, 320);
      g.fillStyle(theme.wallLight, 1).fillRect(0, 0, 960, 38);
      for (let y = 62; y < 300; y += 42) {
        g.lineStyle(2, 0xffffff, 0.12).lineBetween(0, y, 960, y);
      }
      g.fillStyle(theme.curtain, 0.9).fillRoundedRect(56, 58, 152, 174, 12);
      g.fillStyle(0xffffff, 0.75).fillRect(68, 70, 128, 150);
      g.lineStyle(5, theme.wall, 1).lineBetween(132, 70, 132, 220).lineBetween(68, 145, 196, 145);
      if (roomTheme === "shop") {
        g.fillStyle(0x263755, 1).fillRoundedRect(635, 58, 220, 168, 10);
        g.fillStyle(0xf4d27a, 1).fillCircle(745, 138, 62);
        g.fillStyle(0x263755, 1).fillCircle(780, 120, 62);
      }
    }
    g.fillStyle(theme.floor, 1).fillRect(0, 320, 960, 220);
    for (let x = -40; x < 1000; x += 80) {
      g.fillStyle(theme.floorAlt, 0.5).fillRect(x, 320, 40, 220);
    }
    g.fillStyle(0x0c1728, 0.16).fillRect(0, 314, 960, 18);
    layer.add(g);
  }

  private drawObject(layer: Phaser.GameObjects.Container, object: WorldObject) {
    const selected = object.id === this.focusedObjectId;
    const panel = this.add.graphics();
    panel.fillStyle(selected ? 0xfff3cb : 0xf6ead3, 0.96);
    panel.fillRoundedRect(-42, -48, 84, 84, 16);
    panel.lineStyle(3, selected ? 0xf0b35a : 0x2c4153, 0.9);
    panel.strokeRoundedRect(-42, -48, 84, 84, 16);
    panel.fillStyle(selected ? 0xf0b35a : 0x7ba99a, 1);
    panel.fillRoundedRect(-32, 25, 64, 6, 3);

    const icon = this.add.text(0, -18, object.icon, {
      fontFamily: '"Segoe UI Emoji", "Microsoft YaHei", sans-serif',
      fontSize: "34px",
      color: "#26384b",
    }).setOrigin(0.5);
    const label = this.add.text(0, 66, object.name, {
      fontFamily: '"Microsoft YaHei", sans-serif',
      fontSize: "14px",
      color: "#f8f2df",
      backgroundColor: "#1a2b3dcc",
      padding: { x: 8, y: 4 },
    }).setOrigin(0.5);

    const zone = this.add.zone(0, 14, 104, 132).setInteractive({ useHandCursor: true });
    zone.on("pointerdown", () => this.onObjectSelect(object));
    zone.on("pointerover", () => this.input.setDefaultCursor("pointer"));
    zone.on("pointerout", () => this.input.setDefaultCursor("default"));
    const item = this.add.container(object.x, object.y, [panel, icon, label, zone]);
    layer.add(item);
  }

  private drawCat(layer: Phaser.GameObjects.Container) {
    const shadow = this.add.ellipse(0, 42, 46, 16, 0x0c1728, 0.26);
    const body = this.add.graphics();
    body.fillStyle(0xf4efe6, 1).fillRoundedRect(-20, -22, 40, 54, 16);
    body.fillStyle(0xd98898, 1).fillTriangle(-20, -18, -11, -38, -2, -18);
    body.fillTriangle(2, -18, 11, -38, 20, -18);
    body.fillStyle(0xe8b3ba, 1).fillTriangle(-14, -20, -10, -31, -5, -20);
    body.fillTriangle(5, -20, 10, -31, 14, -20);
    body.fillStyle(0x26384b, 1).fillCircle(-8, -6, 3).fillCircle(8, -6, 3);
    body.fillStyle(0x7ba99a, 1).fillRoundedRect(-12, 3, 24, 20, 8);
    const face = this.add.text(0, -7, "• ᴗ •", {
      fontFamily: '"Microsoft YaHei", sans-serif',
      fontSize: "11px",
      color: "#26384b",
    }).setOrigin(0.5);
    const name = this.add.text(0, -54, "猫娘", {
      fontFamily: '"Microsoft YaHei", sans-serif',
      fontSize: "14px",
      color: "#26384b",
      backgroundColor: "#fff3d3",
      padding: { x: 8, y: 3 },
    }).setOrigin(0.5);
    this.cat = this.add.container(480, 390, [shadow, body, face, name]);
    layer.add(this.cat);
  }

  private walkCatTo(x: number, y: number, busy: boolean) {
    if (!this.cat) return;
    this.tweens.killTweensOf(this.cat);
    this.tweens.add({
      targets: this.cat,
      x,
      y,
      duration: Phaser.Math.Clamp(Phaser.Math.Distance.Between(this.cat.x, this.cat.y, x, y) * 2.2, 320, 950),
      ease: "Sine.easeInOut",
      onComplete: () => {
        if (!busy || !this.cat) return;
        this.tweens.add({
          targets: this.cat,
          y: y - 4,
          yoyo: true,
          repeat: -1,
          duration: 620,
          ease: "Sine.easeInOut",
        });
      },
    });
  }
}
