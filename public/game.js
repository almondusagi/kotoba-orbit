const topics =
  "宇宙船に持ち込みたいもの|寝坊の言い訳としての強さ|月に出店したら人気の店|冷蔵庫にいたら驚く生き物|魔法で消したい家事|雨の日の小さな幸せ|朝に聞くと元気になる音|雲に名前をつけるなら強そうな名前|無人島で頼れる道具|秘密基地に欲しい設備|宝箱から出たら嬉しいもの|大人になって良さがわかる味|透明になったらしたいこと|猫が社長なら採用しそうな物|旅先で忘れると困るもの|給食に出たら沸く料理|枕にしたい柔らかさ|雪の日に恋しいもの|未来に残したい遊び|ロボットに任せたい仕事|休日のぜいたく度|深夜に負けそうな誘惑|お化けが怖がりそうな物|走ったら速そうな野菜|海の底にありそうな宝物|夢に出たら嬉しい景色|友達と分けたいおやつ|文化祭で行列ができそうな企画|道で拾ったら戸惑うもの|朝ごはんの主役感|勇者の相棒にしたい動物|夕焼けに似合う飲み物|持ち歩くと二度見される物|海辺で叫びたい言葉|巨大化したら困る日用品|百年後も使っていそうな物|夏の匂いを感じるもの|音だけでわかる料理|お城の門番に向く動物|家に帰った実感が湧く瞬間|砂漠で見つけたいもの|空を飛べたら行きたい場所|星座になったら映える形|一日だけ挑戦したい職業|遠足で人気者になれる持ち物|一瞬で眠れそうな場所|雨の代わりに降ったら嬉しいもの|遊園地で乗る勇気が必要なもの|突然話しかけてきたら怖い家具|小さくしてポケットに入れたいもの".split(
    "|",
  );
categories["定番"] = topics.slice();
topics.push(...Object.values(categories).slice(0, -1).flat());
let category = "すべて",
  custom = "";
const pool = () => (category === "すべて" ? topics : categories[category]);
const $ = (q) => document.querySelector(q),
  main = $("main"),
  esc = (x) => x.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
let count = 1,
  config = false,
  ac,
  muted = false,
  g,
  ws,
  room,
  pick,
  down,
  topic = topics[Math.floor(Math.random() * topics.length)];
function unlock() {
  try {
    ac ??= new AudioContext();
    ac.resume();
    sound.textContent = muted ? "♪ オフ" : "♪ オン";
  } catch {}
}
document.addEventListener(
  "click",
  (e) => {
    if (e.target !== sound) unlock();
  },
  true,
);
sound.onclick = () => {
  if (ac) muted = !muted;
  unlock();
};
function play(bad) {
  if (muted || !ac) return;
  (bad ? [112] : [880, 660]).forEach((f, i) => {
    let o = ac.createOscillator(),
      v = ac.createGain(),
      t = ac.currentTime + i * 0.19;
    o.type = bad ? "sawtooth" : "sine";
    o.frequency.value = f;
    v.gain.setValueAtTime(0.09, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.43);
    o.connect(v).connect(ac.destination);
    o.start(t);
    o.stop(t + 0.45);
  });
}
const lastKey = "orbit.last",
  msg = (t) => (statusText.textContent = t);
