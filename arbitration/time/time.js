const DATA_FILES = {
  schedule: "/arbitration/time/data/arbys.schedule.v2.json",
  nodes: "/arbitration/time/data/arbys.nodes.zh.json",
  ratings: "/arbitration/time/data/tierlist.default.json",
  meta: "/arbitration/time/data/source-meta.json"
};
const STORAGE = {
  subscriptions: "wfspeed-arbitration-subscriptions-v1",
  settings: "wfspeed-arbitration-reminder-settings-v1",
  lastNotice: "wfspeed-arbitration-last-notice-v1",
  ratingOverrides: "arsenal-arbitration-grades-v1",
  scheduleFilters: "wfspeed-arbitration-schedule-filters-v1"
};
const SOUND_IDS = ["default", "rat", "sergeant"];
const DEFAULT_SOUND_VOLUMES = { default: 65, rat: 65, sergeant: 65 };
const SOUND_LABELS = { default: "1-默认提示音", rat: "2-英雄联盟老鼠语音", sergeant: "3-海军陆战队中士" };
const RANGE_HOURS = 168;
const PAGE_SIZE = 48;
const SCHEDULE_RANGES = [24, 168, 720, 2160, 8760, 0];
const TIME_ZONE = "Asia/Shanghai";
const DAY_FORMAT = new Intl.DateTimeFormat("zh-CN", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
const CLOCK_FORMAT = new Intl.DateTimeFormat("zh-CN", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const GRADE = {
  S: { label: "SS", category: "s", className: "grade-s" },
  A: { label: "S", category: "a", className: "grade-a" },
  B: { label: "A", category: "b", className: "grade-b" },
  C: { label: "B", category: "c", className: "grade-c" },
  D: { label: "C", category: "d", className: "grade-d" },
  Special: { label: "#", category: "special", className: "grade-special" },
  unrated: { label: "?", category: "unrated", className: "grade-unrated" }
};
const FACTION_NAMES = {
  FC_CORPUS: "Corpus",
  FC_GRINEER: "Grineer",
  FC_INFESTATION: "Infested",
  FC_OROKIN: "Corrupted",
  FC_MITW: "Murmur"
};
const MISSION_NAMES = { MT_PURIFY: "Infested资源回收" };
const state = {
  events: [],
  nodes: {},
  defaultRatings: {},
  ratings: {},
  ratingOverrides: {},
  ratingCounts: {},
  sourceMeta: {},
  currentIndex: -1,
  rangeHours: RANGE_HOURS,
  visibleCount: PAGE_SIZE,
  subscriptions: [],
  settings: { soundEnabled: true, desktopEnabled: false, leadMinutes: 30, soundType: "sergeant", soundVolumes: { ...DEFAULT_SOUND_VOLUMES } },
  ratingDialogReturnFocus: null,
  timer: 0,
  lastRenderKey: ""
};
let scheduleFilterSaveWarningShown = false;
let activeScheduleLoadController = null;
let mapCatalogState = "loading";
let mapCatalogPromise = null;
let mapRoutesByNode = new Map();
let mapToastTimer = 0;
let mapToastFadeTimer = 0;

const $ = (selector) => document.querySelector(selector);
const pagePanel = {
  schedule: $("#schedule-panel"),
  future: $("#future-panel"),
  subscriptions: $("#subscriptions-panel")
};
const tabs = {
  schedule: $("#schedule-tab"),
  future: $("#future-tab"),
  subscriptions: $("#subscriptions-tab")
};

function readLocal(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch { return fallback; }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

function getSubscriptions() {
  const value = readLocal(STORAGE.subscriptions, []);
  return Array.isArray(value) ? value : [];
}

function subscriptionMatches(entry, item) {
  return entry?.id === item.id ||
    entry?.nodeKey === item.nodeKey && Number(entry?.startsAt) === Number(item.startsAt);
}

function writeSubscriptions(subscriptions) {
  try {
    const serialized = JSON.stringify(subscriptions);
    localStorage.setItem(STORAGE.subscriptions, serialized);
    return localStorage.getItem(STORAGE.subscriptions) === serialized;
  } catch { return false; }
}

function persistSubscriptions(subscriptions, removedId = "") {
  if (!writeSubscriptions(subscriptions)) return false;
  state.subscriptions = subscriptions;
  if (removedId) {
    const lastNotice = readLocal(STORAGE.lastNotice);
    if (lastNotice?.id === removedId) {
      try { localStorage.removeItem(STORAGE.lastNotice); } catch {}
    }
  }
  notifySubscriptionsChanged();
  return true;
}

function changeSubscription(item, desiredState = null) {
  const subscriptions = getSubscriptions();
  const existing = subscriptions.some((entry) => subscriptionMatches(entry, item));
  const shouldSubscribe = desiredState === null ? !existing : desiredState;
  if (shouldSubscribe === existing) {
    return {
      ok: true,
      changed: false,
      subscribed: existing,
      message: existing ? `${item.taskLabel} 已订阅。` : `${item.taskLabel} 当前未订阅。`
    };
  }
  if (shouldSubscribe && Number(item.startsAt) * 1000 <= Date.now()) {
    return { ok: false, changed: false, subscribed: existing, message: "该任务已经开始，无法再订阅开场提醒。已订阅的任务仍可取消。" };
  }

  let next;
  if (shouldSubscribe) {
    const { recommendation, ...saved } = item;
    next = [...subscriptions, { ...saved, recommendationLabel: recommendation.label, reminderEnabled: true }];
  } else {
    next = subscriptions.filter((entry) => !subscriptionMatches(entry, item));
  }
  if (!persistSubscriptions(next, shouldSubscribe ? "" : item.id)) {
    return {
      ok: false,
      changed: false,
      subscribed: existing,
      message: shouldSubscribe
        ? "浏览器未能保存订阅。请检查本机浏览器的站点存储设置。"
        : "浏览器未能更新订阅。请检查本机浏览器的站点存储设置。"
    };
  }
  return {
    ok: true,
    changed: true,
    subscribed: shouldSubscribe,
    message: shouldSubscribe
      ? `已订阅 ${item.taskLabel}；提醒仅保存在本机浏览器。`
      : `已取消订阅 ${item.taskLabel}。`
  };
}

function getSettings() {
  const value = readLocal(STORAGE.settings, {});
  const leadMinutes = Number.isFinite(Number(value.leadMinutes)) ? Math.min(60, Math.max(0, Math.round(Number(value.leadMinutes)))) : 30;
  const soundType = SOUND_IDS.includes(value.soundType) ? value.soundType : "sergeant";
  const soundVolumes = { ...DEFAULT_SOUND_VOLUMES };
  for (const soundId of SOUND_IDS) {
    if (Number.isFinite(Number(value.soundVolumes?.[soundId]))) {
      soundVolumes[soundId] = Math.min(200, Math.max(0, Math.round(Number(value.soundVolumes[soundId]))));
    }
  }
  return { soundEnabled: value.soundEnabled !== false, desktopEnabled: value.desktopEnabled === true, leadMinutes, soundType, soundVolumes };
}

function getRatingOverrides() {
  const value = readLocal(STORAGE.ratingOverrides, {});
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([nodeKey, tier]) => state.nodes[nodeKey] && Object.hasOwn(GRADE, tier)));
}

function saveSubscriptions() {
  state.subscriptions = getSubscriptions();
  if (!writeLocal(STORAGE.subscriptions, state.subscriptions)) {
    announce("浏览器未能保存订阅。请检查本机浏览器的站点存储设置。", true);
  }
  renderSubscriptionCount();
  if (!pagePanel.subscriptions.hidden) renderSubscriptions();
}

function announce(message, isError = false) {
  const region = $("#action-status");
  if (!region) return;
  region.textContent = message;
  region.classList.toggle("is-error", isError);
}

function localDay(timestamp) {
  return DAY_FORMAT.format(new Date(timestamp * 1000));
}

function localTime(timestamp) {
  return CLOCK_FORMAT.format(new Date(timestamp * 1000));
}

function absoluteDate(timestamp) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(new Date(timestamp * 1000));
}

