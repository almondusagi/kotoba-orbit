const topics =
  "宇宙船に持ち込みたいもの|寝坊の言い訳としての強さ|月に出店したら人気の店|冷蔵庫にいたら驚く生き物|魔法で消したい家事|雨の日の小さな幸せ|朝に聞くと元気になる音|雲に名前をつけるなら強そうな名前|無人島で頼れる道具|秘密基地に欲しい設備|宝箱から出たら嬉しいもの|大人になって良さがわかる味|透明になったらしたいこと|猫が社長なら採用しそうな物|旅先で忘れると困るもの|給食に出たら沸く料理|枕にしたい柔らかさ|雪の日に恋しいもの|未来に残したい遊び|ロボットに任せたい仕事|休日のぜいたく度|深夜に負けそうな誘惑|お化けが怖がりそうな物|走ったら速そうな野菜|海の底にありそうな宝物|夢に出たら嬉しい景色|友達と分けたいおやつ|文化祭で行列ができそうな企画|道で拾ったら戸惑うもの|朝ごはんの主役感|勇者の相棒にしたい動物|夕焼けに似合う飲み物|持ち歩くと二度見される物|海辺で叫びたい言葉|巨大化したら困る日用品|百年後も使っていそうな物|夏の匂いを感じるもの|音だけでわかる料理|お城の門番に向く動物|家に帰った実感が湧く瞬間|砂漠で見つけたいもの|空を飛べたら行きたい場所|星座になったら映える形|一日だけ挑戦したい職業|遠足で人気者になれる持ち物|一瞬で眠れそうな場所|雨の代わりに降ったら嬉しいもの|遊園地で乗る勇気が必要なもの|突然話しかけてきたら怖い家具|小さくしてポケットに入れたいもの".split(
    "|",
  );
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
  topic = topics[Math.floor(Math.random() * 50)];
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
code.value = location.hash.slice(1);
create.onclick = () =>
  enter(
    crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase(),
    true,
  );
