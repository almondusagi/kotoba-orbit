// In-memory Room fixtures. Never connect to an external server.
import { Room } from "./worker.js";
import assert from "node:assert/strict";
const sockets = [];
const code = "0123456789";
const key = crypto.randomUUID();
let data = {
  names: ["旧ホスト", "旧ゲスト"],
  keys: [key, crypto.randomUUID()],
  numbers: [88, 4],
  order: [0],
  round: 1,
  open: [],
  topic: "旧題",
  rev: 8,
};
const ctx = {
  storage: {
    kv: {
      get: () => structuredClone(data),
      put: (k, v) => (data = structuredClone(v)),
    },
    deleteAll: () => {
      data = null;
    },
  },
  getWebSockets: () => sockets,
  getTags: () => [code],
};
let room = new Room(ctx);
function socket() {
  let s = {
    send(t) {
      this.view = JSON.parse(t);
    },
    serializeAttachment(v) {
      this.meta = v;
    },
    deserializeAttachment() {
      return this.meta;
    },
    close(code, reason) {
      this.closed = code;
      this.reason = reason;
    },
  };
  sockets.push(s);
  return s;
}
function enter(key, version = 3) {
  let s = socket();
  room.webSocketMessage(
    s,
    JSON.stringify({ action: "enter", version, key, resume: true }),
  );
  return s;
}
let old = enter(key, 2);
assert.equal(old.closed, 4000);
let h = enter(key);
assert.deepEqual(h.view.values, [88, null]);
assert.deepEqual(h.view.order, [0]);
assert(!h.view.keys && !h.view.numbers);
assert.equal(enter(crypto.randomUUID()).closed, 4000);
let p = enter(data.keys[1]);
const send = (s, m) =>
  room.webSocketMessage(s, JSON.stringify({ round: 1, ...m }));
send(p, { action: "place", a: 1, word: "例え" });
assert.equal(h.view.words[1], "例え");
send(h, { action: "edit", a: 1, word: "別の人", previous: "例え" });
assert.equal(data.words[1], "例え");
const rev = data.rev;
send(p, { action: "move", a: 1, b: 0, rev });
send(h, { action: "lock", rev });
assert(!data.lock && h.view.warning);
assert.deepEqual(data.order, [1, 0]);
room = new Room(ctx);
assert.deepEqual(enter(key).view.order, [1, 0]);
data.expires = Date.now() - 1;
assert.equal(enter(key).closed, 4000);
await room.alarm();
assert.equal(data, null);
console.log(
  "PASS legacy, resume token, edit ownership, stale lock, persistence, expiry",
);
