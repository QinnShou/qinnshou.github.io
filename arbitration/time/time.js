const {t,isEn,locale,term,zoneTime}=globalThis.WFWorldLocale;
const DATA_FILES = {
  schedule: "/arbitration/time/data/arbys.schedule.v2.json",
  nodes: "/arbitration/time/data/arbys.nodes.zh.json",
  ratings: "/arbitration/time/data/tierlist.default.json",
  meta: "/arbitration/time/data/source-meta.json"
};
const STORAGE = {
  subscriptions: "wfspeed-arbitration-subscriptions-v1",
  lastNotice: "wfspeed-arbitration-last-notice-v1",
  ratingOverrides: "arsenal-arbitration-grades-v1"
};
const TIME_ZONE = "Asia/Shanghai";
const CLOCK_FORMAT = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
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
  timer: 0
};
let activeScheduleLoadController = null;
const $ = (selector) => document.querySelector(selector);
function readLocal(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch { return fallback; }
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
  if (removedId) {
    const lastNotice = readLocal(STORAGE.lastNotice);
    if (lastNotice?.id === removedId) {
      try { localStorage.removeItem(STORAGE.lastNotice); } catch {}
    }
  }
  notifySubscriptionsChanged();
  return true;
}

function changeSubscription(item) {
  const subscriptions = getSubscriptions();
  const existing = subscriptions.some((entry) => subscriptionMatches(entry, item));
  const shouldSubscribe = !existing;
  if (shouldSubscribe && Number(item.startsAt) * 1000 <= Date.now()) {
    return { ok: false, changed: false, subscribed: existing, message: t("该任务已经开始，无法再订阅开场提醒。已订阅的任务仍可取消。","This mission has started. Existing reminders can still be canceled.") };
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
        ? t("浏览器未能保存订阅。请检查本机浏览器的站点存储设置。","Could not save the reminder. Check this browser’s site storage settings.")
        : t("浏览器未能更新订阅。请检查本机浏览器的站点存储设置。","Could not update the reminder. Check this browser’s site storage settings.")
    };
  }
  return {
    ok: true,
    changed: true,
    subscribed: shouldSubscribe,
    message: shouldSubscribe
      ? t(`已订阅 ${item.taskLabel}；提醒仅保存在本机浏览器。`,`Reminder set for ${item.taskLabel}. Stored only in this browser.`)
      : t(`已取消订阅 ${item.taskLabel}。`,`Reminder canceled for ${item.taskLabel}.`)
  };
}

function getRatingOverrides() {
  const value = readLocal(STORAGE.ratingOverrides, {});
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([nodeKey, tier]) => state.nodes[nodeKey] && Object.hasOwn(GRADE, tier)));
}

