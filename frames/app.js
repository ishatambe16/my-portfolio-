(() => {
  const FRAME_COUNT = 30;
  const FRAME_PREFIX = "ezgif-frame-";
  const FRAME_EXT = ".jpg";

  const canvas = document.getElementById("sequence-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const scrollStage = document.getElementById("scroll-stage");
  const progressFill = document.getElementById("progress-fill");
  const scrollCue = document.getElementById("scroll-cue");
  const frameCounter = document.getElementById("frame-counter");
  const fullscreenBtn = document.getElementById("fullscreen-btn");
  const backToTopBtn = document.getElementById("back-to-top");
  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const preloaderText = document.getElementById("preloader-text");

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Frame-rate-independent damping factor (higher = snappier, lower = floatier)
  const LERP_SPEED = prefersReducedMotion ? 30 : 10.5;

  const images = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let canvasWidth = 0;
  let canvasHeight = 0;

  let targetProgress = 0;
  let currentProgress = 0;
  let needsRender = true;
  let rafId = null;
  let lastTimestamp = 0;

  const padFrameNumber = (num) => String(num).padStart(3, "0");
  const frameSrc = (index) => `${FRAME_PREFIX}${padFrameNumber(index + 1)}${FRAME_EXT}`;
  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvasWidth = width;
    canvasHeight = height;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    needsRender = true;
    scheduleTick();
  }

  function computeScrollProgress() {
    const stageTop = scrollStage.offsetTop;
    const maxScroll = Math.max(scrollStage.offsetHeight - window.innerHeight, 1);
    const scrolled = window.scrollY - stageTop;
    return clamp(scrolled / maxScroll, 0, 1);
  }

  function drawCoverImage(img, alpha = 1) {
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const imgW = img.naturalWidth;
    const imgH = img.naturalHeight;
    const scale = Math.max(canvasWidth / imgW, canvasHeight / imgH);

    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const drawX = (canvasWidth - drawW) * 0.5;
    const drawY = (canvasHeight - drawH) * 0.38;

    ctx.globalAlpha = alpha;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  function renderFrame(progress) {
    if (canvasWidth === 0 || canvasHeight === 0) return;

    const frameFloat = progress * (FRAME_COUNT - 1);
    const lowerIdx = Math.floor(frameFloat);
    const upperIdx = Math.min(lowerIdx + 1, FRAME_COUNT - 1);
    const blend = frameFloat - lowerIdx;

    const lowerImg = images[lowerIdx];
    const upperImg = images[upperIdx];

    ctx.globalAlpha = 1;
    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    if (lowerImg && lowerImg.complete && lowerImg.naturalWidth > 0) {
      drawCoverImage(lowerImg, 1);
    }

    // Sub-frame crossfade makes 30 frames feel silky continuous even on slow scrolls
    if (upperIdx !== lowerIdx && blend > 0.001 && upperImg && upperImg.complete && upperImg.naturalWidth > 0) {
      drawCoverImage(upperImg, blend);
    }

    ctx.globalAlpha = 1;

    // Update minimal HUD
    const displayFrame = Math.round(frameFloat) + 1;
    frameCounter.textContent = `${String(displayFrame).padStart(2, "0")} / ${FRAME_COUNT}`;
    progressFill.style.transform = `scaleX(${progress.toFixed(4)})`;

    if (progress > 0.03) {
      scrollCue.classList.add("is-hidden");
    } else {
      scrollCue.classList.remove("is-hidden");
    }

    if (progress > 0.85) {
      backToTopBtn.classList.add("is-visible");
    } else {
      backToTopBtn.classList.remove("is-visible");
    }
  }

  function tick(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
    lastTimestamp = timestamp;

    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) > 0.00008) {
      const smoothing = 1 - Math.exp(-LERP_SPEED * dt);
      currentProgress += diff * smoothing;
      needsRender = true;
    } else if (currentProgress !== targetProgress) {
      currentProgress = targetProgress;
      needsRender = true;
    }

    if (needsRender) {
      renderFrame(currentProgress);
      needsRender = false;
    }

    if (Math.abs(targetProgress - currentProgress) > 0.00008) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      lastTimestamp = 0;
    }
  }

  function scheduleTick() {
    if (rafId === null) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function onScroll() {
    targetProgress = computeScrollProgress();
    scheduleTick();
  }

  function updatePreloader() {
    const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
    preloaderBar.style.width = `${pct}%`;
    preloaderText.textContent = `Loading ${pct}%`;

    if (loadedCount === FRAME_COUNT) {
      preloader.classList.add("is-hidden");
      needsRender = true;
      scheduleTick();
    }
  }

  function preloadFrames() {
    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = new Image();
      img.decoding = "async";
      images[i] = img;

      let settled = false;
      const handleReady = () => {
        if (settled) return;
        settled = true;
        loadedCount++;
        needsRender = true;
        scheduleTick();
        updatePreloader();
      };

      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(handleReady, handleReady);
        } else {
          handleReady();
        }
      };

      img.onerror = handleReady;
      img.src = frameSrc(i);

      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === "function") {
          img.decode().then(handleReady, handleReady);
        } else {
          handleReady();
        }
      }
    }
  }

  fullscreenBtn.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  backToTopBtn.addEventListener("click", () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", resizeCanvas, { passive: true });

  resizeCanvas();
  targetProgress = computeScrollProgress();
  currentProgress = targetProgress;
  preloadFrames();
})();
