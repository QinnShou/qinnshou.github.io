(() => {
  "use strict";

  const STORAGE = {
    collapsed: "wfspeed-arbitration-timeline-collapsed-v1",
    visibleTiers: "wfspeed-arbitration-timeline-visible-tiers-v2",
    ratings: "wfspeed-arbitration-rating-overrides-v1",
    subscriptions: "wfspeed-arbitration-subscriptions-v1"
  };
  const EFFICIENCY = { S: "12+ VE/min", A: "11+ VE/min", B: "10+ VE/min", C: "9+ VE/min", D: "<9 VE/min", Special: "打法特殊", unrated: "暂无生息效率的参考值" };
  const GRADE_LABELS = { S: "SS", A: "S", B: "A", C: "B", D: "C", Special: "#", unrated: "?" };
  const TIER_ORDER = ["red", "yellow", "gold"];
  const GROUP_LABELS = { red: "SS / S", yellow: "A / B", gold: "C / # / ?" };
  const TIER_GROUPS = { S: "red", A: "red", B: "yellow", C: "yellow", D: "gold", Special: "gold", unrated: "gold" };
  const GRADE_CLASSES = Object.fromEntries(Object.entries(TIER_GROUPS).map(([tier, group]) => [tier, "timeline-rarity-" + group]));
  const DEFAULT_VISIBLE_TIERS = { gold: true, yellow: true, red: true };
  const FACTION_NAMES = { FC_CORPUS: "科普斯", FC_GRINEER: "克隆尼", FC_INFESTATION: "感染者", FC_OROKIN: "奥罗金", FC_MITW: "低语者" };
  const PLANET_SHORT = {
    "天王星": "天", "赛德娜": "赛", "水星": "水", "金星": "金", "地球": "地", "火星": "火",
    "木星": "木", "土星": "土", "海王星": "海", "冥王星": "冥", "谷神星": "谷", "欧罗巴": "欧",
    "月球": "月", "火卫一": "一", "火卫二": "二", "阋神星": "阋", "虚空": "虚", "扎里曼号": "扎"
  };
  const MISSION_SHORT = {
    "生存": "生", "联结生存": "生", "防御": "防", "镜像防御": "防", "挖掘": "挖", "拦截": "拦",
    "中断": "断", "叛逃": "逃", "虚空覆涌": "覆", "虚空洪流": "洪", "虚空决战": "决",
    "元素转换": "转", "INFESTED 资源回收": "资"
  };
  const TIME_ZONE = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const CELL_WIDTH = 48;
  const clockFormatter = new Intl.DateTimeFormat("zh-CN", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const datePartsFormatter = new Intl.DateTimeFormat("zh-CN", { timeZone: TIME_ZONE, year: "numeric", month: "numeric", day: "numeric", weekday: "short" });
  const fullDateFormatter = new Intl.DateTimeFormat("zh-CN", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", weekday: "long" });
  const get = (selector) => document.querySelector(selector);
  const stage = get("#timeline-stage");
  const track = get("#timeline-track");
  const lane = get("#timeline-lane");
  const scale = get("#timeline-scale");
  const panel = get("#rotation-timeline");
  const content = get("#timeline-content");
  const inspector = get("#timeline-inspector");
  const inspectorContent = get("#timeline-inspector-content");
  const inspectorArt = get("#timeline-inspector-art");
  const nowAction = get("#timeline-now");
  const collapseAction = get("#timeline-collapse");
  const dateForm = get("#timeline-date-form");
  const dateInput = get("#timeline-date");
  const dateSubmit = get("#timeline-date-submit");
  const gradeLegend = get("#timeline-grade-options");
  const gradeStatus = get("#timeline-grade-status");
  const announcer = get("#timeline-announcer");
  const inspectionMarker = get("#timeline-inspection-marker");
  const selectionMarker = get("#timeline-selection-marker");
  let model = null;
  let visibleTiers = null;
  let visibleHours = 1;
  let focusTs = Date.now() / 1000;
  let followingNow = true;
  let pointerDrag;
  let suppressDragClick = false;
  let hoveredKey = "";
  let keyboardNavigation = false;
  let lastRenderedHour = -1;
  let lastCardSignature = "";
  let resizeTimer = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function safeRead(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }

  function normalizeVisibleTiers(value) {
    const result = {};
    for (const tier of TIER_ORDER) result[tier] = typeof value?.[tier] === "boolean" ? value[tier] : DEFAULT_VISIBLE_TIERS[tier];
    return result;
  }

  function isTierVisible(tier) {
    return visibleTiers?.[TIER_GROUPS[tier]] !== false;
  }

  function timestampLabel(timestamp) {
    return fullDateFormatter.format(new Date(timestamp * 1000)) + " " + clockFormatter.format(new Date(timestamp * 1000));
  }

  function dateLabel(timestamp) {
    const parts = Object.fromEntries(datePartsFormatter.formatToParts(new Date(timestamp * 1000)).map((part) => [part.type, part.value]));
    return parts.year + "年" + parts.month + "月" + parts.day + "日 " + parts.weekday;
  }

  function dateKey(timestamp) {
    const parts = Object.fromEntries(datePartsFormatter.formatToParts(new Date(timestamp * 1000)).map((part) => [part.type, part.value]));
    return parts.year + "-" + parts.month + "-" + parts.day;
  }

  function dateInputValue(timestamp) {
    const parts = Object.fromEntries(datePartsFormatter.formatToParts(new Date(timestamp * 1000)).map((part) => [part.type, part.value]));
    return [parts.year.padStart(4, "0"), parts.month.padStart(2, "0"), parts.day.padStart(2, "0")].join("-");
  }

  function announceTimeline(message) {
    if (announcer) announcer.textContent = message;
  }

  function updateDateSubmitState() {
    if (!dateInput || !dateSubmit) return;
    const value = dateInput.value;
    dateSubmit.disabled = !value || (dateInput.min && value < dateInput.min) || (dateInput.max && value > dateInput.max);
  }

  function syncDateInput() {
    if (!dateInput || document.activeElement === dateInput || !Number.isFinite(focusTs)) return;
    const value = dateInputValue(focusTs);
    if (dateInput.value !== value) dateInput.value = value;
    updateDateSubmitState();
  }

  function initializeDateRange() {
    if (!model?.events?.length || !dateInput) return;
    dateInput.min = dateInputValue(model.events[0].startsAt);
    dateInput.max = dateInputValue(model.events[model.events.length - 1].startsAt);
    syncDateInput();
    updateDateSubmitState();
  }

  function renderGradeLegend(start, end) {
    if (!gradeLegend || !model) return;
    const counts = Object.fromEntries(TIER_ORDER.map((tier) => [tier, 0]));
    let index = currentIndexAt(start);
    if (index < 0) index = 0;
    let total = 0;
    let visibleTotal = 0;
    let visibleKinds = 0;
    for (; index < model.events.length && model.events[index].startsAt < end; index++) {
      const event = model.events[index];
      if (event.startsAt + 3600 <= start) continue;
      const tier = model.ratings[event.nodeKey] ?? model.defaultRatings[event.nodeKey] ?? "unrated";
      counts[TIER_GROUPS[tier] ?? "gold"]++;
      total++;
    }
    for (const tier of TIER_ORDER) {
      if (!visibleTiers[tier]) continue;
      visibleKinds++;
      visibleTotal += counts[tier] ?? 0;
    }
    for (const chip of gradeLegend.querySelectorAll("[data-timeline-tier]")) {
      const tier = chip.dataset.timelineTier;
      const count = counts[tier] ?? 0;
      const visible = visibleTiers[tier];
      chip.setAttribute("aria-pressed", String(visible));
      chip.setAttribute("aria-label", GROUP_LABELS[tier] + "，当前范围 " + count + " 场，点击" + (visible ? "隐藏" : "显示"));
      const countNode = chip.querySelector("[data-tier-count]");
      if (countNode) countNode.textContent = String(count);
      chip.classList.toggle("is-empty", count === 0);
    }
    if (gradeStatus) gradeStatus.textContent = "显示 " + visibleKinds + "/" + TIER_ORDER.length + " 个评级 · 当前可见 " + visibleTotal + "/" + total + " 场";
  }

  function setTierVisibility(tier, visible) {
    if (!TIER_ORDER.includes(tier)) return false;
    visibleTiers[tier] = visible;
    return safeWrite(STORAGE.visibleTiers, visibleTiers);
  }

  function taskTimeRange(startsAt, endsAt) {
    if (dateKey(startsAt) === dateKey(endsAt)) {
      return dateLabel(startsAt) + " · " + timeLabel(startsAt) + "—" + timeLabel(endsAt);
    }
    return dateLabel(startsAt) + " " + timeLabel(startsAt) + "—" + dateLabel(endsAt) + " " + timeLabel(endsAt);
  }

  function timeLabel(timestamp) {
    return clockFormatter.format(new Date(timestamp * 1000));
  }

  function currentIndexAt(timestamp) {
    const events = model?.events ?? [];
    let low = 0;
    let high = events.length - 1;
    let result = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (events[middle].startsAt <= timestamp) {
        result = middle;
        low = middle + 1;
      } else high = middle - 1;
    }
    return result;
  }

  function taskFor(event) {
    const node = model.nodes[event.nodeKey] ?? {};
    const defaultTier = model.defaultRatings[event.nodeKey] ?? "unrated";
    const currentTier = model.ratings[event.nodeKey] ?? defaultTier;
    return {
      event: event,
      node: node,
      nodeKey: event.nodeKey,
      startsAt: event.startsAt,
      endsAt: event.startsAt + 3600,
      defaultTier: defaultTier,
      currentTier: currentTier,
      customized: Object.hasOwn(model.ratingOverrides ?? {}, event.nodeKey),
      id: String(event.startsAt) + ":" + event.nodeKey,
      planet: node.systemNameZh || "",
      mission: node.missionNameZh || "仲裁任务",
      nodeName: node.nameEn || event.nodeKey,
      faction: FACTION_NAMES[node.faction] || node.factionNameZh || "",
      shortLabel: (PLANET_SHORT[node.systemNameZh] || Array.from(node.systemNameZh || "星")[0]) +
        (MISSION_SHORT[node.missionNameZh] || Array.from(node.missionNameZh || "任")[0])
    };
  }

  function eventByKey(key) {
    if (!key || !model) return null;
    const split = key.indexOf(":");
    const startsAt = Number(key.slice(0, split));
    const nodeKey = key.slice(split + 1);
    const event = model.events.find((item) => item.startsAt === startsAt && item.nodeKey === nodeKey);
    return event ? taskFor(event) : null;
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function setBrowseLabel() {
    const label = get("#timeline-cursor-label");
    const time = get("#timeline-cursor-time");
    label.classList.toggle("is-browsing", !followingNow);
    label.lastChild.textContent = followingNow ? "现在" : "浏览位置";
    time.textContent = timeLabel(focusTs);
    time.dateTime = new Date(focusTs * 1000).toISOString();
    nowAction.hidden = followingNow;
    syncDateInput();
  }

  function windowStart(timestamp) {
    return (Math.floor(timestamp / 3600) - 1) * 3600;
  }

  function updateActualMarker(timestamp) {
    const marker = get("#timeline-actual-marker");
    const start = windowStart(focusTs);
    const percent = ((timestamp - start) / (visibleHours * 3600)) * 100;
    const focusPercent = (focusTs - start) / (visibleHours * 3600) * 100;
    inspectionMarker.style.left = (focusPercent * visibleHours * CELL_WIDTH / 100) + "px";
    marker.style.left = (Math.max(0, Math.min(100, percent)) * visibleHours * CELL_WIDTH / 100) + "px";
    marker.hidden = percent < 0 || percent > 100 || followingNow;
    stage.classList.toggle("is-browsing", !followingNow);
  }

  function updateSelectionMarker(timestamp = Date.now() / 1000) {
    const task = eventByKey(hoveredKey);
    if (!task || !selectionMarker || content.hidden) {
      selectionMarker.hidden = true;
      return;
    }
    const center = followingNow ? timestamp : focusTs;
    const start = windowStart(center);
    const end = start + visibleHours * 3600;
    const visibleStart = Math.max(start, task.startsAt);
    const visibleEnd = Math.min(end, task.endsAt);
    if (visibleEnd <= visibleStart) {
      selectionMarker.hidden = true;
      return;
    }
    const visibleCenter = (visibleStart + visibleEnd) / 2;
    const percent = ((visibleCenter - start) / (end - start)) * 100;
    selectionMarker.style.left = (Math.max(0, Math.min(100, percent)) * visibleHours * CELL_WIDTH / 100) + "px";
    selectionMarker.classList.remove(...TIER_ORDER.map(group => "timeline-rarity-" + group));
    selectionMarker.classList.add(GRADE_CLASSES[task.currentTier] || GRADE_CLASSES.unrated);
    selectionMarker.classList.toggle("is-previewed", Boolean(hoveredKey));
    selectionMarker.hidden = false;
  }

  function drawScale(start, end) {
    scale.replaceChildren();
    const stops = drawDaylight(start, end);
    for (let hour = 0; hour <= visibleHours; hour++) {
      const mark = makeElement("span", "timeline-scale-mark");
      mark.style.left = (hour / visibleHours * 100) + "%";
      scale.append(mark);
      const label = makeElement("span", "timeline-scale-label", timeLabel(start + hour * 3600));
      label.style.left = mark.style.left;
      if (hour === 0) label.style.transform = "none";
      if (hour === visibleHours) label.style.transform = "translateX(-100%)";
      const sampleOffset = hour === 0 ? 0.3 : hour === visibleHours ? -0.3 : 0;
      label.style.color = daylightInk(stops, start + (hour + sampleOffset) * 3600);
      scale.append(label);
    }
  }

  function solarTimes(day) {
    // NOAA fractional-year approximation, Shanghai (31.23° N, 121.47° E).
    const year = new Date(day * 1000).getUTCFullYear();
    const yearStart = Date.UTC(year, 0, 1) / 1000;
    const days = (Date.UTC(year + 1, 0, 1) / 1000 - yearStart) / 86400;
    const angle = 2 * Math.PI * (day - yearStart) / (86400 * days);
    const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(angle) - 0.032077 * Math.sin(angle)
      - 0.014615 * Math.cos(2 * angle) - 0.040849 * Math.sin(2 * angle));
    const declination = 0.006918 - 0.399912 * Math.cos(angle) + 0.070257 * Math.sin(angle)
      - 0.006758 * Math.cos(2 * angle) + 0.000907 * Math.sin(2 * angle)
      - 0.002697 * Math.cos(3 * angle) + 0.00148 * Math.sin(3 * angle);
    const radians = Math.PI / 180;
    const latitude = 31.23 * radians;
    const hourAngle = Math.acos(Math.cos(90.833 * radians) / (Math.cos(latitude) * Math.cos(declination))
      - Math.tan(latitude) * Math.tan(declination)) / radians;
    const noon = day + (720 - 4 * 121.47 - equation) * 60;
    return { noon, rise: noon - hourAngle * 240, set: noon + hourAngle * 240 };
  }

  function drawDaylight(start, end) {
    const day = Math.floor((focusTs + 28800) / 86400) * 86400;
    const stops = [];
    for (let date = day - 2 * 86400; date <= day + Math.ceil((end - start) / 86400) * 86400; date += 86400) {
      const { rise, set } = solarTimes(date);
      stops.push(
        [rise - 14400, "#6d00d9"],
        [rise - 5400, "#a53186"],
        [rise, "#ff8000"],
        [rise + 4500, "#ffffbf"],
        [set - 4500, "#ffffbf"],
        [set, "#ff8000"],
        [set + 5400, "#a53186"],
        [set + 14400, "#6d00d9"]
      );
    }
    const gradient = stops.map(([time, color]) => color + " " + ((time - start) / (end - start) * 100).toFixed(3) + "%");
    scale.style.backgroundImage = "linear-gradient(90deg in srgb, " + gradient.join(", ") + ")";
    const { rise, set } = solarTimes(day);
    get("#timeline-daylight-caption").textContent = "上海昼夜参考 · 日出 " + timeLabel(rise)
      + " · 日落 " + timeLabel(set) + " · " + TIME_ZONE;
    return stops;
  }

  function daylightInk(stops, time) {
    const index = stops.findIndex(([stamp]) => stamp >= time);
    const [leftTime, left] = stops[index - 1];
    const [rightTime, right] = stops[index];
    const fraction = (time - leftTime) / (rightTime - leftTime);
    const weights = [0.2126, 0.7152, 0.0722];
    const luminance = weights.reduce((sum, weight, i) => {
      const offset = 1 + i * 2;
      const a = parseInt(left.slice(offset, offset + 2), 16);
      const b = parseInt(right.slice(offset, offset + 2), 16);
      const channel = (a + (b - a) * fraction) / 255;
      const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      return sum + weight * linear;
    }, 0);
    return luminance > 0.179 ? "#000" : "#fff";
  }

  function drawEvents(start, end) {
    lane.textContent = "";
    const events = model.events;
    let index = currentIndexAt(start);
    if (index < 0) index = 0;
    const span = end - start;
    const now = Date.now() / 1000;
    const focusedIndex = currentIndexAt(focusTs);
    const focusEvent = focusedIndex >= 0 && focusTs < model.events[focusedIndex].startsAt + 3600 ? model.events[focusedIndex] : null;
    const hoveredTask = hoveredKey ? eventByKey(hoveredKey) : null;
    const focusedTask = focusEvent ? taskFor(focusEvent) : null;
    let preferredTabKey = hoveredTask && isTierVisible(hoveredTask.currentTier)
      ? hoveredTask.id
      : focusedTask && isTierVisible(focusedTask.currentTier) ? focusedTask.id : "";
    for (; index < events.length && events[index].startsAt < end; index++) {
      const event = events[index];
      const task = taskFor(event);
      const clippedStart = Math.max(start, event.startsAt);
      const clippedEnd = Math.min(end, event.startsAt + 3600);
      if (clippedEnd <= clippedStart) continue;
      const left = (clippedStart - start) / span * 100;
      const width = (clippedEnd - clippedStart) / span * 100;
      if (!isTierVisible(task.currentTier)) {
        const placeholder = makeElement("span", "timeline-event-placeholder" + (now >= event.startsAt && now < event.startsAt + 3600 ? " is-current" : ""));
        placeholder.style.left = left + "%";
        placeholder.style.width = width + "%";
        placeholder.setAttribute("aria-hidden", "true");
        lane.append(placeholder);
        continue;
      }
      if (!preferredTabKey) preferredTabKey = task.id;
      const button = makeElement("button", "timeline-event " + (GRADE_CLASSES[task.currentTier] || GRADE_CLASSES.unrated));
      button.type = "button";
      button.style.left = left + "%";
      button.style.width = width + "%";
      if (task.endsAt <= now) button.classList.add("is-past");
      if (now >= event.startsAt && now < event.startsAt + 3600) button.classList.add("is-current");
      button.dataset.eventKey = task.id;
      button.tabIndex = task.id === preferredTabKey ? 0 : -1;
      button.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight a d Enter Space");
      const subscribed = isTaskSubscribed(task);
      button.setAttribute("aria-pressed", String(subscribed));
      button.classList.toggle("is-subscribed", subscribed);
      button.classList.toggle("is-previewed", task.id === hoveredKey);
      const taskLabel = task.planet + " " + task.mission + "，" + task.nodeName + "，" + timestampLabel(task.startsAt) + "，" + GRADE_LABELS[task.currentTier];
      button.setAttribute("aria-label", taskLabel + (subscribed ? "，已订阅；按 Enter 或空格取消订阅" : task.startsAt > now ? "，未订阅；按 Enter 或空格订阅" : "，任务已开始，不能再订阅开场提醒"));
      button.title = task.planet + " · " + task.mission + " · " + task.nodeName + " · " + timeLabel(task.startsAt) + (subscribed ? " · 已订阅" : "");
      button.append(makeElement("span", "timeline-event-label", task.shortLabel));
      button.append(makeElement("span", "timeline-event-glint", ""));
      lane.append(button);
    }
  }

  function renderTimeline(options = {}) {
    if (!model?.events.length || !stage.clientWidth) return;
    visibleHours = Math.max(1, Math.floor(stage.clientWidth / CELL_WIDTH));
    track.style.width = (visibleHours * CELL_WIDTH) + "px";
    const activeElement = document.activeElement;
    const activeEventKey = activeElement instanceof Element ? activeElement.closest(".timeline-event")?.dataset.eventKey || "" : "";
    const stageWasFocused = activeElement === stage;
    const now = Date.now() / 1000;
    if (followingNow) focusTs = now;
    track.style.transform = "";
    stage.classList.toggle("is-following", followingNow);
    const start = windowStart(focusTs);
    const end = start + visibleHours * 3600;
    drawScale(start, end);
    drawEvents(start, end);
    renderGradeLegend(start, end);
    get("#timeline-range-label").textContent = visibleHours + " 小时 · " + (followingNow ? "跟随现在" : "临时浏览");
    setBrowseLabel();
    updateActualMarker(now);
    updateSelectionMarker(now);
    get("#timeline-loading").hidden = true;
    const period = Math.floor(now / 3600);
    if (lastRenderedHour !== -1 && lastRenderedHour !== period) renderCardHandoff();
    lastRenderedHour = period;
    updateLiveProgress(now);
    renderInspector();
    if (options.animate === "date") animateDateJump();
    else if (options.animate === "selection") animateTaskSelection(hoveredKey);
    if (options.focusTaskKey) focusTaskButton(options.focusTaskKey);
    else if (activeEventKey) focusTaskButton(activeEventKey);
    else if (stageWasFocused) stage.focus({ preventScroll: true });
  }

  function getMotionGsap() {
    return !reducedMotion.matches && window.gsap && typeof window.gsap.fromTo === "function" ? window.gsap : null;
  }

  function animateInspectorReveal(gsap) {
    gsap.fromTo(inspectorContent,
      { opacity: .82, y: 2 },
      { opacity: 1, y: 0, duration: .18, ease: "power1.out", clearProps: "opacity,transform" });
  }

  function animateTaskSelection(key) {
    const gsap = getMotionGsap();
    if (!gsap || !key) return;
    const button = Array.from(lane.querySelectorAll(".timeline-event")).find((item) => item.dataset.eventKey === key);
    if (button) gsap.fromTo(button,
      { scale: .985, filter: "brightness(1.14)" },
      { scale: 1, filter: "brightness(1)", duration: .24, ease: "power2.out", clearProps: "filter,transform" });
    if (!selectionMarker.hidden) {
      gsap.fromTo(selectionMarker,
        { opacity: .28, scaleY: .96 },
        { opacity: .72, scaleY: 1, duration: .2, ease: "power1.out", clearProps: "opacity,transform" });
    }
    animateInspectorReveal(gsap);
  }

  function animateDateJump() {
    const gsap = getMotionGsap();
    if (!gsap) return;
    const marker = get("#timeline-inspection-marker i");
    if (marker) {
      gsap.fromTo(marker,
        { scale: .9, opacity: .72 },
        { scale: 1, opacity: 1, duration: .22, ease: "power1.out", clearProps: "opacity,transform" });
    }
    animateInspectorReveal(gsap);
  }

  function updateLiveProgress(now) {
    const index = currentIndexAt(now);
    const current = index >= 0 ? model.events[index] : null;
    const next = index >= 0 ? model.events[index + 1] : null;
    const bar = get("#current-progress-fill");
    const wrapper = bar?.parentElement;
    if (!current || !next || !bar || !wrapper) return;
    const percent = Math.max(0, Math.min(1, (now - current.startsAt) / (next.startsAt - current.startsAt)));
    bar.style.width = "100%";
    bar.style.transform = "scaleX(" + percent + ")";
    wrapper.setAttribute("aria-valuenow", String(Math.round(percent * 100)));
    wrapper.setAttribute("aria-valuetext", Math.round(percent * 100) + "%，剩余 " + Math.max(0, Math.ceil(next.startsAt - now)) + " 秒");
  }

  function renderCardHandoff() {
    for (const id of ["current-task", "next-task"]) {
      const task = get("#" + id);
      if (!task) continue;
      task.classList.remove("handoff-refresh");
      void task.offsetWidth;
      task.classList.add("handoff-refresh");
      window.setTimeout(() => task.classList.remove("handoff-refresh"), 420);
    }
  }

  function addInspectorBlock(label, main, sub, className) {
    const block = makeElement("div", "timeline-detail-block" + (className ? " " + className : ""));
    block.append(makeElement("span", "timeline-detail-label", label));
    if (main instanceof Node) block.append(main);
    else block.append(makeElement("strong", "timeline-task-name", main));
    if (sub instanceof Node) block.append(sub);
    else if (sub) block.append(makeElement("small", "timeline-task-meta", sub));
    return block;
  }

  function showTask(task) {
    if (!task) return;
    inspectorContent.textContent = "";
    const location = [task.planet, task.mission, task.nodeName].filter(Boolean).join(" · ");
    const taskMeta = makeElement("div", "timeline-task-meta-group");
    if (task.faction) taskMeta.append(makeElement("small", "timeline-task-meta", "派系 · " + task.faction));
    taskMeta.append(makeElement("small", "timeline-task-time", taskTimeRange(task.startsAt, task.endsAt)));
    inspectorContent.append(addInspectorBlock("任务 · " + task.shortLabel, location, taskMeta, "timeline-task-block"));

    const gradeRow = makeElement("div", "timeline-grade-line " + (GRADE_CLASSES[task.currentTier] || GRADE_CLASSES.unrated));
    gradeRow.append(makeElement("i", "timeline-grade-dot"));
    gradeRow.append(makeElement("span", "", (GRADE_LABELS[task.currentTier] || GRADE_LABELS.unrated) + (task.customized ? " · 手动调整" : "")));
    const defaultInfo = task.customized ? "默认评级：" + (GRADE_LABELS[task.defaultTier] || GRADE_LABELS.unrated) : "使用项目默认评级";
    inspectorContent.append(addInspectorBlock("当前评级", gradeRow, defaultInfo));

    const efficiency = makeElement("strong", "timeline-task-name timeline-efficiency-value", EFFICIENCY[task.defaultTier] || EFFICIENCY.unrated);
    const efficiencyLabel = task.defaultTier === "Special" ? "任务模式" : "平均生息效率参考";
    const efficiencyNote = task.defaultTier === "Special" ? "熟练时可能达到 SS 级别时效" : task.defaultTier === "unrated" ? "节点尚无默认评级" :
      "按默认 " + GRADE_LABELS[task.defaultTier] + " 级分组；手动评级不改变参考值";
    inspectorContent.append(addInspectorBlock(efficiencyLabel, efficiency, efficiencyNote));
    inspector.classList.remove(...TIER_ORDER.map(group => "timeline-rarity-" + group));
    inspector.classList.add(GRADE_CLASSES[task.currentTier] || GRADE_CLASSES.unrated);
    model.applyMissionArt(inspectorArt, task.node);
    inspector.setAttribute("aria-label", "任务详情：" + location);
  }

  function showTaskAt(timestamp) {
    if (!model) return;
    const index = currentIndexAt(timestamp);
    const event = index >= 0 ? model.events[index] : model.events[0];
    if (!event || timestamp < model.events[0].startsAt) {
      inspectorContent.textContent = "";
      inspectorContent.append(makeElement("span", "timeline-inspector-hint", "此位置早于本地排程覆盖范围。拖回刻度范围内查看任务。"));
      inspectorArt.hidden = true;
      inspector.setAttribute("aria-label", "任务详情");
      return;
    }
    showTask(taskFor(event));
  }

  function renderInspector() {
    if (!model) return;
    if (hoveredKey && !eventByKey(hoveredKey)) hoveredKey = "";
    const selectedTask = hoveredKey ? eventByKey(hoveredKey) : null;
    if (selectedTask) showTask(selectedTask);
    else showTaskAt(focusTs);
  }

  function isTaskSubscribed(task) {
    if (!task) return false;
    const subscriptions = safeRead(STORAGE.subscriptions, []);
    const id = String(task.startsAt) + ":" + task.nodeKey;
    return Array.isArray(subscriptions) && subscriptions.some((entry) =>
      entry.id === id || entry.nodeKey === task.nodeKey && Number(entry.startsAt) === Number(task.startsAt));
  }

  function syncTaskSubscriptionButtons() {
    for (const button of lane.querySelectorAll(".timeline-event")) {
      const task = eventByKey(button.dataset.eventKey);
      if (!task) continue;
      const subscribed = isTaskSubscribed(task);
      button.classList.toggle("is-subscribed", subscribed);
      button.setAttribute("aria-pressed", String(subscribed));
      const baseLabel = task.planet + " " + task.mission + "，" + task.nodeName + "，" + timestampLabel(task.startsAt) + "，" + GRADE_LABELS[task.currentTier];
      button.setAttribute("aria-label", baseLabel + (subscribed ? "，已订阅；按 Enter 或空格取消订阅" : task.startsAt * 1000 > Date.now() ? "，未订阅；按 Enter 或空格订阅" : "，任务已开始，不能再订阅开场提醒"));
      button.title = task.planet + " · " + task.mission + " · " + task.nodeName + " · " + timeLabel(task.startsAt) + (subscribed ? " · 已订阅" : "");
    }
  }

  function centerOnNow() {
    focusTs = Date.now() / 1000;
    followingNow = true;
    hoveredKey = "";
    stage.classList.remove("is-dragging");
    track.style.transform = "";
    renderTimeline();
    stage.focus();
  }

  function taskButton(key) {
    return Array.from(lane.querySelectorAll(".timeline-event")).find((button) => button.dataset.eventKey === key) || null;
  }

  function focusTaskButton(key) {
    const button = taskButton(key);
    if (button) button.focus({ preventScroll: true });
    else stage.focus({ preventScroll: true });
  }

  function taskAtFocus() {
    const index = currentIndexAt(focusTs);
    if (index < 0) return null;
    const event = model.events[index];
    if (focusTs >= event.startsAt + 3600) return null;
    const task = taskFor(event);
    return isTierVisible(task.currentTier) ? task : null;
  }

  function toggleTaskSubscription(task) {
    if (!task) {
      announceTimeline("此时间位置没有可订阅的任务。");
      return;
    }
    hoveredKey = task.id;
    updateSelectionMarker();
    renderInspector();
    const wasSubscribed = isTaskSubscribed(task);
    if (!wasSubscribed && task.startsAt * 1000 <= Date.now()) {
      announceTimeline("该任务已经开始，无法再订阅开场提醒。已订阅的任务仍可取消。");
      return;
    }
    const request = { nodeKey: task.nodeKey, startsAt: Number(task.startsAt), result: null };
    window.dispatchEvent(new CustomEvent("wfspeed:request-subscribe", { detail: request }));
    syncTaskSubscriptionButtons();
    if (!request.result?.ok) {
      announceTimeline(request.result?.message || "订阅状态尚未确认，请稍后重试。");
      return;
    }
    animateTaskSelection(task.id);
    announceTimeline(request.result.message);
  }

  function navigateTask(direction, { focusTask = true } = {}) {
    if (!model?.events?.length) return;
    const activeButton = document.activeElement instanceof Element ? document.activeElement.closest(".timeline-event") : null;
    const origin = activeButton ? eventByKey(activeButton.dataset.eventKey) : hoveredKey ? eventByKey(hoveredKey) : taskAtFocus();
    const originIndex = origin ? currentIndexAt(origin.startsAt) : currentIndexAt(focusTs);
    for (let index = originIndex + direction; index >= 0 && index < model.events.length; index += direction) {
      const task = taskFor(model.events[index]);
      if (!isTierVisible(task.currentTier)) continue;
      hoveredKey = task.id;
      followingNow = false;
      focusTs = task.startsAt + 1800;
      const renderOptions = { animate: "selection" };
      if (focusTask) renderOptions.focusTaskKey = task.id;
      renderTimeline(renderOptions);
      announceTimeline("任务预览：" + task.planet + " · " + task.mission + " · " + timeLabel(task.startsAt));
      return;
    }
    announceTimeline(direction < 0 ? "已到排程起点。" : "已到排程末尾。");
  }

  function jumpToDate() {
    if (!model?.events?.length || !dateInput?.value) return;
    const chosen = Date.parse(dateInput.value + "T12:00:00") / 1000;
    if (!Number.isFinite(chosen)) {
      announceTimeline("日期无效，请重新选择。");
      return;
    }
    const first = model.events[0].startsAt;
    const last = model.events[model.events.length - 1].startsAt + 3599;
    focusTs = Math.min(last, Math.max(first, chosen));
    followingNow = false;
    hoveredKey = "";
    track.style.transform = "";
    renderTimeline({ animate: "date" });
    stage.focus({ preventScroll: true });
    const dateText = fullDateFormatter.format(new Date(focusTs * 1000));
    announceTimeline("时间轴已跳转至 " + dateText + " 中午附近，当前窗口共 " + visibleHours + " 小时。");
  }

  function setCollapsed(collapsed, persist) {
    content.hidden = collapsed;
    dateForm.hidden = collapsed;
    get(".timeline-readout").hidden = collapsed;
    nowAction.hidden = collapsed || followingNow;
    panel.classList.toggle("timeline-is-collapsed", collapsed);
    collapseAction.setAttribute("aria-expanded", collapsed ? "false" : "true");
    collapseAction.querySelector("span").textContent = collapsed ? "展开" : "收起";
    if (persist) safeWrite(STORAGE.collapsed, collapsed);
    if (!collapsed) renderTimeline();
  }

  function install() {
    stage.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight a d ArrowUp ArrowDown Home Enter Space Escape");
    stage.addEventListener("pointerdown", (event) => {
      if (!model?.events.length || !event.isPrimary || event.button !== 0) return;
      suppressDragClick = false;
      pointerDrag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timestamp: followingNow ? Date.now() / 1000 : focusTs,
        moved: false
      };
    });
    stage.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointerDrag?.id) return;
      const dx = event.clientX - pointerDrag.x;
      if (!pointerDrag.moved) {
        if (Math.abs(dx) < 7 || Math.abs(dx) <= Math.abs(event.clientY - pointerDrag.y)) return;
        pointerDrag.moved = true;
        stage.setPointerCapture(event.pointerId);
        stage.classList.add("is-dragging");
      }
      const hours = Math.sign(dx) * Math.round(Math.abs(dx) / CELL_WIDTH);
      if (!hours && followingNow) return;
      const first = model.events[0].startsAt;
      const last = model.events.at(-1).startsAt + 3599;
      const nextFocus = Math.max(first, Math.min(last, pointerDrag.timestamp - hours * 3600));
      if (nextFocus === focusTs && !followingNow) return;
      focusTs = nextFocus;
      followingNow = false;
      hoveredKey = "";
      renderTimeline();
    });
    const endDrag = (event) => {
      if (event.pointerId !== pointerDrag?.id) return;
      if (pointerDrag.moved) {
        stage.classList.remove("is-dragging");
        suppressDragClick = true;
        window.setTimeout(() => { suppressDragClick = false; }, 0);
      }
      pointerDrag = undefined;
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    stage.addEventListener("lostpointercapture", (event) => {
      if (event.target === stage) endDrag(event);
    });
    document.addEventListener("pointerdown", (event) => {
      keyboardNavigation = false;
    });
    document.addEventListener("keydown", (event) => {
      if (["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Enter", " ", "Escape", "a", "A", "d", "D"].includes(event.key)) {
        keyboardNavigation = true;
      }
    });
    stage.addEventListener("pointerover", (event) => {
      if (event.pointerType === "touch") return;
      const button = event.target instanceof Element ? event.target.closest(".timeline-event") : null;
      if (!button) return;
      const key = button.dataset.eventKey;
      if (hoveredKey === key) return;
      hoveredKey = key;
      updateSelectionMarker();
      showTask(eventByKey(hoveredKey));
    });
    stage.addEventListener("pointerout", (event) => {
      if (event.pointerType === "touch") return;
      const nextTask = event.relatedTarget instanceof Element && event.relatedTarget.closest(".timeline-event");
      if (inspector.contains(event.relatedTarget) || (stage.contains(event.relatedTarget) && nextTask)) return;
      if (keyboardNavigation && stage.contains(document.activeElement)) return;
      hoveredKey = "";
      updateSelectionMarker();
      renderInspector();
    });
    inspector.addEventListener("pointerout", (event) => {
      const nextTask = event.relatedTarget instanceof Element && event.relatedTarget.closest(".timeline-event");
      if (inspector.contains(event.relatedTarget) || (stage.contains(event.relatedTarget) && nextTask)) return;
      if (keyboardNavigation && inspector.contains(document.activeElement)) return;
      hoveredKey = "";
      updateSelectionMarker();
      renderInspector();
    });
    stage.addEventListener("focusin", (event) => {
      if (!keyboardNavigation) return;
      const button = event.target instanceof Element ? event.target.closest(".timeline-event") : null;
      if (!button) return;
      hoveredKey = button.dataset.eventKey;
      updateSelectionMarker();
      showTask(eventByKey(hoveredKey));
    });
    const clearPreviewAfterFocusLeaves = () => window.setTimeout(() => {
      if (stage.matches(":hover") || inspector.matches(":hover") || stage.contains(document.activeElement) || inspector.contains(document.activeElement)) return;
      if (!hoveredKey) return;
      hoveredKey = "";
      updateSelectionMarker();
      renderInspector();
    }, 0);
    stage.addEventListener("focusout", clearPreviewAfterFocusLeaves);
    inspector.addEventListener("focusout", clearPreviewAfterFocusLeaves);
    stage.addEventListener("click", (event) => {
      if (suppressDragClick && event.detail > 0) return;
      const button = event.target.closest(".timeline-event");
      if (!button) {
        hoveredKey = "";
        updateSelectionMarker();
        renderInspector();
        return;
      }
      toggleTaskSubscription(eventByKey(button.dataset.eventKey));
    });
    stage.addEventListener("keydown", (event) => {
      const eventButton = event.target instanceof Element ? event.target.closest(".timeline-event") : null;
      const key = event.key.toLowerCase();
      const horizontalDirection = event.altKey || event.ctrlKey || event.metaKey ? 0 :
        event.key === "ArrowRight" || key === "d" ? 1 : event.key === "ArrowLeft" || key === "a" ? -1 : 0;
      if (event.key === "Home") {
        event.preventDefault();
        centerOnNow();
      } else if (event.key === "Escape") {
        event.preventDefault();
        hoveredKey = "";
        renderTimeline();
        stage.focus({ preventScroll: true });
        announceTimeline("已清除任务预览，保留当前时间位置。");
      } else if (horizontalDirection && eventButton) {
        event.preventDefault();
        navigateTask(horizontalDirection);
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        navigateTask(event.key === "ArrowDown" ? 1 : -1, { focusTask: Boolean(eventButton) });
      } else if (horizontalDirection && !eventButton) {
        event.preventDefault();
        focusTs = (followingNow ? Date.now() / 1000 : focusTs) + horizontalDirection * 900;
        followingNow = false;
        hoveredKey = "";
        renderTimeline();
      } else if ((event.key === "Enter" || event.key === " ") && event.target === stage) {
        event.preventDefault();
        toggleTaskSubscription(taskAtFocus());
      }
    });
    nowAction.addEventListener("click", centerOnNow);
    dateInput.addEventListener("input", updateDateSubmitState);
    dateInput.addEventListener("change", updateDateSubmitState);
    dateForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (dateSubmit.disabled) {
        dateInput.reportValidity();
        return;
      }
      jumpToDate();
    });
    collapseAction.addEventListener("click", () => setCollapsed(!content.hidden, true));
    gradeLegend.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-timeline-tier]") : null;
      if (!button) return;
      const tier = button.dataset.timelineTier;
      const visible = !visibleTiers[tier];
      const saved = setTierVisibility(tier, visible);
      const previewedTask = hoveredKey ? eventByKey(hoveredKey) : null;
      if (!visible && TIER_GROUPS[previewedTask?.currentTier] === tier) hoveredKey = "";
      renderTimeline();
      const visibilityText = GROUP_LABELS[tier] + (visible ? "任务已显示；" : "任务已隐藏，时间位置已保留；");
      announceTimeline(visibilityText + (saved ? "筛选状态已保存到此浏览器。" : "本次筛选已应用，但浏览器未允许保存设置。"));
    });
    window.addEventListener("wfspeed:arbitration-data", (event) => {
      model = event.detail;
      if (!model?.events?.length) return;
      initializeDateRange();
      if (followingNow) focusTs = Date.now() / 1000;
      get("#timeline-loading").hidden = true;
      renderTimeline();
    });
    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE.subscriptions || event.key === null) syncTaskSubscriptionButtons();
      if (event.key === STORAGE.visibleTiers || event.key === null) {
        visibleTiers = normalizeVisibleTiers(safeRead(STORAGE.visibleTiers, DEFAULT_VISIBLE_TIERS));
        renderTimeline();
      }
      if (event.key === STORAGE.ratings || event.key === null) window.dispatchEvent(new Event("wfspeed:timeline-request-data"));
    });
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        renderTimeline();
      }, 120);
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && followingNow) {
        focusTs = Date.now() / 1000;
        renderTimeline();
      }
    });
    const observer = new MutationObserver(() => {
      const nextStart = get("#next-start")?.dateTime || "";
      const currentName = get("#current-task .task-label")?.textContent || "";
      const signature = nextStart + ":" + currentName;
      if (signature && signature !== lastCardSignature) {
        if (lastCardSignature) renderCardHandoff();
        lastCardSignature = signature;
      }
    });
    observer.observe(get(".live-grid"), { childList: true, subtree: true, characterData: true });

    visibleTiers = normalizeVisibleTiers(safeRead(STORAGE.visibleTiers, DEFAULT_VISIBLE_TIERS));
    setCollapsed(safeRead(STORAGE.collapsed, false) === true, false);
    get("#timeline-loading").hidden = false;
    window.setInterval(() => {
      if (!model || document.hidden) return;
      updateLiveProgress(Date.now() / 1000);
      if (followingNow) {
        const hour = Math.floor(Date.now() / 3600000);
          if (Math.floor(focusTs / 3600) !== hour) {
            renderTimeline();
          } else {
          focusTs = Date.now() / 1000;
          setBrowseLabel();
          updateActualMarker(focusTs);
        }
      } else {
        updateActualMarker(Date.now() / 1000);
      }
    }, 1000);
    window.dispatchEvent(new Event("wfspeed:timeline-request-data"));
  }

  install();
})();