join.onclick = () => enter(code.value.trim().toUpperCase(), false);
function enter(r, create) {
  if (!/^[A-F0-9]{10}$/.test(r))
    return (statusText.textContent = "コードを確認してください");
  let key = localStorage["orbit-" + r] || crypto.randomUUID(),
    name = $("#nick")?.value.trim();
  if (!name && !localStorage["orbit-" + r])
    return (statusText.textContent = "名前を入力してください");
  room = r;
  function connect() {
    let w = new WebSocket(location.origin.replace("http", "ws") + "/room/" + r);
    ws?.close();
    ws = w;
    statusText.textContent = "接続中…";
    w.onopen = () =>
      w.send(
        JSON.stringify({ action: "enter", version: 2, key, name, create }),
      );
    w.onclose = (e) => {
      if (ws !== w) return;
      if (e.code === 4000) {
        statusText.textContent = e.reason;
        if (g) main.innerHTML = '<a style="color:white" href="./">ホームへ</a>';
        return;
      }
      statusText.textContent = "再接続中…";
      setTimeout(() => {
        if (w === ws) connect();
      }, 1800);
    };
    w.onmessage = (e) => {
      if (ws !== w) return;
      let n = JSON.parse(e.data);
      if (
        g &&
        g.round === n.round &&
        g.open.length < n.open.length &&
        !g.failed
      )
        play(n.failed);
      if (!g || g.round !== n.round) {
        config = false;
        if (n.round) count = n.values.length / n.names.length;
      }
      if (g && g.names.length !== n.names.length) config = false;
      g = n;
      pick = null;
      create = false;
      localStorage["orbit-" + r] = key;
      history.replaceState(null, "", "#" + r);
      statusText.textContent = "";
      draw();
    };
  }
  connect();
  window.onpageshow = (e) => {
    if (e.persisted) connect();
  };
  document.onvisibilitychange = () => {
    if (!document.hidden && g) connect();
  };
}
function send(action, a, b) {
  if (ws.readyState === 1)
    ws.send(
      JSON.stringify({
        action,
        a,
        b,
        topic,
        count,
        players: g.names.length,
        round: g.round,
        rev: g.rev,
      }),
    );
}
function draw() {
  let { names, me, round, values, order, open, lock, failed } = g,
    host = !me,
    total = values.length,
    players = names.length,
    end = !!round && open.length === total,
    owner = (i) => i % players,
    label = (i) =>
      total > players ? " " + "ABC"[Math.floor(i / players)] : "",
    cols = total <= 5 ? total : total === 6 ? 3 : total <= 8 ? 4 : 5;
  main.innerHTML =
    '<div class=line><a style="color:white" href="./">ホーム</a><b>' +
    room +
    "</b><button id=copy>招待URL</button></div>" +
    "<p>" +
    names.map((n, i) => (i === me ? "● " : "") + esc(n)).join(" ・ ") +
    "　" +
    names.length +
    "/5人</p>" +
    (round
      ? "<section><b>ROUND " +
        round +
        "</b><h2>" +
        esc(g.topic) +
        "</h2><small>1 あまり感じない　→　100 とても感じる</small></section>" +
        "<div class=line>小さい<span>⟶</span>大きい</div><div class='deck " +
        (total > 8 ? "many" : "") +
        "' style='grid-template-columns:repeat(" +
        cols +
        ",minmax(0,1fr))'>" +
        Array.from({ length: total }, (_, j) => {
          let i = order[j],
            face = open.includes(i);
          return i == null
            ? "<div class=slot>＋</div>"
            : '<button data-id="' +
                i +
                '" style="--c:' +
                ["#ffd65e", "#75e5cf", "#ff9db2", "#9acaff", "#d5adff"][
                  owner(i)
                ] +
                '" class="card ' +
                (face ? "face" : "") +
                (pick === i ? " pick" : "") +
                '"><small>' +
                (face ? "公開" : owner(i) === me ? "自分" : "伏せ") +
                label(i) +
                "</small>" +
                (values[i] || "✧") +
                "<span>" +
                esc(names[owner(i)]) +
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
            : "<p>左上から右へ、小さい順に並べよう<br>横スワイプ、または移動元と移動先をタップ</p><small>あなたの手札 · 数字を言わず、声で例えよう</small><div class=hand>" +
              values
                .map((n, i) =>
                  owner(i) !== me
                    ? ""
                    : '<button data-place="' +
                      i +
                      '" ' +
                      (order.includes(i) ? "disabled" : "") +
                      ">" +
                      esc(names[me]) +
                      label(i) +
                      "<strong>" +
                      n +
                      "</strong>" +
                      (order.includes(i) ? "提出済み" : "伏せて出す") +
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
      : "<h2>みんなを招待しよう</h2><p>2〜5人で遊べます。開始後はメンバー固定です。</p>") +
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
          : "<section>1人あたりの枚数<div class=choice>" +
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
            "</div>お題を選ぶ<select>" +
            topics
              .map(
                (t) =>
                  "<option " +
                  (topic === t ? "selected" : "") +
                  ">" +
                  t +
                  "</option>",
              )
              .join("") +
            '</select><input maxlength=80 placeholder="または自由入力"><button id=deal ' +
            (names.length < 2 ? "disabled" : "") +
            ">" +
            (end ? "次のラウンドへ" : players + "人に配る") +
            "</button></section>"
        : "ホストが準備中です"
      : "");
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
      config = true;
      draw();
      $("#deal").scrollIntoView({ block: "nearest" });
    };
  document.querySelectorAll("[data-count]").forEach(
    (el) =>
      (el.onclick = () => {
        count = +el.dataset.count;
        document
          .querySelectorAll("[data-count]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      }),
  );
  document
    .querySelectorAll("[data-place]")
    .forEach((el) => (el.onclick = () => send("place", +el.dataset.place)));
  for (let action of ["lock", "deal"])
    if ($("#" + action))
      $("#" + action).onclick = () => {
        if (action === "deal")
          topic = $("input").value.trim() || $("select").value;
        send(action);
      };
  if ($("select")) {
    $("select").onchange = (e) => {
      topic = e.target.value;
      $("input").value = "";
    };
    if (!topics.includes(topic)) $("input").value = topic;
    $("input").oninput = (e) => (topic = e.target.value || $("select").value);
  }
  document.querySelectorAll(".card").forEach((el, j) => {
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
if (/^[A-F0-9]{10}$/.test(code.value) && localStorage["orbit-" + code.value])
  enter(code.value, false);