const valid = (r) => /^([0-9]{4}|[A-F0-9]{10})$/.test(r);
const slot = (r) => "orbit.v3." + r;
function read(k) {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
}
function save(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
const invited = location.hash.slice(1).split("."),
  last = read(lastKey);
let session,
  ready = false,
  timer,
  watch,
  beat,
  attempt = 0,
  collisions = 0,
  stopped = false;
const buttonHome = '<a style="color:white" href="./?home">ホームへ</a>';
const refreshButton = $("#refresh");
let manualRefresh = false,
  feedbackTimer;
refreshButton.onclick = () => {
  if (!g || stopped) return;
  clearTimeout(feedbackTimer);
  manualRefresh = true;
  refreshButton.disabled = true;
  refreshButton.textContent = "更新中";
  connect();
};
function stop(reason) {
  refreshButton.hidden = true;
  stopped = true;
  ready = false;
  clearTimeout(timer);
  clearTimeout(watch);
  clearInterval(beat);
  if (ws) ws.close();
  if (editor.open) editor.close();
  msg(reason);
  main.inert = false;
  main.innerHTML =
    buttonHome + '<button onclick="location.reload()">再読み込み</button>';
}
function newCode() {
  let n;
  do {
    n = crypto.getRandomValues(new Uint16Array(1))[0];
  } while (n >= 60000);
  return String(n % 10000).padStart(4, "0");
}
function start(r, create = false, sid = "", resume = false) {
  if (!valid(r)) return msg("4桁のルームコードを確認してください");
  let cached = read(slot(r));
  if (cached?.expires <= Date.now() && !resume && !sid) cached = null;
  let legacy;
  try {
    if (r.length === 10) legacy = localStorage["orbit-" + r];
  } catch {}
  let known = !create && ((cached && (!sid || sid === cached.sid)) || legacy);
  if (resume && !known)
    return msg("復帰情報がありません。参加したブラウザで開いてください");
  let name = $("#nick").value.trim();
  if (!known && !name) return msg("名前を入力してください");
  room = r;
  session = {
    create,
    name,
    key: known ? cached?.key || legacy : crypto.randomUUID(),
    sid: known ? cached?.sid || sid : sid,
    resume: !!known,
  };
  stopped = false;
  connect();
}
function timeout(w) {
  clearTimeout(watch);
  watch = setTimeout(() => {
    if (w === ws && !document.hidden && !stopped) {
      w.close();
      retry();
    }
  }, 16000);
}
function retry() {
  if (stopped) return;
  clearInterval(beat);
  clearTimeout(watch);
  clearTimeout(timer);
  ws = null;
  ready = false;
  main.inert = true;
  msg("再接続中… 操作は復帰後にお願いします");
  timer = setTimeout(
    connect,
    Math.min(12000, 600 * 2 ** Math.min(5, attempt++)),
  );
}
function connect() {
  if (!session || stopped) return;
  clearTimeout(timer);
  clearInterval(beat);
  clearTimeout(watch);
  ws?.close();
  ready = false;
  main.inert = true;
  msg(g ? "再接続中…" : "接続中…");
  const w = (ws = new WebSocket(
    location.origin.replace("http", "ws") + "/room/" + room,
  ));
  timeout(w);
  const identify = () =>
    w.send(JSON.stringify({ action: "enter", version: 3, ...session }));
  w.onopen = () => {
    if (w !== ws) return;
    if (
      !session.create &&
      !session.confirmed &&
      (!session.sid || session.probing) &&
      !session.resume &&
      room.length === 4
    )
      w.send('{"action":"probe"}');
    else identify();
  };
  w.onclose = (e) => {
    if (w !== ws || stopped) return;
    if (e.code === 4001 && session.create) {
      if (++collisions >= 24)
        return stop("部屋が混み合っています。少し待ってください");
      room = newCode();
      connect();
      return;
    }
    if (e.code === 4000 || e.code === 4002) {
      if (
        e.code === 4000 &&
        session.resume &&
        read(lastKey)?.sid === session.sid &&
        !e.reason.includes("読み込み")
      ) {
        save(lastKey, null);
        if (read(slot(room))?.sid === session.sid) save(slot(room), null);
      }
      return stop(e.reason);
    }
    retry();
  };
  w.onmessage = (e) => {
    if (w !== ws || stopped) return;
    clearTimeout(watch);
    let n = JSON.parse(e.data);
    if (n.probe) {
      session.probing = true;
      session.sid = n.probe;
      msg("ホストの画面と合言葉が同じか確認してください");
      main.inert = false;
      main.innerHTML =
        "<h2>ルーム " +
        room +
        "</h2><section>合言葉　<b id=badge></b><button id=confirmRoom>一致したので参加</button></section>" +
        buttonHome;
      $("#badge").textContent = n.probe.slice(0, 4).toUpperCase();
      $("#confirmRoom").onclick = () => {
        session.confirmed = true;
        main.inert = true;
        timeout(w);
        identify();
      };
      return;
    }
    if (n.pong) return;
    if (n.warning) {
      pending = null;
      if (editor.open) $("#wordStatus").textContent = n.warning;
      else msg(n.warning);
      return;
    }
    const reconnecting = !ready;
    if (reconnecting || !g || g.round !== n.round)
      lastPlanSent = JSON.stringify(n.plan);
    const refreshed = manualRefresh;
    if (!ready) {
      refreshButton.hidden = false;
      if (refreshed) {
        manualRefresh = false;
        refreshButton.disabled = false;
        refreshButton.textContent = "✓ 最新";
        feedbackTimer = setTimeout(() => {
          refreshButton.textContent = "↻ 更新";
        }, 1600);
      }
      ready = true;
      main.inert = false;
      attempt = 0;
      session = {
        key: session.key,
        sid: n.sid,
        resume: true,
        expires: n.expires,
      };
      const saved =
        save(slot(room), session) && save(lastKey, { room, sid: n.sid });
      history.replaceState(null, "", "./#" + room + "." + n.sid);
      msg(saved ? "" : "保存できません。この画面を閉じると復帰できません");
      beat = setInterval(() => {
        if (!document.hidden && w.readyState === 1) {
          w.send('{"action":"ping"}');
          timeout(w);
        }
      }, 30000);
    } else if (
      g &&
      g.round === n.round &&
      g.open.length < n.open.length &&
      !g.failed
    )
      play(n.failed);
    if (!g || g.round !== n.round) {
      clearTimeout(planTimer);
      config = false;
      composing = false;
      randomPick = false;
      custom = "";
      if (n.round) count = n.values.length / n.names.length;
      if (n.me === 0 && n.plan) {
        config = true;
        ({
          count,
          category,
          custom,
          selected: topic,
          random: randomPick,
        } = n.plan);
      }
    }
    if (g && g.names.length !== n.names.length && config) {
      msg("参加人数が変わりました。メンバーを確認してください");
    }
    if (editor.open && (n.lock || n.round !== g?.round)) {
      editor.close();
      msg("順番が確定したため編集を終了しました");
    }
    if (
      editor.open &&
      editing != null &&
      pending !== null &&
      n.order.includes(editing) &&
      n.words[editing] === pending
    ) {
      save(draftKey(), null);
      editor.close();
    }
    const unchanged = g && g.rev === n.rev;
    const newRound = !g || n.round !== g.round;
    const keepPick =
      !newRound &&
      !n.lock &&
      !refreshed &&
      g.order.every((v, k) => n.order[k] === v);
    const justOpened =
      n.values.length > 15 &&
      n.open.length &&
      !newRound &&
      n.open.length > g.open.length;
    if (newRound || (!g.lock && n.lock)) boardPage = 0;
    if (
      n.values.length > 15 &&
      n.open.length &&
      (!g || n.open.length !== g.open.length || n.round !== g.round)
    )
      boardPage = Math.floor(n.order.indexOf(n.open.at(-1)) / pageSize);
    if (
      n.values.length > 15 &&
      g &&
      g.round === n.round &&
      !n.lock &&
      n.order.length > g.order.length &&
      n.order.at(-1) % n.names.length === n.me
    )
      boardPage = Math.floor((n.order.length - 1) / pageSize);
    g = n;
    if (
      !config &&
      !unchanged &&
      n.round &&
      n.open.length &&
      n.open.length === n.values.length
    ) {
      custom = "";
      if (!pool().includes(topic)) topic = pool()[0];
    }
    if (config && !newRound && n.me === 0 && $("#deal")) {
      // Keep IME composition and cursor intact across echoes and new arrivals.
      if ($("#party").dataset.size !== String(n.names.length)) {
        const fragment = document.createElement("div");
        fragment.innerHTML = partyMarkup(n);
        $("#party").replaceWith(fragment.firstElementChild);
      }
      $("#deal").textContent = dealLabel(n.names.length);
      if (reconnecting) sharePlan();
      return;
    }
    if (
      n.me !== 0 &&
      n.plan &&
      !newRound &&
      $(".preview") &&
      $("#party").dataset.size === String(n.names.length)
    ) {
      $(".preview").outerHTML = preview(n.plan, n.names.length, n.round);
      return;
    }
    const firstPreview = n.me !== 0 && n.plan && !$(".preview");
    if (!unchanged || refreshed) {
      if (!keepPick) pick = null;
      draw();
      if ((newRound && n.round) || firstPreview) window.scrollTo(0, 0);
      if (justOpened && !editor.open) {
        const latest = $(".latest");
        if (latest) {
          const rect = latest.getBoundingClientRect();
          if (
            rect.top < $(".pages").getBoundingClientRect().bottom ||
            rect.bottom > innerHeight
          )
            latest.scrollIntoView({ block: "center" });
        }
      }
    }
  };
}
window.addEventListener("online", () => {
  if (session) connect();
});
window.addEventListener("offline", () => {
  if (session && !stopped) {
    ws?.close();
    retry();
  }
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted && session?.resume) connect();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && session?.resume) connect();
});
create.onclick = () => start(newCode(), true);
code.value = valid(invited[0]) ? invited[0] : "";
if (code.value.length === 10) code.maxLength = 10;
join.onclick = () => {
  const r = code.value.trim().toUpperCase();
  start(r, false, r === invited[0] ? invited[1] || "" : "");
};
function boot() {
  if (last && valid(last.room) && read(slot(last.room))?.sid === last.sid) {
    const b = $("#resume");
    b.hidden = false;
    b.textContent = "続きから · " + last.room;
    b.onclick = () => start(last.room, false, last.sid, true);
    if (!location.hash && !location.search) {
      b.click();
      return;
    }
  }
  if (location.hash && valid(invited[0])) {
    let hasLegacy = false;
    try {
      hasLegacy =
        invited[0].length === 10 && !!localStorage["orbit-" + invited[0]];
    } catch {}
    let saved = read(slot(invited[0]));
    if ((saved && saved.sid === invited[1]) || hasLegacy)
      start(invited[0], false, invited[1], true);
  }
}
let editing = null,
  pending = null,
  previous = "";