function recommendationFor(nodeKey) {
  const tier = state.ratings[nodeKey] ?? "unrated";
  return { ...(GRADE[tier] ?? GRADE.unrated), tier, isCustomized: Object.hasOwn(state.ratingOverrides, nodeKey) };
}

// Reversible local timeline preview bridge. Remove this publisher and its request/action listeners with timeline-preview.js.
function publishTimelineData() {
  window.dispatchEvent(new CustomEvent("wfspeed:arbitration-data", {
    detail: {
      events: state.events,
      nodes: state.nodes,
      defaultRatings: state.defaultRatings,
      ratings: state.ratings,
      ratingOverrides: state.ratingOverrides,
      applyMissionArt,
      capturedAt: state.sourceMeta.capturedAt
    }
  }));
}

function taskData(event) {
  const node = state.nodes[event.nodeKey] ?? {};
  const missionName = MISSION_NAMES[node.missionType] || node.missionNameZh || "仲裁任务";
  return {
    id: `${event.startsAt}:${event.nodeKey}`,
    startsAt: event.startsAt,
    nodeKey: event.nodeKey,
    missionName,
    factionName: FACTION_NAMES[node.faction] || node.factionNameZh || "",
    nodeName: node.nameEn || event.nodeKey,
    systemName: node.systemNameZh || "",
    recommendation: recommendationFor(event.nodeKey)
  };
}

function taskSummary(event) {
  const item = taskData(event);
  const taskLabel = formatTaskLabel(item);
  return { ...item, taskLabel };
}

function formatTaskLabel(item) {
  const location = [item.missionName, item.systemName, item.nodeName].filter(Boolean).join(" · ");
  return `${location}${item.factionName ? ` （${item.factionName}）` : ""}`;
}

function normalizeMapNodeName(value) {
  return String(value || "").trim().normalize("NFKC").replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

function buildMapRouteIndex(catalog) {
  const groups = catalog?.groups;
  if (!groups || typeof groups !== "object" || Array.isArray(groups)) throw new Error("地图目录格式无效。");
  const candidates = new Map();
  for (const [groupId, entry] of Object.entries(groups)) {
    if (/~\d+$/.test(groupId) || !/^[a-z0-9+_-]+$/i.test(groupId) || !Array.isArray(entry?.nodes)) continue;
    for (const node of entry.nodes) {
      const key = normalizeMapNodeName(node?.name);
      if (!key) continue;
      if (!candidates.has(key)) candidates.set(key, new Set());
      candidates.get(key).add(groupId);
    }
  }
  const routes = new Map();
  for (const [nodeName, groupIds] of candidates) {
    if (groupIds.size !== 1) continue;
    const [groupId] = groupIds;
    routes.set(nodeName, encodeURI(`https://arbi.wfspeed.run/3d_tilesets/${groupId}/`));
  }
  return routes;
}

function showMapAvailabilityToast(message) {
  const toast = $("#map-availability-toast");
  if (!toast) return;
  window.clearTimeout(mapToastTimer);
  window.clearTimeout(mapToastFadeTimer);
  toast.textContent = message;
  if (toast.hidden || !toast.classList.contains("is-visible")) {
    toast.hidden = false;
    toast.classList.remove("is-visible");
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => toast.classList.add("is-visible")));
  }
  mapToastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
    mapToastFadeTimer = window.setTimeout(() => {
      if (!toast.classList.contains("is-visible")) toast.hidden = true;
    }, 240);
  }, 3000);
}

function makeMapViewButton(item) {
  const node = state.nodes[item.nodeKey] ?? {};
  const nodeName = item.nodeName || node.nameEn || item.nodeKey || "此任务";
  const route = mapRoutesByNode.get(normalizeMapNodeName(nodeName));
  if (mapCatalogState === "ready" && route) {
    const link = document.createElement("a");
    link.className = "map-view-button";
    link.href = route;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "查看地图";
    link.setAttribute("aria-label", `在新窗口打开 ${nodeName} 的 3D 地图`);
    return link;
  }

  const button = document.createElement("button");
  button.className = "map-view-button";
  button.type = "button";
  button.dataset.mapViewAction = "true";
  button.dataset.mapNodeKey = item.nodeKey || "";
  button.dataset.mapNodeName = nodeName;
  button.textContent = mapCatalogState === "loading" ? "地图加载中" : "查看地图";
  button.setAttribute("aria-label", mapCatalogState === "loading"
    ? `${nodeName} 的 3D 地图目录正在载入`
    : `查看 ${nodeName} 对应的 3D 地图`);
  if (mapCatalogState === "loading") {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    return button;
  }
  button.addEventListener("click", () => {
    showMapAvailabilityToast(mapCatalogState === "ready"
      ? "当前任务目前没有3D地图模型，请见谅。"
      : "3D 地图目录暂时无法读取，请刷新页面后重试。");
  });
  return button;
}

function makeTaskActionGroup(item, recommendation = item.recommendation) {
  const group = document.createElement("div");
  group.className = "task-action-group";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", `${item.nodeName || item.nodeKey} 任务操作`);
  group.append(makeRatingEditorButton(item.nodeKey, recommendation), makeMapViewButton(item));
  return group;
}

function refreshPendingMapActions() {
  for (const button of document.querySelectorAll("button[data-map-view-action]")) {
    button.replaceWith(makeMapViewButton({ nodeKey: button.dataset.mapNodeKey, nodeName: button.dataset.mapNodeName }));
  }
}

function loadMapCatalog() {
  if (mapCatalogPromise) return mapCatalogPromise;
  mapCatalogPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("/arbitration/3d_tilesets/data/maps.json", { cache: "no-cache", signal: controller.signal });
      if (!response.ok) throw new Error("地图目录请求失败。");
      mapRoutesByNode = buildMapRouteIndex(await response.json());
      mapCatalogState = "ready";
    } catch {
      mapCatalogState = "error";
    } finally {
      window.clearTimeout(timeoutId);
    }
    refreshPendingMapActions();
    if ($("#map-only-filter")?.checked && state.events.length) renderFutureList();
    return mapCatalogState;
  })();
  return mapCatalogPromise;
}

