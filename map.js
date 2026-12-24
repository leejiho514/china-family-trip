// 눌러서 크게 보는 동선 지도. 한 손가락으로 밀고, 두 손가락으로 확대하고 축소한다.
const BigMap = (() => {
  const WIDTH = 350;
  const MAX_ZOOM = 12;
  const STEP = 1.7;
  const LOCAL_FROM = 2.2; // 이만큼 확대하면 골목길이 보인다
  const NAMES_FROM = [1, 2, 4.5]; // 물, 큰길, 골목 이름이 보이기 시작하는 배율
  const RADIUS = 14;
  const GAP = 30;
  const TAP_MS = 300;
  const TAP_PX = 24;
  const FONT = '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "PingFang SC", "Microsoft YaHei", sans-serif';
  const LINE = { c: "#ffb14a", b: "#6cb8ff", w: "#7fe0a5" };
  const COLORS = {
    suzhou: { land: "#44264b", water: "#3d4a7c", park: "#47443f", stay: "#ffa3c4" },
    shanghai: { land: "#1d2b49", water: "#2f4f7a", park: "#2a4550", stay: "#f0b95e" },
  };
  const ROADS = [["local", "rgba(255,255,255,.2)", 1.2], ["minor", "rgba(255,255,255,.24)", 1.5], ["major", "rgba(255,255,255,.34)", 2.6]];

  // 가까운 번호가 겹치지 않게 벌린다. 확대하면 저절로 제자리로 돌아간다.
  function spread(points) {
    const pos = points.map((p) => [...p]);
    for (let round = 0; round < 60; round += 1) {
      for (let i = 0; i < pos.length; i += 1) {
        for (let j = i + 1; j < pos.length; j += 1) {
          const [a, b] = [pos[i], pos[j]];
          const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (dist >= GAP) continue;
          const [ux, uy] = dist < 0.1 ? [0.6, 0.8] : [(b[0] - a[0]) / dist, (b[1] - a[1]) / dist];
          const push = (GAP - dist) / 2;
          a[0] -= ux * push; a[1] -= uy * push; b[0] += ux * push; b[1] += uy * push;
        }
      }
    }
    return pos;
  }

  function start(canvas, data, city) {
    const ctx = canvas.getContext("2d");
    const color = COLORS[city];
    const path = Object.fromEntries(Object.entries(data.paths).map(([k, d]) => [k, new Path2D(d)]));
    const lines = data.lines.map(([mode, d]) => [mode, new Path2D(d)]);
    const [west, north, east, south] = data.box;
    const fingers = new Map();
    let width = 0;
    let height = 0;
    let base = 1; // 동선 전체가 화면에 들어오는 배율
    let view = { zoom: 1, x: WIDTH / 2, y: data.h / 2 }; // x, y는 화면 가운데에 오는 지도 위치
    let waiting = false;
    let lastTap = null;
    let moved = 0;

    const scale = () => base * view.zoom;
    const toScreen = (x, y) => [(x - view.x) * scale() + width / 2, (y - view.y) * scale() + height / 2];

    // 지도 밖으로 밀려 나가지 않게 한다.
    function hold(value, low, high, half) {
      return high - low <= half * 2 ? (low + high) / 2 : Math.min(Math.max(value, low + half), high - half);
    }
    function look(next) {
      const zoom = Math.min(Math.max(next.zoom, 1), MAX_ZOOM);
      const s = base * zoom;
      view = { zoom, x: hold(next.x, west, east, width / 2 / s), y: hold(next.y, north, south, height / 2 / s) };
      if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; draw(); }); }
    }
    // 화면의 (px, py)에 있던 곳이 (qx, qy)로 오도록 확대하거나 민다.
    function zoomAt(px, py, times, qx = px, qy = py) {
      const x = view.x + (px - width / 2) / scale();
      const y = view.y + (py - height / 2) / scale();
      const zoom = Math.min(Math.max(view.zoom * times, 1), MAX_ZOOM);
      look({ zoom, x: x - (qx - width / 2) / (base * zoom), y: y - (qy - height / 2) / (base * zoom) });
    }

    function write(text, x, y, taken, size, fill, weight) {
      ctx.font = `${weight} ${size}px ${FONT}`;
      const w = ctx.measureText(text).width;
      const box = [x - 3, y - size * 0.7, x + w + 3, y + size * 0.7];
      if (box[0] < 2 || box[1] < 2 || box[2] > width - 2 || box[3] > height - 2) return false;
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) return false;
      taken.push(box);
      ctx.strokeText(text, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(text, x, y);
      return true;
    }

    function drawLabels(pos) {
      const taken = pos.map(([x, y]) => [x - RADIUS, y - RADIUS, x + RADIUS, y + RADIUS]);
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color.land;
      ctx.lineWidth = 4;
      data.marks.forEach(([name], i) => {
        const [x, y] = pos[i];
        ctx.font = `700 16px ${FONT}`;
        const w = ctx.measureText(name).width;
        const spots = [[x + RADIUS + 5, y], [x - RADIUS - 5 - w, y], [x - w / 2, y + RADIUS + 13], [x - w / 2, y - RADIUS - 13]];
        spots.some(([a, b]) => write(name, a, b, taken, 16, "#fff", 700));
      });
      for (const [name, mx, my, rank] of data.names) {
        if (view.zoom < NAMES_FROM[rank]) continue;
        const [x, y] = toScreen(mx, my);
        if (x < 0 || y < 0 || x > width || y > height) continue;
        write(name, x, y, taken, rank ? 12 : 14, rank ? "rgba(255,255,255,.68)" : "#a9cdf5", rank ? 400 : 600);
      }
    }

    function drawMarks(pos) {
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      data.marks.forEach(([, mx, my], i) => {
        const [x, y] = pos[i];
        const [tx, ty] = toScreen(mx, my);
        if (Math.hypot(tx - x, ty - y) > 6) {
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(tx, ty, 3, 0, 7); ctx.fill();
        }
      });
      data.marks.forEach(([, , , stay], i) => {
        const [x, y] = pos[i];
        ctx.beginPath(); ctx.arc(x, y, RADIUS, 0, 7);
        ctx.fillStyle = stay ? color.stay : "#fff"; ctx.fill();
        ctx.strokeStyle = color.land; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#1b2238"; ctx.font = `700 16px ${FONT}`;
        ctx.fillText(i + 1, x, y + 1);
      });
      ctx.textAlign = "left";
    }

    function draw() {
      const ratio = canvas.width / width;
      const s = scale() / 10; // 자료의 좌표는 10배 정수
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = color.land;
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(...toScreen(0, 0));
      ctx.scale(s, s);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.fillStyle = color.park; ctx.fill(path.park);
      ctx.fillStyle = color.water; ctx.fill(path.water);
      for (const [name, stroke, size] of ROADS) {
        if (name === "local" && view.zoom < LOCAL_FROM) continue;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = (size * Math.min(1 + view.zoom / 6, 2.4)) / s;
        ctx.stroke(path[name]);
      }
      for (const [mode, line] of lines) {
        ctx.setLineDash(mode === "w" ? [1 / s, 8 / s] : []);
        ctx.strokeStyle = LINE[mode]; ctx.lineWidth = 4.5 / s; ctx.stroke(line);
      }
      ctx.restore();
      const pos = spread(data.marks.map(([, x, y]) => toScreen(x, y)));
      drawLabels(pos);
      drawMarks(pos);
    }

    function resize() {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      const ratio = Math.min(devicePixelRatio || 1, 2.5);
      width = canvas.clientWidth; height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      base = Math.min(width / WIDTH, height / data.h);
      look(view);
    }

    const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const middle = (list) => [list.reduce((n, p) => n + p[0], 0) / list.length, list.reduce((n, p) => n + p[1], 0) / list.length];
    const apart = (list) => (list.length > 1 ? Math.hypot(list[0][0] - list[1][0], list[0][1] - list[1][1]) : 0);

    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      if (!fingers.size) moved = 0;
      fingers.set(e.pointerId, at(e));
      if (fingers.size > 1) moved = Infinity;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      const before = [...fingers.values()].slice(0, 2);
      const old = fingers.get(e.pointerId);
      fingers.set(e.pointerId, at(e));
      const after = [...fingers.values()].slice(0, 2);
      moved += Math.hypot(at(e)[0] - old[0], at(e)[1] - old[1]);
      const times = apart(before) > 0 ? apart(after) / apart(before) : 1;
      zoomAt(...middle(before), times, ...middle(after));
    });
    const lift = (e) => {
      if (!fingers.delete(e.pointerId) || e.type === "pointercancel" || moved > TAP_PX / 2 || fingers.size) return;
      const [x, y] = at(e);
      if (lastTap && e.timeStamp - lastTap.t < TAP_MS && Math.hypot(x - lastTap.x, y - lastTap.y) < TAP_PX) {
        lastTap = null;
        zoomAt(x, y, STEP * 1.3);
      } else lastTap = { t: e.timeStamp, x, y };
    };
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(...at(e), Math.exp(-e.deltaY / 400)); }, { passive: false });
    new ResizeObserver(resize).observe(canvas);
    resize();

    return {
      in: () => zoomAt(width / 2, height / 2, STEP),
      out: () => zoomAt(width / 2, height / 2, 1 / STEP),
      all: () => look({ zoom: 1, x: WIDTH / 2, y: data.h / 2 }),
      state: () => ({ ...view }),
    };
  }

  async function open(sheet, file, city) {
    const note = sheet.querySelector(".map-note");
    try {
      const res = await fetch(`map/${file}.json`);
      if (!res.ok) throw new Error(`지도 자료 응답 ${res.status}`);
      const data = await res.json();
      if (!sheet.isConnected) return;
      const map = start(sheet.querySelector("canvas"), data, city);
      note.hidden = true;
      sheet.querySelectorAll("[data-zoom]").forEach((b) => {
        b.disabled = false;
        b.addEventListener("click", () => map[b.dataset.zoom]());
      });
      sheet.bigMap = map;
    } catch (err) {
      console.warn("큰 지도를 열지 못함", err);
      note.textContent = "지도를 불러오지 못했어요. 인터넷을 확인하고 다시 열어 주세요.";
    }
  }

  return { open };
})();