const draftKey = () => ["draft", g.sid, g.round, g.me, editing].join(".");
const privacyKey = "orbit.hideNumbers";
let hiddenNumbers = read(privacyKey) === true;
function cardNumber(i) {
  return g.open.includes(i)
    ? g.values[i]
    : hiddenNumbers || i % g.names.length !== g.me
      ? "✧"
      : g.values[i];
}
function privacyUI() {
  const active = !!g;
  $("#brand").hidden = active;
  $("#privacy").hidden = !active;
  document.querySelectorAll("[data-privacy]").forEach((el) => {
    el.setAttribute("aria-pressed", String(hiddenNumbers));
    el.textContent = hiddenNumbers ? "非表示中 · 表示する" : "数字を隠す";
  });
  if (!active) return;
  document
    .querySelectorAll("[data-number]")
    .forEach((el) => (el.textContent = cardNumber(+el.dataset.number)));
  if (editor.open && editing != null)
    $("#caption").textContent = "自分のカード " + cardNumber(editing);
}
document.querySelectorAll("[data-privacy]").forEach(
  (el) =>
    (el.onclick = () => {
      hiddenNumbers = !hiddenNumbers;
      if (!save(privacyKey, hiddenNumbers))
        msg("表示設定を保存できませんでした");
      privacyUI();
    }),
);
window.addEventListener("storage", (e) => {
  if (e.key === privacyKey) {
    hiddenNumbers = read(privacyKey) === true;
    privacyUI();
  }
});
function editWord(i) {
  editing = i;
  pending = null;
  previous = g.words[i] || "";
  $("#caption").textContent = "自分のカード " + cardNumber(i);
  word.value = read(draftKey()) ?? previous;
  word.oncompositionstart = () => ($("#submitWord").disabled = true);
  word.oncompositionend = () => ($("#submitWord").disabled = false);
  $("#submitWord").disabled = false;
  $("#submitWord").textContent = g.order.includes(i)
    ? "吹き出しを更新"
    : "伏せて出す";
  editor.showModal();
  word.focus();
}
word.oninput = () => {
  pending = null;
  save(draftKey(), word.value);
};
$("#cancelWord").onclick = () => editor.close();
$("#submitWord").onclick = () => {
  if (!ready) {
    $("#wordStatus").textContent = "再接続後にもう一度押してください";
    return;
  }
  pending = word.value.trim();
  send(g.order.includes(editing) ? "edit" : "place", editing, undefined, {
    word: pending,
    previous,
  });
};
editor.onclose = () => {
  $("#caption").textContent = "";
  editing = null;
  pending = null;
  $("#wordStatus").textContent = "";
};
function send(action, a, b, extra = {}) {
  if (!ready || ws?.readyState !== 1)
    return msg("再接続後にもう一度操作してください");
  if (ws.readyState === 1)
    ws.send(
      JSON.stringify({
        ...extra,
        action,
        a,
        b,
        topic: action === "deal" ? custom.trim() || topic : undefined,
        count,
        players: g.names.length,
        round: g.round,
        rev: g.rev,
      }),
    );
}
let randomPick = false,
  composing = false,
  planTimer,
  lastPlanSent;