function eventIndexAt(nowSeconds) {
  let low = 0;
  let high = state.events.length - 1;
  let result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (state.events[middle].startsAt <= nowSeconds) {
      result = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return result;
}

function formatCountdown(milliseconds) {
  const remaining = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = String(Math.floor(remaining / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((remaining % 3600) / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");
  return hours === "00" ? `${minutes}:${seconds}` : `${hours}:${minutes}:${seconds}`;
}

function makeGradeChip(recommendation) {
  const chip = document.createElement("span");
  chip.className = `grade-chip ${recommendation.className}`;
  chip.title = `节点评级：${recommendation.label}${recommendation.isCustomized ? "（本机自定义）" : "（项目默认）"}`;
  chip.textContent = recommendation.label;
  return chip;
}

function makeRatingEditorButton(nodeKey, recommendation) {
  const button = document.createElement("button");
  button.className = `rating-edit-button${recommendation.isCustomized ? " is-customized" : ""}`;
  button.type = "button";
  button.dataset.ratingNodeKey = nodeKey;
  button.textContent = "调整评级";
  button.setAttribute("aria-label", `手动调整 ${state.nodes[nodeKey]?.nameEn || nodeKey} 的评级，当前为${recommendation.label}`);
  button.title = recommendation.isCustomized ? "此节点使用本机自定义评级" : "此节点当前使用项目默认评级";
  button.addEventListener("click", () => openRatingEditor(nodeKey, button));
  return button;
}

function applyMissionArt(art, node) {
  const regionKey = node?.systemNameKey?.split("/").pop();
  const regionArt = { Moon: "Lua", ZarimanRegionName: "Zariman", SolarMapDeimosName: "Deimos" }[regionKey] || regionKey;
  art.hidden = !regionArt || !Object.hasOwn(FACTION_NAMES, node.faction);
  if (!art.hidden) {
    art.style.setProperty("--planet-art", `url("/images/arbitration/${encodeURIComponent(regionArt)}.webp")`);
    art.style.setProperty("--enemy-art", `url("/images/arbitration/${encodeURIComponent(node.faction)}.png")`);
  }
}

function renderLiveCard(prefix, event, countdownTargetAt) {
  const item = taskSummary(event);
  const node = state.nodes[event.nodeKey];
  const hero = $(`#${prefix}-task`).closest(".mission-hero");
  hero.dataset.grade = item.recommendation.category;
  applyMissionArt(hero.querySelector(".mission-art"), node);
  if (prefix === "next") {
    const startTime = $("#next-start");
    startTime.textContent = localTime(event.startsAt);
    startTime.dateTime = new Date(event.startsAt * 1000).toISOString();
  } else {
    $("#current-countdown").textContent = formatCountdown(countdownTargetAt * 1000 - Date.now());
  }
  const task = $(`#${prefix}-task`);
  task.textContent = "";
  const title = document.createElement("strong");
  title.className = "task-label live-node-name";
  title.textContent = [item.missionName, item.factionName].filter(Boolean).join(" / ");
  const location = document.createElement("span");
  location.className = "live-faction";
  location.textContent = [item.systemName, item.nodeName].filter(Boolean).join(" · ");
  task.append(title, location);
  const grade = item.recommendation;
  const gradeText = grade.tier === "unrated" ? "无分级" : grade.tier === "Special" ? "特殊" : grade.label + " 级";
  $(`#${prefix}-grade`).textContent = "评级 · " + gradeText;
  if (prefix === "next") {
    refreshNextSubscribeButton(item);
  }
}

function updateClock() {
  const now = new Date();
  $("#clock-now").dateTime = now.toISOString();
  $("#clock-now").textContent = CLOCK_FORMAT.format(now) + " 北京时间";
  const nowSeconds = Math.floor(now.getTime() / 1000);
  const currentIndex = eventIndexAt(nowSeconds);
  state.currentIndex = currentIndex;
  if (currentIndex < 0 || !state.events[currentIndex + 1]) {
    setScheduleStatus("当前时间超出排程数据范围", "is-stale");
    return;
  }
  const current = state.events[currentIndex];
  const next = state.events[currentIndex + 1];
  const following = state.events[currentIndex + 2];
  renderLiveCard("current", current, next.startsAt);
  renderLiveCard("next", next, next.startsAt);
  if (following && currentIndex + 1 !== state.lastRenderKey) {
    state.lastRenderKey = currentIndex + 1;
    renderFutureList();
  }
}

function setScheduleStatus(text, stateClass = "") {
  $("#schedule-status").textContent = text;
  $(".status-lamp").className = `status-lamp ${stateClass}`.trim();
}

function populateSelect(select, values) {
  const fragment = document.createDocumentFragment();
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    fragment.append(option);
  }
  select.append(fragment);
}

function populateFilters() {
  const nodes = Object.values(state.nodes);
  const unique = (key) => [...new Set(nodes.map((node) => node[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  populateSelect($("#planet-filter"), unique("systemNameZh"));
  populateSelect($("#mission-filter"), [...new Set(nodes.map((node) => MISSION_NAMES[node.missionType] || node.missionNameZh).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN")));
  populateSelect($("#faction-filter"), [...new Set(nodes.map((node) => FACTION_NAMES[node.faction] || node.factionNameZh).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN")));
}

function syncSelectControl(select) {
  const control = document.querySelector(`[data-select-control="${select.id}"]`);
  if (!control) return;
  const trigger = control.querySelector(".select-trigger");
  const value = control.querySelector(".select-value");
  const menu = control.querySelector(".select-menu");
  const selected = select.value;
  value.textContent = select.selectedOptions[0]?.textContent ?? "";
  menu.textContent = "";
  for (const [index, option] of [...select.options].entries()) {
    const item = document.createElement("div");
    item.id = `${menu.id}-option-${index}`;
    item.className = "select-option";
    item.setAttribute("role", "option");
    item.tabIndex = -1;
    item.setAttribute("aria-selected", option.value === selected ? "true" : "false");
    item.dataset.value = option.value;
    const label = document.createElement("span");
    label.textContent = option.textContent;
    item.append(label);
    if (option.value === selected) {
      const mark = document.createElement("span");
      mark.className = "select-option-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "✓";
      item.append(mark);
    }
    menu.append(item);
  }
  trigger.removeAttribute("aria-activedescendant");
}

function closeSelectControl(control, restoreFocus = false) {
  const trigger = control.querySelector(".select-trigger");
  const menu = control.querySelector(".select-menu");
  if (trigger.getAttribute("aria-expanded") !== "true") return;
  trigger.setAttribute("aria-expanded", "false");
  menu.setAttribute("aria-hidden", "true");
  menu.inert = true;
  menu.classList.remove("is-open");
  menu.classList.remove("opens-up");
  trigger.removeAttribute("aria-activedescendant");
  if (restoreFocus) trigger.focus();
}

function installSelectControl(select) {
  const control = document.querySelector(`[data-select-control="${select.id}"]`);
  if (!control || control.dataset.ready === "true") return;
  control.dataset.ready = "true";
  const trigger = control.querySelector(".select-trigger");
  const menu = control.querySelector(".select-menu");
  let activeIndex = 0;
  let typeahead = "";
  let typeaheadTimer = 0;

  const options = () => [...menu.querySelectorAll('[role="option"]')];
  const setActive = (index) => {
    const items = options();
    if (!items.length) return;
    activeIndex = (index + items.length) % items.length;
    items.forEach((item, itemIndex) => item.classList.toggle("is-active", itemIndex === activeIndex));
    trigger.setAttribute("aria-activedescendant", items[activeIndex].id);
    items[activeIndex].scrollIntoView({ block: "nearest" });
  };
  const open = () => {
    document.querySelectorAll(".select-control").forEach((other) => {
      if (other !== control) closeSelectControl(other);
    });
    if (trigger.getAttribute("aria-expanded") === "true") return;
    const selectedIndex = options().findIndex((item) => item.dataset.value === select.value);
    activeIndex = Math.max(0, selectedIndex);
    const bounds = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - bounds.bottom;
    const spaceAbove = bounds.top;
    menu.classList.toggle("opens-up", spaceBelow < Math.min(280, window.innerHeight * 0.38) && spaceAbove > spaceBelow);
    trigger.setAttribute("aria-expanded", "true");
    menu.setAttribute("aria-hidden", "false");
    menu.inert = false;
    setActive(activeIndex);
    requestAnimationFrame(() => menu.classList.add("is-open"));
  };
  const choose = (item) => {
    select.value = item.dataset.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    closeSelectControl(control, true);
  };

  syncSelectControl(select);
  trigger.addEventListener("click", () => {
    if (trigger.getAttribute("aria-expanded") === "true") closeSelectControl(control);
    else open();
  });
  trigger.addEventListener("keydown", (event) => {
    const isOpen = trigger.getAttribute("aria-expanded") === "true";
    const items = options();
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) open();
      else setActive(activeIndex + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (!isOpen) open();
      setActive(event.key === "Home" ? 0 : items.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!isOpen) open();
      else if (items[activeIndex]) choose(items[activeIndex]);
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      closeSelectControl(control, true);
    } else if (event.key === "Tab" && isOpen) {
      closeSelectControl(control);
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typeahead += event.key.toLocaleLowerCase("zh-CN");
      window.clearTimeout(typeaheadTimer);
      typeaheadTimer = window.setTimeout(() => { typeahead = ""; }, 650);
      const start = isOpen ? activeIndex : Math.max(0, items.findIndex((item) => item.dataset.value === select.value));
      const next = [...items.slice(start + 1), ...items.slice(0, start + 1)].findIndex((item) => item.textContent.trim().toLocaleLowerCase("zh-CN").startsWith(typeahead));
      if (next >= 0) {
        if (!isOpen) open();
        setActive((start + 1 + next) % items.length);
      }
    }
  });
  menu.addEventListener("click", (event) => {
    const item = event.target.closest('[role="option"]');
    if (item) choose(item);
  });
  select.addEventListener("change", () => syncSelectControl(select));
}

function installSelectControls() {
  document.querySelectorAll(".native-select").forEach(installSelectControl);
  document.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".select-control")) return;
    document.querySelectorAll(".select-control").forEach((control) => closeSelectControl(control));
  });
}

function syncRangeIndicator() {
  const options = $(".range-options");
  const indicator = $(".range-indicator");
  const selected = $(".range-button.is-selected");
  if (!options || !indicator || !selected) return;
  indicator.style.width = `${selected.offsetWidth}px`;
  indicator.style.transform = `translate3d(${selected.offsetLeft}px,0,0)`;
}

function syncRangeButtons() {
  document.querySelectorAll(".range-button").forEach((button) => {
    const active = Number(button.dataset.hours) === state.rangeHours;
    button.classList.toggle("is-selected", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function saveScheduleFilters() {
  const saved = writeLocal(STORAGE.scheduleFilters, {
    rangeHours: state.rangeHours,
    grades: [...document.querySelectorAll(".grade-filters input:checked")].map((input) => input.value),
    planet: $("#planet-filter").value,
    mission: $("#mission-filter").value,
    faction: $("#faction-filter").value,
    mapOnly: Boolean($("#map-only-filter")?.checked),
    query: $("#task-search").value,
    visibleCount: state.visibleCount
  });
  if (!saved && !scheduleFilterSaveWarningShown) {
    scheduleFilterSaveWarningShown = true;
    announce("浏览器未能保存未来任务筛选。请检查本机浏览器的站点存储设置。", true);
  }
  return saved;
}

function restoreScheduleFilters() {
  const saved = readLocal(STORAGE.scheduleFilters, null);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    state.rangeHours = RANGE_HOURS;
    state.visibleCount = PAGE_SIZE;
    document.querySelectorAll(".grade-filters input").forEach((input) => { input.checked = input.value !== "unrated"; });
    for (const selector of ["#planet-filter", "#mission-filter", "#faction-filter", "#task-search"]) $(selector).value = "";
    if ($("#map-only-filter")) $("#map-only-filter").checked = false;
    syncRangeButtons();
    syncRangeIndicator();
    document.querySelectorAll(".native-select").forEach(syncSelectControl);
    $("#clear-search").hidden = true;
    return;
  }
  const rangeHours = Number(saved.rangeHours);
  if (SCHEDULE_RANGES.includes(rangeHours)) state.rangeHours = rangeHours;
  if (Array.isArray(saved.grades)) {
    const selected = new Set(saved.grades.filter((value) => ["s", "a", "b", "c", "d", "special", "unrated"].includes(value)));
    document.querySelectorAll(".grade-filters input").forEach((input) => { input.checked = selected.has(input.value); });
  }
  for (const [key, selector] of [["planet", "#planet-filter"], ["mission", "#mission-filter"], ["faction", "#faction-filter"]]) {
    const select = $(selector);
    const value = typeof saved[key] === "string" ? saved[key] : "";
    select.value = [...select.options].some((option) => option.value === value) ? value : "";
  }
  if (typeof saved.query === "string") $("#task-search").value = saved.query.slice(0, 200);
  if ($("#map-only-filter")) $("#map-only-filter").checked = saved.mapOnly === true;
  const visibleCount = Number(saved.visibleCount);
  if (Number.isFinite(visibleCount) && visibleCount >= PAGE_SIZE) {
    state.visibleCount = Math.min(10000, Math.floor(visibleCount / PAGE_SIZE) * PAGE_SIZE);
  }
  syncRangeButtons();
  syncRangeIndicator();
  document.querySelectorAll(".native-select").forEach(syncSelectControl);
  $("#clear-search").hidden = !$("#task-search").value;
}

function activeCategories() {
  return new Set([...document.querySelectorAll(".grade-filters input:checked")].map((input) => input.value));
}

function syncGradePresets() {
  const selected = activeCategories();
  for (const button of document.querySelectorAll("[data-grade-preset]")) {
    const expected = button.dataset.gradePreset === "recommended" ? ["s", "a", "b"] : Object.values(GRADE).map((grade) => grade.category);
    const active = selected.size === expected.length && expected.every((grade) => selected.has(grade));
    button.setAttribute("aria-pressed", String(active));
  }
}

function matchesFilters(item, categories, query, planet, mission, faction, mapOnly) {
  if (!categories.has(item.recommendation.category)) return false;
  if (planet && item.systemName !== planet) return false;
  if (mission && item.missionName !== mission) return false;
  if (faction && item.factionName !== faction) return false;
  if (mapOnly && !mapRoutesByNode.has(normalizeMapNodeName(item.nodeName))) return false;
  if (!query) return true;
  const searchable = [item.nodeName, item.nodeKey, item.systemName, item.missionName, item.factionName, item.recommendation.label]
    .join(" ").toLocaleLowerCase("zh-CN");
  return query.split(/\s+/).every((word) => searchable.includes(word));
}

function visibleFutureEvents() {
  if (state.currentIndex < 0) return [];
  const nowSeconds = Math.floor(Date.now() / 1000);
  const end = state.rangeHours === 0 ? Number.POSITIVE_INFINITY : nowSeconds + state.rangeHours * 3600;
  const categories = activeCategories();
  const query = $("#task-search").value.trim().toLocaleLowerCase("zh-CN");
  const planet = $("#planet-filter").value;
  const mission = $("#mission-filter").value;
  const faction = $("#faction-filter").value;
  const mapOnly = Boolean($("#map-only-filter")?.checked);
  const endIndex = end === Number.POSITIVE_INFINITY ? state.events.length : eventIndexAt(end) + 1;
  return state.events.slice(state.currentIndex + 1, endIndex).filter((event) => {
    return matchesFilters(taskData(event), categories, query, planet, mission, faction, mapOnly);
  });
}

function notifySubscriptionsChanged() {
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE.subscriptions }));
}

function subscribeButton(item, compact = false) {
  const button = document.createElement("button");
  button.className = "subscribe-button";
  button.type = "button";
  const syncState = () => {
    const subscribed = getSubscriptions().some((entry) => subscriptionMatches(entry, item));
    button.textContent = subscribed ? (compact ? "取消" : "取消订阅") : "订阅";
    button.setAttribute("aria-pressed", subscribed ? "true" : "false");
    button.setAttribute("aria-label", (subscribed ? "取消订阅 " : "订阅 ") + item.taskLabel);
  };
  syncState();
  button.addEventListener("click", () => {
    const result = changeSubscription(item);
    syncState();
    if (compact && result.ok) {
      $("#row-subscription-status").textContent = result.message;
    } else {
      announce(result.message, !result.ok);
    }
  });
  return button;
}

function refreshNextSubscribeButton(item) {
  const actions = $("#next-subscribe-actions");
  const nextEvent = state.currentIndex >= 0 ? state.events[state.currentIndex + 1] : null;
  if (!actions || !nextEvent) return;
  item = taskSummary(nextEvent);
  const subscribed = getSubscriptions().some((entry) => entry.id === item.id);
  const signature = `${item.id}:${subscribed}`;
  if (actions.dataset.signature === signature) return;
  actions.dataset.signature = signature;
  actions.textContent = "";
  actions.append(subscribeButton(item));
}

function appendDayHeading(parent, label) {
  const heading = document.createElement("h3");
  heading.className = "day-heading";
  heading.textContent = label;
  parent.append(heading);
}

function makeScheduleTaskFields(item) {
  const taskName = document.createElement("strong");
  taskName.className = "row-node-name";
  taskName.textContent = item.nodeName;
  const meta = document.createElement("span");
  meta.className = "row-task-meta";
  const mission = document.createElement("strong");
  mission.className = "row-mission-mode";
  mission.textContent = item.missionName;
  meta.append(mission);
  for (const detail of [item.systemName, item.factionName].filter(Boolean)) {
    const part = document.createElement("span");
    const separator = document.createElement("span");
    separator.className = "row-meta-separator";
    separator.textContent = "·";
    separator.setAttribute("aria-hidden", "true");
    part.append(separator, detail);
    meta.append(part);
  }
  return [taskName, meta];
}

function renderFutureList() {
  syncGradePresets();
  const list = $("#future-list");
  list.setAttribute("aria-busy", "false");
  const all = visibleFutureEvents();
  const now = Date.now() / 1000;
  const rangeEnd = state.rangeHours === 0 ? Number.POSITIVE_INFINITY : now + state.rangeHours * 3600;
  const nextEvent = state.currentIndex >= 0 ? state.events[state.currentIndex + 1] : null;
  const endIndex = rangeEnd === Number.POSITIVE_INFINITY ? state.events.length : eventIndexAt(rangeEnd) + 1;
  const withinKnownData = Math.max(0, endIndex - (eventIndexAt(now) + 1));
  const rangeLabel = state.rangeHours === 0 ? "全部剩余轮次" : `未来 ${state.rangeHours === 2160 ? "90" : state.rangeHours === 8760 ? "365" : Math.round(state.rangeHours / 24)} 天`;
  const filteredSummary = all.length === withinKnownData ? `${withinKnownData} 场` : `共 ${withinKnownData} 场 · 筛选后 ${all.length} 场`;
  $("#future-summary").textContent = `${filteredSummary} · ${rangeLabel}`;
  list.textContent = "";
  if ($("#map-only-filter")?.checked && mapCatalogState === "loading") {
    const loading = document.createElement("div");
    loading.className = "list-empty";
    loading.textContent = "正在读取可用的 3D 地图…";
    loading.dataset.i18nEn = "Loading available 3D maps…";
    list.append(loading);
    list.setAttribute("aria-busy", "true");
    $("#load-more").hidden = true;
    return;
  }
  if (!all.length) {
    const empty = document.createElement("div");
    empty.className = "list-empty";
    const message = document.createElement("p");
    const mapError = $("#map-only-filter")?.checked && mapCatalogState === "error";
    message.textContent = mapError ? "3D 地图目录暂时无法读取，请刷新页面重试，或清空筛选查看全部任务。" : state.events.length ? "没有符合条件的未来任务，请调整筛选条件。" : "没有可显示的未来任务。";
    message.dataset.i18nEn = mapError ? "The 3D map catalog could not be loaded. Refresh to retry, or clear filters to see all tasks." : state.events.length ? "No upcoming tasks match these filters. Try adjusting them." : "No upcoming tasks are available.";
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "quiet-button empty-clear-filters";
    clear.textContent = "清空筛选";
    clear.dataset.i18nEn = "Clear filters";
    clear.addEventListener("click", () => {
      $("#clear-filters").click();
      $("#task-search").focus();
    });
    empty.append(message, clear);
    list.append(empty);
    $("#load-more").hidden = true;
    return;
  }
  const shown = all.slice(0, state.visibleCount);
  const fragment = document.createDocumentFragment();
  let previousDay = "";
  for (const event of shown) {
    const item = taskSummary(event);
    const day = localDay(event.startsAt);
    if (day !== previousDay) {
      appendDayHeading(fragment, day);
      previousDay = day;
    }
    const row = document.createElement("article");
    row.className = `future-row ${item.recommendation.className}`;
    const date = document.createElement("time");
    date.className = "row-time";
    date.dateTime = new Date(event.startsAt * 1000).toISOString();
    const dateLabel = document.createElement("span");
    dateLabel.textContent = absoluteDate(event.startsAt).split(" ").slice(0, 2).join(" ");
    const clock = document.createElement("strong");
    clock.textContent = localTime(event.startsAt);
    date.append(dateLabel, clock);
    const [taskName, meta] = makeScheduleTaskFields(item);
    if (nextEvent && event.startsAt === nextEvent.startsAt && event.nodeKey === nextEvent.nodeKey) {
      const nextLabel = document.createElement("span");
      nextLabel.className = "row-next-label";
      nextLabel.textContent = "下一场";
      nextLabel.dataset.i18nEn = "Up next";
      date.append(nextLabel);
    }
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(makeTaskActionGroup(item), subscribeButton(item, true));
    const grade = makeGradeChip(item.recommendation);
    grade.classList.add("row-grade");
    row.append(date, grade, taskName, meta, actions);
    fragment.append(row);
  }
  list.append(fragment);
  $("#load-more").hidden = shown.length >= all.length;
  $("#load-more").textContent = `加载更多任务（还剩 ${all.length - shown.length} 场）`;
}

function renderSubscriptionCount() {
  const count = state.subscriptions.filter((item) => Number(item.startsAt) * 1000 > Date.now()).length;
  const badge = $("#subscription-count");
  badge.hidden = count === 0;
  badge.textContent = count > 99 ? "99+" : String(count);
  $("#subscriptions-total").textContent = `${count} 场`;
}

function renderSubscriptions() {
  state.subscriptions = getSubscriptions().filter((item) => Number(item.startsAt) * 1000 > Date.now());
  writeLocal(STORAGE.subscriptions, state.subscriptions);
  renderSubscriptionCount();
  const list = $("#subscriptions-list");
  list.textContent = "";
  if (!state.subscriptions.length) {
    const empty = document.createElement("div");
    empty.className = "subscription-empty";
    empty.append(document.createTextNode("还没有订阅的仲裁任务。"));
    const link = document.createElement("a");
    link.href = "#schedule";
    link.textContent = "返回时间表选择任务";
    link.addEventListener("click", (event) => { event.preventDefault(); selectTab("schedule", true); });
    empty.append(document.createElement("br"), link);
    list.append(empty);
    return;
  }
  const sorted = [...state.subscriptions].sort((a, b) => a.startsAt - b.startsAt);
  for (const item of sorted) {
    const card = document.createElement("article");
    const task = taskData(item);
    const { recommendation } = task;
    card.className = `subscription-item ${recommendation.className}`;
    const main = document.createElement("div");
    main.className = "subscription-main";
    main.append(makeGradeChip(recommendation), ...makeScheduleTaskFields(task));

    const timing = document.createElement("div");
    timing.className = "subscription-timing";
    const detail = document.createElement("time");
    detail.className = "subscription-detail";
    detail.dateTime = new Date(item.startsAt * 1000).toISOString();
    detail.textContent = absoluteDate(item.startsAt);
    const remaining = Math.max(0, Math.ceil((item.startsAt * 1000 - Date.now()) / 60000));
    const countdown = document.createElement("span");
    countdown.className = "subscription-countdown";
    countdown.textContent = remaining < 60
      ? `还有 ${remaining} 分钟`
      : `还有 ${Math.floor(remaining / 60)} 小时 ${remaining % 60} 分钟`;
    timing.append(detail, countdown);
    const controls = document.createElement("div");
    controls.className = "subscription-controls";
    const label = document.createElement("label");
    label.className = "round-toggle";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.setAttribute("role", "switch");
    checkbox.setAttribute("aria-label", "本轮提醒");
    checkbox.checked = item.reminderEnabled !== false;
    checkbox.addEventListener("change", () => {
      const updated = getSubscriptions().map((entry) => entry.id === item.id ? { ...entry, reminderEnabled: checkbox.checked } : entry);
      const enabled = checkbox.checked;
      if (!writeSubscriptions(updated)) {
        const current = getSubscriptions().find((entry) => subscriptionMatches(entry, item));
        checkbox.checked = current?.reminderEnabled !== false;
        announce("浏览器未能更新本轮提醒设置。请检查本机浏览器的站点存储设置。", true);
        return;
      }
      state.subscriptions = updated;
      notifySubscriptionsChanged();
      if (enabled) {
        try { localStorage.removeItem(STORAGE.lastNotice); } catch {}
      }
      announce(enabled ? "已开启本轮提醒。" : "已关闭本轮提醒。此订阅仍保留在列表中。");
    });
    const reminderState = document.createElement("span");
    reminderState.className = "round-toggle-state";
    reminderState.setAttribute("aria-hidden", "true");
    const reminderOn = document.createElement("span");
    reminderOn.className = "round-toggle-on";
    reminderOn.textContent = "提醒·开";
    const reminderOff = document.createElement("span");
    reminderOff.className = "round-toggle-off";
    reminderOff.textContent = "提醒·关";
    reminderState.append(reminderOn, reminderOff);
    label.append(checkbox, reminderState);
    const remove = document.createElement("button");
    remove.className = "remove-subscription";
    remove.type = "button";
    remove.textContent = "取消订阅";
    remove.addEventListener("click", () => {
      const result = changeSubscription(item, false);
      announce(result.message, !result.ok);
    });
    const subscriptionActions = document.createElement("div");
    subscriptionActions.className = "subscription-primary-actions";
    subscriptionActions.append(remove, label);
    controls.append(subscriptionActions, makeTaskActionGroup(task));
    card.append(main, timing, controls);
    list.append(card);
  }
}

function applyRatings() {
  state.ratings = { ...state.defaultRatings, ...state.ratingOverrides };
  const counts = { S: 0, A: 0, B: 0, C: 0, D: 0, Special: 0, unrated: 0 };
  for (const nodeKey of Object.keys(state.nodes)) counts[state.ratings[nodeKey] ?? "unrated"]++;
  state.ratingCounts = counts;
}

function updateRatingManagement() {
  const count = Object.keys(state.ratingOverrides).length;
  const status = $("#rating-override-status");
  const restore = $("#rating-restore-defaults");
  if (!status || !restore) return;
  status.textContent = count
    ? `已手动调整 ${count} 个节点评级 · 仅保存在本机浏览器`
    : "使用项目默认评级 · 仅保存在本机浏览器";
  restore.disabled = count === 0;
}

function refreshRatingViews() {
  applyRatings();
  updateRatingManagement();
  if (state.events.length) {
    updateClock();
    publishTimelineData();
    renderFutureList();
    if (!pagePanel.subscriptions.hidden) renderSubscriptions();
    const savedLabels = Object.entries(GRADE).map(([tier, grade]) => [tier, grade.label])
      .map(([tier, label]) => `${label}：${state.ratingCounts[tier]}`).join(" · ");
    $("#schedule-status").title = `当前评级数量：${savedLabels}`;
  }
}

function openRatingEditor(nodeKey, sourceButton) {
  const dialog = $("#rating-editor");
  const recommendation = recommendationFor(nodeKey);
  const defaultTier = state.defaultRatings[nodeKey] ?? "unrated";
  const defaultLabel = GRADE[defaultTier]?.label ?? GRADE.unrated.label;
  const node = state.nodes[nodeKey] ?? {};
  const nodeLabel = [node.systemNameZh, node.nameEn || nodeKey].filter(Boolean).join(" · ");
  dialog.dataset.nodeKey = nodeKey;
  state.ratingDialogReturnFocus = sourceButton || null;
  $("#rating-editor-help").textContent = `${nodeLabel} 当前为${recommendation.label}；项目默认评级为${defaultLabel}。保存后，此节点在时间表和订阅列表的所有出现位置都会使用新评级。`;
  $("#rating-editor-tier").value = recommendation.tier;
  if (!dialog.open) dialog.showModal();
  $("#rating-editor-tier").focus();
}

function saveRatingOverride(nodeKey, tier) {
  if (!state.nodes[nodeKey] || !Object.hasOwn(GRADE, tier)) return false;
  const updated = { ...state.ratingOverrides, [nodeKey]: tier };
  if (!writeLocal(STORAGE.ratingOverrides, updated)) {
    announce("浏览器未能保存评级调整。请检查本机浏览器的站点存储设置。", true);
    return false;
  }
  state.ratingOverrides = updated;
  return true;
}

function restoreDefaultRatings() {
  if (!Object.keys(state.ratingOverrides).length) return;
  if (!writeLocal(STORAGE.ratingOverrides, {})) {
    announce("浏览器未能恢复默认评级。请检查本机浏览器的站点存储设置。", true);
    return;
  }
  state.ratingOverrides = {};
  refreshRatingViews();
  announce("所有手动评级已清除，已恢复项目默认评级。");
}

function updateSettingsControls() {
  const sound = $("#sound-toggle");
  sound.setAttribute("aria-checked", state.settings.soundEnabled ? "true" : "false");
  sound.querySelector("b").textContent = state.settings.soundEnabled ? "已开启" : "已关闭";
  const lead = $("#reminder-lead-time");
  const output = $("#reminder-lead-output");
  const minutes = state.settings.leadMinutes;
  lead.value = String(minutes);
  lead.setAttribute("aria-valuetext", `${minutes} 分钟`);
  output.value = `${minutes} 分钟`;
  output.textContent = `${minutes} 分钟`;
  $("#lead-setting").style.setProperty("--lead-progress", `${minutes / 60 * 100}%`);
  for (const soundId of SOUND_IDS) {
    const radio = document.querySelector(`input[name="reminder-sound"][value="${soundId}"]`);
    const slider = $(`#sound-volume-${soundId}`);
    const volumeOutput = $(`#sound-volume-${soundId}-output`);
    const volume = state.settings.soundVolumes[soundId];
    radio.checked = state.settings.soundType === soundId;
    slider.value = String(volume);
    slider.setAttribute("aria-valuetext", `${volume}%`);
    volumeOutput.value = `${volume}%`;
    volumeOutput.textContent = `${volume}%`;
  }
  updateDesktopControl();
}

function setSettings(settings) {
  const leadMinutes = Number.isFinite(Number(settings.leadMinutes)) ? Math.min(60, Math.max(0, Math.round(Number(settings.leadMinutes)))) : 30;
  const soundType = SOUND_IDS.includes(settings.soundType) ? settings.soundType : "sergeant";
  const soundVolumes = { ...DEFAULT_SOUND_VOLUMES };
  for (const soundId of SOUND_IDS) {
    if (Number.isFinite(Number(settings.soundVolumes?.[soundId]))) {
      soundVolumes[soundId] = Math.min(200, Math.max(0, Math.round(Number(settings.soundVolumes[soundId]))));
    }
  }
  state.settings = { soundEnabled: settings.soundEnabled !== false, desktopEnabled: settings.desktopEnabled === true, leadMinutes, soundType, soundVolumes };
  if (!writeLocal(STORAGE.settings, state.settings)) {
    announce("浏览器未能保存提醒设置。请检查本机浏览器的站点存储设置。", true);
    return;
  }
  updateSettingsControls();
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE.settings }));
}

function updateDesktopControl() {
  const button = $("#notification-enable");
  const status = $("#notification-status");
  if (!("Notification" in window)) {
    button.disabled = true;
    button.textContent = "浏览器不支持";
    status.textContent = "此浏览器不支持桌面通知；页面内提醒仍可使用。";
    return;
  }
  const permission = Notification.permission;
  button.disabled = permission === "denied";
  if (permission === "denied") {
    button.textContent = "浏览器已禁止";
    status.textContent = "浏览器已禁止此站点发送通知。请在浏览器站点设置中重新允许。";
  } else if (permission === "granted" && state.settings.desktopEnabled) {
    button.textContent = "关闭桌面通知";
    status.textContent = "已允许在 Windows 桌面显示仲裁开场通知。";
  } else if (permission === "granted") {
    button.textContent = "开启桌面通知";
    status.textContent = "浏览器已授权；打开此开关后，订阅提醒也会显示为桌面通知。";
  } else {
    button.textContent = "开启系统通知";
    status.textContent = "点击后浏览器会询问是否允许此站点发送 Windows 桌面通知。";
  }
}

async function toggleDesktopNotifications() {
  if (!("Notification" in window)) return;
  if (Notification.permission === "denied") return;
  if (Notification.permission === "granted") {
    setSettings({ ...state.settings, desktopEnabled: !state.settings.desktopEnabled });
    return;
  }
  const permission = await Notification.requestPermission();
  setSettings({ ...state.settings, desktopEnabled: permission === "granted" });
  if (permission !== "granted") announce("浏览器未授权桌面通知；订阅和页面内提醒仍可用。", true);
}

function setHash(hash) {
  const url = new URL(window.location.href);
  url.hash = hash;
  history.replaceState(null, "", url);
}

function selectTab(tabName, focus = false, updateUrl = true) {
  const selected = Object.hasOwn(tabs, tabName) ? tabName : "schedule";
  for (const name of Object.keys(tabs)) {
    const active = name === selected;
    tabs[name].classList.toggle("is-active", active);
    tabs[name].setAttribute("aria-selected", active ? "true" : "false");
    tabs[name].tabIndex = active ? 0 : -1;
    pagePanel[name].hidden = !active;
  }
  if (updateUrl) setHash(selected);
  if (selected === "subscriptions") renderSubscriptions();
  if (focus) tabs[selected].focus();
}

function installControls() {
  for (const [name, tab] of Object.entries(tabs)) {
    tab.addEventListener("click", () => selectTab(name));
  }
  $(".schedule-tabs").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const order = Object.keys(tabs);
    const current = order.findIndex((name) => tabs[name] === document.activeElement);
    const target = event.key === "Home" ? 0 : event.key === "End" ? order.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + order.length) % order.length;
    selectTab(order[target], true);
  });
  for (const button of document.querySelectorAll(".range-button")) {
    button.addEventListener("click", () => {
      state.rangeHours = Number(button.dataset.hours);
      state.visibleCount = PAGE_SIZE;
      syncRangeButtons();
      syncRangeIndicator();
      saveScheduleFilters();
      renderFutureList();
    });
  }
  syncRangeIndicator();
  if ("ResizeObserver" in window) new ResizeObserver(syncRangeIndicator).observe($(".range-options"));
  else window.addEventListener("resize", syncRangeIndicator);
  document.querySelectorAll(".grade-filters input,#planet-filter,#mission-filter,#faction-filter,#map-only-filter").forEach((control) => {
    control.addEventListener("change", () => { state.visibleCount = PAGE_SIZE; saveScheduleFilters(); renderFutureList(); });
  });
  document.querySelectorAll("[data-grade-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      const recommended = button.dataset.gradePreset === "recommended";
      document.querySelectorAll(".grade-filters input").forEach((input) => {
        input.checked = !recommended || ["s", "a", "b"].includes(input.value);
      });
      state.visibleCount = PAGE_SIZE;
      saveScheduleFilters();
      renderFutureList();
    });
  });
  const search = $("#task-search");
  const clearSearch = $("#clear-search");
  let composing = false;
  search.addEventListener("compositionstart", () => { composing = true; });
  search.addEventListener("compositionend", () => { composing = false; state.visibleCount = PAGE_SIZE; saveScheduleFilters(); renderFutureList(); clearSearch.hidden = !search.value; });
  search.addEventListener("input", () => {
    clearSearch.hidden = !search.value;
    if (composing) return;
    state.visibleCount = PAGE_SIZE;
    saveScheduleFilters();
    renderFutureList();
  });
  clearSearch.addEventListener("click", () => {
    search.value = "";
    clearSearch.hidden = true;
    state.visibleCount = PAGE_SIZE;
    saveScheduleFilters();
    renderFutureList();
    search.focus();
  });
  $("#clear-filters").addEventListener("click", () => {
    state.rangeHours = RANGE_HOURS;
    syncRangeButtons();
    document.querySelectorAll(".grade-filters input").forEach((input) => { input.checked = true; });
    if ($("#map-only-filter")) $("#map-only-filter").checked = false;
    for (const select of document.querySelectorAll(".native-select")) {
      select.value = "";
      syncSelectControl(select);
    }
    syncRangeIndicator();
    search.value = "";
    clearSearch.hidden = true;
    state.visibleCount = PAGE_SIZE;
    saveScheduleFilters();
    renderFutureList();
    announce("已清空推荐等级、星球、任务类型、派系、地图与关键词筛选。");
  });
  $("#load-more").addEventListener("click", () => { state.visibleCount += PAGE_SIZE; saveScheduleFilters(); renderFutureList(); });
  const ratingDialog = $("#rating-editor");
  $("#rating-editor-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const nodeKey = ratingDialog.dataset.nodeKey;
    const tier = $("#rating-editor-tier").value;
    if (!saveRatingOverride(nodeKey, tier)) return;
    ratingDialog.close();
    refreshRatingViews();
    announce(`${state.nodes[nodeKey]?.nameEn || nodeKey} 已改为${GRADE[tier].label}，并保存在本机浏览器。`);
    const replacement = [...document.querySelectorAll("[data-rating-node-key]")]
      .find((button) => button.dataset.ratingNodeKey === nodeKey);
    if (replacement) replacement.focus();
  });
  $("#rating-editor-cancel").addEventListener("click", () => ratingDialog.close());
  ratingDialog.addEventListener("close", () => {
    if (state.ratingDialogReturnFocus?.isConnected) state.ratingDialogReturnFocus.focus();
    state.ratingDialogReturnFocus = null;
  });
  $("#rating-restore-defaults").addEventListener("click", restoreDefaultRatings);
  $("#sound-toggle").addEventListener("click", () => {
    setSettings({ ...state.settings, soundEnabled: !state.settings.soundEnabled });
    if (state.settings.soundEnabled) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context) {
        try {
          const context = new Context();
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.frequency.value = 660;
          gain.gain.setValueAtTime(0.0001, context.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.025, context.currentTime + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
          oscillator.connect(gain).connect(context.destination);
          oscillator.start();
          oscillator.stop(context.currentTime + 0.14);
          oscillator.onended = () => context.close();
        } catch { /* A later reminder can still try to play the signal. */ }
      }
    }
  });
  $("#reminder-lead-time").addEventListener("input", (event) => {
    const minutes = Number(event.currentTarget.value);
    const output = $("#reminder-lead-output");
    output.value = `${minutes} 分钟`;
    output.textContent = `${minutes} 分钟`;
    event.currentTarget.setAttribute("aria-valuetext", `${minutes} 分钟`);
    $("#lead-setting").style.setProperty("--lead-progress", `${minutes / 60 * 100}%`);
  });
  $("#reminder-lead-time").addEventListener("change", (event) => {
    setSettings({ ...state.settings, leadMinutes: Number(event.currentTarget.value) });
    announce(`已将订阅提醒设为任务开始前 ${state.settings.leadMinutes} 分钟。`);
  });
  document.querySelectorAll('input[name="reminder-sound"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      setSettings({ ...state.settings, soundType: radio.value });
      announce(`提醒音效已设为${SOUND_LABELS[radio.value]}，已保存到本机浏览器。`);
    });
  });
  for (const soundId of SOUND_IDS) {
    $(`#sound-volume-${soundId}`).addEventListener("input", (event) => {
      const soundVolumes = { ...state.settings.soundVolumes, [soundId]: Number(event.currentTarget.value) };
      setSettings({ ...state.settings, soundVolumes });
    });
  }
  document.querySelectorAll("[data-preview-sound]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!window.WFSPEEDReminderAudio) {
        announce("试听音频尚未载入，请刷新页面后重试。", true);
        return;
      }
      window.WFSPEEDReminderAudio.togglePreview(button.dataset.previewSound);
    });
  });
  window.addEventListener("wfspeed-preview-state", (event) => {
    document.querySelectorAll("[data-preview-sound]").forEach((button) => {
      const active = event.detail?.playing === true && event.detail?.soundId === button.dataset.previewSound;
      button.textContent = active ? "停止试听" : "试听";
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  });
  window.addEventListener("wfspeed-preview-error", (event) => {
    const soundId = event.detail?.soundId;
    announce(`无法播放${SOUND_LABELS[soundId] || "所选提示音"}，请检查音频文件是否可访问。`, true);
  });
  $("#notification-enable").addEventListener("click", toggleDesktopNotifications);
  window.addEventListener("hashchange", () => selectTab(window.location.hash.slice(1), false, false));
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE.subscriptions) {
      state.subscriptions = getSubscriptions();
      renderSubscriptionCount();
      if (!pagePanel.subscriptions.hidden) renderSubscriptions();
      renderFutureList();
      const next = state.currentIndex >= 0 ? state.events[state.currentIndex + 1] : null;
      if (next) refreshNextSubscribeButton(taskData(next));
    } else if (event.key === STORAGE.settings) {
      state.settings = getSettings();
      updateSettingsControls();
    } else if (event.key === STORAGE.ratingOverrides) {
      state.ratingOverrides = getRatingOverrides();
      refreshRatingViews();
    } else if (event.key === STORAGE.scheduleFilters || event.key === null) {
      restoreScheduleFilters();
      syncRangeIndicator();
      renderFutureList();
    }
  });
  installSelectControls();
}

