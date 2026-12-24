// 주소 뒤 #으로 화면을 정한다: (없음) 첫 화면, #suzhou 도시, #suzhou/1227 날짜, #suzhou/1227/3 세부 안내
(() => {
  const app = document.getElementById("app");
  const GUIDE = document.body.dataset.mode === "guide";
  const KIND = { move: "이동", eat: "식사", see: "관람", rest: "휴식", wait: "줄 서기" };
  const FADE_MS = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420;
  const COPIED_MS = 1800;
  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESCAPES[c]);
  const cityDays = (city) => DAYS.filter((d) => d.city.includes(city));
  const time = (it) => (it.e ? `${it.t} ~ ${it.e}` : it.t);
  const opens = (it) => (GUIDE ? Boolean(it.p || it.g) : Boolean(it.p) && !it.plain);
  let shown = null;
  let opener = null;

  const homeView = () => `
    <main class="page home">
      <button class="todo-open" data-todo aria-haspopup="dialog">준비할 것</button>
      <div><h1 tabindex="-1">지호네 가족의<br>행복한 중국 여행</h1>
      <p class="dates">2026년 12월 26일 ~ 2027년 1월 2일${GUIDE ? " · 가이드용" : ""}</p></div>
      <img class="family" src="img/family1.jpg" alt="바다를 배경으로 함께 찍은 가족 사진">
      <nav class="cities">${Object.entries(CITIES).map(([id, c]) => `
        <button class="city" data-go="${id}" style="background-image:url('${c.img}')" data-photo="${id}">
          <b>${c.n}</b><small>${c.sub}</small></button>`).join("")}
      </nav>
      <p class="credit">배경 사진: 만리장성, Jakub Hałun, CC BY-SA 3.0, Wikimedia Commons (크기 조정)</p>
    </main>`;

  const cityView = (city) => `
    <main class="page">
      <div class="top"><button class="back" data-go="">처음으로</button></div>
      <header class="head"><h1 tabindex="-1">${CITIES[city].n}(${CITIES[city].z})</h1><p>날짜를 누르면 그날 일정이 나와요.</p></header>
      <ul class="days">${cityDays(city).map((d) => `
        <li><button data-go="${city}/${d.id}"><b>${d.d}<i>${d.w}요일</i></b><span>${esc(d.title)}</span></button></li>`).join("")}
      </ul>
      <img class="second" src="${CITIES[city].family}" alt="${CITIES[city].alt}" loading="lazy">
      <p class="credit">배경 사진: ${city === "suzhou" ? "진지호 야경, David290, CC BY-SA 4.0 (색 조정)" : "Daniel Lu, CC BY-SA 4.0"}, Wikimedia Commons (크기 조정)</p>
    </main>`;

  // 지도 파일을 아직 못 받았으면 지도 없이 일정만 보인다.
  const routeMap = (id) => (typeof ROUTES !== "undefined" && ROUTES[id]
    ? `<details class="route" open><summary>오늘의 동선</summary>${ROUTES[id]}<p class="osm">배경 지도: © OpenStreetMap contributors, OpenFreeMap</p></details>` : "");

  function dayView(city, day) {
    const list = cityDays(city);
    const i = list.indexOf(day);
    const nav = (d, label) => (d ? `<button data-go="${city}/${d.id}">${label}<br>${d.d}</button>` : "");
    return `
    <main class="page">
      <div class="top"><button class="back" data-go="${city}">${CITIES[city].n} 날짜</button></div>
      <header class="head"><h1 tabindex="-1">${day.d} ${day.w}요일</h1><p>${esc(day.title)}</p></header>
      ${routeMap(day.id)}
      <ol class="plan">${day.items.map((it, n) => `
        <li class="k-${it.k}">${opens(it) ? `<button class="row" data-item="${n}" aria-haspopup="dialog">` : `<div class="row">`}<time>${it.t}</time>
          <span><span class="kind">${KIND[it.k]}${it.by && MOVES[it.by] ? ` · ${MOVES[it.by].n}` : ""}</span><strong>${esc(it.x)}</strong>
          ${!opens(it) && it.n ? `<span class="note">${esc(it.n)}</span>` : ""}</span>${opens(it) ? `<i class="go" aria-hidden="true">›</i></button>` : "</div>"}</li>`).join("")}
      </ol>
      <nav class="daynav">${nav(list[i - 1], "전날")}${nav(list[i + 1], "다음 날")}</nav>
    </main>`;
  }

  const copyButton = (text) => `<button class="copy" data-copy="${esc(text)}"><span lang="zh-CN">${esc(text)}</span><em>복사</em></button>`;
  const fact = (label, value) => (value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : "");
  const paragraph = (value) => (value ? `<p>${esc(value)}</p>` : "");
  const risk = (value) => (value ? `<p class="risk"><b>⚠ ${esc(value)}</b></p>` : "");
  const firstSentence = (value) => (value ? (value.match(/^.*?요\./) || [value])[0] : "");
  // 긴 설명은 제목만 보이고, 누르면 펼쳐진다.
  const fold = (label, html) => (html ? `<details class="fold"><summary>${label}</summary><div>${html}</div></details>` : "");
  const phraseList = (list) => (list && list.length ? `<ul class="say">${list.map(([zh, ko]) =>
    `<li><b lang="zh-CN">${esc(zh)}</b><small>${esc(ko)}</small></li>`).join("")}</ul>` : "");
  const photo = (key, alt) => (PHOTOS[key] ? `<img class="shot" src="img/p/${key}.jpg" alt="${esc(alt)}">` : "");

  const watchOut = (...keys) => {
    const tips = keys.flatMap((key) => CONFUSING[key] || []);
    return tips.length ? `<div class="watch"><h4>헷갈리기 쉬운 점</h4><ul>${tips.map((tip) => `<li>${esc(tip)}</li>`).join("")}</ul></div>` : "";
  };

  function moveBlock(it) {
    const m = MOVES[it.by];
    if (!m || !m.how.length) return "";
    const label = { walk: "걸어가는 법", plane: "준비할 것" }[it.by] || `${m.n} 타는 법`;
    return fold(label, `<ol class="steps">${m.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ol>${paragraph(m.pay)}`)
      + (GUIDE ? fold("보여 줄 중국어", phraseList(m.q)) : "");
  }

  function placeBlock(id, it, isFirst) {
    const p = PLACES[id];
    const going = it.k === "move";
    return `<section class="block">
      ${isFirst ? "" : photo(id, p.n)}
      <h3>${esc(p.n)}</h3>
      ${going ? "" : `<p>${esc(firstSentence(p.y))}</p>`}
      <dl class="facts">
        ${going ? "" : fact(it.k === "eat" || it.k === "wait" ? "먹을 것" : "볼 것", p.w) + fact("가격", p.c)}
        <div><dt>지도에서 찾을 이름</dt><dd>${copyButton(p.z)}<p class="meaning">뜻: ${esc(p.zk)}</p></dd></div>
      </dl>
      ${watchOut(id)}
      ${going ? moveBlock(it) : ""}
      ${GUIDE ? fold(going ? "도착해서" : "가는 법", paragraph(p.h) + (p.a ? `<p>주소: ${esc(p.a)}</p>` : "")) : ""}
      ${GUIDE && !going ? fold("유명한 이유와 역사", paragraph(p.y) + paragraph(p.s)) : ""}
      ${GUIDE && !(going && p.y) ? fold("보여 줄 중국어", phraseList(p.q)) : ""}
      ${GUIDE && !going ? fold("확인하지 못한 점", paragraph(p.u)) : ""}
    </section>`;
  }

  function sheetView(it) {
    const places = it.p || [];
    const cover = it.img || places[0];
    const used = [...new Set([cover, ...places])].filter((key) => PHOTOS[key]);
    const credits = used.map((key) => `${PHOTOS[key].by} (${PHOTOS[key].lic})`).join(", ");
    const km = it.km ? ` · ${it.km}` : "";
    return `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-top"><time>${time(it)}</time><button class="close" data-close>닫기</button></div>
      ${photo(cover, places[0] ? PLACES[places[0]].n : it.x)}
      <h2 id="sheet-title" tabindex="-1">${esc(it.x)}</h2>
      ${it.k === "move" ? `<p class="how-go">${MOVES[it.by].n}${esc(km)}</p>` : ""}
      ${it.n ? `<p class="lead">${esc(it.n)}</p>` : ""}
      ${it.k === "move" ? "" : places.map((id) => risk(PLACES[id].r)).join("")}
      ${GUIDE && it.g ? `<p class="unsure"><b>가이드 메모</b><br>${esc(it.g)}</p>` : ""}
      ${places.map((id, i) => placeBlock(id, it, i === 0)).join("")}
      ${it.k === "move" && !places.includes(it.by) ? fold(`${MOVES[it.by].n}에서 헷갈리기 쉬운 점`, watchOut(it.by).replace("<h4>헷갈리기 쉬운 점</h4>", "")) : ""}
      ${it.k === "eat" ? fold("식당에서 헷갈리기 쉬운 점", watchOut("eat").replace("<h4>헷갈리기 쉬운 점</h4>", "")) : ""}
      ${credits ? `<p class="credit">사진: ${esc(credits)}, Wikimedia Commons. 음식과 가게 사진은 참고용이에요.</p>` : ""}
    </div>`;
  }

  const bigMapView = (day) => `
    <div class="sheet map-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-top"><h2 id="sheet-title" tabindex="-1">${day.d} 동선</h2><button class="close" data-close>닫기</button></div>
      <div class="map-area"><canvas aria-label="동선 지도. 들르는 순서와 장소 이름은 날짜 화면에 글로도 있어요." role="img"></canvas>
        <b class="north">북쪽 ↑</b>
        <p class="map-note" role="status">지도를 불러오는 중이에요.</p>
        <div class="map-tools"><button data-zoom="in" aria-label="확대" disabled>+</button><button data-zoom="out" aria-label="축소" disabled>−</button><button data-zoom="all" disabled>전체</button></div>
      </div>
      <p class="osm">두 손가락으로 벌리면 커져요. © OpenStreetMap contributors, OpenFreeMap</p>
    </div>`;

  const CHECKED_KEY = "china-trip-checked";
  function readChecked() {
    try { return new Set(JSON.parse(localStorage.getItem(CHECKED_KEY)) || []); } catch { return new Set(); }
  }
  function saveChecked(ids) {
    try { localStorage.setItem(CHECKED_KEY, JSON.stringify(ids)); } catch (err) { console.warn("체크를 저장하지 못함", err); }
  }
  const leftText = (left) => (left ? `${left}개 남았어요` : "모두 끝났어요");

  function todoView() {
    const checked = readChecked();
    const left = CHECKLIST.flatMap((g) => g.items).filter((x) => !checked.has(x.id)).length;
    return `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-top"><b class="left" aria-live="polite">${leftText(left)}</b><button class="close" data-close>닫기</button></div>
      <h2 id="sheet-title" tabindex="-1">미리 준비할 것</h2>
      ${CHECKLIST.map((g) => `<section class="todo"><h3>${esc(g.title)}</h3><ul>${g.items.map((x) => `
        <li><label><input type="checkbox" value="${x.id}"${checked.has(x.id) ? " checked" : ""}>
          <span><b>${esc(x.b)}</b>${x.x.map((t) => `<small>${esc(t)}</small>`).join("")}</span></label>${x.l ? `<a class="buy" href="${esc(x.l[1])}" target="_blank" rel="noopener">${esc(x.l[0])}</a>` : ""}</li>`).join("")}</ul></section>`).join("")}
      <p class="credit">체크한 내용은 이 휴대폰에만 저장돼요.</p>
    </div>`;
  }

  function openSheet(html) {
    const veil = document.createElement("div");
    veil.className = "veil";
    veil.innerHTML = html;
    document.body.append(veil);
    document.body.classList.add("locked");
    app.inert = true;
    void veil.offsetWidth;
    veil.classList.add("on");
    veil.querySelector("h2").focus({ preventScroll: true });
  }

  function closeSheet() {
    const veil = document.querySelector(".veil.on");
    if (!veil) return;
    veil.classList.remove("on");
    document.body.classList.remove("locked");
    app.inert = false;
    setTimeout(() => veil.remove(), FADE_MS);
    if (opener !== null) app.querySelector(`[data-item="${opener}"]`)?.focus({ preventScroll: true });
    opener = null;
  }

  function paintBackground(city) {
    document.querySelector(".photo-bg")?.remove();
    document.body.dataset.city = city || "";
    document.querySelector('meta[name="theme-color"]').content = city === "suzhou" ? "#2b1530" : city ? "#111b30" : "#f4f3ee";
    const bg = document.createElement("div");
    bg.className = "photo-bg";
    bg.style.backgroundImage = city ? `url('${CITIES[city].bg}')` : "url('img/greatwall.jpg'), url('img/greatwall.jpg')";
    document.body.prepend(bg);
  }

  function route() {
    const [c, d, n] = decodeURIComponent(location.hash.slice(1)).split("/");
    const city = CITIES[c] ? c : "";
    const day = city && cityDays(city).find((x) => x.id === d);
    const page = [city, day ? day.id : ""].join("/");
    closeSheet();
    if (page !== shown) {
      const first = shown === null;
      if (first || shown.split("/")[0] !== city) paintBackground(city);
      app.innerHTML = day ? dayView(city, day) : city ? cityView(city) : homeView();
      shown = page;
      scrollTo(0, 0);
      if (!first) app.querySelector("h1").focus({ preventScroll: true });
    }
    const item = day && n !== undefined && day.items[Number(n)];
    if (item && opens(item)) { opener = Number(n); openSheet(sheetView(item)); }
    if (day && app.querySelector(`button[data-item="${/^map\d$/.test(n) ? n : ""}"]`)) {
      opener = n;
      openSheet(bigMapView(day));
      BigMap.open(document.querySelector(".veil.on .map-sheet"), `${day.id}-${n.slice(3)}`, city);
    }
    if (c === "todo") openSheet(todoView());
  }

  async function copy(button) {
    const text = button.dataset.copy;
    const label = button.querySelector("em");
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = "복사됨";
    } catch {
      getSelection().selectAllChildren(button.querySelector("span"));
      label.textContent = document.execCommand("copy") ? "복사됨" : "길게 눌러 복사";
    }
    setTimeout(() => { label.textContent = "복사"; }, COPIED_MS);
  }

  // 뒤로 가기 단추로도 창이 닫히도록, 연 창은 방문 기록에 하나만 남긴다.
  let pushedSheet = false;
  function leaveSheet() {
    if (pushedSheet) { pushedSheet = false; history.back(); return; }
    location.replace(`#${shown}`);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) { if (e.target.classList.contains("veil")) leaveSheet(); return; }
    if (b.dataset.go !== undefined) location.hash = b.dataset.go;
    else if (b.dataset.item) { pushedSheet = true; location.hash = `${shown}/${b.dataset.item}`; }
    else if ("todo" in b.dataset) { pushedSheet = true; location.hash = "todo"; }
    else if (b.dataset.copy) copy(b);
    else if ("close" in b.dataset) leaveSheet();
  });
  document.addEventListener("change", (e) => {
    if (!e.target.matches(".todo input")) return;
    const boxes = [...document.querySelectorAll(".veil.on .todo input")];
    saveChecked(boxes.filter((x) => x.checked).map((x) => x.value));
    document.querySelector(".veil.on .left").textContent = leftText(boxes.filter((x) => !x.checked).length);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.querySelector(".veil.on")) leaveSheet();
  });
  addEventListener("hashchange", route);
  route();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch((err) => console.warn("오프라인 저장 실패", err));
  }
})();
