/* three.js 卦台：先天八卦木盘 + 方孔铜钱（物理投掷）+ 蓍草 + 算筹卦象 */
(function (root) {
  const THREE = root.THREE;
  const INK = "#2a2623", RED = "#b5392c", PAPER = "#e6d8b8";

  function create(canvas, opts = {}) {
    if (!THREE) return null;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
    catch (e) { return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const CAM = new THREE.Vector3(0, 8.6, 8.4), LOOK = new THREE.Vector3(0, 0, 0.55);

    /* ---- 环境反射：自建一间明亮的“摄影棚”，让铜钱有物可映 ---- */
    (function () {
      const env = new THREE.Scene();
      env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: 0xcfc6b6, side: THREE.BackSide })));
      const panel = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
      panel(0xffffff, 0, 14, 0, 16, 16); panel(0xfff1d6, 12, 7, 6, 10, 8); panel(0xe6eefc, -12, 5, -6, 8, 8); panel(0x5a4a3a, 0, -10, 0, 30, 30);
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
    })();

    /* ---- 布光：侧上暖主光 + 冷色轮廓光 ---- */
    scene.add(new THREE.HemisphereLight(0xfffaf0, 0x9a8a70, 0.3));
    const key = new THREE.DirectionalLight(0xfff0d8, 1.25);
    key.position.set(4.5, 9, 5); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    key.shadow.bias = -0.0005; key.shadow.radius = 5;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 0.35); rim.position.set(-6, 4, -5); scene.add(rim);

    /* ---- 卦盘 ---- */
    const R = 4.3;
    function trayTexture() {
      const S = 1024, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d");
      x.fillStyle = PAPER; x.fillRect(0, 0, S, S);
      // 宣纸纤维
      for (let i = 0; i < 2600; i++) {
        x.strokeStyle = `rgba(120,95,60,${Math.random() * 0.07})`; x.lineWidth = Math.random() * 1.2;
        const px = Math.random() * S, py = Math.random() * S, a = Math.random() * 6.28, l = 6 + Math.random() * 22;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      }
      x.translate(S / 2, S / 2);
      const ring = (r, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 6.3); x.stroke(); };
      ring(486, 5, INK); ring(470, 1.5, "rgba(42,38,35,.55)"); ring(330, 1.5, "rgba(42,38,35,.45)"); ring(150, 2, "rgba(42,38,35,.5)");
      // 先天八卦：乾南(上) 坤北(下) 离东(左) 坎西(右)
      const order = ["乾", "巽", "坎", "艮", "坤", "震", "离", "兑"];   // 自上顺时针
      order.forEach((name, k) => {
        const t = root.YI.TRI[name];
        x.save(); x.rotate(k * Math.PI / 4);
        for (let i = 0; i < 3; i++) {
          const y = -(352 + i * 34); x.fillStyle = INK;
          if (t.bits[i]) x.fillRect(-62, y - 11, 124, 22);
          else { x.fillRect(-62, y - 11, 52, 22); x.fillRect(10, y - 11, 52, 22); }
        }
        x.fillStyle = "rgba(42,38,35,.72)"; x.font = "600 34px KaiTi, STKaiti, serif"; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(name, 0, -296);
        x.restore();
      });
      // 二十四山式刻度
      for (let i = 0; i < 64; i++) { x.save(); x.rotate(i * Math.PI / 32); x.fillStyle = "rgba(42,38,35,.35)"; x.fillRect(-1, -470, 2, i % 8 === 0 ? 0 : 12); x.restore(); }
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; return tex;
    }
    function taijiTexture() {
      const S = 512, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d");
      x.translate(S / 2, S / 2); const r = 240;
      x.fillStyle = "#f6efe0"; x.beginPath(); x.arc(0, 0, r, 0, 6.3); x.fill();
      x.fillStyle = INK; x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); x.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true); x.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2); x.fill();
      x.fillStyle = "#fbf7ee"; x.beginPath(); x.arc(0, r / 2, r / 7, 0, 6.3); x.fill();
      x.fillStyle = INK; x.beginPath(); x.arc(0, -r / 2, r / 7, 0, 6.3); x.fill();
      x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, r, 0, 6.3); x.stroke();
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; return tex;
    }
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2412, roughness: 0.48, metalness: 0.05, envMapIntensity: 0.28 });
    const tray = new THREE.Group(); scene.add(tray);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.32, R + 0.2, 0.42, 96), wood);
    base.position.y = -0.21; base.castShadow = true; base.receiveShadow = true; tray.add(base);
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(R + 0.16, 0.16, 20, 120), wood);
    rimMesh.rotation.x = Math.PI / 2; rimMesh.position.y = 0.04; rimMesh.castShadow = true; tray.add(rimMesh);
    const top = new THREE.Mesh(new THREE.CircleGeometry(R + 0.04, 96), new THREE.MeshStandardMaterial({ map: trayTexture(), roughness: 0.92, metalness: 0, envMapIntensity: 0.25 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; tray.add(top);
    const taiji = new THREE.Mesh(new THREE.CircleGeometry(1.22, 64), new THREE.MeshStandardMaterial({ map: taijiTexture(), roughness: 0.6, envMapIntensity: 0.3 }));
    taiji.rotation.x = -Math.PI / 2; taiji.position.y = 0.006; taiji.receiveShadow = true; tray.add(taiji);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.42; ground.receiveShadow = true; scene.add(ground);

    /* ---- 方孔铜钱 ---- */
    const CR = 0.74, CT = 0.07;
    function coinShape() {
      const s = new THREE.Shape(); s.absarc(0, 0, CR, 0, Math.PI * 2, false);
      const h = new THREE.Path(), q = CR * 0.24; h.moveTo(-q, -q); h.lineTo(-q, q); h.lineTo(q, q); h.lineTo(q, -q); h.closePath();
      s.holes.push(h); return s;
    }
    function coinFace(front) {
      const S = 512, mk = () => { const c = document.createElement("canvas"); c.width = c.height = S; return c; };
      const col = mk(), bmp = mk(), a = col.getContext("2d"), b = bmp.getContext("2d");
      const g = a.createRadialGradient(S * 0.4, S * 0.36, 20, S / 2, S / 2, S / 2);
      g.addColorStop(0, "#e9c877"); g.addColorStop(0.7, "#c79a48"); g.addColorStop(1, "#a97c33");
      a.fillStyle = g; a.fillRect(0, 0, S, S); b.fillStyle = "#555"; b.fillRect(0, 0, S, S);
      for (let i = 0; i < 900; i++) { a.fillStyle = `rgba(70,45,10,${Math.random() * 0.1})`; a.beginPath(); a.arc(Math.random() * S, Math.random() * S, Math.random() * 3, 0, 6.3); a.fill(); }
      [a, b].forEach((x, k) => {
        x.save(); x.translate(S / 2, S / 2);
        const hi = k ? "#fff" : "rgba(255,236,170,.55)", lo = k ? "#fff" : "rgba(90,58,14,.9)";
        x.strokeStyle = hi; x.lineWidth = 30; x.beginPath(); x.arc(0, 0, S / 2 - 16, 0, 6.3); x.stroke();          // 外郭
        const q = S * 0.12 + 13; x.lineWidth = 20; x.strokeRect(-q, -q, q * 2, q * 2);                             // 内郭
        x.fillStyle = lo; x.strokeStyle = lo; x.textAlign = "center"; x.textBaseline = "middle";
        if (front) {            // 字面（阴）：乾隆通宝，上下右左
          x.font = "bold 108px KaiTi, STKaiti, SimSun, serif";
          x.fillText("乾", 0, -150); x.fillText("隆", 0, 156); x.fillText("通", 152, 4); x.fillText("宝", -152, 4);
        } else {                // 背面（阳）：满文式纹
          x.lineWidth = 15; x.lineCap = "round"; x.lineJoin = "round";
          [-1, 1].forEach(sx => {
            x.beginPath(); x.moveTo(sx * 150, -86); x.lineTo(sx * 150, 86); x.stroke();
            x.beginPath(); x.moveTo(sx * 150, -50); x.quadraticCurveTo(sx * 196, -44, sx * 184, -8); x.stroke();
            x.beginPath(); x.moveTo(sx * 150, 6); x.quadraticCurveTo(sx * 104, 16, sx * 116, 52); x.stroke();
            x.beginPath(); x.arc(sx * 150, -86, 12, 0, 6.3); x.fill();
          });
        }
        x.restore();
      });
      const ct = new THREE.CanvasTexture(col), bt = new THREE.CanvasTexture(bmp);
      ct.encoding = THREE.sRGBEncoding; ct.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: ct, bumpMap: bt, bumpScale: 0.022, metalness: 0.92, roughness: 0.36, envMapIntensity: 1.15 });
    }
    const bodyGeo = new THREE.ExtrudeGeometry(coinShape(), { depth: CT, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3, curveSegments: 48 });
    bodyGeo.translate(0, 0, -CT / 2);
    const faceGeo = new THREE.ShapeGeometry(coinShape(), 48);
    (function () { const p = faceGeo.attributes.position, uv = faceGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CR * 0.5 + 0.5, p.getY(i) / CR * 0.5 + 0.5); })();
    const bronze = new THREE.MeshStandardMaterial({ color: 0xb98b3c, metalness: 0.92, roughness: 0.4 });
    const matYang = coinFace(false), matYin = coinFace(true);
    const FLOOR = CT / 2 + 0.03, G = -19;
    const coins = [0, 1, 2].map(i => {
      const g = new THREE.Group(), inner = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bronze); body.castShadow = true;
      const f1 = new THREE.Mesh(faceGeo, matYang); f1.position.z = CT / 2 + 0.0155;
      const f2 = new THREE.Mesh(faceGeo, matYin); f2.rotation.x = Math.PI; f2.position.z = -(CT / 2 + 0.0155);
      inner.add(body, f1, f2); inner.rotation.x = -Math.PI / 2;     // 背面(阳)朝上
      g.add(inner); scene.add(g);
      const st = { g, mode: "rest", home: new THREE.Vector3((i - 1) * 1.9, FLOOR, 1.9), yang: i !== 1 };
      g.position.copy(st.home); g.rotation.x = st.yang ? 0 : Math.PI; g.rotation.y = (i - 1) * 0.35;
      return st;
    });

    function landingSpots() {
      const pts = [];
      while (pts.length < 3) {
        const a = Math.random() * 6.28, r = 1.5 + Math.random() * 1.5, p = new THREE.Vector3(Math.cos(a) * r, FLOOR, Math.sin(a) * r * 0.9 + 0.3);
        if (pts.every(q => q.distanceTo(p) > CR * 2.3)) pts.push(p);
      }
      return pts;
    }
    let tossResolve = null;
    function toss(backs) {
      setMode("coins");
      const spots = landingSpots();
      coins.forEach((st, i) => {
        st.yang = backs[i]; st.target = spots[i]; st.mode = "fly"; st.bounces = 0; st.delay = i * 0.07;
        st.g.position.set((Math.random() - 0.5) * 1.2, 2.6 + Math.random() * 0.8, 3.4 + Math.random() * 0.5);
        st.v = new THREE.Vector3((Math.random() - 0.5) * 1.5, 5.2 + Math.random() * 1.6, -1.6 - Math.random());
        st.w = new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 10), (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
      });
      return new Promise(res => { tossResolve = res; setTimeout(() => { if (tossResolve === res) { tossResolve = null; res(); } }, 2600); });
    }
    function stepCoins(dt) {
      let busy = false;
      coins.forEach(st => {
        const m = st.g;
        if (st.mode === "fly") {
          busy = true;
          if (st.delay > 0) { st.delay -= dt; return; }
          st.v.y += G * dt;
          st.v.x += (st.target.x - m.position.x) * 2.2 * dt; st.v.z += (st.target.z - m.position.z) * 2.2 * dt;
          m.position.addScaledVector(st.v, dt);
          m.rotation.x += st.w.x * dt; m.rotation.y += st.w.y * dt; m.rotation.z += st.w.z * dt;
          if (m.position.y <= FLOOR + 0.25 && st.v.y < 0) {
            m.position.y = FLOOR + 0.25; st.bounces++;
            opts.onClink && opts.onClink(Math.min(Math.abs(st.v.y), 6) / 6);
            st.v.y *= -0.42; st.v.x *= 0.5; st.v.z *= 0.5; st.w.multiplyScalar(0.55);
            if (st.v.y < 1.3 || st.bounces >= 4) {
              st.mode = "settle"; st.t = 0; st.from = m.rotation.clone(); st.fromP = m.position.clone();
              const tw = Math.PI * 2;
              st.tx = Math.round((m.rotation.x - (st.yang ? 0 : Math.PI)) / tw) * tw + (st.yang ? 0 : Math.PI);
              st.tz = Math.round(m.rotation.z / tw) * tw;
            }
          }
        } else if (st.mode === "settle") {
          busy = true; st.t += dt; const k = Math.min(st.t / 0.38, 1), e = 1 - Math.pow(1 - k, 3);
          m.rotation.x = st.from.x + (st.tx - st.from.x) * e; m.rotation.z = st.from.z + (st.tz - st.from.z) * e;
          m.position.lerpVectors(st.fromP, st.target, e);
          m.position.y += Math.sin(k * Math.PI) * 0.06;
          if (k >= 1) st.mode = "rest";
        }
      });
      if (!busy && tossResolve) { const r = tossResolve; tossResolve = null; r(); }
    }

    /* ---- 蓍草 ---- */
    const stalkMat = new THREE.MeshStandardMaterial({ color: 0x8f6b34, roughness: 0.65, metalness: 0, envMapIntensity: 0.2 });
    const stalkGeo = new THREE.CylinderGeometry(0.03, 0.03, 3.3, 8);
    const stalkGroup = new THREE.Group(); scene.add(stalkGroup);
    const stalks = [];
    for (let i = 0; i < 50; i++) {
      const m = new THREE.Mesh(stalkGeo, stalkMat); m.castShadow = true; m.rotation.x = Math.PI / 2;
      const s = { m, to: new THREE.Vector3(), rot: 0 }; stalks.push(s); stalkGroup.add(m);
    }
    function pile(list, cx, cz, spread) {
      list.forEach((s, k) => {
        const row = Math.floor(k / 14), col = k % 14, n = Math.min(14, list.length - row * 14);
        s.to.set(cx + (col - (n - 1) / 2) * spread + (Math.random() - 0.5) * 0.02, 0.04 + row * 0.05, cz + (Math.random() - 0.5) * 0.12);
        s.rot = (Math.random() - 0.5) * 0.07;
      });
    }
    // 布蓍：left/right 两堆，aside 为已归奇（挂扐）之策，one 为不用之“太极”一策
    function layStalks(left, right, aside) {
      setMode("stalks");
      let i = 0;
      const L = stalks.slice(i, i += left), Rr = stalks.slice(i, i += right), A = stalks.slice(i, i += aside), rest = stalks.slice(i, 49);
      if (right > 0) { pile(L, -1.55, 0.5, 0.085); pile(Rr, 1.55, 0.5, 0.085); } else pile(L, 0, 0.5, 0.085);
      A.forEach((s, k) => { s.to.set(-3.05 + (k % 4) * 0.07 + Math.floor(k / 4) * 0.04, 0.04 + Math.floor(k / 4) * 0.05, -2.05); s.rot = 1.2; });
      rest.forEach(s => { s.to.set(0, -3, 0); });
      stalks[49].to.set(0, 0.04, -2.75); stalks[49].rot = Math.PI / 2;
      [...rest].forEach(s => s.m.visible = false);
      [...L, ...Rr, ...A, stalks[49]].forEach(s => s.m.visible = true);
    }

    /* ---- 算筹卦象（用于时间/数字/手动起卦与成卦展示）---- */
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.62, metalness: 0, envMapIntensity: 0.12 });
    const rodRed = new THREE.MeshStandardMaterial({ color: 0xa82a1e, roughness: 0.6, metalness: 0, envMapIntensity: 0.12 });
    const rodGroup = new THREE.Group(); scene.add(rodGroup);
    const rodAnim = [];
    function showHex(values) {
      setMode("hex");
      while (rodGroup.children.length) rodGroup.remove(rodGroup.children[0]);
      rodAnim.length = 0;
      values.forEach((v, i) => {
        if (!v) return;
        const mat = (v === 6 || v === 9) ? rodRed : rodMat, z = 1.75 - i * 0.7;
        const segs = v % 2 ? [[0, 3.1]] : [[-0.9, 1.3], [0.9, 1.3]];
        segs.forEach(([x, w]) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, 0.34), mat);
          m.castShadow = true; m.position.set(x, 2.2, z); rodGroup.add(m);
          rodAnim.push({ m, t: -i * 0.09 });
        });
      });
    }
    function stepRods(dt) {
      rodAnim.forEach(a => {
        a.t += dt; const k = Math.max(0, Math.min(a.t / 0.45, 1)), e = 1 - Math.pow(1 - k, 3);
        a.m.visible = a.t > 0; a.m.position.y = 0.13 + (1 - e) * 1.6 + Math.sin(k * Math.PI) * 0.05;
      });
    }

    let mode = "";
    function setMode(m) {
      if (mode === m) return; mode = m;
      coins.forEach(c => c.g.visible = m === "coins");
      stalkGroup.visible = m === "stalks"; rodGroup.visible = m === "hex";
      taiji.visible = m !== "hex";
      if (m === "stalks") { stalks.forEach(s => { s.m.position.set(0, 0.5, 0.5); }); }
    }

    /* ---- 循环 ---- */
    let last = performance.now(), el = 0, running = true, w = 0, h = 0;
    function frame(force) {
      const now = performance.now(); let dt = force || Math.min((now - last) / 1000, 0.05); last = now; el += dt;
      const sub = Math.max(1, Math.round(dt / 0.012));
      for (let i = 0; i < sub; i++) stepCoins(dt / sub);
      stalks.forEach(s => { s.m.position.lerp(s.to, Math.min(1, dt * 7)); s.m.rotation.z += (s.rot - s.m.rotation.z) * Math.min(1, dt * 7); });
      stepRods(dt);
      taiji.rotation.z -= dt * 0.12;
      const a = Math.sin(el * 0.25) * 0.1;
      camera.position.set(CAM.x * Math.cos(a) + CAM.z * Math.sin(a), CAM.y, CAM.z * Math.cos(a) - CAM.x * Math.sin(a) + 0);
      camera.lookAt(LOOK);
      renderer.render(scene, camera);
    }
    function loop() { requestAnimationFrame(loop); if (running && w > 0) frame(); }
    function resize() {
      const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return;
      w = r.width; h = r.height; renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = Math.max(43, 2 * Math.atan(Math.tan(23.5 * Math.PI / 180) / (w / h)) * 180 / Math.PI);
      camera.updateProjectionMatrix();
    }
    new ResizeObserver(resize).observe(canvas.parentElement);
    resize(); setMode("coins"); loop();

    return { toss, layStalks, showHex, setMode, frame, setRunning: v => { running = v; last = performance.now(); } };
  }
  root.YiScene = { create };
})(window);