loadMapCatalog();

window.addEventListener("wfspeed:timeline-request-data", publishTimelineData);

window.addEventListener("wfspeed:request-subscribe", (event) => {
  const request = event.detail ?? {};
  const scheduled = state.events.find((entry) => entry.nodeKey === request.nodeKey && Number(entry.startsAt) === Number(request.startsAt));
  request.result = scheduled
    ? changeSubscription(taskSummary(scheduled))
    : { ok: false, changed: false, subscribed: false, message: "未能找到对应的排程任务，请刷新时间表后重试。" };
});

function normalizeSchedule(schedule, nodes) {
  if (schedule?.schema !== 2 || !Number.isFinite(schedule.startTs) || schedule.stepSec !== 3600 || !Array.isArray(schedule.nodes) || !Array.isArray(schedule.seq)) {
    throw new Error("仲裁排程文件格式无法识别。");
  }
  const known = new Set(Object.keys(nodes));
  const events = new Array(schedule.seq.length);
  for (let index = 0; index < schedule.seq.length; index++) {
    const node = schedule.nodes[schedule.seq[index]];
    if (typeof node !== "string" || !known.has(node)) throw new Error(`排程第 ${index + 1} 项缺少节点资料。`);
    events[index] = { startsAt: schedule.startTs + index * schedule.stepSec, nodeKey: node };
  }
  if (events.length < 2 || events.some((event, index) => index > 0 && event.startsAt <= events[index - 1].startsAt)) {
    throw new Error("排程时间顺序无效。");
  }
  return events;
}

