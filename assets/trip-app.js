(() => {
  const data = window.TRIP_DATA;
  const state = {
    day: Number(localStorage.getItem("lanxi-day") || 0),
    mode: localStorage.getItem("lanxi-mode") || "normal",
    day3: localStorage.getItem("lanxi-day3") || "zhuge",
    foodFilter: "全部",
    foodQuery: "",
    done: JSON.parse(localStorage.getItem("lanxi-done") || "{}"),
    budget: JSON.parse(localStorage.getItem("lanxi-budget") || "{}"),
    checks: JSON.parse(localStorage.getItem("lanxi-checks") || "{}")
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const money = (value) => `¥${Math.round(value).toLocaleString("zh-CN")}`;
  const toast = (message) => {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    window.setTimeout(() => $("toast").classList.remove("show"), 1800);
  };

  function amapSearch(name) {
    return `https://uri.amap.com/search?keyword=${encodeURIComponent(name)}&city=兰溪&src=lanxi-trip&callnative=1`;
  }

  function amapNav(fromId, toId) {
    const from = data.places[fromId];
    const to = data.places[toId];
    if (!from || !to) return null;
    const start = `${from.lng},${from.lat},${from.name}`;
    const end = `${to.lng},${to.lat},${to.name}`;
    return `https://uri.amap.com/navigation?from=${encodeURIComponent(start)}&to=${encodeURIComponent(end)}&mode=car&policy=1&src=lanxi-trip&coordinate=gaode&callnative=1`;
  }

  function currentDay() {
    const day = data.days[state.day];
    if (state.day !== 2 || state.mode === "rain") return day;
    const option = data.day3Plans[state.day3];
    return { ...day, theme: option.theme, warning: option.warning, normal: option.timeline, routes: option.routes };
  }

  function renderControls() {
    document.querySelectorAll("#weather-mode button").forEach((button) => {
      const active = button.dataset.mode === state.mode;
      button.setAttribute("aria-pressed", String(active));
    });
    $("day3-plan").value = state.day3;
    const advice = state.mode === "rain"
      ? "<strong>雷雨模式：</strong>缩短露天行程；闪电、积水或道路预警出现时直接取消。"
      : "常规模式仍按“上午户外、午后室内”执行；天气不是承诺，出门前看一次雷达。";
    $("mode-advice").innerHTML = advice;
  }

  function renderTabs() {
    const root = $("day-tabs");
    root.replaceChildren();
    data.days.forEach((day, index) => {
      const button = el("button", `D${index + 1} · ${day.date.slice(0, 5)}`);
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(index === state.day));
      button.onclick = () => {
        state.day = index;
        localStorage.setItem("lanxi-day", String(index));
        renderAll();
      };
      root.append(button);
    });
  }

  function renderDay() {
    const day = currentDay();
    const panel = $("day-panel");
    panel.replaceChildren();
    const main = el("div", undefined, "day-intro");
    main.append(el("h3", `${data.days[state.day].date} · ${day.theme}`));
    main.append(el("p", state.mode === "rain" ? "已切换为雷雨保守动线。" : "按时间顺序执行，勾选状态会留在本机。"));
    const list = el("ol", undefined, "timeline");
    const timeline = day[state.mode] || day.normal;
    timeline.forEach((item, index) => {
      const key = `${state.day}-${state.mode}-${state.day3}-${index}`;
      const row = el("li");
      row.classList.toggle("done", Boolean(state.done[key]));
      row.append(el("time", item[0]), el("span", undefined, "dot"));
      const content = el("div");
      const label = el("label");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = Boolean(state.done[key]);
      check.onchange = () => {
        state.done[key] = check.checked;
        save("lanxi-done", state.done);
        renderDay();
      };
      const words = el("div");
      words.append(el("h4", item[1]), el("p", item[2]));
      label.append(check, words);
      content.append(label);
      if (item[3] && data.places[item[3]]) {
        const link = el("a", `在高德找 ${data.places[item[3]].name} →`);
        link.href = amapSearch(data.places[item[3]].name);
        link.target = "_blank";
        link.rel = "noreferrer";
        link.className = "fine";
        content.append(link);
      }
      row.append(content);
      list.append(row);
    });
    main.append(list);
    const aside = el("aside", undefined, "day-aside");
    aside.append(el("h4", "今天抓什么"));
    const tags = el("div", undefined, "tag-list");
    day.tags.forEach((tag) => tags.append(el("span", tag, "tag")));
    aside.append(tags);
    aside.append(el("p", day.warning, "warning"));
    panel.append(main, aside);
  }

  function renderMap() {
    const day = currentDay();
    const image = $("route-map");
    image.src = data.days[state.day].map;
    image.alt = `${data.days[state.day].date} 高德路线快照`;
    $("map-caption").textContent = state.day === 2 && state.day3 !== "zhuge"
      ? "图片仍显示冻结版诸葛路线；你当前选择的替代方案以右侧导航为准。"
      : `${day.theme}。路线图是生成攻略时保存的高德道路快照。`;
    const root = $("route-links");
    root.replaceChildren();
    const routes = day.routes || [];
    routes.forEach(([fromId, toId]) => {
      const url = amapNav(fromId, toId);
      if (!url) return;
      const link = el("a", `${data.places[fromId].name} → ${data.places[toId].name}`, "route-link");
      link.href = url;
      link.target = "_blank";
      link.rel = "noreferrer";
      root.append(link);
    });
    if (state.day === 2 && state.day3 === "zhiyan") {
      const link = el("a", "高德搜索：芝堰古村", "route-link");
      link.href = amapSearch("芝堰古村");
      link.target = "_blank";
      link.rel = "noreferrer";
      root.append(link);
    }
  }

  function renderFoodFilters() {
    const root = $("food-filters");
    root.replaceChildren();
    ["全部", "面馆", "早茶", "正餐", "夜宵", "小吃"].forEach((name) => {
      const button = el("button", name);
      button.setAttribute("aria-pressed", String(state.foodFilter === name));
      button.onclick = () => { state.foodFilter = name; renderFoodFilters(); renderFood(); };
      root.append(button);
    });
  }

  function renderFood() {
    const query = state.foodQuery.trim().toLowerCase();
    const items = data.food.filter((food) => {
      const matchType = state.foodFilter === "全部" || food.type === state.foodFilter;
      const haystack = `${food.name}${food.type}${food.area}${food.order}${food.note}`.toLowerCase();
      return matchType && (!query || haystack.includes(query));
    });
    const root = $("food-grid");
    root.replaceChildren();
    items.forEach((food) => {
      const card = el("article", undefined, `food-card${food.primary ? " primary" : ""}`);
      card.append(el("h3", food.name));
      card.append(el("div", `${food.type} · ${food.area} · ${food.hours}`, "food-meta"));
      card.append(el("p", `点单：${food.order}`, "food-order"));
      card.append(el("p", food.note, "food-note"));
      const actions = el("div", undefined, "food-actions");
      const link = el("a", "高德查店 →");
      link.href = amapSearch(food.keyword);
      link.target = "_blank";
      link.rel = "noreferrer";
      actions.append(link, el("span", `${food.price} · ${food.status}`, "status"));
      card.append(actions);
      root.append(card);
    });
    if (!items.length) root.append(el("p", "没有匹配项，换个关键词试试。", "fine"));
  }

  function renderBudget() {
    const root = $("budget-list");
    root.replaceChildren();
    let min = 0;
    let max = 0;
    data.budget.forEach((item) => {
      const checked = state.budget[item.id] ?? item.checked;
      if (checked) { min += item.min; max += item.max; }
      const row = el("label", undefined, "budget-row");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked;
      input.onchange = () => {
        state.budget[item.id] = input.checked;
        save("lanxi-budget", state.budget);
        renderBudget();
      };
      const text = el("div");
      text.append(el("b", item.name), el("small", item.note));
      const value = item.min === item.max ? money(item.min) : `${money(item.min)}–${money(item.max)}`;
      row.append(input, text, el("strong", value));
      root.append(row);
    });
    $("budget-total-value").textContent = min === max ? money(min) : `${money(min)}–${money(max)}`;
  }

  function renderChecks() {
    const root = $("checklist");
    root.replaceChildren();
    data.checks.forEach(([id, title, note]) => {
      const label = el("label", undefined, "check-item");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = Boolean(state.checks[id]);
      input.onchange = () => {
        state.checks[id] = input.checked;
        save("lanxi-checks", state.checks);
      };
      const text = el("div");
      text.append(el("b", title), el("span", note));
      label.append(input, text);
      root.append(label);
    });
  }

  function planAsText() {
    const lines = [`${data.meta.title}｜${data.meta.dates}`, ""];
    data.days.forEach((base, index) => {
      let day = base;
      if (index === 2) day = { ...base, normal: data.day3Plans[state.day3].timeline, theme: data.day3Plans[state.day3].theme };
      lines.push(`D${index + 1} ${base.date}｜${day.theme}`);
      (day[state.mode] || day.normal).forEach((item) => lines.push(`${item[0]} ${item[1]}：${item[2]}`));
      lines.push("");
    });
    lines.push("提醒：营业、票价、天气和水上项目以当天复核为准。");
    return lines.join("\n");
  }

  function renderAll() {
    renderControls();
    renderTabs();
    renderDay();
    renderMap();
    renderFoodFilters();
    renderFood();
    renderBudget();
    renderChecks();
  }

  document.querySelectorAll("#weather-mode button").forEach((button) => {
    button.onclick = () => {
      state.mode = button.dataset.mode;
      localStorage.setItem("lanxi-mode", state.mode);
      renderAll();
    };
  });
  $("day3-plan").onchange = (event) => {
    state.day3 = event.target.value;
    localStorage.setItem("lanxi-day3", state.day3);
    state.budget.zhuge = state.day3 === "zhuge";
    save("lanxi-budget", state.budget);
    if (state.day === 2) renderAll();
    else renderBudget();
  };
  $("food-search").oninput = (event) => { state.foodQuery = event.target.value; renderFood(); };
  $("copy-plan").onclick = async () => {
    await navigator.clipboard.writeText(planAsText());
    toast("行程已复制");
  };
  $("reset-all").onclick = () => {
    state.done = {};
    state.checks = {};
    localStorage.removeItem("lanxi-done");
    localStorage.removeItem("lanxi-checks");
    renderDay();
    renderChecks();
    toast("勾选已清空");
  };

  let installPrompt;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    $("install-app").hidden = false;
  });
  $("install-app").onclick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    installPrompt = null;
    $("install-app").hidden = true;
  };
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("../../sw.js").catch(() => {});
  }
  renderAll();
})();
