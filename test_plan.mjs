import { Room } from "./worker.js";
function check(ok, label) {
  if (!ok) throw new Error(label);
}
for (const size of [2, 5, 20]) {
  let db,
    peers = [];
  const ctx = {
    storage: {
      kv: {
        get: () => structuredClone(db),
        put: (_, value) => {
          db = structuredClone(value);
        },
      },
      setAlarm() {},
    },
    getTags: () => ["0000"],
    getWebSockets: () => peers,
  };
  let room = new Room(ctx);
  function act(s, action, fields = {}) {
    room.webSocketMessage(
      s,
      JSON.stringify({ action, round: db?.round || 0, ...fields }),
    );
  }
  function join(i, resume = false) {
    const socket = {
      serializeAttachment(a) {
        this.meta = a;
      },
      deserializeAttachment() {
        return this.meta;
      },
      send(s) {
        let n = JSON.parse(s);
        if (!n.warning) this.view = n;
      },
      close() {
        this.closed = true;
      },
    };
    peers.push(socket);
    act(socket, "enter", {
      version: 3,
      create: !db,
      name: "人" + i,
      key: String(i + 1).padStart(36, "0"),
      sid: db?.sid,
      resume,
    });
    check(socket.view?.me === i, "join");
    return socket;
  }
  let h = join(0),
    p = join(1);
  const fields = {
    count: 3,
    category: "定番",
    selected: "お題",
    custom: "自由入力",
    random: false,
  };
  const deal = { count: 3, topic: fields.custom, players: size };
  act(p, "plan", fields);
  check(!db.plan, "guest plan");
  act(h, "plan", fields);
  for (let i = 2; i < size; i++) join(i);
  check(
    peers.every(
      (s) =>
        s.view.plan.custom === fields.custom && s.view.names.length === size,
    ),
    "late join",
  );
  const rev = db.rev;
  act(p, "deal", deal);
  act(p, "plan", { ...fields, count: 1 });
  act(h, "deal", { ...deal, topic: "不一致" });
  act(h, "deal", { ...deal, players: size - 1 });
  check(!db.round && db.rev === rev, "unauthorized or stale");
  room = new Room(ctx);
  h = join(0, true);
  p = join(1, true);
  check(
    h.view.plan.selected === fields.selected &&
      p.view.plan.custom === fields.custom,
    "resume",
  );
  act(h, "deal", deal);
  check(
    db.round === 1 &&
      db.topic === fields.custom &&
      db.numbers.length === size * 3 &&
      !db.plan,
    "deal",
  );
  act(h, "plan", fields);
  check(!db.plan, "mid-game");
  check(
    p.view.values.filter(Boolean).length === 3 &&
      !p.view.keys &&
      !p.view.numbers,
    "hidden",
  );
  db.lock = true;
  db.order = db.numbers.map((_, i) => i);
  db.open = db.order.slice();
  act(h, "plan", { ...fields, custom: "次回" });
  check(
    p.view.topic === fields.custom && p.view.plan.custom === "次回",
    "separate round",
  );
  act(h, "deal", { ...deal, topic: "次回" });
  check(db.round === 2 && !db.plan && db.topic === "次回", "next round");
  delete db.plan;
  db.round = 0;
  db.open = [];
  db.order = [];
  db.numbers = [];
  db.lock = false;
  act(h, "deal", deal);
  check(db.round === 1, "legacy v3 host without preview");
  console.log(
    "PASS",
    size,
    "permissions, late join, resume, mismatches, privacy, next round, legacy deal",
  );
}