function buildRatings(ratingData, nodes) {
  const map = {};
  for (const tier of ["S", "A", "B", "C", "D", "Special"]) {
    for (const nodeKey of ratingData?.tierBuckets?.[tier] ?? []) {
      if (nodes[nodeKey] && !map[nodeKey]) map[nodeKey] = tier;
    }
  }
  for (const nodeKey of ratingData?.tierBuckets?.["未评级"] ?? []) {
    if (nodes[nodeKey] && !map[nodeKey]) map[nodeKey] = "unrated";
  }
  const counts = { S: 0, A: 0, B: 0, C: 0, D: 0, Special: 0, unrated: 0 };
  for (const nodeKey of Object.keys(nodes)) {
    const tier = map[nodeKey] ?? "unrated";
    map[nodeKey] = tier;
    counts[tier]++;
  }
  return { map, counts };
}

async function loadData() {
  activeScheduleLoadController?.abort();
  const controller = new AbortController();
  activeScheduleLoadController = controller;
  const retryButton = $("#schedule-retry");
  const errorPanel = $("#schedule-error");
  retryButton.disabled = true;
  retryButton.textContent = "正在载入…";
  errorPanel.hidden = true;
  $("#schedule-status").textContent = "正在载入时间表…";
  $("#future-list").setAttribute("aria-busy", "true");
  $("#future-list").textContent = "正在载入仲裁任务…";
  const timeoutId = window.setTimeout(() => {
    controller.timedOut = true;
    controller.abort();
  }, 15000);
  try {
    const responses = await Promise.all(Object.values(DATA_FILES).map((url) => fetch(url, { cache: "no-cache", signal: controller.signal })));
    for (let index = 0; index < responses.length; index++) {
      if (!responses[index].ok) throw new Error(`读取本地仲裁资料失败（HTTP ${responses[index].status}）。`);
    }
    const [schedule, nodeFile, ratingData, meta] = await Promise.all(responses.map((response) => response.json()));
    const nodes = nodeFile?.nodes;
    if (!nodes || typeof nodes !== "object" || Array.isArray(nodes) || !Array.isArray(schedule?.nodes) || Object.keys(nodes).length !== schedule.nodes.length) {
      throw new Error("仲裁节点目录与轮换表不匹配。");
    }
    const events = normalizeSchedule(schedule, nodes);
    const ratings = buildRatings(ratingData, nodes);
    state.nodes = nodes;
    state.events = events;
    state.defaultRatings = ratings.map;
    state.ratingOverrides = getRatingOverrides();
    applyRatings();
    state.sourceMeta = meta;
    populateFilters();
    restoreScheduleFilters();
    document.querySelectorAll(".native-select").forEach(syncSelectControl);
    state.subscriptions = getSubscriptions();
    state.settings = getSettings();
    setSettings(state.settings);
    updateRatingManagement();
    const savedLabels = Object.entries(GRADE).map(([tier, grade]) => [tier, grade.label])
      .map(([tier, label]) => `${label}：${state.ratingCounts[tier]}`).join(" · ");
    $("#schedule-status").textContent = `资料已载入 · ${state.sourceMeta.capturedAt} · 北京时间`;
    $("#schedule-status").title = `节点评级数量：${savedLabels}`;
    $(".status-lamp").className = "status-lamp";
    updateClock();
    publishTimelineData();
    renderSubscriptionCount();
    selectTab(window.location.hash.slice(1), false, false);
    if (state.timer) window.clearInterval(state.timer);
    state.timer = window.setInterval(updateClock, 1000);
  } catch (error) {
    if (controller.timedOut) throw new Error("读取仲裁资料超时，请检查连接后重试。");
    if (!controller.signal.aborted) controller.abort();
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
    if (activeScheduleLoadController === controller) {
      activeScheduleLoadController = null;
      retryButton.disabled = false;
      retryButton.textContent = "重试载入";
    }
  }
}

function showScheduleLoadError(error) {
  const message = error instanceof Error ? error.message : "读取仲裁时间表失败。";
  $("#schedule-error").hidden = false;
  $("#schedule-error-message").textContent = `${message} 可以重试载入。`;
  $("#schedule-status").textContent = "时间表载入失败";
  $(".status-lamp").className = "status-lamp is-error";
  $("#future-list").setAttribute("aria-busy", "false");
  $("#future-list").textContent = `${message} 可使用上方按钮重试载入。`;
}

async function loadScheduleWithFeedback() {
  try {
    await loadData();
  } catch (error) {
    if (error?.name === "AbortError" && activeScheduleLoadController) return;
    showScheduleLoadError(error);
  }
}

installControls();
$("#schedule-retry").addEventListener("click", loadScheduleWithFeedback);
loadScheduleWithFeedback();
