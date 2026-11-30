(function () {
  "use strict";

  var SUBSCRIPTIONS_KEY = "wfspeed-arbitration-subscriptions-v1";
  var SETTINGS_KEY = "wfspeed-arbitration-reminder-settings-v1";
  var LAST_NOTICE_KEY = "wfspeed-arbitration-last-notice-v1";
  var LOCK_NAME = "wfspeed-arbitration-reminder-leader-v1";
  var COORDINATION_KEY = "wfspeed-arbitration-reminder-page-request-v1";
  var SOUND_IDS = ["default", "rat", "sergeant"];
  var SOUND_LABELS = { "default": "1-默认提示音", "rat": "2-英雄联盟老鼠语音", "sergeant": "3-海军陆战队中士" };
  var SOUND_URLS = { "rat": "/arbitration/time/assets/audio/alert-rat.mp3", "sergeant": "/arbitration/time/assets/audio/alert-sergeant.mp3" };
  var DEFAULT_SOUND_VOLUMES = { "default": 65, "rat": 65, "sergeant": 65 };
  var settings = { soundEnabled: true, desktopEnabled: false, leadMinutes: 30, soundType: "sergeant", soundVolumes: Object.assign({}, DEFAULT_SOUND_VOLUMES) };
  var audioContext = null;
  var soundBufferPromises = {};
  var dialog = null;
  var activeSubscription = null;
  var previewRun = null;
  var reminderRun = null;
  var lockRelease = null;
  var isLeader = false;
  var coordinationChannel = null;
  var pageInstanceId = Math.random().toString(36).slice(2) + Date.now().toString(36);
  var pollTimer = 0;
  var lockRetryTimer = 0;
  var alertSoundTimer = 0;
  var dismissedForSessionId = null;

  function readJson(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) { return false; }
  }

  function getSubscriptions() {
    var value = readJson(SUBSCRIPTIONS_KEY, []);
    return Array.isArray(value) ? value : [];
  }

  function refreshSettings() {
    var stored = readJson(SETTINGS_KEY, {});
    var leadMinutes = Number(stored.leadMinutes);
    var soundVolumes = Object.assign({}, DEFAULT_SOUND_VOLUMES);
    SOUND_IDS.forEach(function (soundId) {
      var volume = Number(stored.soundVolumes && stored.soundVolumes[soundId]);
      if (Number.isFinite(volume)) soundVolumes[soundId] = Math.min(200, Math.max(0, Math.round(volume)));
    });
    settings = {
      soundEnabled: stored.soundEnabled !== false,
      desktopEnabled: stored.desktopEnabled === true,
      leadMinutes: Number.isFinite(leadMinutes) ? Math.min(60, Math.max(0, Math.round(leadMinutes))) : 30,
      soundType: SOUND_IDS.indexOf(stored.soundType) >= 0 ? stored.soundType : "sergeant",
      soundVolumes: soundVolumes
    };
    return settings;
  }

  function taskDescription(item) {
    var place = [item.missionName, item.systemName, item.nodeName].filter(Boolean).join(" · ");
    return (place + (item.factionName ? " （" + item.factionName + "）" : "")) || item.nodeKey || "仲裁任务";
  }

  function minutesUntil(item, now) {
    return Math.max(1, Math.ceil((item.startsAt * 1000 - now) / 60000));
  }

  function ensureAudioContext() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume().catch(function () {});
      return audioContext;
    } catch (_) { audioContext = null; return null; }
  }

  function unlockAudio() {
    ensureAudioContext();
  }

  function volumeFor(soundId) {
    return Math.min(200, Math.max(0, Number(settings.soundVolumes[soundId]) || 0));
  }

  function removeSource(run, source) {
    var index = run.sources.indexOf(source);
    if (index >= 0) run.sources.splice(index, 1);
  }

  function stopRun(run) {
    if (!run || run.stopped) return;
    run.stopped = true;
    if (run.timer) window.clearTimeout(run.timer);
    run.timer = 0;
    run.sources.slice().forEach(function (source) {
      try { source.stop(); } catch (_) {}
    });
    run.sources.length = 0;
  }

  function playTelegraph(run, volume, onStarted, onEnded) {
    var context = ensureAudioContext();
    if (!context || context.state !== "running") return false;
    var pattern = [0, 0.13, 0.37, 0.5, 0.74, 1.05];
    var start = context.currentTime + 0.04;
    var amplitude = 0.045 * volume / 65;
    onStarted();
    pattern.forEach(function (offset, index) {
      var oscillator = context.createOscillator();
      var gain = context.createGain();
      var duration = index === 3 ? 0.22 : 0.12;
      oscillator.type = "square";
      oscillator.frequency.value = index === 3 ? 640 : 780;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, amplitude), start + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      run.sources.push(oscillator);
      oscillator.onended = function () {
        removeSource(run, oscillator);
        if (index === pattern.length - 1 && !run.stopped) onEnded();
      };
      oscillator.start(start + offset);
      oscillator.stop(start + offset + duration + 0.02);
    });
    return true;
  }

  function loadSoundBuffer(soundId) {
    if (!soundBufferPromises[soundId]) {
      soundBufferPromises[soundId] = fetch(SOUND_URLS[soundId], { cache: "force-cache" })
        .then(function (response) {
          if (!response.ok) throw new Error("提示音文件读取失败");
          return response.arrayBuffer();
        })
        .then(function (bytes) {
          var context = ensureAudioContext();
          if (!context) throw new Error("浏览器不支持播放提示音");
          return context.decodeAudioData(bytes);
        })
        .catch(function (error) {
          delete soundBufferPromises[soundId];
          throw error;
        });
    }
    return soundBufferPromises[soundId];
  }

  function playSoundOnce(soundId, run, volume, onStarted, onEnded, onError) {
    if (soundId === "default") {
      if (!playTelegraph(run, volume, onStarted, onEnded)) onError(new Error("浏览器尚未启用音频"));
      return;
    }
    loadSoundBuffer(soundId).then(function (buffer) {
      if (run.stopped) return;
      var context = ensureAudioContext();
      if (!context || context.state !== "running") throw new Error("浏览器尚未启用音频");
      var source = context.createBufferSource();
      var gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = volume / 100;
      source.connect(gain).connect(context.destination);
      run.sources.push(source);
      source.onended = function () {
        removeSource(run, source);
        if (!run.stopped) onEnded();
      };
      onStarted();
      source.start();
    }).catch(function (error) {
      if (!run.stopped) onError(error);
    });
  }

  function dispatchPreviewState(soundId, playing) {
    window.dispatchEvent(new CustomEvent("wfspeed-preview-state", { detail: { soundId: soundId, playing: playing } }));
  }

  function stopPreview() {
    if (!previewRun) return;
    var run = previewRun;
    previewRun = null;
    stopRun(run);
    dispatchPreviewState(run.soundId, false);
  }

  function playPreviewCycle(run) {
    if (previewRun !== run || run.stopped) return;
    if (run.plays >= 3) {
      stopPreview();
      return;
    }
    run.plays++;
    refreshSettings();
    playSoundOnce(run.soundId, run, volumeFor(run.soundId), function () {}, function () {
      if (previewRun !== run || run.stopped) return;
      run.timer = window.setTimeout(function () { playPreviewCycle(run); }, 120);
    }, function () {
      if (previewRun !== run) return;
      stopPreview();
      window.dispatchEvent(new CustomEvent("wfspeed-preview-error", { detail: { soundId: run.soundId } }));
    });
  }

  function togglePreview(soundId) {
    if (SOUND_IDS.indexOf(soundId) < 0) return;
    if (previewRun && previewRun.soundId === soundId) {
      stopPreview();
      return;
    }
    stopPreview();
    var context = ensureAudioContext();
    if (!context) {
      window.dispatchEvent(new CustomEvent("wfspeed-preview-error", { detail: { soundId: soundId } }));
      return;
    }
    var run = { soundId: soundId, plays: 0, sources: [], timer: 0, stopped: false };
    previewRun = run;
    dispatchPreviewState(soundId, true);
    context.resume().then(function () { playPreviewCycle(run); }).catch(function () {
      if (previewRun === run) {
        stopPreview();
        window.dispatchEvent(new CustomEvent("wfspeed-preview-error", { detail: { soundId: soundId } }));
      }
    });
  }

  function stopTelegraphLoop() {
    if (alertSoundTimer) window.clearTimeout(alertSoundTimer);
    alertSoundTimer = 0;
    if (reminderRun) stopRun(reminderRun);
    reminderRun = null;
  }

  function playReminderCycle(run) {
    if (reminderRun !== run || run.stopped) return;
    refreshSettings();
    if (!activeSubscription || !dialog || !dialog.open || !settings.soundEnabled) {
      stopTelegraphLoop();
      return;
    }
    var startedAt = 0;
    function retryAfterAudioError() {
      if (reminderRun !== run || run.stopped) return;
      alertSoundTimer = window.setTimeout(function () {
        alertSoundTimer = 0;
        playReminderCycle(run);
      }, 2600);
    }
    playSoundOnce(settings.soundType, run, volumeFor(settings.soundType), function () {
      startedAt = performance.now();
    }, function () {
      if (reminderRun !== run || run.stopped) return;
      var delay = Math.max(0, 2600 - (performance.now() - startedAt));
      alertSoundTimer = window.setTimeout(function () {
        alertSoundTimer = 0;
        playReminderCycle(run);
      }, delay);
    }, function () {
      if (reminderRun !== run || run.stopped) return;
      if (settings.soundType !== "default") {
        playSoundOnce("default", run, volumeFor("default"), function () { startedAt = performance.now(); }, function () {
          if (reminderRun !== run || run.stopped) return;
          alertSoundTimer = window.setTimeout(function () { alertSoundTimer = 0; playReminderCycle(run); }, Math.max(0, 2600 - (performance.now() - startedAt)));
        }, retryAfterAudioError);
      } else retryAfterAudioError();
    });
  }

  function syncTelegraphLoop() {
    refreshSettings();
    if (!activeSubscription || !dialog || !dialog.open || !settings.soundEnabled) {
      stopTelegraphLoop();
      return;
    }
    if (reminderRun) return;
    stopPreview();
    reminderRun = { sources: [], timer: 0, stopped: false };
    playReminderCycle(reminderRun);
  }

  function addSystemNotification(item, minutes) {
    refreshSettings();
    if (!settings.desktopEnabled || !("Notification" in window) || Notification.permission !== "granted") return;
    try {
      var notification = new Notification("仲裁任务即将开始", {
        body: Number(item.startsAt) * 1000 <= Date.now()
          ? "任务已开始：" + taskDescription(item)
          : "还有 " + minutes + " 分钟：" + taskDescription(item),
        icon: "/images/tenno-cat-icon-v1.png",
        tag: "arbitration-" + item.id,
        renotify: false
      });
      notification.onclick = function () {
        window.focus();
        window.location.assign("/world.html#subscriptions");
        notification.close();
      };
    } catch (_) { /* The page reminder remains available when system notices are blocked. */ }
  }

  function closeReminder(acknowledge) {
    var current = activeSubscription;
    stopTelegraphLoop();
    stopPreview();
    if (current && acknowledge) {
      var notice = readJson(LAST_NOTICE_KEY, null);
      if (notice && notice.id === current.id) {
        writeJson(LAST_NOTICE_KEY, Object.assign({}, notice, { acknowledged: true, acknowledgedAt: Date.now() }));
      }
    } else if (current) {
      dismissedForSessionId = current.id;
    }
    if (dialog && dialog.open) dialog.close();
    activeSubscription = null;
  }

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "site-reminder-dialog";
    dialog.setAttribute("aria-labelledby", "site-reminder-title");
    dialog.setAttribute("aria-describedby", "site-reminder-copy site-reminder-task");
    dialog.innerHTML = "<div class=\"reminder-inner\"><p class=\"reminder-kicker\">WFSPEED · 仲裁提醒</p><h2 id=\"site-reminder-title\">仲裁任务即将开始</h2><p id=\"site-reminder-copy\" class=\"reminder-copy\"></p><p id=\"site-reminder-task\" class=\"reminder-task\"></p><div class=\"reminder-actions\"><button id=\"reminder-sound-toggle\" type=\"button\" aria-pressed=\"true\"></button><button id=\"reminder-round-toggle\" type=\"button\" aria-pressed=\"true\">本轮提醒：已开启</button><a class=\"reminder-primary\" href=\"/world.html#subscriptions\">管理订阅</a><button id=\"reminder-close\" type=\"button\">我知道了</button></div></div>";
    document.body.appendChild(dialog);
    dialog.addEventListener("close", function () {
      stopTelegraphLoop();
      activeSubscription = null;
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeReminder(false);
    });
    dialog.querySelector("#reminder-close").addEventListener("click", function () { closeReminder(true); });
    dialog.querySelector("#reminder-sound-toggle").addEventListener("click", function () {
      refreshSettings();
      settings.soundEnabled = !settings.soundEnabled;
      writeJson(SETTINGS_KEY, settings);
      window.dispatchEvent(new StorageEvent("storage", { key: SETTINGS_KEY }));
      renderDialogSettings();
      syncTelegraphLoop();
    });
    dialog.querySelector("#reminder-round-toggle").addEventListener("click", function () {
      if (!activeSubscription) return;
      var subscriptions = getSubscriptions().map(function (item) {
        return item.id === activeSubscription.id ? Object.assign({}, item, { reminderEnabled: false }) : item;
      });
      writeJson(SUBSCRIPTIONS_KEY, subscriptions);
      var notice = readJson(LAST_NOTICE_KEY, null);
      if (notice && notice.id === activeSubscription.id) {
        try { window.localStorage.removeItem(LAST_NOTICE_KEY); } catch (_) {}
      }
      window.dispatchEvent(new StorageEvent("storage", { key: SUBSCRIPTIONS_KEY }));
      closeReminder(false);
    });
    dialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeReminder(false);
    });
    return dialog;
  }

  function renderDialogSettings() {
    if (!dialog) return;
    refreshSettings();
    var button = dialog.querySelector("#reminder-sound-toggle");
    button.setAttribute("aria-pressed", settings.soundEnabled ? "true" : "false");
    button.textContent = "提示音：" + (settings.soundEnabled ? "已开启" : "已关闭") + " · " + SOUND_LABELS[settings.soundType];
    var roundButton = dialog.querySelector("#reminder-round-toggle");
    var enabled = !!(activeSubscription && activeSubscription.reminderEnabled !== false);
    roundButton.setAttribute("aria-pressed", enabled ? "true" : "false");
    roundButton.textContent = "本轮提醒：" + (enabled ? "已开启" : "已关闭");
  }

  function showReminder(item) {
    var box = ensureDialog();
    activeSubscription = item;
    var now = Date.now();
    var minutes = minutesUntil(item, now);
    box.querySelector("#site-reminder-copy").textContent = Number(item.startsAt) * 1000 <= now
      ? "您订阅的仲裁任务已开始，建议立即组建队伍。"
      : "您订阅的仲裁任务还有 " + minutes + " 分即将开始，建议开始组建队伍。";
    box.querySelector("#site-reminder-task").textContent = taskDescription(item);
    renderDialogSettings();
    if (!box.open) {
      try { box.showModal(); } catch (_) { return; }
      box.querySelector("#reminder-close").focus();
    }
    addSystemNotification(item, minutes);
    syncTelegraphLoop();
  }

  function checkSubscriptions() {
    var now = Date.now();
    var previous = readJson(LAST_NOTICE_KEY, null);
    var subscriptions = getSubscriptions();
    if (previous && previous.acknowledged !== true) {
      var pending = subscriptions.find(function (item) { return item.id === previous.id && item.reminderEnabled !== false; });
      if (pending && dismissedForSessionId !== pending.id) {
        if (dialog && dialog.open && activeSubscription && activeSubscription.id === pending.id) return;
        activeSubscription = pending;
        showReminder(pending);
        return;
      }
    }
    for (var i = 0; i < subscriptions.length; i++) {
      var item = subscriptions[i];
      var remaining = Number(item.startsAt) * 1000 - now;
      if (item.reminderEnabled === false || !Number.isFinite(remaining) || remaining > settings.leadMinutes * 60000) continue;
      if (previous && previous.id === item.id && previous.acknowledged === true) continue;
      if (previous && previous.id === item.id && dismissedForSessionId === item.id) continue;
      if ((!previous || previous.id !== item.id) && !writeJson(LAST_NOTICE_KEY, { id: item.id, shownAt: now, acknowledged: false })) return;
      showReminder(item);
      return;
    }
  }

  function beginPolling() {
    if (pollTimer) return;
    isLeader = true;
    checkSubscriptions();
    pollTimer = window.setInterval(checkSubscriptions, 15000);
  }

  function stopPolling() {
    if (pollTimer) window.clearInterval(pollTimer);
    pollTimer = 0;
    isLeader = false;
    if (lockRelease) lockRelease();
    lockRelease = null;
  }

  function tryBecomeLeader() {
    if (!navigator.locks || isLeader || document.visibilityState !== "visible") return;
    navigator.locks.request(LOCK_NAME, { ifAvailable: true }, function (lock) {
      if (!lock) return;
      beginPolling();
      return new Promise(function (resolve) { lockRelease = resolve; });
    }).catch(function () { /* Local-storage deduplication remains the fallback. */ });
  }

  function requestVisiblePageLeadership() {
    if (document.visibilityState !== "visible") return;
    var focused = false;
    try { focused = typeof document.hasFocus === "function" && document.hasFocus(); } catch (_) { focused = false; }
    var request = {
      type: "visible-page-request",
      pageId: pageInstanceId,
      focused: focused,
      requestedAt: Date.now()
    };
    if (coordinationChannel) {
      try { coordinationChannel.postMessage(request); } catch (_) { /* The active page can still retry the Web Lock. */ }
    }
    try { localStorage.setItem(COORDINATION_KEY, JSON.stringify(request)); } catch (_) { /* BroadcastChannel remains the preferred signal. */ }
    tryBecomeLeader();
  }

  function handleCoordinationMessage(event) {
    var message = event.data;
    if (!message || message.type !== "visible-page-request" || message.pageId === pageInstanceId || !isLeader) return;
    var focused = false;
    try { focused = typeof document.hasFocus === "function" && document.hasFocus(); } catch (_) { focused = false; }
    if (document.visibilityState !== "visible" || message.focused || !focused) {
      stopPolling();
      stopTelegraphLoop();
      if (dialog && dialog.open) dialog.close();
    }
  }

  function init() {
    refreshSettings();
    ensureDialog();
    if (typeof window.BroadcastChannel === "function") {
      try {
        coordinationChannel = new window.BroadcastChannel("wfspeed-arbitration-reminder-coordination-v1");
        coordinationChannel.addEventListener("message", handleCoordinationMessage);
      } catch (_) { coordinationChannel = null; }
    }
    document.addEventListener("pointerdown", unlockAudio, { passive: true });
    document.addEventListener("keydown", unlockAudio);
    window.addEventListener("storage", function (event) {
      if (event.key === COORDINATION_KEY && event.newValue) {
        try { handleCoordinationMessage({ data: JSON.parse(event.newValue) }); } catch (_) {}
      }
      if (event.key === SETTINGS_KEY) {
        refreshSettings();
        stopTelegraphLoop();
        syncTelegraphLoop();
        checkSubscriptions();
      }
      if (event.key === SUBSCRIPTIONS_KEY && (!navigator.locks || isLeader)) {
        if (activeSubscription && !getSubscriptions().some(function (item) { return item.id === activeSubscription.id && item.reminderEnabled !== false; })) closeReminder(false);
        checkSubscriptions();
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        requestVisiblePageLeadership();
        if (!navigator.locks || isLeader) checkSubscriptions();
      }
    });
    window.addEventListener("focus", requestVisiblePageLeadership);
    if (navigator.locks && typeof navigator.locks.request === "function") {
      requestVisiblePageLeadership();
      lockRetryTimer = window.setInterval(tryBecomeLeader, 3000);
      window.addEventListener("pagehide", function () {
        window.clearInterval(lockRetryTimer);
        stopPreview();
        stopPolling();
        if (coordinationChannel) coordinationChannel.close();
      }, { once: true });
    } else {
      checkSubscriptions();
      pollTimer = window.setInterval(checkSubscriptions, 15000);
      window.addEventListener("pagehide", function () {
        stopPreview();
        stopPolling();
      }, { once: true });
    }
  }

  window.WFSPEEDReminderAudio = { togglePreview: togglePreview, stopPreview: stopPreview };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();