function localTime(timestamp) {
  return CLOCK_FORMAT.format(new Date(timestamp * 1000));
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
  const missionName = term(MISSION_NAMES[node.missionType] || node.missionNameZh) || t("仲裁任务","Arbitration");
  return {
    id: `${event.startsAt}:${event.nodeKey}`,
    startsAt: event.startsAt,
    nodeKey: event.nodeKey,
    missionName,
    factionName: FACTION_NAMES[node.faction] || node.factionNameZh || "",
    nodeName: node.nameEn || event.nodeKey,
    systemName: term(node.systemNameZh) || "",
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
  const gradeText = grade.tier === "unrated" ? t("无分级","Unrated") : grade.tier === "Special" ? t("特殊","Special") : grade.label + t(" 级","");
  $(`#${prefix}-grade`).textContent = t("评级 · ","Rating · ") + gradeText;
}

function updateClock() {
  const now = new Date();
  $("#clock-now").dateTime = now.toISOString();
  $("#clock-now").textContent = CLOCK_FORMAT.format(now) + " " + zoneTime;
  const nowSeconds = Math.floor(now.getTime() / 1000);
  const currentIndex = eventIndexAt(nowSeconds);
  if (currentIndex < 0 || !state.events[currentIndex + 1]) {
    setScheduleStatus(t("当前时间超出排程数据范围","The current time is outside the schedule range"), "is-stale");
    return;
  }
  const current = state.events[currentIndex];
  const next = state.events[currentIndex + 1];
  renderLiveCard("current", current, next.startsAt);
  renderLiveCard("next", next, next.startsAt);
}

function setScheduleStatus(text, stateClass = "") {
  $("#schedule-status").textContent = text;
  $(".status-lamp").className = `status-lamp ${stateClass}`.trim();
}

function notifySubscriptionsChanged() {
  window.dispatchEvent(new StorageEvent("storage", { key: STORAGE.subscriptions }));
}

function applyRatings() {
  state.ratings = { ...state.defaultRatings, ...state.ratingOverrides };
  const counts = { S: 0, A: 0, B: 0, C: 0, D: 0, Special: 0, unrated: 0 };
  for (const nodeKey of Object.keys(state.nodes)) counts[state.ratings[nodeKey] ?? "unrated"]++;
  state.ratingCounts = counts;
}

window.addEventListener("wfspeed:timeline-request-data", publishTimelineData);

window.addEventListener("wfspeed:request-subscribe", (event) => {
  const request = event.detail ?? {};
  const scheduled = state.events.find((entry) => entry.nodeKey === request.nodeKey && Number(entry.startsAt) === Number(request.startsAt));
  request.result = scheduled
    ? changeSubscription(taskSummary(scheduled))
    : { ok: false, changed: false, subscribed: false, message: t("未能找到对应的排程任务，请刷新时间表后重试。","Mission not found. Reload the schedule and try again.") };
});

function normalizeSchedule(schedule, nodes) {
  if (schedule?.schema !== 2 || !Number.isFinite(schedule.startTs) || schedule.stepSec !== 3600 || !Array.isArray(schedule.nodes) || !Array.isArray(schedule.seq)) {
    throw new Error(t("仲裁排程文件格式无法识别。","Unknown Arbitration schedule format."));
  }
  const known = new Set(Object.keys(nodes));
  const events = new Array(schedule.seq.length);
  for (let index = 0; index < schedule.seq.length; index++) {
    const node = schedule.nodes[schedule.seq[index]];
    if (typeof node !== "string" || !known.has(node)) throw new Error(t(`排程第 ${index + 1} 项缺少节点资料。`,`Schedule entry ${index + 1} has no node data.`));
    events[index] = { startsAt: schedule.startTs + index * schedule.stepSec, nodeKey: node };
  }
  if (events.length < 2 || events.some((event, index) => index > 0 && event.startsAt <= events[index - 1].startsAt)) {
    throw new Error(t("排程时间顺序无效。","The schedule has invalid time ordering."));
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
  retryButton.textContent = t("正在载入…","Loading…");
  errorPanel.hidden = true;
  $("#schedule-status").textContent = t("正在载入时间表…","Loading the schedule…");
  const timeoutId = window.setTimeout(() => {
    controller.timedOut = true;
    controller.abort();
  }, 15000);
  try {
    const responses = await Promise.all(Object.values(DATA_FILES).map((url) => fetch(url, { cache: "no-cache", signal: controller.signal })));
    for (let index = 0; index < responses.length; index++) {
      if (!responses[index].ok) throw new Error(t(`读取本地仲裁资料失败（HTTP ${responses[index].status}）。`,`Could not load local Arbitration data (HTTP ${responses[index].status}).`));
    }
    const [schedule, nodeFile, ratingData, meta] = await Promise.all(responses.map((response) => response.json()));
    const nodes = nodeFile?.nodes;
    if (!nodes || typeof nodes !== "object" || Array.isArray(nodes) || !Array.isArray(schedule?.nodes) || Object.keys(nodes).length !== schedule.nodes.length) {
      throw new Error(t("仲裁节点目录与轮换表不匹配。","The Arbitration node directory does not match the rotation table."));
    }
    const events = normalizeSchedule(schedule, nodes);
    const ratings = buildRatings(ratingData, nodes);
    state.nodes = nodes;
    state.events = events;
    state.defaultRatings = ratings.map;
    state.ratingOverrides = getRatingOverrides();
    applyRatings();
    state.sourceMeta = meta;
    const savedLabels = Object.entries(GRADE).map(([tier, grade]) => [tier, grade.label])
      .map(([tier, label]) => `${label}：${state.ratingCounts[tier]}`).join(" · ");
    $("#schedule-status").textContent = t(`资料已载入 · ${state.sourceMeta.capturedAt} · 北京时间`,`Schedule snapshot · ${state.sourceMeta.capturedAt} · UTC+8`);
    $("#schedule-status").title = t(`节点评级数量：${savedLabels}`,`Nodes by rating: ${savedLabels}`);
    $(".status-lamp").className = "status-lamp";
    updateClock();
    publishTimelineData();
    if (state.timer) window.clearInterval(state.timer);
    state.timer = window.setInterval(updateClock, 1000);
  } catch (error) {
    if (controller.timedOut) throw new Error(t("读取仲裁资料超时，请检查连接后重试。","The Arbitration data request timed out. Check your connection and try again."));
    if (!controller.signal.aborted) controller.abort();
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
    if (activeScheduleLoadController === controller) {
      activeScheduleLoadController = null;
      retryButton.disabled = false;
      retryButton.textContent = t("重试载入","Retry");
    }
  }
}

function showScheduleLoadError(error) {
  const message = error instanceof Error ? error.message : t("读取仲裁时间表失败。","Could not load the Arbitration schedule.");
  $("#schedule-error").hidden = false;
  $("#schedule-error-message").textContent = t(`${message} 可以重试载入。`,`${message} You can try again.`);
  $("#schedule-status").textContent = t("时间表载入失败","Schedule unavailable");
  $(".status-lamp").className = "status-lamp is-error";
}

async function loadScheduleWithFeedback() {
  try {
    await loadData();
  } catch (error) {
    if (error?.name === "AbortError" && activeScheduleLoadController) return;
    showScheduleLoadError(error);
  }
}

$("#schedule-retry").addEventListener("click", loadScheduleWithFeedback);
loadScheduleWithFeedback();
