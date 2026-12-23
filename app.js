// 주소 뒤 #으로 화면을 정한다: (없음) 첫 화면, #suzhou 도시, #suzhou/1227 날짜, #suzhou/1227/3 세부 안내
(() => {
  const app = document.getElementById("app");
  const GUIDE = document.body.dataset.mode === "guide";
  const KIND = { move: "이동", eat: "식사", see: "관람", rest: "휴식" };
  const FADE_MS = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420;
  const COPIED_MS = 1800;
  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESCAPES[c]);
  const cityDays = (city) => DAYS.filter((d) => d.city.includes(city));
  const time = (it) => (it.e ? `${it.t} ~ ${it.e}` : it.t);
  let shown = null;
  let opener = null;

  const homeView = () => `
    <main class="page home">
      <div><h1 tabindex="-1">우리 가족의<br>행복한 중국 여행</h1>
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
      <header class="head"><h1 tabindex="-1">${CITIES[city].n} ${CITIES[city].z}</h1><p>날짜를 누르면 그날 일정이 나와요.</p></header>
      <ul class="days">${cityDays(city).map((d) => `
        <li><button data-go="${city}/${d.id}"><b>${d.d}<i>${d.w}요일</i></b><span>${esc(d.title)}</span></button></li>`).join("")}
      </ul>
      <img class="second" src="${CITIES[city].family}" alt="${CITIES[city].alt}" loading="lazy">
      <p class="credit">배경 사진: ${city === "suzhou" ? "Chinatravelsavvy, CC BY-SA 3.0" : "Daniel Lu, CC BY-SA 4.0"}, Wikimedia Commons (크기 조정)</p>
    </main>`;

  function dayView(city, day) {
    const list = cityDays(city);
    const i = list.indexOf(day);
    const nav = (d, label) => (d ? `<button data-go="${city}/${d.id}">${label}<br>${d.d}</button>` : "");
    return `
    <main class="page">
      <div class="top"><button class="back" data-go="${city}">${CITIES[city].n} 날짜</button></div>
      <header class="head"><h1 tabindex="-1">${day.d} ${day.w}요일</h1><p>${esc(day.title)}</p></header>
      <ol class="plan">${day.items.map((it, n) => `
        <li class="k-${it.k}"><button data-item="${n}" aria-haspopup="dialog"><time>${it.t}</time>
          <span><span class="kind">${KIND[it.k]}${it.by && MOVES[it.by] ? ` · ${MOVES[it.by].n}` : ""}</span><strong>${esc(it.x)}</strong></span></button></li>`).join("")}
      </ol>
      <nav class="daynav">${nav(list[i - 1], "전날")}${nav(list[i + 1], "다음 날")}</nav>
    </main>`;
  }

  const copyButton = (text) => `<button class="copy" data-copy="${esc(text)}"><span lang="zh-CN">${esc(text)}</span><em>복사</em></button>`;
  const fact = (label, value) => (value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : "");
  const phrases = (list) => (list && list.length ? `<h4>직원에게 보여 줄 말</h4><ul class="say">${list.map(([zh, ko]) =>
    `<li><b lang="zh-CN">${esc(zh)}</b><small>${esc(ko)}</small></li>`).join("")}</ul>` : "");
  const section = (label, value) => (value ? `<h4>${label}</h4><p>${esc(value)}</p>` : "");

  function moveBlock(it) {
    const m = MOVES[it.by];
    if (!m || !m.how.length) return "";
    return `<section class="block"><h3>${m.n} 타는 법${it.km ? ` (${esc(it.km)})` : ""}</h3>
      <ol class="steps">${m.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ol>
      ${m.pay ? `<h4>요금</h4><p>${esc(m.pay)}</p>` : ""}
      ${phrases(m.q)}</section>`.replace("걷기 타는 법", "걸어가는 법").replace("비행기 타는 법", "준비할 것");
  }

  function placeBlock(id, it) {
    const p = PLACES[id];
    const destination = it.k === "move";
    const label = GUIDE ? "고덕지도 검색어" : "지도에서 찾을 이름";
    const more = !destination || GUIDE;
    return `<section class="block"><h3>${destination && it.by !== "plane" ? "가는 곳: " : ""}${esc(p.n)}</h3>
      <dl class="facts">
        ${more ? fact(it.k === "eat" ? "먹을 것" : "볼 것", p.w) : ""}
        ${more ? fact("가격", p.c) : ""}
        ${GUIDE ? fact("주소", p.a) : ""}
        <div><dt>${label}</dt><dd>${copyButton(p.z)}</dd></div>
      </dl>
      ${section(it.k === "move" ? "도착해서" : "가는 법과 이용 방법", p.h)}
      ${GUIDE && !destination ? section("유명한 이유", p.y) + section("역사와 이야기", p.s) : !destination ? section("이런 곳이에요", p.y) : ""}
      ${GUIDE && !destination || (GUIDE && !p.y) ? phrases(p.q) : ""}
      ${GUIDE && p.u && !destination ? `<p class="unsure"><b>확인하지 못한 점</b><br>${esc(p.u)}</p>` : ""}
    </section>`;
  }

  const sheetView = (it) => `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-top"><time>${time(it)}</time><button class="close" data-close>닫기</button></div>
      <h2 id="sheet-title" tabindex="-1">${esc(it.x)}</h2>
      ${it.n ? `<p class="lead">${esc(it.n)}</p>` : ""}
      ${GUIDE && it.g ? `<p class="unsure"><b>가이드 메모</b><br>${esc(it.g)}</p>` : ""}
      ${it.k === "move" ? moveBlock(it) : ""}
      ${(it.p || []).map((id) => placeBlock(id, it)).join("")}
      ${!it.n && !it.p && !(GUIDE && it.g) ? `<p class="lead">${it.k === "eat" ? "편하게 드세요." : "따로 준비할 것은 없어요."}</p>` : ""}
    </div>`;

  function openSheet(it) {
    const veil = document.createElement("div");
    veil.className = "veil";
    veil.innerHTML = sheetView(it);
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
    document.querySelector('meta[name="theme-color"]').content = city === "shanghai" ? "#111b30" : "#f4f3ee";
    const bg = document.createElement("div");
    bg.className = "photo-bg";
    bg.style.backgroundImage = city ? `url('${CITIES[city].img}')` : "url('img/greatwall.jpg'), url('img/greatwall.jpg')";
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
    if (item) { opener = Number(n); openSheet(item); }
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
    else if (b.dataset.copy) copy(b);
    else if ("close" in b.dataset) leaveSheet();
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
