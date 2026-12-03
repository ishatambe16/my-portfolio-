(() => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --------------------------------------------------------------------------
     1. Entrance Hero Reveal Trigger
     -------------------------------------------------------------------------- */
  function releaseEntrance() {
    document.body.classList.add("is-ready");
  }

  if (prefersReducedMotion || document.readyState !== "loading") {
    requestAnimationFrame(releaseEntrance);
  } else {
    window.addEventListener("DOMContentLoaded", () => {
      requestAnimationFrame(releaseEntrance);
    }, { once: true });
  }

  /* --------------------------------------------------------------------------
     2. 30-Frame Hero Background Sequence
     - Preserves all 30 frames (frames/ezgif-frame-001.jpg .. 030.jpg)
     - Prioritizes first & last frame, preloads remaining frames in batches
     - Smooth ping-pong loop (~6.2s) with sub-frame crossfade
     - Automatically pauses when hero is offscreen or tab is hidden
     -------------------------------------------------------------------------- */
  const heroSection = document.getElementById("home");
  const heroCanvas = document.getElementById("hero-bg-canvas");

  if (heroCanvas) {
    const ctx = heroCanvas.getContext("2d", { alpha: false });
    const FRAME_COUNT = 30;
    const LOOP_CYCLE_MS = 6200;
    const frames = new Array(FRAME_COUNT);

    let canvasW = 0;
    let canvasH = 0;
    let rafId = null;
    let isHeroVisible = true;
    let startTime = performance.now();
    let pausedAt = null;

    const framePath = (index) =>
      `frames/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;

    const isFrameReady = (img) =>
      Boolean(img && img.complete && img.naturalWidth > 0);

    function resizeBgCanvas() {
      const rect = heroCanvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));

      if (nextW !== canvasW || nextH !== canvasH) {
        canvasW = nextW;
        canvasH = nextH;
        heroCanvas.width = canvasW;
        heroCanvas.height = canvasH;
        if (prefersReducedMotion) {
          renderFrame(LOOP_CYCLE_MS * 0.5);
        }
      }
    }

    function findNearestLoadedFrame(targetIdx) {
      if (isFrameReady(frames[targetIdx])) return frames[targetIdx];
      for (let offset = 1; offset < FRAME_COUNT; offset += 1) {
        const back = targetIdx - offset;
        if (back >= 0 && isFrameReady(frames[back])) return frames[back];
        const forward = targetIdx + offset;
        if (forward < FRAME_COUNT && isFrameReady(frames[forward])) return frames[forward];
      }
      return null;
    }

    function drawCover(img, alpha) {
      if (!isFrameReady(img) || canvasW === 0 || canvasH === 0) return;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(canvasW / iw, canvasH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (canvasW - dw) * 0.5;
      const dy = (canvasH - dh) * 0.18;

      ctx.globalAlpha = alpha;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    function renderFrame(elapsedMs) {
      if (canvasW === 0 || canvasH === 0) return;

      const phase = (elapsedMs / LOOP_CYCLE_MS) * Math.PI * 2;
      const normalized = 0.5 - 0.5 * Math.cos(phase);
      const exactFrame = normalized * (FRAME_COUNT - 1);

      const idxA = Math.floor(exactFrame);
      const idxB = Math.min(FRAME_COUNT - 1, idxA + 1);
      const blend = exactFrame - idxA;

      const imgA = findNearestLoadedFrame(idxA);
      const imgB = frames[idxB];

      ctx.save();
      ctx.fillStyle = "#3D1926";
      ctx.fillRect(0, 0, canvasW, canvasH);

      if (imgA) {
        drawCover(imgA, 1);
        if (idxB !== idxA && blend > 0.005 && isFrameReady(imgB)) {
          drawCover(imgB, blend);
        }
      }
      ctx.restore();
    }

    function tick(now) {
      if (prefersReducedMotion || !isHeroVisible || document.hidden) {
        rafId = null;
        return;
      }
      const elapsed = (now - startTime) % LOOP_CYCLE_MS;
      renderFrame(elapsed);
      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (prefersReducedMotion || rafId !== null || !isHeroVisible || document.hidden) return;
      if (pausedAt !== null) {
        startTime += performance.now() - pausedAt;
        pausedAt = null;
      }
      rafId = requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
        pausedAt = performance.now();
      }
    }

    function loadFrame(index, priority = "auto") {
      return new Promise((resolve) => {
        if (frames[index]) {
          resolve();
          return;
        }
        const img = new Image();
        img.decoding = "async";
        if ("fetchPriority" in img && priority !== "auto") {
          img.fetchPriority = priority;
        }
        frames[index] = img;

        const finish = () => {
          if (prefersReducedMotion && index === FRAME_COUNT - 1) {
            renderFrame(LOOP_CYCLE_MS * 0.5);
          } else if (index === 0) {
            renderFrame(0);
          }
          resolve();
        };

        img.addEventListener("load", finish, { once: true });
        img.addEventListener("error", resolve, { once: true });
        img.src = framePath(index);

        if (img.complete) {
          finish();
        }
      });
    }

    async function preloadSequence() {
      // Load key anchor frames first for immediate visual readiness
      await Promise.all([
        loadFrame(0, "high"),
        loadFrame(FRAME_COUNT - 1, prefersReducedMotion ? "high" : "auto"),
      ]);

      if (prefersReducedMotion) {
        renderFrame(LOOP_CYCLE_MS * 0.5);
        return;
      }

      // Load remaining frames in small batches to keep bandwidth smooth
      const batchSize = 4;
      for (let i = 1; i < FRAME_COUNT - 1; i += batchSize) {
        const batch = [];
        for (let j = i; j < Math.min(i + batchSize, FRAME_COUNT - 1); j += 1) {
          batch.push(loadFrame(j));
        }
        await Promise.all(batch);
      }
    }

    resizeBgCanvas();
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(resizeBgCanvas).observe(heroCanvas);
    } else {
      window.addEventListener("resize", resizeBgCanvas, { passive: true });
    }

    if ("IntersectionObserver" in window && heroSection) {
      const heroObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isHeroVisible = Boolean(entry && entry.isIntersecting);
          if (isHeroVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.02 }
      );
      heroObserver.observe(heroSection);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    preloadSequence();
    if (!prefersReducedMotion) {
      startLoop();
    }
  }

  /* --------------------------------------------------------------------------
     3. Scroll-Triggered Reveal Animations (progressive enhancement)
     -------------------------------------------------------------------------- */
  const revealNodes = document.querySelectorAll("[data-reveal]");

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
  } else {
    document.documentElement.classList.add("js-reveal");

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const delay = Number(entry.target.dataset.revealDelay || 0);
          if (delay > 0) {
            entry.target.style.transitionDelay = `${delay}ms`;
          }
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -24px 0px",
      }
    );

    revealNodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        node.classList.add("is-visible");
      } else {
        revealObserver.observe(node);
      }
    });
  }

  /* --------------------------------------------------------------------------
     4. Hairline Scroll Progress Bar & Active Navigation Highlighting
     -------------------------------------------------------------------------- */
  const progressFill = document.getElementById("scroll-progress-fill");
  const navLinks = document.querySelectorAll("[data-nav-link]");
  const sections = document.querySelectorAll("main section[id]");
  let progressTicking = false;

  function updateScrollProgress() {
    progressTicking = false;
    if (!progressFill) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
    progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!progressTicking) {
        progressTicking = true;
        requestAnimationFrame(updateScrollProgress);
      }
    },
    { passive: true }
  );
  updateScrollProgress();

  function setActiveNav(activeId) {
    navLinks.forEach((link) => {
      const isMatch = link.dataset.navLink === activeId;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  if ("IntersectionObserver" in window && sections.length && navLinks.length) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.id);
          }
        });
      },
      {
        rootMargin: "-35% 0px -55% 0px",
      }
    );

    sections.forEach((section) => navObserver.observe(section));
  }

  /* --------------------------------------------------------------------------
     5. Mobile Navigation Drawer
     -------------------------------------------------------------------------- */
  const menuToggle = document.getElementById("mobile-menu-toggle");
  const navDrawer = document.getElementById("mobile-nav-drawer");
  const iconMenu = document.getElementById("mobile-icon-menu");
  const iconClose = document.getElementById("mobile-icon-close");

  function setDrawerOpen(isOpen) {
    if (!menuToggle || !navDrawer) return;
    navDrawer.hidden = !isOpen;
    menuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    if (iconMenu) iconMenu.classList.toggle("is-hidden", isOpen);
    if (iconClose) iconClose.classList.toggle("is-hidden", !isOpen);
  }

  if (menuToggle && navDrawer) {
    menuToggle.addEventListener("click", () => {
      setDrawerOpen(navDrawer.hidden);
    });

    navDrawer.querySelectorAll(".mobile-nav-link").forEach((link) => {
      link.addEventListener("click", () => setDrawerOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !navDrawer.hidden) {
        setDrawerOpen(false);
        menuToggle.focus();
      }
    });

    document.addEventListener("click", (event) => {
      if (
        !navDrawer.hidden &&
        !navDrawer.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        setDrawerOpen(false);
      }
    });

    window.addEventListener(
      "resize",
      () => {
        if (window.innerWidth >= 768 && !navDrawer.hidden) {
          setDrawerOpen(false);
        }
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
     6. Contact Form Validation & Submission Feedback
     -------------------------------------------------------------------------- */
  const contactForm = document.getElementById("contact-form");
  const formConfirmation = document.getElementById("form-confirmation");
  const submitBtn = document.getElementById("contact-submit-btn");

  if (contactForm && formConfirmation) {
    const fields = Array.from(contactForm.querySelectorAll("input, textarea"));

    function setStatus(message, isError = false) {
      formConfirmation.textContent = message;
      formConfirmation.classList.toggle("is-error", isError);
      formConfirmation.classList.remove("is-hidden");
    }

    fields.forEach((field) => {
      field.addEventListener("input", () => {
        if (field.getAttribute("aria-invalid") === "true" && field.checkValidity()) {
          field.removeAttribute("aria-invalid");
        }
      });
    });

    contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      let firstInvalid = null;
      fields.forEach((field) => {
        const valueOk = field.value.trim().length > 0 && field.checkValidity();
        if (!valueOk) {
          field.setAttribute("aria-invalid", "true");
          if (!firstInvalid) firstInvalid = field;
        } else {
          field.removeAttribute("aria-invalid");
        }
      });

      if (firstInvalid) {
        setStatus("Please fill in your name, a valid email address, and a message.", true);
        firstInvalid.focus();
        return;
      }

      const actionUrl = (contactForm.getAttribute("action") || "").trim();

      if (!actionUrl) {
        setStatus(
          "Preview mode: this static contact form is not yet connected to a mail service.",
          false
        );
        contactForm.reset();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";
      }

      try {
        const response = await fetch(actionUrl, {
          method: contactForm.getAttribute("method") || "POST",
          body: new FormData(contactForm),
          headers: { Accept: "application/json" },
        });

        if (response.ok) {
          setStatus("Thank you for your message. I will respond shortly.", false);
          contactForm.reset();
        } else {
          setStatus("Unable to send message right now. Please try again later.", true);
        }
      } catch {
        setStatus("Network error while sending message. Please try again later.", true);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Send Message";
        }
      }
    });
  }
})();
