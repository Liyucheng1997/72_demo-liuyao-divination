/* 界面逻辑：路由 · 起卦引导 · 卦象解读 · 太极生卦 · 六十四卦图鉴 · 记录 */
(function () {
  const Y = window.YI;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const pad = n => String(n).padStart(2, "0");
  const fmtTime = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  };

  /* ---------- 卦画 ---------- */
  function fig(lines, o = {}) {
    const mv = o.mv || [];
    return `<div class="hx ${o.cls || ""}">` + lines.map((l, i) =>
      l == null ? `<div class="ln empty"><i></i></div>`
        : `<div class="ln${mv[i] ? " mv" : ""}">${l ? "<i></i>" : "<i></i><i></i>"}</div>`).join("") + `</div>`;
  }
  const lvTag = h => `<span class="tag l${h.lvl}">${Y.LEVELS[h.lvl]}</span>`;
  const triLine = h => `${h.upper}上${h.lower}下 · ${h.upper === h.lower ? "重" + Y.TRI[h.upper].nature : "上" + Y.TRI[h.upper].nature + "下" + Y.TRI[h.lower].nature}`;

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 1800);
  }

  /* ---------- 音效 ---------- */
  const sfx = (function () {
    let ctx, on = store.get("yi.sound", true);
    const ac = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); return ctx; };
    function blip(type, f, dur, vol, at) {
      if (!on) return;
      try {
        const a = ac(), t = at || a.currentTime, o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) { }
    }
    return {
      get on() { return on; },
      toggle() { on = !on; store.set("yi.sound", on); return on; },
      toss() { blip("sine", 240, 0.12, 0.04); },
      clink(v) { blip("triangle", 1900 + Math.random() * 1400, 0.22, 0.07 * (0.3 + v)); blip("sine", 4200 + Math.random() * 1500, 0.3, 0.03 * (0.3 + v)); },
      tick() { blip("triangle", 700 + Math.random() * 200, 0.06, 0.04); },
      chime() { if (!on) return; try { const a = ac(); [0, 7, 12, 19].forEach((n, i) => blip("sine", 392 * Math.pow(2, n / 12), 1.4, 0.09, a.currentTime + i * 0.16)); } catch (e) { } }
    };
  })();

  /* ---------- 3D 卦台 ---------- */
  let scene = null;
  try { scene = window.YiScene.create($("#scene"), { onClink: v => sfx.clink(v) }); } catch (e) { console.warn(e); }
  if (!scene) { $("#stageFallback").hidden = false; $("#scene").hidden = true; }
  window.__yi = { scene };
  const hud = html => { $("#stageHud").innerHTML = html; };
  const stageChip = t => { $("#stageChip").textContent = t; };
  const soundBtn = $("#soundBtn");
  soundBtn.classList.toggle("off", !sfx.on);
  soundBtn.onclick = () => { soundBtn.classList.toggle("off", !sfx.toggle()); toast(sfx.on ? "音效已开启" : "音效已关闭"); };

  /* =====================================================================
     起卦引导
     ===================================================================== */
  const METHODS = [
    { id: "coin", name: "金钱卦", tag: "最通行", time: "约 1 分钟", desc: "三枚铜钱掷六次，自下而上成卦。",
      how: ["双手合握三枚铜钱，默想所问之事。", "每掷一次得一爻：<b>背面为阳记 3，字面为阴记 2</b>，三枚相加得 6、7、8、9。", "共掷六次，第一次是初爻（最下），第六次是上爻。", "三背（9）与三字（6）是变爻，会生出变卦。"] },
    { id: "yarrow", name: "大衍筮法", tag: "最古老", time: "约 3 分钟", desc: "五十根蓍草，三变成一爻，十八变成一卦。",
      how: ["取蓍草五十，抽一根不用，象征太极，实用四十九。", "<b>分二</b>：信手分为左右两堆。<b>挂一</b>：从右堆取一根。", "<b>揲四</b>：左右各四根四根地数。<b>归奇</b>：把余数拿开。", "如此三变，剩下的策数除以四，得 6、7、8、9，成一爻。"] },
    { id: "time", name: "时间起卦", tag: "梅花易数", time: "即时", desc: "以农历年、月、日、时之数起卦，心动即占。",
      how: ["年取地支序数（子 1 … 亥 12），月、日取农历数，时取时辰序数。", "<b>（年 + 月 + 日）÷ 8</b>，余数为上卦；<b>再加时数 ÷ 8</b>，余数为下卦。", "<b>总数 ÷ 6</b>，余数为动爻。余数为 0 时取除数本身。", "此法固定一个变爻，可用体用生克来论。"] },
    { id: "number", name: "数字起卦", tag: "梅花易数", time: "即时", desc: "心中浮现两三个数，以数取卦。",
      how: ["静心后，把脑中最先出现的两个数写下来。", "<b>第一个数 ÷ 8</b> 的余数为上卦，<b>第二个数 ÷ 8</b> 的余数为下卦。", "<b>两数之和（或加上第三个数）÷ 6</b> 的余数为动爻。", "卦数用先天数：乾 1 兑 2 离 3 震 4 巽 5 坎 6 艮 7 坤 8。"] },
    { id: "manual", name: "手动装卦", tag: "已摇好", time: "即时", desc: "用实物铜钱摇好了，直接录入六爻查解读。",
      how: ["按你摇卦的顺序，从<b>初爻（第一次）</b>到<b>上爻（第六次）</b>逐一选择。", "三字 = 老阴，一背两字 = 少阳，两背一字 = 少阴，三背 = 老阳。", "录完点击“成卦”，即可得到完整解读与排盘。"] }
  ];
  const mth = id => METHODS.find(m => m.id === id);
  const now = new Date();
  const W = {
    step: 1, q: "", cat: "other", method: "coin", values: [], notes: [], busy: false, auto: false,
    y: { n: 49, changes: [], aside: 0, log: [] },
    time: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
    nums: ["", "", ""], manual: [7, 7, 7, 7, 7, 7], result: null
  };
  const wz = $("#wizard");

  function stepsHtml() {
    const names = ["问事", "择法", "起卦", "解卦"];
    return `<div class="steps">` + names.map((n, i) =>
      `<div class="st ${W.step === i + 1 ? "on" : W.step > i + 1 ? "done" : ""}"><span class="no">${W.step > i + 1 ? "✓" : i + 1}</span>${n}</div>` + (i < 3 ? `<span class="bar"></span>` : "")).join("") + `</div>`;
  }
  function slotsHtml(cur) {
    let s = `<div class="slots">`;
    for (let i = 5; i >= 0; i--) {
      const v = W.values[i];
      s += `<div class="slot ${i === cur ? "cur" : ""}"><span class="pos">${Y.YAO_POS[i]}爻</span>${fig([v ? v % 2 : null], { mv: [v === 6 || v === 9] })}<span class="note">${v ? esc(W.notes[i] || Y.VAL_NAME[v]) : i === cur ? "待起" : ""}</span></div>`;
    }
    return s + `</div>`;
  }

  function timeCalc() {
    const d = new Date(W.time); if (isNaN(d)) return null;
    return { d, r: Y.fromTime(d) };
  }
  function timeCalcHtml() {
    const c = timeCalc(); if (!c) return "请选择一个有效的时间。";
    const r = c.r, s1 = r.Y + r.M + r.D, s2 = s1 + r.H;
    return `${r.lunar ? `农历 <b>${r.lunar.text}</b>` : "当前浏览器不支持农历换算，按公历月日取数"} · <b>${r.gz.hour[1]}时</b><br>` +
      `年 ${r.Y} + 月 ${r.M} + 日 ${r.D} = ${s1}，÷ 8 余 ${s1 % 8 || 8} → 上卦 <b>${r.upper.name}（${r.upper.nature}）</b><br>` +
      `再加时 ${r.H} = ${s2}，÷ 8 余 ${s2 % 8 || 8} → 下卦 <b>${r.lower.name}（${r.lower.nature}）</b><br>` +
      `${s2} ÷ 6 余 ${r.move} → 动爻在<b>${Y.YAO_POS[r.move - 1]}爻</b>`;
  }
  function numCalc() {
    const [a, b, c] = W.nums.map(x => parseInt(x, 10));
    if (!(a > 0) || !(b > 0)) return null;
    const sum = a + b + (c > 0 ? c : 0);
    return { a, b, c: c > 0 ? c : 0, sum, r: Y.fromNumbers(a, b, sum) };
  }
  function numCalcHtml() {
    const n = numCalc(); if (!n) return "请至少填写前两个正整数。";
    return `${n.a} ÷ 8 余 ${n.a % 8 || 8} → 上卦 <b>${n.r.upper.name}（${n.r.upper.nature}）</b><br>` +
      `${n.b} ÷ 8 余 ${n.b % 8 || 8} → 下卦 <b>${n.r.lower.name}（${n.r.lower.nature}）</b><br>` +
      `${n.a} + ${n.b}${n.c ? " + " + n.c : ""} = ${n.sum}，÷ 6 余 ${n.r.move} → 动爻在<b>${Y.YAO_POS[n.r.move - 1]}爻</b>`;
  }

  function bodyHtml() {
    const dis = W.busy || W.auto ? "disabled" : "";
    if (W.step === 1) return `
      <h2 class="wz-title">想问什么事？</h2>
      <p class="wz-sub">把问题想清楚，是占卦最要紧的一步。</p>
      <div class="wz-body">
        <textarea class="input" id="q" maxlength="120" placeholder="例如：下半年换一份工作是否合适？（可留空，心中默念亦可）">${esc(W.q)}</textarea>
        <div><div class="label">所问类别</div><div class="chips">${Y.CATS.map(c => `<button class="chipbtn ${W.cat === c.id ? "on" : ""}" data-act="cat" data-v="${c.id}">${c.name}</button>`).join("")}</div></div>
        <ul class="tips">
          <li><b>一事一占</b>：一次只问一件具体的事，不要一卦多问。</li>
          <li><b>问得具体</b>：“这次面试结果如何”比“我运气好不好”更容易读出答案。</li>
          <li><b>静心片刻</b>：放下手边的事，把注意力收回到这个问题上。</li>
          <li><b>不重复问</b>：同一件事，短期内只占一次。</li>
        </ul>
      </div>
      <div class="wz-foot"><span class="sp"></span><button class="btn primary" data-act="go" data-v="2">下一步：选择起卦方式</button></div>`;

    if (W.step === 2) {
      const m = mth(W.method);
      return `
      <h2 class="wz-title">选择起卦方式</h2>
      <p class="wz-sub">各法殊途同归。初次使用，建议从金钱卦开始。</p>
      <div class="wz-body">
        <div class="methods">${METHODS.map(x => `<button class="method ${x.id === W.method ? "on" : ""}" data-act="method" data-v="${x.id}">
          <div class="m-top"><span class="m-name">${x.name}</span><span class="m-tag">${x.tag}</span><span class="m-time">${x.time}</span></div>
          <div class="m-desc">${x.desc}</div></button>`).join("")}</div>
        <div><div class="label">${m.name} · 怎么做</div><ol class="howto">${m.how.map(h => `<li>${h}</li>`).join("")}</ol></div>
      </div>
      <div class="wz-foot"><button class="btn" data-act="go" data-v="1">上一步</button><span class="sp"></span><button class="btn primary" data-act="start">开始起卦</button></div>`;
    }

    if (W.step === 3) {
      const n = W.values.length, back = `<button class="btn" data-act="go" data-v="2" ${dis}>换个方式</button>`;
      if (W.method === "coin") return `
        <h2 class="wz-title">金钱卦 · 第 ${Math.min(n + 1, 6)} 爻</h2>
        <p class="wz-sub">${n === 0 ? "默想所问之事，然后掷出三枚铜钱。" : n < 6 ? `已得 ${n} 爻，继续掷第 ${n + 1} 次。心念不要散。` : "六爻已成。"}</p>
        <div class="wz-body">${slotsHtml(n)}
          <ul class="tips"><li>背面（纹）为阳记 <b>3</b>，字面为阴记 <b>2</b>；和为 <b>6 老阴、7 少阳、8 少阴、9 老阳</b>。</li><li>红色的爻是变爻，成卦后会翻转生出变卦。</li></ul>
        </div>
        <div class="wz-foot">${back}<span class="sp"></span><button class="btn" data-act="tossAll" ${dis}>自动摇完</button><button class="btn primary" data-act="toss" ${dis}>掷铜钱</button></div>`;

      if (W.method === "yarrow") {
        const k = W.y.changes.length;
        return `
        <h2 class="wz-title">大衍筮法 · 第 ${Math.min(n + 1, 6)} 爻 第 ${Math.min(k + 1, 3)} 变</h2>
        <p class="wz-sub">每点一次完成一变：分二、挂一、揲四、归奇。三变得一爻。</p>
        <div class="wz-body">${slotsHtml(n)}
          <div class="log">${W.y.log.length ? W.y.log.join("<br>") : "四十九策已备，一策置于上方不用，以象太极。"}</div>
        </div>
        <div class="wz-foot">${back}<span class="sp"></span><button class="btn" data-act="yAll" ${dis}>自动演完</button><button class="btn primary" data-act="yChange" ${dis}>演一变</button></div>`;
      }
      if (W.method === "time") return `
        <h2 class="wz-title">时间起卦</h2>
        <p class="wz-sub">默认取此刻。也可以改成事情发生或念头升起的时间。</p>
        <div class="wz-body">
          <div class="row"><input class="input" id="timeIn" type="datetime-local" value="${W.time}" /><button class="btn sm" data-act="timeNow">此刻</button></div>
          <div class="calc" id="calc">${timeCalcHtml()}</div>
          <ul class="tips"><li>时间起卦只有<b>一个变爻</b>，解读时会附上体用生克。</li></ul>
        </div>
        <div class="wz-foot">${back}<span class="sp"></span><button class="btn primary" data-act="timeCast">以此时起卦</button></div>`;

      if (W.method === "number") return `
        <h2 class="wz-title">数字起卦</h2>
        <p class="wz-sub">不要挑选，把最先浮现的数写下来。第三个数可留空。</p>
        <div class="wz-body">
          <div class="row">${[0, 1, 2].map(i => `<input class="input num" data-i="${i}" type="number" min="1" max="99999" inputmode="numeric" placeholder="${["第一个数", "第二个数", "第三个数（选填）"][i]}" value="${esc(W.nums[i])}" />`).join("")}</div>
          <div class="calc" id="calc">${numCalcHtml()}</div>
          <div><button class="btn sm" data-act="numRandom">想不出来？随机取数</button></div>
        </div>
        <div class="wz-foot">${back}<span class="sp"></span><button class="btn primary" data-act="numCast">以数起卦</button></div>`;

      return `
        <h2 class="wz-title">手动装卦</h2>
        <p class="wz-sub">按摇卦的先后，从初爻到上爻选择每一爻的结果。</p>
        <div class="wz-body">
          <div class="manual">${[5, 4, 3, 2, 1, 0].map(i => `<div class="mrow"><span>${Y.YAO_POS[i]}爻</span><div class="seg">${[6, 7, 8, 9].map(v => `<button class="${W.manual[i] === v ? "on" : ""}" data-act="manual" data-i="${i}" data-v="${v}">${Y.VAL_NAME[v]}</button>`).join("")}</div></div>`).join("")}</div>
          <ul class="tips"><li>三字 = 老阴，一背两字 = 少阳，两背一字 = 少阴，三背 = 老阳。</li></ul>
        </div>
        <div class="wz-foot">${back}<span class="sp"></span><button class="btn primary" data-act="manualCast">成卦</button></div>`;
    }

    const a = W.result;
    return `
      <h2 class="wz-title">卦已成</h2>
      <p class="wz-sub">${a.hasMove ? `${a.focus.n} 个变爻，本卦化为变卦。` : "六爻安静，无变卦。"}</p>
      <div class="wz-body">
        <div class="done-box">${fig(a.lines, { mv: a.moving })}<div><div class="nm">${a.ben.name}</div><div class="muted small">第 ${a.ben.n} 卦 · ${triLine(a.ben)}</div>${a.bian ? `<div class="small" style="margin-top:6px">之 <b>${a.bian.name}</b></div>` : ""}<div style="margin-top:6px">${lvTag(a.ben)}</div></div></div>
        <ul class="tips">
          <li><b>先看综合解读</b>，了解这一卦的大势。</li>
          <li><b>再看断辞依据</b>，那一两句卦爻辞是这一卦的重心。</li>
          <li><b>纳甲排盘</b>供进阶参看：用神旺衰决定事情成败的力度。</li>
        </ul>
      </div>
      <div class="wz-foot"><button class="btn" data-act="again">再占一卦</button><span class="sp"></span><button class="btn primary" data-act="view">查看解读</button></div>`;
  }
  function renderWizard() { wz.innerHTML = stepsHtml() + bodyHtml(); }

  function resetCast() {
    W.values = []; W.notes = []; W.busy = false; W.auto = false; W.result = null;
    W.y = { n: 49, changes: [], aside: 0, log: [] };
    hud(""); $("#reading").innerHTML = "";
  }
  function prepStage() {
    const m = W.step >= 3 ? W.method : "coin";
    stageChip(W.step >= 3 ? `卦台 · ${mth(W.method).name}` : "卦台 · 先天八卦盘");
    if (!scene) return;
    if (m === "coin") scene.setMode("coins");
    else if (m === "yarrow") scene.layStalks(49, 0, 0);
    else if (m === "manual") scene.showHex(W.manual);
    else if (m === "time") { const c = timeCalc(); scene.showHex(c ? c.r.values : []); }
    else { const c = numCalc(); scene.showHex(c ? c.r.values : []); }
  }

  async function tossOnce() {
    if (W.busy || W.values.length >= 6) return;
    W.busy = true; renderWizard(); hud("");
    const r = Y.tossCoins(); sfx.toss();
    if (scene) await scene.toss(r.backs); else await wait(320);
    W.values.push(r.value); W.notes.push(`${r.desc} · ${Y.VAL_NAME[r.value]}（${r.value}）`);
    hud(`<span class="hud-pill">${r.backs.map(b => b ? "背" : "字").join(" · ")}<b>${Y.VAL_NAME[r.value]}${r.value === 6 || r.value === 9 ? " · 变爻" : ""}</b></span>`);
    W.busy = false;
    if (W.values.length === 6) { await wait(500); finish(); } else renderWizard();
  }
  async function tossAll() {
    if (W.auto) return; W.auto = true;
    while (W.values.length < 6 && W.auto && W.step === 3) { await tossOnce(); if (W.values.length < 6) await wait(380); }
    W.auto = false; if (W.step === 3) renderWizard();
  }

  async function yChange() {
    if (W.busy || W.values.length >= 6) return;
    W.busy = true;
    const y = W.y; if (y.changes.length === 0) y.log = [];
    const c = Y.yarrowChange(y.n), k = y.changes.length + 1, fast = W.auto;
    y.log.push(`<b>第 ${k} 变</b>：${c.total} 策分为左 ${c.left}、右 ${c.right}；右挂一，左余 ${c.rl}、右余 ${c.rr}，归奇 ${c.removed} 策，余 <b>${c.rest}</b>。`);
    renderWizard(); sfx.tick();
    if (scene) { scene.layStalks(c.left, c.right, y.aside); await wait(fast ? 380 : 720); scene.layStalks(c.left - c.rl, c.right - 1 - c.rr, y.aside + c.removed); sfx.tick(); await wait(fast ? 320 : 600); }
    y.aside += c.removed; y.n = c.rest; y.changes.push(c);
    if (scene) scene.layStalks(c.rest, 0, y.aside);
    if (y.changes.length === 3) {
      const v = y.n / 4;
      W.values.push(v); W.notes.push(`三变余 ${y.n} 策 ÷ 4 = ${v} · ${Y.VAL_NAME[v]}`);
      y.log.push(`三变既毕，余 ${y.n} 策，${y.n} ÷ 4 = <b>${v}</b>，得<b>${Y.VAL_NAME[v]}</b>${v === 6 || v === 9 ? "（变爻）" : ""}。`);
      hud(`<span class="hud-pill">${Y.YAO_POS[W.values.length - 1]}爻<b>${Y.VAL_NAME[v]}</b></span>`);
      renderWizard(); await wait(fast ? 420 : 800);
      W.y = { n: 49, changes: [], aside: 0, log: y.log };
      if (W.values.length < 6 && scene) scene.layStalks(49, 0, 0);
    }
    W.busy = false;
    if (W.values.length === 6) finish(); else renderWizard();
  }
  async function yAll() {
    if (W.auto) return; W.auto = true;
    while (W.values.length < 6 && W.auto && W.step === 3) { await yChange(); await wait(120); }
    W.auto = false; if (W.step === 3) renderWizard();
  }

  function finish(ts) {
    const cast = { id: Date.now(), method: W.method, values: W.values.slice(), q: W.q.trim(), cat: W.cat, ts: ts || Date.now(), notes: W.notes.slice() };
    const list = store.get("yi.history", []); list.unshift(cast); store.set("yi.history", list.slice(0, 60));
    showResult(cast, true);
  }
  function showResult(cast, fresh) {
    W.result = Y.analyze(cast); W.step = 4; W.method = cast.method; W.auto = false; W.busy = false;
    const a = W.result;
    renderWizard(); renderReading(a);
    stageChip(`卦台 · ${a.ben.name}`);
    const delay = fresh && (cast.method === "coin" || cast.method === "yarrow") ? 900 : 0;
    setTimeout(() => { if (W.result === a) { scene && scene.showHex(cast.values); hud(`<span class="hud-pill">${a.ben.name}${a.bian ? `<b>之 ${a.bian.name}</b>` : "<b>静卦</b>"}</span>`); } }, delay);
    if (fresh) { sfx.chime(); if (window.innerWidth < 1080) setTimeout(() => $("#reading").scrollIntoView({ behavior: "smooth" }), delay + 500); }
  }

  wz.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
    const act = b.dataset.act, v = b.dataset.v;
    if (act === "cat") { W.cat = v; renderWizard(); }
    else if (act === "method") { W.method = v; renderWizard(); }
    else if (act === "go") { W.auto = false; if (+v < 3) resetCast(); W.step = +v; renderWizard(); prepStage(); }
    else if (act === "start") { resetCast(); W.step = 3; renderWizard(); prepStage(); }
    else if (act === "toss") tossOnce();
    else if (act === "tossAll") tossAll();
    else if (act === "yChange") yChange();
    else if (act === "yAll") yAll();
    else if (act === "timeNow") { const d = new Date(); W.time = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; renderWizard(); prepStage(); }
    else if (act === "timeCast") {
      const c = timeCalc(); if (!c) return toast("请选择有效的时间");
      W.values = c.r.values; W.notes = [timeCalcHtml().replace(/<br>/g, "\n").replace(/<[^>]+>/g, "")]; finish(c.d.getTime());
    }
    else if (act === "numRandom") { W.nums = [0, 0, 0].map(() => String(1 + Math.floor(Math.random() * 999))); renderWizard(); prepStage(); }
    else if (act === "numCast") {
      const c = numCalc(); if (!c) return toast("请至少填写前两个正整数");
      W.values = c.r.values; W.notes = [numCalcHtml().replace(/<br>/g, "\n").replace(/<[^>]+>/g, "")]; finish();
    }
    else if (act === "manual") { W.manual[+b.dataset.i] = +v; renderWizard(); prepStage(); }
    else if (act === "manualCast") { W.values = W.manual.slice(); W.notes = W.values.map(x => Y.VAL_NAME[x]); finish(); }
    else if (act === "again") { resetCast(); W.step = 1; W.q = ""; renderWizard(); prepStage(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (act === "view") $("#reading").scrollIntoView({ behavior: "smooth" });
  });
  wz.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "q") W.q = t.value;
    else if (t.id === "timeIn") { W.time = t.value; $("#calc").innerHTML = timeCalcHtml(); prepStage(); }
    else if (t.classList.contains("num")) { W.nums[+t.dataset.i] = t.value; $("#calc").innerHTML = numCalcHtml(); prepStage(); }
  });

  /* =====================================================================
     卦象解读
     ===================================================================== */
  function hexBox(h, cap, o = {}) {
    return `<button class="figbox" data-hex="${h.n}">${fig(o.lines || h.lines, { mv: o.mv, cls: o.cls || "" })}<b>${h.name}</b><span class="cap">${cap}</span></button>`;
  }
  function yaoListHtml(h, mv, mainIdx) {
    let s = `<div class="yaolist">`;
    for (let i = 5; i >= 0; i--) s += `<div class="yao-row ${mv && mv[i] ? "mv" : ""}"><span class="pn">${Y.yaoName(i, h.lines[i])}${mainIdx === i ? " ●" : ""}</span>${fig([h.lines[i]], { mv: [mv && mv[i]] })}<span class="classic">${h.yao[i]}</span></div>`;
    if (Y.YONG[h.n]) s += `<div class="yao-row"><span class="pn">${h.n === 1 ? "用九" : "用六"}</span><span></span><span class="classic">${Y.YONG[h.n].slice(3)}</span></div>`;
    return s + `</div>`;
  }
  function renderReading(a) {
    const c = a.cast, d = new Date(c.ts), ben = a.ben, bian = a.bian, m = mth(c.method);
    const mainYao = a.focus.items.find(x => x.main && x.kind === "yao" && x.from === "ben");
    const T = a.table;
    let h = `<div class="card rd-head">
      <div class="rd-main">
        <span class="chip">${m.name}${c.q ? " · " + a.cat.name : ""}</span>
        <h2 style="margin-top:10px">${ben.name}${bian ? `<small>之</small>${bian.name}` : `<small>· 静卦</small>`}</h2>
        <div class="rd-meta">${c.q ? `所问：<b>${esc(c.q)}</b><br>` : ""}${fmtTime(d)}${a.lunar ? " · 农历" + a.lunar.text : ""}<br>${a.gz.text} · 旬空 ${a.gz.void}</div>
      </div>
      <div class="rd-figs">${hexBox(ben, "本卦 · 现状", { mv: a.moving, cls: "xl" })}${bian ? `<span class="fig-arrow">→</span>${hexBox(bian, "变卦 · 去向", { cls: "xl" })}` : ""}</div>
    </div><div class="rd-grid">`;

    h += `<div class="card rd-card wide"><h3>综合解读 ${lvTag(ben)}${bian ? `<span class="muted small">→</span>${lvTag(bian)}` : ""}</h3>${a.summary.map(p => `<p>${esc(p)}</p>`).join("")}</div>`;

    h += `<div class="card rd-card"><h3>断辞依据 <span class="chip">${a.focus.n} 爻变</span></h3><p class="muted">${a.focus.text}</p>` +
      a.focus.items.map(it => `<div class="focus ${it.main ? "" : "minor"}"><div class="lb">${it.label}${it.main ? " · 主断" : " · 参看"}</div><div class="classic">${it.text}</div></div>`).join("") + `</div>`;

    const names = ["事业", "财运", "感情", "健康"];
    h += `<div class="card rd-card"><h3>分项提示</h3><div class="advs">${names.map((n, i) => `<div class="adv ${a.cat.adv === i ? "on" : ""}"><div class="k">${n}</div>${ben.adv[i]}</div>`).join("")}</div><p class="muted small" style="margin-top:10px">关键词：${ben.kw}</p></div>`;

    h += `<div class="card rd-card"><h3>本卦 · ${ben.name} <span class="chip">第 ${ben.n} 卦 · ${triLine(ben)}</span></h3>
      <div class="sub">卦辞</div><div class="classic">${ben.gua}</div>
      <div class="sub">大象</div><div class="classic">${ben.xiang}</div>
      <div class="sub">意象</div><p>${ben.img}</p>
      <div class="sub">白话</div><p>${ben.gist}</p></div>`;

    h += bian ? `<div class="card rd-card"><h3>变卦 · ${bian.name} <span class="chip">第 ${bian.n} 卦 · ${triLine(bian)}</span></h3>
      <div class="sub">卦辞</div><div class="classic">${bian.gua}</div>
      <div class="sub">大象</div><div class="classic">${bian.xiang}</div>
      <div class="sub">意象</div><p>${bian.img}</p>
      <div class="sub">白话</div><p>${bian.gist}</p></div>`
      : `<div class="card rd-card"><h3>静卦</h3><p>六爻都是少阳、少阴，没有变爻，所以没有变卦。</p><p>这表示事情眼下比较稳定，短期内不会有大的转折。吉凶就看本卦的卦辞，以及你在这个局面里怎么应对。</p><div class="sub">可以参看</div><p class="muted">互卦显示事情内部正在酝酿的过程，错卦与综卦提供相反和对面的视角。</p></div>`;

    h += `<div class="card rd-card"><h3>六爻爻辞 <span class="chip">红色为变爻</span></h3>${yaoListHtml(ben, a.moving, mainYao ? mainYao.idx : -1)}</div>`;

    h += `<div class="card rd-card"><h3>互 · 错 · 综</h3><div class="rels">${hexBox(a.hu, "互卦 · 内在过程", { cls: "s" })}${hexBox(a.cuo, "错卦 · 反面", { cls: "s" })}${hexBox(a.zong, "综卦 · 对方视角", { cls: "s" })}</div>
      ${a.tiyong ? `<div class="sub">体用</div><p>体卦 <b>${a.tiyong.ti.name}</b>（${a.tiyong.ti.wx}）为自己，用卦 <b>${a.tiyong.yong.name}</b>（${a.tiyong.yong.wx}）为所问之事：<b>${a.tiyong.rel}</b>。${a.tiyong.verdict}</p>` : ""}
      <div class="sub">互卦提示</div><p>${a.hu.gist}</p></div>`;

    h += `<div class="card rd-card wide"><h3>纳甲排盘 <span class="chip">${ben.palace}宫 · ${Y.GEN[ben.gen]} · 属${T.palaceWx}</span></h3>
      <div class="kv"><span>年<b>${a.gz.year}</b></span><span>月建<b>${a.gz.month}</b></span><span>日辰<b>${a.gz.day}</b></span><span>时<b>${a.gz.hour}</b></span><span>旬空<b>${a.gz.void}</b></span><span>世爻<b>${Y.YAO_POS[ben.shi - 1]}爻</b></span><span>应爻<b>${Y.YAO_POS[ben.ying - 1]}爻</b></span></div>
      <div class="najia-wrap"><table class="najia"><tr><th>六神</th><th>爻位</th><th>本卦</th><th>六亲 · 纳甲</th><th>世应</th><th>变爻</th><th>伏神</th></tr>` +
      T.rows.slice().reverse().map(r => `<tr class="${r.moving ? "mv" : ""}"><td>${r.spirit}</td><td>${r.pos}</td><td>${fig([r.yang], { mv: [r.moving] })}</td><td><b>${r.kin}</b> ${r.stem}${r.branch}${r.wx}${r.void ? ` <span class="muted small">空</span>` : ""}</td><td>${r.shi ? `<span class="su">世</span>` : r.ying ? `<span class="su y">应</span>` : ""}</td><td>${r.to ? `${r.yang ? "○" : "✕"} → ${r.to.kin} ${r.to.branch}${r.to.wx}` : ""}</td><td class="muted">${r.hidden ? `${r.hidden.kin} ${r.hidden.branch}${r.hidden.wx}` : ""}</td></tr>`).join("") +
      `</table></div>
      <div class="sub">用神 · ${a.cat.name}</div><p class="muted">${a.cat.hint}</p><ul class="plain" style="margin-top:8px">${a.yongshen.map(y => `<li>${y.text}</li>`).join("")}</ul></div>`;

    h += `<div class="card rd-card wide"><h3>起卦记录 <span class="chip">${m.name}</span></h3>` +
      (c.notes.length === 6 ? `<div class="kv">${c.notes.map((n, i) => `<span>${Y.YAO_POS[i]}爻<b>${esc(n)}</b></span>`).join("")}</div>` : `<p class="muted" style="white-space:pre-line">${esc(c.notes.join("\n"))}</p>`) +
      `<p class="muted small">卦象给出的是“理”与“势”，不是定数。同一卦落在不同的事上取义不同，请结合自己的实际处境体会；重大决定请以专业意见为准。</p></div>`;

    h += `</div><div class="rd-actions"><button class="btn" data-ract="copy">复制解读</button><button class="btn" data-ract="export">导出 .txt</button><button class="btn primary" data-ract="again">再占一卦</button></div>`;
    $("#reading").innerHTML = h;
  }

  function reportText(a) {
    const c = a.cast, L = [], bar = (l, m) => (l ? "━━━━━━━" : "━━━  ━━━") + (m ? (l ? "  ○" : "  ✕") : "");
    const draw = (lines, mv) => { for (let i = 5; i >= 0; i--) L.push(`  ${Y.yaoName(i, lines[i])}  ${bar(lines[i], mv && mv[i])}`); };
    L.push("六爻占卦解读", "━━━━━━━━━━━━━━━━━━━━━━━━");
    L.push(`所问：${c.q || "（未填写）"}（${a.cat.name}）`, `时间：${fmtTime(new Date(c.ts))}${a.lunar ? "  农历" + a.lunar.text : ""}`, `干支：${a.gz.text}  旬空${a.gz.void}`, `方式：${mth(c.method).name}`, "");
    L.push(`【本卦】${a.ben.name}（第${a.ben.n}卦 · ${triLine(a.ben)}）`); draw(a.lines, a.moving);
    L.push(`卦辞：${a.ben.gua}`, `大象：${a.ben.xiang}`, `白话：${a.ben.gist}`, "");
    if (a.bian) { L.push(`【变卦】${a.bian.name}（第${a.bian.n}卦 · ${triLine(a.bian)}）`); draw(a.bianLines); L.push(`卦辞：${a.bian.gua}`, `大象：${a.bian.xiang}`, `白话：${a.bian.gist}`, ""); }
    else L.push("【静卦】六爻安静，无变卦。", "");
    L.push("【断辞依据】" + a.focus.text); a.focus.items.forEach(it => L.push(`  ${it.main ? "主断" : "参看"} · ${it.label}：${it.text}`)); L.push("");
    L.push("【综合解读】"); a.summary.forEach(s => L.push("  " + s)); L.push("");
    L.push(`【纳甲排盘】${a.ben.palace}宫${Y.GEN[a.ben.gen]}卦`);
    a.table.rows.slice().reverse().forEach(r => L.push(`  ${r.spirit} ${r.pos} ${r.kin}${r.stem}${r.branch}${r.wx}${r.shi ? " 世" : r.ying ? " 应" : ""}${r.to ? ` → ${r.to.kin}${r.to.branch}${r.to.wx}` : ""}${r.void ? " (空)" : ""}`));
    L.push(`用神（${a.cat.name}）：`); a.yongshen.forEach(y => L.push("  " + y.text)); L.push("");
    L.push(`【互卦】${a.hu.name}  【错卦】${a.cuo.name}  【综卦】${a.zong.name}`, "━━━━━━━━━━━━━━━━━━━━━━━━", "卦象示理与势，不作定数，仅供研习参考。");
    return L.join("\n");
  }
  $("#reading").addEventListener("click", async e => {
    const hb = e.target.closest("[data-hex]"); if (hb) return openHex(+hb.dataset.hex);
    const b = e.target.closest("[data-ract]"); if (!b || !W.result) return;
    const act = b.dataset.ract;
    if (act === "again") return $('[data-act="again"]', wz) ? $('[data-act="again"]', wz).click() : null;
    const txt = reportText(W.result);
    if (act === "copy") { try { await navigator.clipboard.writeText(txt); toast("已复制到剪贴板"); } catch (err) { toast("复制失败，请改用导出"); } }
    else {
      const url = URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/plain;charset=utf-8" })), a = document.createElement("a");
      a.href = url; a.download = `六爻_${W.result.ben.name}_${fmtTime(new Date(W.result.cast.ts)).replace(/[-: ]/g, "")}.txt`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    }
  });

  /* =====================================================================
     卦详情弹层
     ===================================================================== */
  const modal = $("#modal");
  function openHex(n) {
    const h = Y.byNum(n); if (!h) return;
    const rel = [["错卦", Y.hexByLines(Y.cuo(h.lines))], ["综卦", Y.hexByLines(Y.zong(h.lines))], ["互卦", Y.hexByLines(Y.hu(h.lines))]];
    const names = ["事业", "财运", "感情", "健康"];
    $("#modalBody").innerHTML = `
      <div class="md-head">${fig(h.lines, { cls: "xl" })}<div><h2>${h.name}</h2><div class="sub">第 ${h.n} 卦 · ${Y.TRI[h.upper].sym} ${triLine(h)} ${Y.TRI[h.lower].sym}</div><div class="sub">${h.palace}宫${Y.GEN[h.gen]}卦 · 世在${Y.YAO_POS[h.shi - 1]}爻 · ${h.kw}</div><div style="margin-top:8px">${lvTag(h)}</div></div></div>
      <div class="md-sec"><h4>卦辞</h4><div class="classic">${h.gua}</div></div>
      <div class="md-sec"><h4>大象传</h4><div class="classic">${h.xiang}</div></div>
      <div class="md-sec"><h4>意象</h4><p>${h.img}</p></div>
      <div class="md-sec"><h4>白话提要</h4><p>${h.gist}</p></div>
      <div class="md-sec"><h4>六爻爻辞（自上而下）</h4>${yaoListHtml(h)}</div>
      <div class="md-sec"><h4>分项提示</h4><div class="advs">${names.map((k, i) => `<div class="adv"><div class="k">${k}</div>${h.adv[i]}</div>`).join("")}</div></div>
      <div class="md-sec"><h4>相关的卦</h4><div class="rels">${rel.map(([k, x]) => `<button class="figbox" data-hex="${x.n}">${fig(x.lines, { cls: "s" })}<b>${x.name}</b><span class="cap">${k}</span></button>`).join("")}</div></div>
      <div class="md-nav"><button class="btn sm" data-hex="${h.n === 1 ? 64 : h.n - 1}">← 第 ${h.n === 1 ? 64 : h.n - 1} 卦</button><button class="btn sm" data-hex="${h.n === 64 ? 1 : h.n + 1}">第 ${h.n === 64 ? 1 : h.n + 1} 卦 →</button></div>`;
    modal.hidden = false; $(".modal-card", modal).scrollTop = 0; document.body.style.overflow = "hidden";
  }
  function closeModal() { modal.hidden = true; document.body.style.overflow = ""; }
  modal.addEventListener("click", e => { if (e.target === modal) return closeModal(); const b = e.target.closest("[data-hex]"); if (b) openHex(+b.dataset.hex); });
  $("#modalX").onclick = closeModal;
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) closeModal(); });

  /* =====================================================================
     太极生卦
     ===================================================================== */
  const TAIJI = `<svg class="tj" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#fff" stroke="#2a2623" stroke-width="3"/><path d="M50 2a48 48 0 0 1 0 96a24 24 0 0 1 0-48a24 24 0 0 0 0-48z" fill="#2a2623"/><circle cx="50" cy="26" r="7" fill="#2a2623"/><circle cx="50" cy="74" r="7" fill="#fff"/></svg>`;
  const STAGES = [
    { name: "太极", title: "太极", quote: "易有太极。", text: "天地未分之前，阴阳浑然一体，尚无对待。它不是“无”，而是一切变化的总根源。图中以一整格表示。" },
    { name: "两仪", title: "两仪 · 阴阳", quote: "是生两仪。", text: "太极一动而分阴阳。阳以一条连线 ⚊ 表示，主刚、动、明；阴以断线 ⚋ 表示，主柔、静、暗。白格为阳，墨格为阴。" },
    { name: "四象", title: "四象", quote: "两仪生四象。", text: "阳上再加一阳一阴，阴上再加一阳一阴，得到两画的四种组合：太阳、少阴、少阳、太阴。对应四时：夏、春、秋、冬。" },
    { name: "八卦", title: "八卦", quote: "四象生八卦。", text: "四象之上各再加一阳一阴，成三画之卦八个：乾、兑、离、震、巽、坎、艮、坤。这个从左到右的次序就是“先天数”一到八。" },
    { name: "六十四卦", title: "六十四卦", quote: "八卦成列，因而重之。", text: "继续一分为二：四画十六、五画三十二、六画六十四。等价的说法是八卦两两相叠，8 × 8 = 64。最后一行从左到右即邵雍先天六十四卦次序，自乾始，至坤终。" }
  ];
  const LEVELS = [
    { k: 0, label: "太极", sub: "一", stage: 0 }, { k: 1, label: "两仪", sub: "一画 · 二", stage: 1 }, { k: 2, label: "四象", sub: "二画 · 四", stage: 2 },
    { k: 3, label: "八卦", sub: "三画 · 八", stage: 3 }, { k: 4, label: "", sub: "十六", stage: 4, thin: 1 }, { k: 5, label: "", sub: "三十二", stage: 4, thin: 1 },
    { k: 6, label: "六十四卦", sub: "六画", stage: 4 }
  ];
  const NAME2 = ["阳", "阴"], NAME4 = ["太阳", "少阴", "少阳", "太阴"];
  const bitsOf = (k, i) => Array.from({ length: k }, (_, j) => ((i >> (k - 1 - j)) & 1) ? 0 : 1);
  const cellName = (k, i) => k === 0 ? "太极" : k === 1 ? NAME2[i] : k === 2 ? NAME4[i] : k === 3 ? Y.TRIGRAMS[i].name : k === 6 ? Y.hexByLines(bitsOf(6, i)).s : `${"四五"[k - 4]}画之象`;
  let evoStage = 4, evoTimer = null;

  function buildOrigin() {
    $("#evoSeg").innerHTML = STAGES.map((s, i) => `<button data-s="${i}">${s.name}</button>`).join("");
    $("#evoChart").innerHTML = LEVELS.map(L => {
      const n = 1 << L.k; let cells = "";
      for (let i = 0; i < n; i++) {
        const yin = L.k > 0 && (i & 1), b = bitsOf(L.k, i);
        const inner = L.k === 0 ? TAIJI + "<span>太极</span>" : L.thin ? "" : L.k === 6 ? fig(b) : fig(b, { cls: "xs" }) + `<span>${cellName(L.k, i)}</span>`;
        cells += `<div class="evo-cell ${yin ? "yin" : ""} ${L.thin ? "thin" : ""} ${L.k === 6 ? "h64" : ""}" data-k="${L.k}" data-i="${i}">${inner}</div>`;
      }
      return `<div class="evo-row" data-stage="${L.stage}"><div class="rl">${L.label ? `<b>${L.label}</b>` : ""}<span>${L.sub}</span></div><div class="evo-cells" style="grid-template-columns:repeat(${n},1fr)">${cells}</div></div>`;
    }).join("");
    setEvo(4);

    $("#evoSeg").onclick = e => { const b = e.target.closest("button"); if (b) { stopPlay(); setEvo(+b.dataset.s); } };
    $("#evoPlay").onclick = () => {
      if (evoTimer) return stopPlay();
      let s = 0; setEvo(0); $("#evoPlay").textContent = "■ 停止";
      evoTimer = setInterval(() => { s++; setEvo(s); if (s >= 4) stopPlay(); }, 1500);
    };
    const chart = $("#evoChart");
    chart.addEventListener("mouseover", e => { const c = e.target.closest(".evo-cell"); if (c) hoverCell(+c.dataset.k, +c.dataset.i); });
    chart.addEventListener("mouseleave", () => { chart.classList.remove("hov"); $$(".evo-cell.hl,.evo-cell.me", chart).forEach(x => x.classList.remove("hl", "me")); stageInfo(); });
    chart.addEventListener("click", e => {
      const c = e.target.closest(".evo-cell"); if (!c) return;
      if (+c.dataset.k === 6) openHex(Y.hexByLines(bitsOf(6, +c.dataset.i)).n); else hoverCell(+c.dataset.k, +c.dataset.i);
    });

    $("#triGrid").innerHTML = Y.TRIGRAMS.map(t => `<div class="card tri-card"><div class="th">${fig(t.bits)}<div class="nm">${t.name}<small>${t.sym} ${t.nature} · 先天数 ${t.num}</small></div></div><p>${t.desc}</p>
      <dl><div><dt>卦德</dt><dd>${t.virtue}</dd></div><div><dt>五行</dt><dd>${t.wx}</dd></div><div><dt>家人</dt><dd>${t.family}</dd></div><div><dt>身体</dt><dd>${t.body}</dd></div><div><dt>动物</dt><dd>${t.animal}</dd></div><div><dt>方位</dt><dd>${t.dir}</dd></div></dl></div>`).join("");

    const C = { up: 7, lo: 0 };
    const drawCombine = () => {
      const up = Y.TRIGRAMS[C.up], lo = Y.TRIGRAMS[C.lo], h = Y.hexByLines(lo.bits.concat(up.bits));
      const btns = (key, cur) => `<div class="tri-btns">${Y.TRIGRAMS.map((t, i) => `<button class="tri-btn ${i === cur ? "on" : ""}" data-k="${key}" data-i="${i}">${fig(t.bits)}${t.name}</button>`).join("")}</div>`;
      $("#combine").innerHTML = `<div class="pick"><div><div class="label">上卦（外卦）· ${up.name}为${up.nature}</div>${btns("up", C.up)}</div><div><div class="label">下卦（内卦）· ${lo.name}为${lo.nature}</div>${btns("lo", C.lo)}</div></div>
        <div class="res">${fig(h.lines, { cls: "xl" })}<div><div class="nm">${h.name}</div><div class="muted small">第 ${h.n} 卦 · ${h.kw}</div></div><button class="btn sm" data-hex="${h.n}">查看详解</button></div>`;
    };
    $("#combine").onclick = e => {
      const hx = e.target.closest("[data-hex]"); if (hx) return openHex(+hx.dataset.hex);
      const b = e.target.closest(".tri-btn"); if (b) { C[b.dataset.k] = +b.dataset.i; drawCombine(); }
    };
    drawCombine();
  }
  function stopPlay() { clearInterval(evoTimer); evoTimer = null; $("#evoPlay").textContent = "▶ 演示演化"; }
  function setEvo(s) {
    evoStage = s;
    $$("#evoSeg button").forEach((b, i) => b.classList.toggle("on", i === s));
    $$("#evoChart .evo-row").forEach(r => r.classList.toggle("off", +r.dataset.stage > s));
    stageInfo();
  }
  function stageInfo() {
    const s = STAGES[evoStage];
    $("#evoInfo").innerHTML = `<h3>${s.title}</h3><div class="classic">${s.quote}</div><p>${s.text}</p><p class="muted small" style="margin-top:8px">把鼠标移到任意一格，可以看到它从太极一路分化而来的路径，以及它继续分出的后代。</p>`;
  }
  function hoverCell(k, i) {
    const chart = $("#evoChart"); chart.classList.add("hov");
    $$(".evo-cell", chart).forEach(c => {
      const m = +c.dataset.k, j = +c.dataset.i;
      const rel = m <= k ? j === (i >> (k - m)) : i === (j >> (m - k));
      c.classList.toggle("hl", rel); c.classList.toggle("me", m === k && j === i);
    });
    const b = bitsOf(k, i), path = []; for (let m = 1; m <= Math.min(k, 3); m++) path.push(cellName(m, i >> (k - m)));
    let body;
    if (k === 0) body = `<p>阴阳未分的整体。其下所有的格子，都从这里一分为二而来。</p>`;
    else if (k === 6) {
      const h = Y.hexByLines(b);
      body = `${fig(b)}<p><b>${h.name}</b> · 第 ${h.n} 卦（文王序），先天序第 ${i + 1}。</p><p>下卦${h.lower}、上卦${h.upper}。${h.gist}</p><p class="muted small" style="margin-top:8px">点击查看卦爻辞。</p>`;
    } else body = `${fig(b)}<p>自下而上：${b.map(x => x ? "阳" : "阴").join("、")}。</p><p>在「${k === 1 ? "太极" : cellName(k - 1, i >> 1)}」之上加一${b[k - 1] ? "阳" : "阴"}爻而成。</p>` + (k === 3 ? `<p>${Y.TRIGRAMS[i].desc}</p>` : "");
    $("#evoInfo").innerHTML = `<h3>${cellName(k, i)}</h3><p class="muted small">太极${path.length ? " → " + path.join(" → ") : ""}${k > 3 ? " → …" : ""}</p>${body}`;
  }

  /* =====================================================================
     六十四卦图鉴
     ===================================================================== */
  let hexView = "seq";
  const hexCard = (h, extra = "") => `<button class="hex-card" data-hex="${h.n}"><span class="no">${pad(h.n)}</span>${fig(h.lines)}<span class="nm">${h.s}</span><span class="fn">${h.name}</span>${extra}</button>`;
  function renderHexList() {
    const q = $("#hexSearch").value.trim(), box = $("#hexList");
    if (q) {
      const list = Y.HEX.filter(h => h.name.includes(q) || String(h.n) === q || h.kw.includes(q) || h.gist.includes(q) || h.gua.includes(q));
      box.innerHTML = list.length ? `<div class="hex-grid">${list.map(h => hexCard(h)).join("")}</div>` : `<div class="blank">没有找到与“${esc(q)}”相关的卦。</div>`;
      return;
    }
    if (hexView === "seq") box.innerHTML = `<div class="hex-grid">${Y.HEX.map(h => hexCard(h)).join("")}</div>`;
    else if (hexView === "matrix") {
      const T = Y.TRIGRAMS;
      box.innerHTML = `<div class="card matrix-wrap"><table class="matrix"><tr><th><small>下卦 ↓　上卦 →</small></th>${T.map(t => `<th>${t.sym} ${t.name}<small>${t.nature}</small></th>`).join("")}</tr>` +
        T.map(lo => `<tr><th>${lo.sym} ${lo.name}<small>${lo.nature}</small></th>${T.map(up => { const h = Y.hexByLines(lo.bits.concat(up.bits)); return `<td><button data-hex="${h.n}">${fig(h.lines)}${h.s}</button></td>`; }).join("")}</tr>`).join("") + `</table></div>`;
    } else box.innerHTML = `<div class="palace">${Y.PALACES.map(p => `<h3>${p.name}宫<small>五行属${p.wx} · 自本宫卦起，初爻至五爻依次而变，再游魂、归魂</small></h3><div class="hex-grid">${p.list.map(h => hexCard(h, `<span class="gen">${Y.GEN[h.gen]}</span>`)).join("")}</div>`).join("")}</div>`;
  }
  $("#hexSearch").addEventListener("input", renderHexList);
  $("#hexView").onclick = e => { const b = e.target.closest("button"); if (!b) return; hexView = b.dataset.v; $$("#hexView button").forEach(x => x.classList.toggle("on", x === b)); $("#hexSearch").value = ""; renderHexList(); };
  $("#hexList").addEventListener("click", e => { const b = e.target.closest("[data-hex]"); if (b) openHex(+b.dataset.hex); });

  /* =====================================================================
     记录
     ===================================================================== */
  function renderHistory() {
    const list = store.get("yi.history", []), box = $("#historyList");
    if (!list.length) { box.innerHTML = `<div class="card blank">还没有占卦记录。<br><a class="btn primary" style="margin-top:16px" href="#/cast">去起一卦</a></div>`; return; }
    box.innerHTML = `<div class="hist">` + list.map(c => {
      const lines = c.values.map(v => v % 2), mv = c.values.map(v => v === 6 || v === 9), ben = Y.hexByLines(lines);
      const bian = mv.some(Boolean) ? Y.hexByLines(lines.map((l, i) => mv[i] ? 1 - l : l)) : null;
      return `<div class="card hist-row" data-id="${c.id}">${fig(lines, { mv })}<div class="hm"><div class="hq">${esc(c.q || "（未填写所问之事）")}</div><div class="hs">${ben.name}${bian ? " 之 " + bian.name : " · 静卦"} · ${mth(c.method).name} · ${fmtTime(new Date(c.ts))}</div></div><button class="btn sm text" data-del="${c.id}">删除</button></div>`;
    }).join("") + `</div><div class="rd-actions"><button class="btn" id="histClear">清空全部记录</button></div>`;
  }
  $("#historyList").addEventListener("click", e => {
    const list = store.get("yi.history", []);
    const del = e.target.closest("[data-del]");
    if (del) { store.set("yi.history", list.filter(c => String(c.id) !== del.dataset.del)); return renderHistory(); }
    if (e.target.id === "histClear") { if (confirm("确定清空全部占卦记录吗？此操作不可恢复。")) { store.set("yi.history", []); renderHistory(); } return; }
    const row = e.target.closest(".hist-row"); if (!row) return;
    const c = list.find(x => String(x.id) === row.dataset.id); if (!c) return;
    W.q = c.q; W.cat = c.cat; location.hash = "#/cast"; showResult(c, false);
    setTimeout(() => window.scrollTo({ top: 0 }), 30);
  });

  /* ---------- 路由 ---------- */
  const PAGES = ["cast", "origin", "hexagrams", "learn", "history"];
  let built = {};
  function route() {
    const r = (location.hash.replace(/^#\/?/, "") || "cast").split("/")[0], page = PAGES.includes(r) ? r : "cast";
    PAGES.forEach(p => $("#page-" + p).hidden = p !== page);
    $$("#navLinks a").forEach(a => a.classList.toggle("on", a.dataset.r === page));
    if (scene) scene.setRunning(page === "cast");
    if (page === "origin" && !built.origin) { buildOrigin(); built.origin = 1; }
    if (page === "hexagrams" && !built.hex) { renderHexList(); built.hex = 1; }
    if (page === "history") renderHistory();
    if (page !== "cast") { W.auto = false; window.scrollTo({ top: 0 }); }
  }
  window.addEventListener("hashchange", route);
  renderWizard(); prepStage(); route();
})();
