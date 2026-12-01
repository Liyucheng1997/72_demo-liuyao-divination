/* 易学核心：八卦/六十四卦查表、错综互、八宫世应、纳甲六亲六神、干支历、五种起卦算法、断卦分析 */
(function (root) {
  const { HEX, YONG, TRIGRAMS } = root.YI_DATA;

  /* ---------- 八卦 ---------- */
  const TRI = {};
  TRIGRAMS.forEach((t, i) => {
    t.idx = i; t.num = i + 1;
    t.bits = [(i & 4) ? 0 : 1, (i & 2) ? 0 : 1, (i & 1) ? 0 : 1];   // 自下而上
    TRI[t.name] = t;
  });
  const triByBits = (a, b, c) => TRIGRAMS[(a ? 0 : 4) + (b ? 0 : 2) + (c ? 0 : 1)];

  /* ---------- 六十四卦 ---------- */
  const BY_KEY = {}, BY_NUM = {};
  HEX.forEach(h => {
    h.lines = TRI[h.lower].bits.concat(TRI[h.upper].bits);
    h.key = h.lines.join("");
    BY_KEY[h.key] = h; BY_NUM[h.n] = h;
  });
  const hexByLines = lines => BY_KEY[lines.join("")];
  const cuo = lines => lines.map(l => 1 - l);                       // 错卦：六爻皆反
  const zong = lines => lines.slice().reverse();                    // 综卦：上下颠倒
  const hu = lines => [lines[1], lines[2], lines[3], lines[2], lines[3], lines[4]]; // 互卦

  /* ---------- 八宫 · 世应 ---------- */
  const GEN = ["本宫", "一世", "二世", "三世", "四世", "五世", "游魂", "归魂"];
  const SHI = [6, 1, 2, 3, 4, 5, 4, 3];
  const PALACES = [];
  ["乾", "坎", "艮", "震", "巽", "离", "坤", "兑"].forEach(name => {
    const t = TRI[name];
    let cur = t.bits.concat(t.bits);
    const list = [];
    const put = g => {
      const h = hexByLines(cur);
      h.palace = name; h.gen = g; h.shi = SHI[g]; h.ying = ((SHI[g] + 2) % 6) + 1;
      list.push(h);
    };
    put(0);
    for (let i = 0; i < 5; i++) { cur = cur.slice(); cur[i] = 1 - cur[i]; put(i + 1); }
    cur = cur.slice(); cur[3] = 1 - cur[3]; put(6);
    cur = cur.slice(); for (let i = 0; i < 3; i++) cur[i] = t.bits[i]; put(7);
    PALACES.push({ name, wx: t.wx, list });
  });

  /* ---------- 干支五行 ---------- */
  const STEMS = "甲乙丙丁戊己庚辛壬癸", BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
  const WX = ["木", "火", "土", "金", "水"];
  const BRANCH_WX = "水土木木土火火土金金土水";
  const sheng = (a, b) => (WX.indexOf(a) + 1) % 5 === WX.indexOf(b);   // a 生 b
  const ke = (a, b) => (WX.indexOf(a) + 2) % 5 === WX.indexOf(b);      // a 克 b
  const NAJIA = {
    乾: ["甲壬", "子寅辰", "午申戌"], 坤: ["乙癸", "未巳卯", "丑亥酉"],
    震: ["庚庚", "子寅辰", "午申戌"], 巽: ["辛辛", "丑亥酉", "未巳卯"],
    坎: ["戊戊", "寅辰午", "申戌子"], 离: ["己己", "卯丑亥", "酉未巳"],
    艮: ["丙丙", "辰午申", "戌子寅"], 兑: ["丁丁", "巳卯丑", "亥酉未"]
  };
  const SPIRITS = ["青龙", "朱雀", "勾陈", "螣蛇", "白虎", "玄武"];
  const SPIRIT_START = [0, 0, 1, 1, 2, 3, 4, 4, 5, 5];   // 按日干
  const YAO_POS = ["初", "二", "三", "四", "五", "上"];
  const yaoName = (i, yang) => (i === 0 || i === 5) ? YAO_POS[i] + (yang ? "九" : "六") : (yang ? "九" : "六") + YAO_POS[i];

  function kin(palaceWx, wx) {
    if (palaceWx === wx) return "兄弟";
    if (sheng(palaceWx, wx)) return "子孙";
    if (sheng(wx, palaceWx)) return "父母";
    if (ke(palaceWx, wx)) return "妻财";
    return "官鬼";
  }
  function lineNajia(hex, i) {
    const tri = i < 3 ? hex.lower : hex.upper, nj = NAJIA[tri];
    const stem = nj[0][i < 3 ? 0 : 1], branch = (i < 3 ? nj[1] : nj[2])[i % 3];
    return { stem, branch, wx: BRANCH_WX[BRANCHES.indexOf(branch)] };
  }

  /* ---------- 干支历（节气定月，立春换年，夜子时换日） ---------- */
  function sunLon(date) {
    const n = date.getTime() / 864e5 + 2440587.5 - 2451545;
    const rad = Math.PI / 180;
    const L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * rad;
    return (((L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360) + 360) % 360;
  }
  function lunar(date) {
    try {
      const p = new Intl.DateTimeFormat("en-US-u-ca-chinese", { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
      const get = t => (p.find(x => x.type === t) || {}).value;
      const y = parseInt(get("relatedYear"), 10), m = parseInt(get("month"), 10), d = parseInt(get("day"), 10);
      if (!y || !m || !d) return null;
      const leap = /bis|闰/.test(get("month"));
      const MN = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
      const DN = d <= 10 ? "初" + "一二三四五六七八九十"[d - 1] : d < 20 ? "十" + "一二三四五六七八九"[d - 11] : d === 20 ? "二十" : d < 30 ? "廿" + "一二三四五六七八九"[d - 21] : "三十";
      const yb = ((y - 4) % 12 + 12) % 12, ys = ((y - 4) % 10 + 10) % 10;
      return { y, m, d, leap, yearBranch: yb, text: STEMS[ys] + BRANCHES[yb] + "年" + (leap ? "闰" : "") + MN[m - 1] + "月" + DN };
    } catch (e) { return null; }
  }
  function ganzhi(date) {
    const d2 = date.getHours() >= 23 ? new Date(date.getTime() + 3600e3) : date;
    const dayNum = Math.floor(Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate()) / 864e5) + 2440588;
    const di = (dayNum + 49) % 60;
    const mi = Math.floor(((sunLon(date) - 315 + 360) % 360) / 30);
    let yy = date.getFullYear(); if (date.getMonth() <= 1 && mi >= 10) yy--;
    const ys = ((yy - 4) % 10 + 10) % 10, yb = ((yy - 4) % 12 + 12) % 12;
    const ms = ((ys % 5) * 2 + 2 + mi) % 10, mb = (mi + 2) % 12;
    const ds = di % 10, db = di % 12;
    const hb = Math.floor((date.getHours() + 1) / 2) % 12, hs = ((ds % 5) * 2 + hb) % 10;
    const xun = (di - ds) % 12;
    const P = (s, b) => STEMS[s] + BRANCHES[b];
    return {
      year: P(ys, yb), month: P(ms, mb), day: P(ds, db), hour: P(hs, hb),
      dayStem: ds, monthBranch: BRANCHES[mb], dayBranch: BRANCHES[db], hourBranch: hb,
      void: BRANCHES[(xun + 10) % 12] + BRANCHES[(xun + 11) % 12],
      text: `${P(ys, yb)}年 ${P(ms, mb)}月 ${P(ds, db)}日 ${P(hs, hb)}时`
    };
  }

  /* ---------- 起卦算法：统一产出六个爻值（6老阴 7少阳 8少阴 9老阳），自下而上 ---------- */
  const VAL_NAME = { 6: "老阴", 7: "少阳", 8: "少阴", 9: "老阳" };

  // 金钱卦：背为阳记 3，字为阴记 2
  function tossCoins(rnd = Math.random) {
    const backs = [0, 0, 0].map(() => rnd() < 0.5);
    const n = backs.filter(Boolean).length, value = 6 + n;
    const desc = ["三字", "一背两字", "两背一字", "三背"][n];
    return { backs, value, desc };
  }

  // 大衍筮法：一爻三变
  function yarrowChange(total, rnd = Math.random) {
    let left = Math.round(total / 2 + (rnd() + rnd() - 1) * total * 0.22);
    left = Math.max(2, Math.min(total - 3, left));
    const right = total - left;
    const rl = left % 4 || 4, rr = (right - 1) % 4 || 4;
    const removed = 1 + rl + rr;
    return { total, left, right, rl, rr, removed, rest: total - removed };
  }
  function yarrowLine(rnd = Math.random) {
    const changes = []; let n = 49;
    for (let i = 0; i < 3; i++) { const c = yarrowChange(n, rnd); changes.push(c); n = c.rest; }
    return { changes, value: n / 4 };
  }

  // 由先天数取上下卦与动爻
  const mod = (n, m) => ((n % m) + m) % m || m;
  function fromNumbers(upperNum, lowerNum, moveNum) {
    const up = TRIGRAMS[mod(upperNum, 8) - 1], lo = TRIGRAMS[mod(lowerNum, 8) - 1], mv = mod(moveNum, 6);
    const lines = lo.bits.concat(up.bits);
    return { upper: up, lower: lo, move: mv, values: lines.map((l, i) => i === mv - 1 ? (l ? 9 : 6) : (l ? 7 : 8)) };
  }
  // 梅花易数 · 时间起卦（农历年支数 + 月 + 日；加时支数）
  function fromTime(date) {
    const lu = lunar(date), gz = ganzhi(date);
    const Y = lu ? lu.yearBranch + 1 : BRANCHES.indexOf(gz.year[1]) + 1;
    const M = lu ? lu.m : date.getMonth() + 1, D = lu ? lu.d : date.getDate(), Hh = gz.hourBranch + 1;
    const r = fromNumbers(Y + M + D, Y + M + D + Hh, Y + M + D + Hh);
    return Object.assign(r, { Y, M, D, H: Hh, lunar: lu, gz });
  }

  /* ---------- 断卦分析 ---------- */
  const LEVELS = ["上吉", "吉", "中平", "需慎", "艰险"];
  const CATS = [
    { id: "other", name: "综合", adv: -1, ys: ["世"], hint: "未指定类别时，以世爻（代表自己）为用神。" },
    { id: "career", name: "事业", adv: 0, ys: ["官鬼"], hint: "占事业、功名、职位，以官鬼爻为用神。" },
    { id: "wealth", name: "财运", adv: 1, ys: ["妻财"], hint: "占求财、投资、生意，以妻财爻为用神。" },
    { id: "love", name: "感情", adv: 2, ys: ["妻财", "官鬼"], hint: "占感情婚姻：男占以妻财为用神，女占以官鬼为用神。" },
    { id: "health", name: "健康", adv: 3, ys: ["世"], hint: "自占疾病以世爻为用神，官鬼为病症，子孙为医药。" },
    { id: "study", name: "学业", adv: -1, ys: ["父母"], hint: "占考试、文书、学业，以父母爻为用神。" },
    { id: "travel", name: "出行", adv: -1, ys: ["世"], hint: "占出行以世爻为用神，应爻为所往之地。" }
  ];

  function focusRule(ben, bian, lines, moving) {
    const mv = []; moving.forEach((m, i) => m && mv.push(i));
    const n = mv.length, still = [0, 1, 2, 3, 4, 5].filter(i => !moving[i]);
    const Y = (from, i, main) => ({ from, kind: "yao", idx: i, main });
    if (n === 0) return { n, text: "六爻安静，无变爻：以本卦卦辞为断。", items: [{ from: "ben", kind: "gua", main: true }] };
    if (n === 1) return { n, text: "一爻变：以本卦这一变爻的爻辞为主断。", items: [Y("ben", mv[0], true)] };
    if (n === 2) return { n, text: "二爻变：看本卦两个变爻的爻辞，以居上的一爻为主。", items: [Y("ben", mv[1], true), Y("ben", mv[0], false)] };
    if (n === 3) return { n, text: "三爻变：本卦与变卦的卦辞合参，本卦为“贞”（现状），变卦为“悔”（去向）。", items: [{ from: "ben", kind: "gua", main: true }, { from: "bian", kind: "gua", main: false }] };
    if (n === 4) return { n, text: "四爻变：看变卦中两个不变之爻，以居下的一爻为主。", items: [Y("bian", still[0], true), Y("bian", still[1], false)] };
    if (n === 5) return { n, text: "五爻变：以变卦中唯一不变之爻的爻辞为断。", items: [Y("bian", still[0], true)] };
    if (ben.n <= 2) return { n, text: `六爻皆变：${ben.s}卦特有“用${ben.n === 1 ? "九" : "六"}”之辞，并参变卦卦辞。`, items: [{ from: "ben", kind: "yong", main: true }, { from: "bian", kind: "gua", main: false }] };
    return { n, text: "六爻皆变：以变卦卦辞为断，事将彻底转化。", items: [{ from: "bian", kind: "gua", main: true }] };
  }
  function focusText(item, ben, bian) {
    const h = item.from === "ben" ? ben : bian, tag = item.from === "ben" ? "本卦" : "变卦";
    if (item.kind === "gua") return { label: `${tag}${h.s} · 卦辞`, text: h.gua };
    if (item.kind === "yong") return { label: `${h.s} · ${h.n === 1 ? "用九" : "用六"}`, text: YONG[h.n].slice(3) };
    return { label: `${tag}${h.s} · ${yaoName(item.idx, h.lines[item.idx])}`, text: h.yao[item.idx] };
  }

  // 体用（仅一爻动时）：动爻所在之卦为用，另一卦为体
  function tiYong(ben, moving) {
    const mv = moving.indexOf(true);
    if (mv < 0 || moving.filter(Boolean).length !== 1) return null;
    const yong = TRI[mv < 3 ? ben.lower : ben.upper], ti = TRI[mv < 3 ? ben.upper : ben.lower];
    let rel, verdict, good;
    if (ti.wx === yong.wx) { rel = "体用比和"; verdict = "内外同气，彼此相助，事多顺遂。"; good = 1; }
    else if (sheng(yong.wx, ti.wx)) { rel = "用生体"; verdict = "外部环境来生助自己，有进益之喜，所谋易成。"; good = 1; }
    else if (ke(ti.wx, yong.wx)) { rel = "体克用"; verdict = "自己能驾驭所问之事，费些力气可成。"; good = 1; }
    else if (sheng(ti.wx, yong.wx)) { rel = "体生用"; verdict = "自己付出多于所得，有耗泄之象，宜量力而行。"; good = -1; }
    else { rel = "用克体"; verdict = "外部对自己形成压制，阻力较大，宜守不宜攻。"; good = -1; }
    return { ti, yong, rel, verdict, good };
  }

  function najiaTable(ben, bian, moving, gz) {
    const pwx = TRI[ben.palace].wx, start = SPIRIT_START[gz.dayStem];
    const rows = [];
    for (let i = 0; i < 6; i++) {
      const nj = lineNajia(ben, i);
      const row = {
        i, pos: yaoName(i, ben.lines[i]), yang: ben.lines[i], spirit: SPIRITS[(start + i) % 6],
        kin: kin(pwx, nj.wx), stem: nj.stem, branch: nj.branch, wx: nj.wx,
        shi: ben.shi === i + 1, ying: ben.ying === i + 1, moving: moving[i],
        void: gz.void.includes(nj.branch)
      };
      if (moving[i] && bian) {
        const bj = lineNajia(bian, i);
        row.to = { kin: kin(pwx, bj.wx), branch: bj.branch, wx: bj.wx, yang: bian.lines[i] };
      }
      rows.push(row);
    }
    // 伏神：本卦缺失的六亲，从本宫首卦中寻
    const have = new Set(rows.map(r => r.kin)), pure = PALACES.find(p => p.name === ben.palace).list[0];
    const hidden = [];
    for (let i = 0; i < 6; i++) {
      const nj = lineNajia(pure, i), k = kin(pwx, nj.wx);
      if (!have.has(k)) { hidden.push({ i, kin: k, branch: nj.branch, wx: nj.wx }); rows[i].hidden = { kin: k, branch: nj.branch, wx: nj.wx }; }
    }
    return { rows, hidden, palaceWx: pwx };
  }

  function strength(row, gz) {
    const mwx = BRANCH_WX[BRANCHES.indexOf(gz.monthBranch)], dwx = BRANCH_WX[BRANCHES.indexOf(gz.dayBranch)];
    let s = 0; const notes = [];
    if (mwx === row.wx) { s += 1; notes.push(row.branch === gz.monthBranch ? "临月建而旺" : "与月建同气而旺"); }
    else if (sheng(mwx, row.wx)) { s += 1; notes.push("得月建相生"); }
    else if (ke(mwx, row.wx)) { s -= 1; notes.push("受月建所克"); }
    else notes.push("在月为休囚");
    if (dwx === row.wx) { s += 1; notes.push(row.branch === gz.dayBranch ? "临日辰" : "得日辰比扶"); }
    else if (sheng(dwx, row.wx)) { s += 1; notes.push("得日辰相生"); }
    else if (ke(dwx, row.wx)) { s -= 1; notes.push("受日辰所克"); }
    if (row.void) { s -= 0.5; notes.push("逢旬空"); }
    if (row.moving) notes.push("自身发动");
    return { score: s, notes, level: s >= 1 ? "旺相有力" : s <= -1 ? "衰弱无力" : "力量平平" };
  }

  function yongShen(table, cat, gz) {
    const out = [];
    cat.ys.forEach(k => {
      const rows = k === "世" ? table.rows.filter(r => r.shi) : table.rows.filter(r => r.kin === k);
      if (!rows.length) {
        const h = table.hidden.find(x => x.kin === k);
        out.push({ kin: k, missing: true, text: `卦中不现${k}爻` + (h ? `，伏于${YAO_POS[h.i]}爻之下（${h.branch}${h.wx}）。用神伏藏，所求之事暂不明朗，需待时机引出。` : "。") });
      }
      rows.forEach(r => {
        const st = strength(r, gz);
        out.push({ kin: k, row: r, st, text: `${k === "世" ? "世爻" : k}在${YAO_POS[r.i]}爻（${r.kin}${r.branch}${r.wx}），${st.notes.join("、")}，${st.level}。` });
      });
    });
    return out;
  }

  function analyze(cast) {
    const values = cast.values, lines = values.map(v => v % 2), moving = values.map(v => v === 6 || v === 9);
    const ben = hexByLines(lines), hasMove = moving.some(Boolean);
    const bianLines = lines.map((l, i) => moving[i] ? 1 - l : l);
    const bian = hasMove ? hexByLines(bianLines) : null;
    const date = new Date(cast.ts), gz = ganzhi(date), lu = lunar(date);
    const cat = CATS.find(c => c.id === cast.cat) || CATS[0];
    const focus = focusRule(ben, bian, lines, moving);
    focus.items.forEach(it => Object.assign(it, focusText(it, ben, bian)));
    const table = najiaTable(ben, bian, moving, gz);
    const ty = tiYong(ben, moving);
    const ys = yongShen(table, cat, gz);

    // 综合断语
    const S = [];
    S.push(`得「${ben.name}」${bian ? `之「${bian.name}」` : "，六爻安静"}。本卦主当下：${ben.gist}`);
    if (bian) {
      const main = focus.items.find(x => x.main);
      S.push(`此卦${focus.n}爻发动，关键在「${main.label}」：“${main.text}”`);
      const d = bian.lvl - ben.lvl;
      S.push(`变卦主去向：${bian.gist}` + (d < 0 ? "由本卦到变卦，气象转好，属先难后易、渐入佳境之势。" : d > 0 ? "由本卦到变卦，气象转紧，属先易后难之势，宜见好就收、预留余地。" : "前后气象相近，格局大体延续，重在把握变爻所示的关键。"));
    } else S.push("无变爻则事态平稳，短期内不会有大的转折，吉凶就看本卦卦辞与自身应对。");
    if (ty) S.push(`以体用论：体卦${ti(ty.ti)}，用卦${ti(ty.yong)}，${ty.rel}——${ty.verdict}`);
    if (cat.adv >= 0) S.push(`就「${cat.name}」而言：${ben.adv[cat.adv]}` + (bian ? `后续则${bian.adv[cat.adv]}` : ""));
    function ti(t) { return `${t.name}（${t.nature}·${t.wx}）`; }

    return {
      cast, values, lines, moving, ben, bian, bianLines, hasMove, gz, lunar: lu, cat, focus, table, tiyong: ty, yongshen: ys, summary: S,
      hu: hexByLines(hu(lines)), cuo: hexByLines(cuo(lines)), zong: hexByLines(zong(lines))
    };
  }

  root.YI = {
    HEX, YONG, TRIGRAMS, TRI, PALACES, GEN, LEVELS, CATS, VAL_NAME, YAO_POS, STEMS, BRANCHES,
    triByBits, hexByLines, byNum: n => BY_NUM[n], cuo, zong, hu, yaoName, lineNajia, kin,
    ganzhi, lunar, tossCoins, yarrowChange, yarrowLine, fromNumbers, fromTime, analyze
  };
})(typeof window !== "undefined" ? window : globalThis);
