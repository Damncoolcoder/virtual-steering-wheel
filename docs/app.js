(() => {
  'use strict';

  // ==================== DOM ELEMENTS ====================
  const gameCanvas = document.getElementById('game-canvas');
  const gCtx = gameCanvas.getContext('2d');

  const webcamVideo = document.getElementById('webcam-video');
  const webcamCanvas = document.getElementById('webcam-canvas');
  const wCtx = webcamCanvas.getContext('2d');
  const webcamPlaceholder = document.getElementById('webcam-placeholder');

  const recordCanvas = document.getElementById('record-canvas');
  const rCtx = recordCanvas.getContext('2d');

  const btnCamera = document.getElementById('btn-camera');
  const camDot = document.getElementById('cam-dot');
  const camBtnLabel = document.getElementById('cam-btn-label');

  const btnRecord = document.getElementById('btn-record');
  const recBtnLabel = document.getElementById('rec-btn-label');
  const recTimerEl = document.getElementById('rec-timer');
  const stageRecPill = document.getElementById('stage-rec-pill');
  const stageRecTime = document.getElementById('stage-rec-time');

  const btnResetGame = document.getElementById('btn-reset-game');
  const gameOverlay = document.getElementById('game-overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayStartCam = document.getElementById('overlay-start-cam');
  const overlayPlayKeys = document.getElementById('overlay-play-keys');

  const modeBadge = document.getElementById('mode-badge');
  const hudSpeed = document.getElementById('hud-speed');
  const hudScore = document.getElementById('hud-score');
  const hudBest = document.getElementById('hud-best');
  const fpsPill = document.getElementById('fps-pill');

  const handLeftChip = document.getElementById('hand-left-chip');
  const handRightChip = document.getElementById('hand-right-chip');
  const handBothChip = document.getElementById('hand-both-chip');

  const dirBadge = document.getElementById('dir-badge');
  const wheelSvg = document.getElementById('wheel-svg');
  const wheelRim = document.getElementById('wheel-rim');
  const valAngle = document.getElementById('val-angle');
  const valThrottle = document.getElementById('val-throttle');
  const valStrength = document.getElementById('val-strength');
  const gaugeFill = document.getElementById('gauge-fill');

  const inpDeadzone = document.getElementById('inp-deadzone');
  const lblDeadzone = document.getElementById('lbl-deadzone');
  const inpSensitivity = document.getElementById('inp-sensitivity');
  const lblSensitivity = document.getElementById('lbl-sensitivity');
  const chkMirror = document.getElementById('chk-mirror');

  const videoModal = document.getElementById('video-modal');
  const modalClose = document.getElementById('modal-close');
  const recordedPreview = document.getElementById('recorded-preview');
  const btnDownloadVideo = document.getElementById('btn-download-video');
  const btnRerecord = document.getElementById('btn-rerecord');

  // 3-Mode Switcher & Web / Local Game Controls
  const modeTabs = document.querySelectorAll('.mode-tab');
  const panes = {
    inbuilt: document.getElementById('pane-inbuilt'),
    web: document.getElementById('pane-web'),
    local: document.getElementById('pane-local'),
  };

  const inpWebUrl = document.getElementById('inp-web-url');
  const btnLoadWeb = document.getElementById('btn-load-web');
  const btnPopoutWeb = document.getElementById('btn-popout-web');
  const webIframe = document.getElementById('web-game-iframe');
  const webEmptyState = document.getElementById('web-empty-state');
  const btnQuickSlowroads = document.getElementById('btn-quick-slowroads');
  const btnQuickHexgl = document.getElementById('btn-quick-hexgl');

  const inpLocalPath = document.getElementById('inp-local-path');
  const inpLocalFileFallback = document.getElementById('inp-local-file-fallback');
  const btnBrowseLocal = document.getElementById('btn-browse-local');
  const btnScanApps = document.getElementById('btn-scan-apps');
  const winAppsPicker = document.getElementById('win-apps-picker');
  const inpFilterApps = document.getElementById('inp-filter-apps');
  const selWinApps = document.getElementById('sel-win-apps');
  const btnLaunchLocal = document.getElementById('btn-launch-local');
  const btnEnableBridgeOnly = document.getElementById('btn-enable-bridge-only');
  const localStatusMsg = document.getElementById('local-status-msg');
  const localBridgeBadge = document.getElementById('local-bridge-badge');
  const bridgeStatusPill = document.getElementById('bridge-status-pill');
  const bridgeStatusText = document.getElementById('bridge-status-text');
  const chkBridgeSend = document.getElementById('chk-bridge-send');
  const activeKeymapPill = document.getElementById('active-keymap-pill');
  const keymapButtons = document.querySelectorAll('.keymap-btn');
  const btnCopyCmd = document.getElementById('btn-copy-cmd');
  const bridgeCmdText = document.getElementById('bridge-cmd-text');

  // ==================== CONFIG & SHARED STATE ====================
  const config = {
    deadZoneDeg: 12,
    softZoneDeg: 28,
    sensitivity: 1.0,
    mirror: true,
    openFingerThresh: 3,
    graceFrames: 8,
  };

  let activeMode = 'inbuilt'; // 'inbuilt' | 'web' | 'local'

  const bridgeState = {
    baseUrl:
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? ''
        : 'http://127.0.0.1:5000',
    online: false,
    sendEnabled: false,
    keymap: 'arrows', // 'arrows' | 'wasd'
    lastSentAt: 0,
    lastSig: '',
  };

  const steerState = {
    angle: 0,
    direction: 'STRAIGHT',
    strength: 0,
    throttle: 'NEUTRAL',
    bothHands: false,
    leftOpen: false,
    rightOpen: false,
    fps: 0,
    source: 'KEYBOARD',
  };

  const keys = { left: false, right: false, up: false, down: false };

  // ==================== 3-MODE SWITCHER ====================
  function setActiveMode(mode) {
    activeMode = mode;
    modeTabs.forEach((btn) => {
      const isMatch = btn.dataset.mode === mode;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
    Object.keys(panes).forEach((k) => {
      panes[k].classList.toggle('hidden', k !== mode);
    });
    if (mode !== 'inbuilt') {
      checkBridgeStatus();
    }
  }

  modeTabs.forEach((btn) => {
    btn.addEventListener('click', () => setActiveMode(btn.dataset.mode));
  });

  // ==================== WEB GAME MODE ====================
  function loadWebGame(url, preferredKeymap) {
    const cleanUrl = (url || '').trim();
    if (!cleanUrl) return;
    const normalized = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
    inpWebUrl.value = normalized;
    if (preferredKeymap) setKeymap(preferredKeymap);
    webEmptyState.classList.add('hidden');
    webIframe.src = normalized;
  }

  btnLoadWeb.addEventListener('click', () => loadWebGame(inpWebUrl.value));
  btnPopoutWeb.addEventListener('click', () => {
    const cleanUrl = (inpWebUrl.value || 'https://slowroads.io/').trim();
    const normalized = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
    window.open(normalized, '_blank', 'noopener,noreferrer');
  });

  btnQuickSlowroads.addEventListener('click', () => loadWebGame('https://slowroads.io/', 'wasd'));
  btnQuickHexgl.addEventListener('click', () => loadWebGame('https://hexgl.bkcore.com/play/', 'arrows'));

  document.querySelectorAll('#pane-web .chip-btn').forEach((chip) => {
    chip.addEventListener('click', () => {
      const url = chip.dataset.url;
      const km = chip.dataset.keymap;
      if (km) setKeymap(km);
      inpWebUrl.value = url;
      if (chip.textContent.includes('↗')) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        loadWebGame(url, km);
      }
    });
  });

  // ==================== LOCAL PC GAME & OS KEY BRIDGE ====================
  function setKeymap(km) {
    bridgeState.keymap = km === 'wasd' ? 'wasd' : 'arrows';
    activeKeymapPill.textContent = bridgeState.keymap.toUpperCase();
    keymapButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.keymap === bridgeState.keymap);
    });
  }

  keymapButtons.forEach((btn) => {
    btn.addEventListener('click', () => setKeymap(btn.dataset.keymap));
  });

  function setLocalStatus(msg, isWarn = false) {
    localStatusMsg.textContent = msg;
    localStatusMsg.classList.toggle('warn', isWarn);
  }

  function updateBridgeBadges() {
    if (bridgeState.online) {
      bridgeStatusPill.classList.remove('offline');
      bridgeStatusPill.classList.add('online');
      bridgeStatusText.textContent = bridgeState.sendEnabled
        ? `PC Key Bridge: SENDING (${bridgeState.keymap.toUpperCase()})`
        : 'PC Key Bridge: Ready';
      localBridgeBadge.textContent = 'Bridge Connected ✓';
    } else {
      bridgeStatusPill.classList.remove('online');
      bridgeStatusPill.classList.add('offline');
      bridgeStatusText.textContent = 'PC Key Bridge: Off';
      localBridgeBadge.textContent = 'Run python app.py locally';
    }
  }

  async function checkBridgeStatus() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1400);
      const res = await fetch(`${bridgeState.baseUrl}/api/bridge/status`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        bridgeState.online = Boolean(data.online);
      } else {
        bridgeState.online = false;
      }
    } catch (_) {
      bridgeState.online = false;
    }
    updateBridgeBadges();
  }

  function syncBridgeOutput(force = false) {
    if (!bridgeState.online || !bridgeState.sendEnabled) return;
    // Only forward webcam hand gestures to OS keys so keyboard typing never echoes back into itself
    const dir = cameraActive && steerState.bothHands ? steerState.direction : 'STRAIGHT';
    const thr = cameraActive && steerState.bothHands ? steerState.throttle : 'NEUTRAL';
    const sig = `${dir}|${thr}|${bridgeState.keymap}`;
    const now = performance.now();
    if (!force && sig === bridgeState.lastSig && now - bridgeState.lastSentAt < 450) return;

    bridgeState.lastSig = sig;
    bridgeState.lastSentAt = now;

    fetch(`${bridgeState.baseUrl}/api/bridge/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        direction: dir,
        throttle: thr,
        keymap: bridgeState.keymap,
        enabled: true,
      }),
    }).catch(() => {
      bridgeState.online = false;
      updateBridgeBadges();
    });
  }

  function releaseBridgeKeys() {
    if (!bridgeState.online) return;
    fetch(`${bridgeState.baseUrl}/api/bridge/release`, { method: 'POST' }).catch(() => {});
  }

  chkBridgeSend.addEventListener('change', () => {
    bridgeState.sendEnabled = chkBridgeSend.checked;
    if (!bridgeState.sendEnabled) {
      releaseBridgeKeys();
    } else if (!bridgeState.online) {
      setLocalStatus('Local Key Bridge is offline — start "python app.py" on your PC so steering controls Asphalt / PC games.', true);
    } else {
      setLocalStatus('OS Keyboard streaming ACTIVE! Focus your game window and show both hands.', false);
      if (!cameraActive) startCamera();
    }
    updateBridgeBadges();
  });

  btnBrowseLocal.addEventListener('click', async () => {
    await checkBridgeStatus();
    if (bridgeState.online) {
      try {
        setLocalStatus('Opening Windows file picker…');
        const res = await fetch(`${bridgeState.baseUrl}/api/bridge/browse`, { method: 'POST' });
        const data = await res.json();
        if (data.ok && data.path) {
          inpLocalPath.value = data.path;
          setLocalStatus(`Selected: ${data.name} — click "Launch Game & Activate Steering" to play!`);
        } else if (data.cancelled) {
          setLocalStatus('File selection cancelled.', true);
        } else {
          setLocalStatus(data.error || 'Could not open native picker.', true);
        }
        return;
      } catch (err) {
        console.warn('Native browse failed, using browser file picker fallback:', err);
      }
    }
    // Browser fallback file chooser (selects filename when running purely from GitHub Pages)
    inpLocalFileFallback.click();
  });

  let cachedWinApps = [];

  function renderWinAppsList(filterText = '') {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? cachedWinApps.filter((a) => a.name.toLowerCase().includes(q) || a.appId.toLowerCase().includes(q))
      : cachedWinApps;
    selWinApps.innerHTML = '';
    for (const app of filtered) {
      const opt = document.createElement('option');
      opt.value = app.target;
      opt.textContent = `${app.name}  —  ${app.appId}`;
      selWinApps.appendChild(opt);
    }
    if (filtered.length === 0) {
      const opt = document.createElement('option');
      opt.disabled = true;
      opt.textContent = 'No matching apps found — open Asphalt 8 manually & click "Activate Steering Only"';
      selWinApps.appendChild(opt);
    }
  }

  btnScanApps.addEventListener('click', async () => {
    await checkBridgeStatus();
    if (!bridgeState.online) {
      setLocalStatus('Start "python app.py" locally to scan installed Microsoft Store / Windows apps (or just open Asphalt 8 and run python steering_wheel.py).', true);
      return;
    }
    try {
      setLocalStatus('Scanning installed Windows Store & Start Menu apps…');
      const res = await fetch(`${bridgeState.baseUrl}/api/bridge/apps`);
      const data = await res.json();
      if (data.ok && Array.isArray(data.apps)) {
        cachedWinApps = data.apps;
        winAppsPicker.classList.remove('hidden');
        renderWinAppsList(inpFilterApps.value);
        setLocalStatus(`Found ${cachedWinApps.length} installed Windows apps! Filter for "Asphalt 8" and click an app to select it.`);
      } else {
        setLocalStatus(data.error || 'Could not scan Windows apps.', true);
      }
    } catch (err) {
      setLocalStatus('Failed to scan Windows apps: ' + err.message, true);
    }
  });

  inpFilterApps.addEventListener('input', () => renderWinAppsList(inpFilterApps.value));
  selWinApps.addEventListener('change', () => {
    if (!selWinApps.value) return;
    inpLocalPath.value = selWinApps.value;
    const label = selWinApps.options[selWinApps.selectedIndex].textContent.split('  —  ')[0];
    setLocalStatus(`Selected Windows App: ${label} — click "Launch Game & Activate Steering"!`);
  });

  inpLocalFileFallback.addEventListener('change', () => {
    const file = inpLocalFileFallback.files && inpLocalFileFallback.files[0];
    if (!file) return;
    inpLocalPath.value = file.name;
    setLocalStatus(
      `Picked "${file.name}". For security, browsers hide full file paths — run "python app.py" locally to browse full paths and launch ${file.name} directly.`,
      true
    );
  });

  document.querySelectorAll('.local-preset').forEach((chip) => {
    chip.addEventListener('click', () => {
      inpLocalPath.value = chip.dataset.target;
      if (chip.dataset.keymap) setKeymap(chip.dataset.keymap);
      setLocalStatus(`Preset selected: ${chip.dataset.name} (${bridgeState.keymap.toUpperCase()})`);
    });
  });

  btnLaunchLocal.addEventListener('click', async () => {
    const target = inpLocalPath.value.trim();
    if (!target) {
      setLocalStatus('Please browse for a local game (.exe / .lnk) or choose a preset like Asphalt first.', true);
      return;
    }
    await checkBridgeStatus();
    if (!bridgeState.online) {
      if (/^(steam|ms-windows-store|xbox|asphalt9):\/\//i.test(target)) {
        window.location.href = target;
        setLocalStatus('Triggered game store URI! Start "python app.py" locally so hand steering sends OS keys to the game.', true);
      } else {
        setLocalStatus('Cannot launch local .exe from GitHub Pages directly — run "python app.py" locally, open http://localhost:5000, and click Launch.', true);
      }
      return;
    }

    try {
      const res = await fetch(`${bridgeState.baseUrl}/api/bridge/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      if (data.ok) {
        chkBridgeSend.checked = true;
        bridgeState.sendEnabled = true;
        updateBridgeBadges();
        if (!cameraActive) startCamera();
        setLocalStatus(`Launched ${target}! Steering bridge is ACTIVE (${bridgeState.keymap.toUpperCase()}).`);
      } else {
        setLocalStatus(data.error || 'Failed to launch target.', true);
      }
    } catch (err) {
      setLocalStatus('Error contacting Local Key Bridge: ' + err.message, true);
    }
  });

  btnEnableBridgeOnly.addEventListener('click', async () => {
    await checkBridgeStatus();
    chkBridgeSend.checked = true;
    bridgeState.sendEnabled = true;
    updateBridgeBadges();
    if (!cameraActive) startCamera();
    if (bridgeState.online) {
      setLocalStatus(`Steering Bridge ACTIVE (${bridgeState.keymap.toUpperCase()})! Switch to Asphalt or any game window and steer with both hands.`);
    } else {
      setLocalStatus('Start "python app.py" on your PC (or run "python steering_wheel.py") so gestures press real Windows keys.', true);
    }
  });

  btnCopyCmd.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(bridgeCmdText.textContent.trim());
      btnCopyCmd.textContent = 'Copied!';
      setTimeout(() => (btnCopyCmd.textContent = 'Copy'), 1500);
    } catch (_) {}
  });

  window.addEventListener('beforeunload', releaseBridgeKeys);
  checkBridgeStatus();
  setInterval(checkBridgeStatus, 4500);

  // ==================== WEBCAM & MEDIAPIPE HANDS ====================
  let cameraActive = false;
  let mediaStream = null;
  let handsDetector = null;
  let processingFrame = false;
  let lostFrames = 0;
  let lastCamTs = performance.now();
  let smoothedAngle = 0;

  function isOpenHand(landmarks) {
    const tips = [8, 12, 16, 20];
    const pips = [6, 10, 14, 18];
    let extended = 0;
    for (let i = 0; i < tips.length; i++) {
      if (landmarks[tips[i]].y < landmarks[pips[i]].y) extended++;
    }
    return extended >= config.openFingerThresh;
  }

  function initMediaPipe() {
    if (handsDetector) return handsDetector;
    if (typeof Hands === 'undefined') {
      throw new Error('MediaPipe Hands script failed to load. Check your internet connection.');
    }
    handsDetector = new Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`,
    });
    handsDetector.setOptions({
      maxNumHands: 2,
      modelComplexity: 0,
      minDetectionConfidence: 0.65,
      minTrackingConfidence: 0.5,
    });
    handsDetector.onResults(onHandsResults);
    return handsDetector;
  }

  function onHandsResults(results) {
    const now = performance.now();
    const dt = Math.max((now - lastCamTs) / 1000, 0.001);
    lastCamTs = now;
    steerState.fps = steerState.fps * 0.8 + (1 / dt) * 0.2;

    const w = webcamCanvas.width;
    const h = webcamCanvas.height;

    wCtx.save();
    wCtx.clearRect(0, 0, w, h);

    if (config.mirror) {
      wCtx.translate(w, 0);
      wCtx.scale(-1, 1);
    }
    wCtx.drawImage(results.image, 0, 0, w, h);
    wCtx.restore();

    const detected = [];
    const lms = results.multiHandLandmarks || [];

    for (let i = 0; i < lms.length; i++) {
      const lm = lms[i];
      const dispLm = lm.map((p) => ({
        x: config.mirror ? 1 - p.x : p.x,
        y: p.y,
        z: p.z,
      }));

      if (typeof drawConnectors !== 'undefined' && typeof HAND_CONNECTIONS !== 'undefined') {
        drawConnectors(wCtx, dispLm, HAND_CONNECTIONS, {
          color: 'rgba(148, 163, 184, 0.65)',
          lineWidth: 2,
        });
        drawLandmarks(wCtx, dispLm, {
          color: '#e2e8f0',
          fillColor: '#00d4ff',
          lineWidth: 1,
          radius: 2.5,
        });
      }

      const wrist = dispLm[0];
      detected.push({
        wxNorm: wrist.x,
        wyNorm: wrist.y,
        wxPx: wrist.x * w,
        wyPx: wrist.y * h,
        open: isOpenHand(lm),
      });
    }

    if (detected.length >= 2) {
      detected.sort((a, b) => a.wxNorm - b.wxNorm);
      const leftH = detected[0];
      const rightH = detected[1];

      lostFrames = 0;
      steerState.bothHands = true;
      steerState.leftOpen = leftH.open;
      steerState.rightOpen = rightH.open;
      steerState.source = 'WEBCAM';

      wCtx.save();
      wCtx.strokeStyle = 'rgba(0, 180, 255, 0.35)';
      wCtx.lineWidth = 10;
      wCtx.lineCap = 'round';
      wCtx.beginPath();
      wCtx.moveTo(leftH.wxPx, leftH.wyPx);
      wCtx.lineTo(rightH.wxPx, rightH.wyPx);
      wCtx.stroke();

      wCtx.strokeStyle = '#00d4ff';
      wCtx.lineWidth = 3;
      wCtx.beginPath();
      wCtx.moveTo(leftH.wxPx, leftH.wyPx);
      wCtx.lineTo(rightH.wxPx, rightH.wyPx);
      wCtx.stroke();

      drawCircle(wCtx, leftH.wxPx, leftH.wyPx, 9, '#fb923c', '#fff');
      drawCircle(wCtx, rightH.wxPx, rightH.wyPx, 9, '#34d399', '#fff');
      const mx = (leftH.wxPx + rightH.wxPx) / 2;
      const my = (leftH.wyPx + rightH.wyPx) / 2;
      drawCircle(wCtx, mx, my, 6, '#ffb020', '#0f172a');
      wCtx.restore();

      const dx = rightH.wxNorm - leftH.wxNorm;
      const dy = rightH.wyNorm - leftH.wyNorm;
      const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      smoothedAngle = smoothedAngle * 0.45 + rawDeg * 0.55;

      const angle = smoothedAngle;
      let direction = 'STRAIGHT';
      if (angle < -config.deadZoneDeg) direction = 'LEFT';
      else if (angle > config.deadZoneDeg) direction = 'RIGHT';

      let strength = 0;
      if (direction !== 'STRAIGHT') {
        const span = Math.max(config.softZoneDeg - config.deadZoneDeg, 6);
        strength = Math.min(1, ((Math.abs(angle) - config.deadZoneDeg) / span) * config.sensitivity);
      }

      let throttle = 'NEUTRAL';
      if (!leftH.open && !rightH.open) throttle = 'ACCEL';
      else if (leftH.open && rightH.open) throttle = 'BRAKE';

      steerState.angle = angle;
      steerState.direction = direction;
      steerState.strength = strength;
      steerState.throttle = throttle;
    } else {
      lostFrames++;
      if (lostFrames >= config.graceFrames) {
        steerState.bothHands = false;
        steerState.leftOpen = false;
        steerState.rightOpen = false;
        if (steerState.source === 'WEBCAM') {
          steerState.angle = 0;
          steerState.direction = 'STRAIGHT';
          steerState.strength = 0;
          steerState.throttle = 'NEUTRAL';
        }
      }
    }

    syncBridgeOutput();

    wCtx.save();
    wCtx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    wCtx.fillRect(0, h - 30, w, 30);
    wCtx.font = 'bold 12px ui-monospace, monospace';
    wCtx.fillStyle = steerState.bothHands ? '#34d399' : '#fb7185';
    wCtx.fillText(
      steerState.bothHands
        ? `STEER ${steerState.direction} (${steerState.angle.toFixed(1)}°)  |  ${steerState.throttle}`
        : 'SHOW BOTH HANDS TO STEER',
      10,
      h - 11
    );
    wCtx.restore();
  }

  function drawCircle(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  async function pumpCameraFrames() {
    if (!cameraActive) return;
    if (webcamVideo.readyState >= 2 && !processingFrame && handsDetector) {
      processingFrame = true;
      try {
        await handsDetector.send({ image: webcamVideo });
      } catch (err) {
        console.warn('MediaPipe frame error:', err);
      } finally {
        processingFrame = false;
      }
    }
    requestAnimationFrame(pumpCameraFrames);
  }

  async function startCamera() {
    if (cameraActive) {
      stopCamera();
      return;
    }
    try {
      camBtnLabel.textContent = 'Starting Camera...';
      initMediaPipe();
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      webcamVideo.srcObject = mediaStream;
      await webcamVideo.play();

      cameraActive = true;
      webcamPlaceholder.classList.add('hidden');
      btnCamera.classList.add('active');
      camDot.classList.add('live');
      camBtnLabel.textContent = 'Stop Webcam';
      modeBadge.textContent = 'WEBCAM CV ACTIVE';
      modeBadge.classList.add('webcam');

      if (activeMode === 'inbuilt' && !game.running) startGame();
      requestAnimationFrame(pumpCameraFrames);
    } catch (err) {
      console.error(err);
      camBtnLabel.textContent = 'Start Webcam';
      alert(
        'Could not start webcam: ' +
          (err && err.message ? err.message : 'Permission denied or no camera found.') +
          '\n\nYou can still drive the in-built game using Arrow Keys or WASD!'
      );
    }
  }

  function stopCamera() {
    cameraActive = false;
    releaseBridgeKeys();
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    webcamVideo.srcObject = null;
    webcamPlaceholder.classList.remove('hidden');
    btnCamera.classList.remove('active');
    camDot.classList.remove('live');
    camBtnLabel.textContent = 'Start Webcam';
    modeBadge.textContent = 'KEYBOARD READY';
    modeBadge.classList.remove('webcam');
    steerState.bothHands = false;
    steerState.fps = 0;
    steerState.source = 'KEYBOARD';
    wCtx.clearRect(0, 0, webcamCanvas.width, webcamCanvas.height);
  }

  // ==================== KEYBOARD FALLBACK ====================
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
    if (e.key === 'r' || e.key === 'R') toggleRecording();
    if (e.code === 'Space' && activeMode === 'inbuilt') {
      e.preventDefault();
      resetAndStartGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
  });

  function applyKeyboardFallbackIfNeeded() {
    if (cameraActive && steerState.bothHands) return;
    const anyKey = keys.left || keys.right || keys.up || keys.down;
    if (!anyKey && cameraActive) return;

    steerState.source = 'KEYBOARD';
    if (keys.left && !keys.right) {
      steerState.direction = 'LEFT';
      steerState.angle = -26;
      steerState.strength = 0.85;
    } else if (keys.right && !keys.left) {
      steerState.direction = 'RIGHT';
      steerState.angle = 26;
      steerState.strength = 0.85;
    } else {
      steerState.direction = 'STRAIGHT';
      steerState.angle = 0;
      steerState.strength = 0;
    }

    if (keys.up && !keys.down) steerState.throttle = 'ACCEL';
    else if (keys.down && !keys.up) steerState.throttle = 'BRAKE';
    else steerState.throttle = 'NEUTRAL';
  }

  // ==================== IN-BUILT ARCADE HIGHWAY RACER ====================
  const ROAD_LEFT = 210;
  const ROAD_RIGHT = 690;
  const ROAD_W = ROAD_RIGHT - ROAD_LEFT;
  const LANES = 4;
  const LANE_W = ROAD_W / LANES;

  const game = {
    running: false,
    crashed: false,
    carX: 450,
    carY: 450,
    carW: 46,
    carH: 86,
    carTilt: 0,
    speed: 0,
    roadOffset: 0,
    score: 0,
    best: Number(localStorage.getItem('vsw_best_score') || 0),
    traffic: [],
    spawnTimer: 0,
    particles: [],
    nearMissMsg: '',
    nearMissTimer: 0,
  };
  hudBest.textContent = String(game.best);

  function startGame() {
    game.running = true;
    game.crashed = false;
    gameOverlay.classList.add('hidden');
  }

  function resetAndStartGame() {
    game.carX = 450;
    game.carTilt = 0;
    game.speed = 65;
    game.score = 0;
    game.traffic = [];
    game.particles = [];
    game.spawnTimer = 0.8;
    game.nearMissMsg = '';
    game.nearMissTimer = 0;
    startGame();
  }

  function spawnTrafficCar() {
    const lane = Math.floor(Math.random() * LANES);
    const x = ROAD_LEFT + lane * LANE_W + LANE_W / 2;
    for (const c of game.traffic) {
      if (Math.abs(c.x - x) < 40 && c.y < 140) return;
    }
    const palette = ['#f43f5e', '#a855f7', '#fb923c', '#eab308', '#38bdf8'];
    game.traffic.push({
      x,
      y: -110,
      w: 44,
      h: 82,
      speed: 50 + Math.random() * 65,
      color: palette[Math.floor(Math.random() * palette.length)],
      passed: false,
    });
  }

  function updateGame(dt) {
    applyKeyboardFallbackIfNeeded();
    if (activeMode !== 'inbuilt' || !game.running) return;

    if (steerState.throttle === 'ACCEL') {
      game.speed = Math.min(240, game.speed + 115 * dt);
    } else if (steerState.throttle === 'BRAKE') {
      game.speed = Math.max(25, game.speed - 190 * dt);
    } else {
      const target = 80;
      game.speed += (target - game.speed) * Math.min(1, dt * 1.4);
    }

    let steerVec = 0;
    if (steerState.direction === 'LEFT') steerVec = -Math.max(0.25, steerState.strength);
    else if (steerState.direction === 'RIGHT') steerVec = Math.max(0.25, steerState.strength);

    const lateralSpeed = 340 * (0.45 + (game.speed / 240) * 0.65);
    game.carX += steerVec * lateralSpeed * dt;
    game.carX = Math.max(ROAD_LEFT + 34, Math.min(ROAD_RIGHT - 34, game.carX));
    game.carTilt += (steerVec * 0.22 - game.carTilt) * Math.min(1, dt * 12);

    const pxPerSec = game.speed * 4.4;
    game.roadOffset = (game.roadOffset + pxPerSec * dt) % 64;
    game.score += game.speed * dt * 0.4;

    if (steerState.throttle === 'ACCEL' && Math.random() < 0.65) {
      game.particles.push({
        x: game.carX + (Math.random() - 0.5) * 16,
        y: game.carY + game.carH / 2 + 4,
        vy: 140 + Math.random() * 100,
        life: 0.35,
        color: '#00d4ff',
      });
    }
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }

    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnTrafficCar();
      const difficulty = Math.max(0.45, 1.35 - game.score / 5000);
      game.spawnTimer = difficulty + Math.random() * 0.45;
    }

    for (let i = game.traffic.length - 1; i >= 0; i--) {
      const c = game.traffic[i];
      const relSpeed = Math.max(60, (game.speed - c.speed) * 3.8 + 160);
      c.y += relSpeed * dt;

      if (!c.passed && c.y > game.carY + 30) {
        c.passed = true;
        if (Math.abs(c.x - game.carX) < 88) {
          game.score += 75;
          game.nearMissMsg = 'NEAR MISS +75!';
          game.nearMissTimer = 1.0;
        }
      }

      const hitX = Math.abs(c.x - game.carX) < (c.w + game.carW) * 0.42;
      const hitY = Math.abs(c.y - game.carY) < (c.h + game.carH) * 0.43;
      if (hitX && hitY) {
        triggerCrash();
        return;
      }

      if (c.y > gameCanvas.height + 120) {
        game.traffic.splice(i, 1);
      }
    }

    if (game.nearMissTimer > 0) game.nearMissTimer -= dt;
  }

  function triggerCrash() {
    game.running = false;
    game.crashed = true;
    const finalScore = Math.floor(game.score);
    if (finalScore > game.best) {
      game.best = finalScore;
      localStorage.setItem('vsw_best_score', String(game.best));
      hudBest.textContent = String(game.best);
    }
    overlayTitle.textContent = `Race Over — Score ${finalScore}`;
    overlayDesc.innerHTML = `Best Score: <strong>${game.best}</strong> · Press <strong>Space</strong> or click below to race again.`;
    gameOverlay.classList.remove('hidden');
  }

  function drawCar(ctx, x, y, w, h, color, tilt, isPlayer, braking) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(ctx, -w / 2 + 5, -h / 2 + 6, w, h, 10);
    ctx.fill();

    ctx.fillStyle = color;
    roundRect(ctx, -w / 2, -h / 2, w, h, 10);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -w / 2 + 6, -h / 2 + 16, w - 12, h - 36, 6);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    roundRect(ctx, -w / 2 + 10, -h / 2 + 26, w - 20, h - 54, 4);
    ctx.fill();

    ctx.fillStyle = isPlayer ? '#e0f2fe' : '#fef08a';
    ctx.fillRect(-w / 2 + 6, -h / 2 + 2, 9, 4);
    ctx.fillRect(w / 2 - 15, -h / 2 + 2, 9, 4);

    if (isPlayer) {
      const grad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - 95);
      grad.addColorStop(0, 'rgba(0, 212, 255, 0.28)');
      grad.addColorStop(1, 'rgba(0, 212, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, -h / 2);
      ctx.lineTo(-w / 2 - 20, -h / 2 - 95);
      ctx.lineTo(w / 2 + 20, -h / 2 - 95);
      ctx.lineTo(w / 2 - 6, -h / 2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = braking ? '#ff1e42' : '#991b1b';
    ctx.fillRect(-w / 2 + 6, h / 2 - 5, 10, 4);
    ctx.fillRect(w / 2 - 16, h / 2 - 5, 10, 4);

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCockpitWheel(ctx, cx, cy, r, angleDeg, direction, strength, throttle) {
    ctx.save();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const rimColor =
      direction === 'LEFT' ? '#60a5fa' : direction === 'RIGHT' ? '#34d399' : '#00d4ff';
    if (direction !== 'STRAIGHT' && strength > 0.05) {
      ctx.beginPath();
      const span = 0.3 + strength * 1.1;
      if (direction === 'LEFT') {
        ctx.arc(cx, cy, r + 10, -Math.PI / 2 - span, -Math.PI / 2);
      } else {
        ctx.arc(cx, cy, r + 10, -Math.PI / 2, -Math.PI / 2 + span);
      }
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    const clampedRad = (Math.max(-65, Math.min(65, angleDeg)) * Math.PI) / 180;
    ctx.translate(cx, cy);
    ctx.rotate(clampedRad);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r + 7, -4);
    ctx.lineTo(-14, 2);
    ctx.moveTo(r - 7, -4);
    ctx.lineTo(14, 2);
    ctx.moveTo(0, 14);
    ctx.lineTo(0, r - 7);
    ctx.stroke();

    ctx.fillStyle = '#ffb020';
    ctx.fillRect(-4, -r - 7, 8, 14);

    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = throttle === 'ACCEL' ? '#10b981' : throttle === 'BRAKE' ? '#f43f5e' : '#ffb020';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();

    ctx.save();
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('STEERING WHEEL', cx, cy + r + 30);
    ctx.restore();
  }

  function renderGame() {
    const W = gameCanvas.width;
    const H = gameCanvas.height;

    const bgGrad = gCtx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#070b1a');
    bgGrad.addColorStop(1, '#0c152e');
    gCtx.fillStyle = bgGrad;
    gCtx.fillRect(0, 0, W, H);

    gCtx.strokeStyle = 'rgba(0, 212, 255, 0.08)';
    gCtx.lineWidth = 1;
    for (let y = (game.roadOffset % 64) - 64; y < H; y += 64) {
      gCtx.beginPath();
      gCtx.moveTo(0, y);
      gCtx.lineTo(ROAD_LEFT, y);
      gCtx.moveTo(ROAD_RIGHT, y);
      gCtx.lineTo(W, y);
      gCtx.stroke();
    }

    gCtx.fillStyle = '#111827';
    gCtx.fillRect(ROAD_LEFT, 0, ROAD_W, H);

    for (let y = -64 + (game.roadOffset % 64); y < H; y += 32) {
      const alt = Math.floor((y - game.roadOffset) / 32) % 2 === 0;
      gCtx.fillStyle = alt ? '#00d4ff' : '#1e293b';
      gCtx.fillRect(ROAD_LEFT - 10, y, 10, 32);
      gCtx.fillRect(ROAD_RIGHT, y, 10, 32);
    }

    gCtx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    gCtx.lineWidth = 3;
    gCtx.setLineDash([28, 36]);
    gCtx.lineDashOffset = -game.roadOffset;
    for (let i = 1; i < LANES; i++) {
      const lx = ROAD_LEFT + i * LANE_W;
      gCtx.beginPath();
      gCtx.moveTo(lx, 0);
      gCtx.lineTo(lx, H);
      gCtx.stroke();
    }
    gCtx.setLineDash([]);

    for (const p of game.particles) {
      gCtx.fillStyle = `rgba(0, 212, 255, ${Math.max(0, p.life * 2.2)})`;
      gCtx.beginPath();
      gCtx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      gCtx.fill();
    }

    for (const c of game.traffic) {
      drawCar(gCtx, c.x, c.y, c.w, c.h, c.color, 0, false, false);
    }

    drawCar(
      gCtx,
      game.carX,
      game.carY,
      game.carW,
      game.carH,
      '#00d4ff',
      game.carTilt,
      true,
      steerState.throttle === 'BRAKE'
    );

    drawCockpitWheel(gCtx, W - 102, H - 96, 62, steerState.angle, steerState.direction, steerState.strength, steerState.throttle);

    if (cameraActive) {
      gCtx.save();
      const pipW = 192;
      const pipH = 128;
      const pipX = W - pipW - 14;
      const pipY = 14;
      gCtx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      roundRect(gCtx, pipX - 3, pipY - 3, pipW + 6, pipH + 6, 10);
      gCtx.fill();
      gCtx.strokeStyle = steerState.bothHands ? '#10b981' : '#00d4ff';
      gCtx.lineWidth = 2;
      gCtx.stroke();
      gCtx.drawImage(webcamCanvas, pipX, pipY, pipW, pipH);
      gCtx.restore();
    }

    gCtx.save();
    gCtx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    roundRect(gCtx, 18, H - 104, 178, 86, 10);
    gCtx.fill();
    gCtx.strokeStyle = 'rgba(0, 212, 255, 0.4)';
    gCtx.lineWidth = 1.5;
    gCtx.stroke();

    gCtx.font = 'bold 11px ui-monospace, monospace';
    gCtx.fillStyle = '#94a3b8';
    gCtx.fillText('VIRTUAL STEERING', 30, H - 82);
    gCtx.font = 'bold 21px ui-monospace, monospace';
    gCtx.fillStyle =
      steerState.direction === 'LEFT'
        ? '#60a5fa'
        : steerState.direction === 'RIGHT'
        ? '#34d399'
        : '#f8fafc';
    gCtx.fillText(`${steerState.direction} ${steerState.angle >= 0 ? '+' : ''}${steerState.angle.toFixed(0)}°`, 30, H - 54);

    const accelOn = steerState.throttle === 'ACCEL';
    const brakeOn = steerState.throttle === 'BRAKE';
    gCtx.fillStyle = accelOn ? '#10b981' : 'rgba(148, 163, 184, 0.2)';
    roundRect(gCtx, 30, H - 40, 70, 14, 4);
    gCtx.fill();
    gCtx.fillStyle = brakeOn ? '#f43f5e' : 'rgba(148, 163, 184, 0.2)';
    roundRect(gCtx, 108, H - 40, 74, 14, 4);
    gCtx.fill();
    gCtx.font = 'bold 10px ui-monospace, monospace';
    gCtx.fillStyle = accelOn ? '#022c22' : '#94a3b8';
    gCtx.fillText('GAS [UP]', 41, H - 30);
    gCtx.fillStyle = brakeOn ? '#fff' : '#94a3b8';
    gCtx.fillText('BRAKE [DN]', 114, H - 30);
    gCtx.restore();

    if (game.nearMissTimer > 0) {
      gCtx.save();
      gCtx.font = 'bold 26px "Segoe UI", sans-serif';
      gCtx.textAlign = 'center';
      gCtx.fillStyle = '#ffb020';
      gCtx.fillText(game.nearMissMsg, W / 2, 86);
      gCtx.restore();
    }
  }

  // ==================== TELEMETRY DOM SYNC ====================
  function syncTelemetryUI() {
    hudSpeed.textContent = String(Math.round(game.speed));
    hudScore.textContent = String(Math.floor(game.score));
    fpsPill.textContent = `${Math.round(steerState.fps)} FPS`;

    valAngle.textContent = `${steerState.angle >= 0 ? '+' : ''}${steerState.angle.toFixed(1)}°`;
    valStrength.textContent = `${Math.round(steerState.strength * 100)}%`;

    valThrottle.textContent = steerState.throttle;
    valThrottle.className = 'value mono ' + steerState.throttle.toLowerCase();

    dirBadge.textContent = steerState.direction;
    dirBadge.className = 'dir-badge ' + steerState.direction.toLowerCase();

    const clampedDeg = Math.max(-55, Math.min(55, steerState.angle));
    wheelSvg.style.transform = `rotate(${clampedDeg}deg)`;
    wheelRim.setAttribute(
      'stroke',
      steerState.direction === 'LEFT'
        ? '#60a5fa'
        : steerState.direction === 'RIGHT'
        ? '#34d399'
        : '#00d4ff'
    );

    const pct = Math.min(50, steerState.strength * 50);
    if (steerState.direction === 'LEFT') {
      gaugeFill.style.left = `${50 - pct}%`;
      gaugeFill.style.width = `${pct}%`;
      gaugeFill.style.background = '#60a5fa';
    } else if (steerState.direction === 'RIGHT') {
      gaugeFill.style.left = '50%';
      gaugeFill.style.width = `${pct}%`;
      gaugeFill.style.background = '#34d399';
    } else {
      gaugeFill.style.left = '50%';
      gaugeFill.style.width = '0%';
    }

    if (cameraActive && steerState.bothHands) {
      handLeftChip.textContent = steerState.leftOpen ? 'L: OPEN' : 'L: FIST';
      handLeftChip.className = 'hand-chip ' + (steerState.leftOpen ? 'open' : 'fist');
      handRightChip.textContent = steerState.rightOpen ? 'R: OPEN' : 'R: FIST';
      handRightChip.className = 'hand-chip ' + (steerState.rightOpen ? 'open' : 'fist');
      handBothChip.textContent = 'BOTH HANDS LOCKED';
      handBothChip.className = 'hand-chip ready';
    } else {
      handLeftChip.textContent = 'L: —';
      handLeftChip.className = 'hand-chip';
      handRightChip.textContent = 'R: —';
      handRightChip.className = 'hand-chip';
      handBothChip.textContent = cameraActive ? 'SHOW BOTH HANDS' : 'WEBCAM OFF';
      handBothChip.className = 'hand-chip';
    }
  }

  // ==================== COMPOSITE DEMO VIDEO RECORDER ====================
  let isRecording = false;
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordStartTime = 0;
  let lastObjectUrl = null;

  function formatMMSS(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function renderCompositeFrame() {
    if (!isRecording) return;
    const W = recordCanvas.width;
    const H = recordCanvas.height;

    rCtx.fillStyle = '#060914';
    rCtx.fillRect(0, 0, W, H);

    rCtx.drawImage(gameCanvas, 16, 60, 864, 592);

    const rx = 896;
    const rw = 368;
    rCtx.fillStyle = '#0f172a';
    roundRect(rCtx, rx, 60, rw, 250, 12);
    rCtx.fill();
    if (cameraActive) {
      rCtx.drawImage(webcamCanvas, rx + 8, 68, rw - 16, 234);
    } else {
      rCtx.fillStyle = '#94a3b8';
      rCtx.font = 'bold 16px "Segoe UI", sans-serif';
      rCtx.textAlign = 'center';
      rCtx.fillText('Webcam Inactive (Keyboard Mode)', rx + rw / 2, 190);
      rCtx.textAlign = 'left';
    }

    rCtx.fillStyle = '#0f172a';
    roundRect(rCtx, rx, 326, rw, 326, 12);
    rCtx.fill();
    rCtx.strokeStyle = 'rgba(0, 212, 255, 0.35)';
    rCtx.lineWidth = 2;
    rCtx.stroke();

    rCtx.fillStyle = '#00d4ff';
    rCtx.font = 'bold 16px ui-monospace, monospace';
    rCtx.fillText('LIVE TELEMETRY', rx + 20, 362);

    rCtx.fillStyle = '#f1f5f9';
    rCtx.font = 'bold 28px ui-monospace, monospace';
    rCtx.fillText(`DIR: ${steerState.direction}`, rx + 20, 412);
    rCtx.fillText(`ANG: ${steerState.angle >= 0 ? '+' : ''}${steerState.angle.toFixed(1)}°`, rx + 20, 456);

    rCtx.fillStyle =
      steerState.throttle === 'ACCEL'
        ? '#34d399'
        : steerState.throttle === 'BRAKE'
        ? '#fb7185'
        : '#cbd5e1';
    rCtx.fillText(`THR: ${steerState.throttle}`, rx + 20, 500);

    rCtx.fillStyle = '#ffb020';
    rCtx.font = 'bold 22px ui-monospace, monospace';
    rCtx.fillText(`MODE: ${activeMode.toUpperCase()}`, rx + 20, 558);
    rCtx.fillText(`SCORE: ${Math.floor(game.score)}`, rx + 20, 596);
    rCtx.fillStyle = '#94a3b8';
    rCtx.font = '14px ui-monospace, monospace';
    rCtx.fillText(`CV FPS: ${Math.round(steerState.fps)}  |  github.com/Damncoolcoder`, rx + 20, 634);

    rCtx.fillStyle = '#f1f5f9';
    rCtx.font = 'bold 20px "Segoe UI", sans-serif';
    rCtx.fillText('Virtual Steering Wheel — MediaPipe Hands Live Demo', 18, 38);

    const elapsed = formatMMSS(Date.now() - recordStartTime);
    recTimerEl.textContent = elapsed;
    stageRecTime.textContent = elapsed;

    rCtx.fillStyle = '#f43f5e';
    rCtx.beginPath();
    rCtx.arc(W - 115, 31, 7, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.fillStyle = '#fff';
    rCtx.font = 'bold 16px ui-monospace, monospace';
    rCtx.fillText(`REC ${elapsed}`, W - 100, 37);
  }

  function toggleRecording() {
    if (isRecording) stopRecording();
    else startRecording();
  }

  function startRecording() {
    if (typeof MediaRecorder === 'undefined') {
      alert('Your browser does not support MediaRecorder video capture. Please use Chrome, Edge, or Firefox.');
      return;
    }

    if (activeMode === 'inbuilt' && !game.running) resetAndStartGame();

    recordedChunks = [];
    recordStartTime = Date.now();
    isRecording = true;

    const stream = recordCanvas.captureStream(30);
    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    mediaRecorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType, videoBitsPerSecond: 3_500_000 } : undefined
    );
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: mimeType || 'video/webm' });
      if (lastObjectUrl) URL.revokeObjectURL(lastObjectUrl);
      lastObjectUrl = URL.createObjectURL(blob);
      recordedPreview.src = lastObjectUrl;
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      btnDownloadVideo.href = lastObjectUrl;
      btnDownloadVideo.download = `virtual-steering-wheel-demo-${stamp}.webm`;
      videoModal.classList.remove('hidden');
    };

    mediaRecorder.start(200);

    btnRecord.classList.add('recording');
    recBtnLabel.textContent = 'Stop Recording';
    recTimerEl.classList.remove('hidden');
    stageRecPill.classList.remove('hidden');
  }

  function stopRecording() {
    isRecording = false;
    btnRecord.classList.remove('recording');
    recBtnLabel.textContent = 'Record Demo Video';
    recTimerEl.classList.add('hidden');
    stageRecPill.classList.add('hidden');
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
  }

  // ==================== EVENT LISTENERS ====================
  btnCamera.addEventListener('click', startCamera);
  btnRecord.addEventListener('click', toggleRecording);
  btnResetGame.addEventListener('click', resetAndStartGame);

  overlayStartCam.addEventListener('click', () => {
    resetAndStartGame();
    if (!cameraActive) startCamera();
  });

  overlayPlayKeys.addEventListener('click', () => {
    resetAndStartGame();
  });

  inpDeadzone.addEventListener('input', () => {
    config.deadZoneDeg = Number(inpDeadzone.value);
    lblDeadzone.textContent = `${config.deadZoneDeg}°`;
  });

  inpSensitivity.addEventListener('input', () => {
    config.sensitivity = Number(inpSensitivity.value) / 10;
    lblSensitivity.textContent = `${config.sensitivity.toFixed(1)}×`;
  });

  chkMirror.addEventListener('change', () => {
    config.mirror = chkMirror.checked;
  });

  modalClose.addEventListener('click', () => videoModal.classList.add('hidden'));
  btnRerecord.addEventListener('click', () => {
    videoModal.classList.add('hidden');
    startRecording();
  });

  // ==================== MAIN ANIMATION LOOP ====================
  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    updateGame(dt);
    renderGame();
    syncTelemetryUI();
    renderCompositeFrame();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
