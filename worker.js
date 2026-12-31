export default {
  fetch(r, e) {
    const u = new URL(r.url);
    if (
      r.headers.get("Origin") !== u.origin ||
      r.headers.get("Upgrade") !== "websocket" ||
      !/^\/room\/[A-F0-9]{10}$/.test(u.pathname)
    )
      return new Response(null, { status: 403 });
    return e.ROOM.get(e.ROOM.idFromName(u.pathname)).fetch(r);
  },
};
export class Room {
  constructor(ctx) {
    this.ctx = ctx;
    this.db = ctx.storage.kv;
  }
  fetch() {
    let [client, s] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(s);
    return new Response(null, { status: 101, webSocket: client });
  }
  async alarm() {
    for (let s of this.ctx.getWebSockets()) s.close(1000);
    await this.ctx.storage.deleteAll();
  }
  webSocketMessage(s, data) {
    if (typeof data !== "string" || data.length > 1024) return s.close(1008);
    let m = JSON.parse(data),
      g = this.db.get("state"),
      id = s.deserializeAttachment()?.id;
    if (m.action === "enter" && id == null) {
      if (m.version !== 2)
        return s.close(4000, "更新があります。ページを再読み込みしてください");
      let { key, name, create } = m;
      if (typeof key !== "string" || !/^[a-f0-9-]{36}$/.test(key))
        return s.close(1008);
      if (!g) {
        if (!create) return s.close(4000, "ルームが見つかりません");
        g = {
          names: [],
          keys: [],
          round: 0,
          order: [],
          open: [],
          numbers: [],
          rev: 0,
        };
        this.ctx.storage.setAlarm(Date.now() + 86400000);
      }
      id = g.keys.indexOf(key);
      if (id < 0) {
        if (create && g.names.length)
          return s.close(4000, "コードが使用中です");
        if (g.round)
          return s.close(4000, "開始済みです。新しい部屋で参加してください");
        if (g.names.length >= 5) return s.close(4000, "満員です");
        if (
          typeof name !== "string" ||
          !name.trim() ||
          name.length > 8 ||
          g.names.includes(name.trim())
        )
          return s.close(4000, "別の名前を入力してください");
        id = g.names.push(name.trim()) - 1;
        g.keys.push(key);
      }
      s.serializeAttachment({ id, version: 2 });
    } else {
      if (!g || id == null) return;
      if (s.deserializeAttachment().version !== 2)
        return s.close(4000, "ページを再読み込みしてください");
      let { order, open, numbers } = g,
        { action, a, b } = m;
      if (m.round !== g.round) return;
      if (
        action === "deal" &&
        !id &&
        g.names.length >= 2 &&
        m.players === g.names.length &&
        [1, 2, 3].includes(m.count) &&
        (!g.round || open.length === numbers.length) &&
        typeof m.topic === "string" &&
        m.topic.trim() &&
        m.topic.length <= 80
      ) {
        let deck = Array.from({ length: 100 }, (_, i) => i + 1);
        g.numbers = Array.from(
          { length: g.names.length * m.count },
          () =>
            deck.splice(
              Math.floor(
                (crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) *
                  deck.length,
              ),
              1,
            )[0],
        );
        g.round++;
        g.order = [];
        g.open = [];
        g.failed = g.lock = false;
        g.topic = m.topic.trim();
      } else if (!g.round) return;
      else if (
        !g.lock &&
        action === "place" &&
        Number.isInteger(a) &&
        a >= 0 &&
        a < numbers.length &&
        a % g.names.length === id &&
        !order.includes(a)
      )
        order.push(a);
      else if (
        !g.lock &&
        action === "move" &&
        order.includes(a) &&
        order.includes(b) &&
        m.rev === g.rev
      ) {
        let dest = order.indexOf(b);
        order.splice(order.indexOf(a), 1);
        order.splice(dest, 0, a);
      } else if (
        !g.lock &&
        action === "lock" &&
        order.length === numbers.length &&
        m.rev === g.rev
      )
        g.lock = true;
      else if (
        !id &&
        g.lock &&
        action === "flip" &&
        order.includes(a) &&
        !open.includes(a)
      ) {
        open.push(a);
        let shown = order.filter((i) => open.includes(i));
        g.failed = shown.some(
          (v, i) => i > 0 && numbers[shown[i - 1]] > numbers[v],
        );
      } else return;
    }
    g.rev++;
    this.db.put("state", g);
    let { keys, numbers, ...view } = g;
    for (let socket of this.ctx.getWebSockets()) {
      let peer = socket.deserializeAttachment();
      if (peer && peer.version !== 2) {
        try {
          socket.close(4000, "ページを再読み込みしてください");
        } catch {}
        continue;
      }
      let me = peer?.id;
      if (me != null)
        try {
          socket.send(
            JSON.stringify({
              ...view,
              me,
              values: numbers.map((n, i) =>
                i % g.names.length === me || g.open.includes(i) ? n : null,
              ),
            }),
          );
        } catch {}
    }
  }
}