function currentPlan() {
  return { count, category, selected: topic, custom, random: randomPick };
}
function sharePlan(delay = 0) {
  clearTimeout(planTimer);
  if (!config || g.me !== 0 || composing) return;
  if (delay) {
    planTimer = setTimeout(() => sharePlan(), delay);
    return;
  }
  const plan = currentPlan(),
    key = JSON.stringify(plan);
  // WebSocket frames are ordered, but an older echo can still be in flight.
  if (ready && ws?.readyState === 1 && key !== lastPlanSent) {
    send("plan", undefined, undefined, plan);
    lastPlanSent = key;
  }
}
function preview(plan, players, round) {
  if (!plan) return '<p id="waiting">ホストが準備中です</p>';
  const title = plan.custom.trim() || plan.selected;
  const mode = plan.custom.trim()
    ? "自由入力"
    : plan.random
      ? "ランダム"
      : "リストから選択";
  return (
    '<section class="preview" aria-live="polite"><div class="line"><strong>ROUND ' +
    (round + 1) +
    " · 配布予定</strong>ホストが設定中</div>" +
    '<div class="meta"><span>' +
    esc(plan.category) +
    "</span><span>" +
    mode +
    "</span></div>" +
    "<h2>" +
    esc(title) +
    '</h2><div class="summary">' +
    players +
    "人 × 1人" +
    plan.count +
    "枚　計" +
    players * plan.count +
    "枚</div>" +
    "<small>設定はホストだけが変更できます。配布までお待ちください。</small></section>"
  );
}
const pageSize = 12;
let boardPage = 0;
function dealLabel(players) {
  return players + "人に配る（計" + players * count + "枚）";
}
function partyMarkup({ names, me, round, order, values }) {
  const players = names.length,
    total = values.length,
    owner = (i) => i % players;
  const rosterOpen = round
    ? main.dataset.round === String(round) && !!$(".roster")?.open
    : ($(".roster")?.open ?? true);

  const roster =
    players > 5
      ? "<details class=roster " +
        (rosterOpen ? "open" : "") +
        "><summary>合言葉 " +
        g.sid.slice(0, 4).toUpperCase() +
        "　·　メンバー " +
        players +
        "/20人</summary><div class=members>" +
        names
          .map(
            (name, i) =>
              "<span>" +
              (i === 0 ? "♛ " : "") +
              (i === me ? "● " : "") +
              esc(name) +
              (round
                ? "　" +
                  order.filter((x) => owner(x) === i).length +
                  "/" +
                  total / players
                : "") +
              "</span>",
          )
          .join("") +
        "</div></details>"
      : null;
  return (
    '<div id="party" data-size="' +
    players +
    '">' +
    (roster ??
      "<p>合言葉 " +
        g.sid.slice(0, 4).toUpperCase() +
        "　·　" +
        names
          .map(
            (n, i) => (i === 0 ? "♛ " : "") + (i === me ? "● " : "") + esc(n),
          )
          .join(" ・ ") +
        "　" +
        names.length +
        "/20人</p>") +
    "</div>"
  );
}
function draw() {
  privacyUI();
  let { names, me, round, values, order, open, lock, failed } = g,
    host = !me,
    total = values.length,
    players = names.length,
    end = !!round && open.length === total,
    owner = (i) => i % players,
    label = (i) =>
      total > players ? " " + "ABC"[Math.floor(i / players)] : "",
    large = total > 15,
    start = large ? boardPage * pageSize : 0,
    shown = large ? Math.min(pageSize, total - start) : total,
    cols = large
      ? 4
      : total <= 5
        ? total
        : total === 6
          ? 3
          : total <= 8
            ? 4
            : 5;
  main.classList.toggle("large", large);
  const party = partyMarkup(g);
  main.dataset.round = String(round);
  const next = order.findIndex((i) => !open.includes(i));
  const pages = large
    ? "<div class=pages><div class=line>" +
      (lock
        ? (failed ? "失敗 · " : end ? "成功 · " : "") +
          "公開 " +
          open.length +
          "/" +
          total +
          (next >= 0
            ? '<button class=jump data-page="' +
              Math.floor(next / pageSize) +
              '">未公開 #' +
              (next + 1) +
              " へ</button>"
            : "")
        : pick != null
          ? "#" +
            (order.indexOf(pick) + 1) +
            " " +
            esc(names[owner(pick)]) +
            label(pick) +
            " → 移動先を選択<button class=jump id=cancelPick>解除</button>"
          : "提出 " + order.length + "/" + total + "　·　小さい順に左上から") +
      '</div><nav aria-label="カードの範囲">' +
      Array.from({ length: Math.ceil(total / pageSize) }, (_, k) => {
        const from = k * pageSize,
          to = Math.min(total, from + pageSize);
        const group = order.slice(from, to);
        const progress = lock
          ? group.filter((id) => open.includes(id)).length
          : group.length;
        return (
          '<button data-page="' +
          k +
          '" aria-current="' +
          (k === boardPage) +
          '">' +
          (from + 1) +
          "–" +
          to +
          "<small>" +
          progress +
          "/" +
          (to - from) +
          "</small></button>"
        );
      }).join("") +
      "</nav></div>"
    : "";
  main.innerHTML =
    '<div class=line><a style="color:white" href="./?home">ホーム</a><b>' +
    room +
    "</b><button id=copy>招待URL</button></div>" +
    party +
    (!host && (!round || end) ? preview(g.plan, players, round) : "") +
    (!round && g.expires
      ? "<small>終了予定 " +
        new Date(g.expires).toLocaleString("ja-JP", {
          month: "numeric",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }) +
        " · 復帰は同じブラウザから</small>"
      : "") +
    (round
      ? "<section><b>ROUND " +
        round +
        "</b><h2>" +
        esc(g.topic) +
        "</h2><small>1 あまり感じない　→　100 とても感じる</small></section>" +
        (large ? pages : "<div class=line>小さい<span>⟶</span>大きい</div>") +
        "<div class='deck " +
        (total > 8 ? "many" : "") +
        "' style='grid-template-columns:repeat(" +
        cols +
        ",minmax(0,1fr))'>" +
        Array.from({ length: shown }, (_, offset) => {
          const j = start + offset;
          let i = order[j],
            face = open.includes(i);
          return i == null
            ? "<div class=slot>" + (large ? "#" + (j + 1) : "＋") + "</div>"
            : '<button data-id="' +
                i +
                '" style="--c:' +
                ["#ffd65e", "#75e5cf", "#ff9db2", "#9acaff", "#d5adff"][
                  owner(i) % 5
                ] +
                '" class="card ' +
                (face ? "face" + (open.at(-1) === i ? " latest" : "") : "") +
                (pick === i ? " pick" : "") +
                '"><small>' +
                (large ? "#" + (j + 1) + " " : "") +
                (face ? "公開" : owner(i) === me ? "自分" : "伏せ") +
                label(i) +
                "</small>" +
                '<span class="number" data-number="' +
                i +
                '">' +
                cardNumber(i) +
                "</span>" +
                "<span>" +
                esc(names[owner(i)]) +
                "</span>" +
                '<span class="bubble">' +
                esc(g.words[i] || "…") +
                "</span></button>";
        }).join("") +
        "</div>" +
        (end
          ? "<h2>" +
            (failed ? "失敗… もう一度！" : "✦ 成功！ お見事 ✦") +
            "</h2>"
          : lock
            ? "<p>" +
              (failed
                ? "失敗 · 残りも公開できます"
                : host
                  ? "好きなカードをタップして公開"
                  : "ホストが公開中") +
              "　" +
              open.length +
              "/" +
              total +
              "</p>"
            : "<p>左上から右へ、小さい順に並べよう<br>横スワイプ、または移動元と移動先をタップ</p><small>あなたの手札 · 数字を言わず、カードを押して例えよう</small><div class=hand>" +
              values
                .map((n, i) =>
                  owner(i) !== me
                    ? ""
                    : '<button data-place="' +
                      i +
                      '" ' +
                      (order.includes(i) ? "class=posted" : "") +
                      ">" +
                      esc(names[me]) +
                      label(i) +
                      '<strong data-number="' +
                      i +
                      '">' +
                      cardNumber(i) +
                      "</strong>" +
                      (order.includes(i) ? "編集" : "ワード入力") +
                      "</button>",
                )
                .join("") +
              "</div><button id=lock " +
              (order.length < total ? "disabled" : "") +
              ">この順で決定　" +
              order.length +
              "/" +
              total +
              "</button>")
      : "<h2>みんなを招待しよう</h2><p>2〜20人で遊べます。開始後はメンバー固定です。</p>") +
    (!round || end
      ? host
        ? !config
          ? "<button id=setup " +
            (players < 2 ? "disabled" : "") +
            ">" +
            (end
              ? "次のラウンドを準備"
              : players < 2
                ? "あと1人で準備できます"
                : players + "人で枚数とお題を決める") +
            "</button>"
          : '<section><small id="sharing">設定と自由入力中のお題は全員に表示されます</small>' +
            "1人あたりの枚数<div class=choice>" +
            [1, 2, 3]
              .map(
                (k) =>
                  '<button data-count="' +
                  k +
                  '" aria-pressed="' +
                  (count === k) +
                  '">' +
                  k +
                  "枚</button>",
              )
              .join("") +
            "</div>お題を選ぶ<select aria-label=カテゴリ id=category>" +
            ["すべて", ...Object.keys(categories)]
              .map(
                (c) =>
                  "<option " +
                  (category === c ? "selected" : "") +
                  ">" +
                  c +
                  "</option>",
              )
              .join("") +
            "</select><button id=random>✦ この中からランダム</button><select id=topicList aria-label=お題>" +
            pool()
              .map(
                (t) =>
                  "<option " +
                  (topic === t ? "selected" : "") +
                  ">" +
                  t +
                  "</option>",
              )
              .join("") +
            '</select><input id=custom maxlength=80 placeholder="または自由入力"><button id=deal ' +
            (names.length < 2 ? "disabled" : "") +
            ">" +
            dealLabel(players) +
            "</button></section>"
        : ""
      : "");
  if (large) {
    const bar = $(".pages");
    if (!lock) {
      const hand = $(".hand");
      bar.before(hand.previousElementSibling, hand);
      if (order.length === total) bar.before($("#lock"));
    }
    if ($("#cancelPick"))
      $("#cancelPick").onclick = () => {
        pick = null;
        draw();
      };
    document.querySelectorAll("[data-page]").forEach(
      (btn) =>
        (btn.onclick = () => {
          boardPage = Number(btn.dataset.page);
          draw();
          const target = btn.classList.contains("jump")
            ? document.querySelector('[data-id="' + order[next] + '"]')
            : null;
          if (target) target.scrollIntoView({ block: "center" });
          else $(".deck").scrollIntoView({ block: "start" });
        }),
    );
  }
  $("#copy").onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(location.href);
      e.target.textContent = "コピー済み";
    } catch {
      prompt("招待URL", location.href);
    }
  };
  if ($("#setup"))
    $("#setup").onclick = () => {
      msg("");
      config = true;
      sharePlan();
      draw();
      $("#deal").scrollIntoView({ block: "nearest" });
    };
  document.querySelectorAll("[data-count]").forEach(
    (el) =>
      (el.onclick = () => {
        count = +el.dataset.count;
        $("#deal").textContent = dealLabel(g.names.length);
        sharePlan();
        document
          .querySelectorAll("[data-count]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      }),
  );
  document
    .querySelectorAll("[data-place]")
    .forEach((el) => (el.onclick = () => editWord(+el.dataset.place)));
  for (let action of ["lock", "deal"])
    if ($("#" + action))
      $("#" + action).onclick = () => {
        if (action === "deal") {
          if (composing) return;
          custom = $("#custom").value;
          topic = $("#topicList").value;
          sharePlan();
        }
        send(action);
      };
  if ($("#category")) {
    const list = $("#topicList"),
      field = $("#custom");
    field.value = custom;
    $("#category").onchange = (e) => {
      category = e.target.value;
      topic = pool()[0];
      randomPick = false;
      custom = "";
      sharePlan();
      draw();
    };
    $("#random").onclick = () => {
      const choices = pool().filter((t) => t !== topic);
      list.value = topic = choices[Math.floor(Math.random() * choices.length)];
      field.value = custom = "";
      randomPick = true;
      sharePlan();
    };
    list.onchange = () => {
      topic = list.value;
      field.value = custom = "";
      randomPick = false;
      sharePlan();
    };
    field.addEventListener("compositionstart", () => {
      composing = true;
      clearTimeout(planTimer);
      $("#deal").disabled = true;
    });
    field.addEventListener("compositionend", () => {
      composing = false;
      $("#deal").disabled = false;
      custom = field.value;
      sharePlan(300);
    });
    field.oninput = (e) => {
      custom = field.value;
      if (!e.isComposing && !composing) sharePlan(300);
    };
  }
  document.querySelectorAll(".card").forEach((el, offset) => {
    const j = start + offset;
    let i = order[j];
    el.onpointerdown = (e) => (down = e.clientX);
    el.onpointerup = (e) => {
      let dx = e.clientX - down;
      if (lock || Math.abs(dx) < 20) return;
      let b =
        order[
          Math.max(
            Math.floor(j / cols) * cols,
            Math.min(
              Math.min(
                order.length - 1,
                Math.floor(j / cols) * cols + cols - 1,
              ),
              j + (Math.round(dx / el.offsetWidth) || Math.sign(dx)),
            ),
          )
        ];
      el.onclick = null;
      if (i !== b) send("move", i, b);
      else draw();
    };
    el.onclick = () => {
      if (lock) {
        if (host && !end) send("flip", i);
        return;
      }
      if (pick != null && pick !== i) send("move", pick, i);
      else {
        pick = pick === i ? null : i;
        draw();
      }
    };
  });
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .catch(() => {});
boot();
