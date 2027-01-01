export default {
  fetch(r, e) {
    const u = new URL(r.url);
    if (
      r.headers.get("Origin") !== u.origin ||
      r.headers.get("Upgrade") !== "websocket" ||
      !/^\/room\/(?:[A-F0-9]{10}|\d{4})$/.test(u.pathname)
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
  fetch(r) {
    let [client, s] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(s, [new URL(r.url).pathname.slice(6)]);
    return new Response(null, { status: 101, webSocket: client });
  }
  async alarm() {
    for (let s of this.ctx.getWebSockets())
      s.close(4000, "ルームの24時間の期限が切れました");
    await this.ctx.storage.deleteAll();
  }
  webSocketMessage(s, data) {
    if (typeof data !== "string" || data.length > 1024) return s.close(1008);
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return s.close(1008);
    }
    if (!m || typeof m !== "object") return s.close(1008);
    if (m.action === "ping" && s.deserializeAttachment()?.version === 3)
      return s.send('{"pong":true}');
    let g = this.db.get("state"),
      id = s.deserializeAttachment()?.id;
    const code = this.ctx.getTags(s)[0];
    if (g) {
      g.sid ??= crypto.randomUUID();
      g.words ??= {};
      if (g.expires && Date.now() >= g.expires)
        return s.close(4000, "ルームの期限が切れました");
    }
    if (m.action === "probe" && id == null) {
      if (!g) return s.close(4000, "部屋がないか、期限が切れています");
      this.db.put("state", g);
      return s.send(JSON.stringify({ probe: g.sid }));
    }
    if (m.action === "enter" && id == null) {
      if (m.version !== 3)
        return s.close(4000, "更新があります。ページを再読み込みしてください");
      let { key, name, create } = m;
      if (typeof key !== "string" || !/^[a-f0-9-]{36}$/.test(key))
        return s.close(1008);
      if (create && code.length !== 4)
        return s.close(4000, "4桁の部屋を作ってください");
      if (create && g && g.keys[0] !== key) return s.close(4001, "使用中");
      if (!create && g && m.sid !== g.sid && !(code.length === 10 && !m.sid))
        return s.close(4000, "古い招待です。最新のリンクを受け取ってください");
      if (!g) {
        if (!create || m.resume)
          return s.close(4000, "部屋がないか、期限が切れています");
        g = {
          sid: crypto.randomUUID(),
          expires: Date.now() + 86400000,
          words: {},
          names: [],
          keys: [],
          round: 0,
          order: [],
          open: [],
          numbers: [],
          rev: 0,
        };
      }
      id = g.keys.indexOf(key);
      if (id < 0) {
        if (m.resume)
          return s.close(
            4000,
            "復帰情報が無効です。元のブラウザで開いてください",
          );
        if (create && g.names.length)
          return s.close(4000, "コードが使用中です");
        if (g.round)
          return s.close(4000, "開始済みです。新しい部屋で参加してください");
        if (g.names.length >= 20) return s.close(4000, "満員です");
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
      if (!g.rev) this.ctx.storage.setAlarm(g.expires);
      for (const old of this.ctx.getWebSockets()) {
        if (old !== s && old.deserializeAttachment()?.id === id) {
          old.serializeAttachment({ retired: true });
          try {
            old.close(4002, "別の画面で復帰しました");
          } catch {}
        }
      }
      s.serializeAttachment({ id, version: 3, sid: g.sid });
    } else {
      if (!g || id == null) return;
      if (
        s.deserializeAttachment().version !== 3 ||
        s.deserializeAttachment().sid !== g.sid
      )
        return s.close(4000, "ページを再読み込みしてください");

      let { order, open, numbers } = g,
        { action, a, b } = m;
      if (m.round !== g.round) return;
      const preparing = !g.round || open.length === numbers.length;
      if (action === "plan") {
        const { category, selected, custom, random } = m;
        if (
          id !== 0 ||
          !preparing ||
          g.names.length < 2 ||
          ![1, 2, 3].includes(m.count) ||
          ![category, selected, custom].every(
            (v) => typeof v === "string" && v.length <= 80,
          ) ||
          !selected.trim() ||
          !category.trim() ||
          typeof random !== "boolean"
        )
          return s.send(
            JSON.stringify({ warning: "準備中のホストだけが設定できます" }),
          );
        const plan = { count: m.count, category, selected, custom, random };
        if (JSON.stringify(g.plan) === JSON.stringify(plan)) return;
        g.plan = plan;
      } else if (
        action === "deal" &&
        !id &&
        g.names.length >= 2 &&
        m.players === g.names.length &&
        [1, 2, 3].includes(m.count) &&
        preparing &&
        (!g.plan ||
          (m.count === g.plan.count &&
            m.topic === (g.plan.custom.trim() || g.plan.selected))) &&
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
        g.words = {};
        delete g.plan;
        g.round++;
        g.order = [];
        g.open = [];
        g.failed = g.lock = false;
        g.topic = m.topic.trim();
      } else if (!g.round) return;
      else if (
        !g.lock &&
        (action === "place" || action === "edit") &&
        typeof m.word === "string" &&
        m.word.length <= 32 &&
        Number.isInteger(a) &&
        a >= 0 &&
        a < numbers.length &&
        a % g.names.length === id &&
        order.includes(a) === (action === "edit") &&
        (m.previous ?? "") === (g.words[a] ?? "")
      ) {
        if (action === "place") order.push(a);
        g.words[a] = m.word.trim();
      } else if (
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
      } else
        return s.send(
          JSON.stringify({
            warning: "盤面が更新されました。最新の状態でやり直してください",
          }),
        );
    }
    const changed =
      m.action !== "enter" || !g.rev || g.names.length !== g.memberCount;
    if (changed) {
      g.rev++;
      g.memberCount = g.names.length;
      this.db.put("state", g);
    }
    let { keys, numbers, ...view } = g;
    for (let socket of changed ? this.ctx.getWebSockets() : [s]) {
      let peer = socket.deserializeAttachment();
      if (peer?.retired) continue;
      if (peer && (peer.version !== 3 || peer.sid !== g.sid)) {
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
