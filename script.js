document.addEventListener("DOMContentLoaded", () => {
  const pageLoader = document.getElementById("page-loader");
  const loaderFill = document.getElementById("loader-progress-fill");
  const loaderArc = document.getElementById("loader-arc-progress");
  const loaderPercent = document.getElementById("loader-percent");
  const introOverlay = document.getElementById("intro-overlay");
  const introVideo = document.getElementById("intro-video");
  const sealTrigger = document.getElementById("seal-trigger");
  const sealHint = sealTrigger ? sealTrigger.querySelector(".seal-hint") : null;
  const bgMusic = document.getElementById("bg-music");
  const musicToggle = document.getElementById("music-toggle");
  const headerVideo = document.querySelector(".header-bg-video");
  const bodyVideo = document.querySelector(".body-bg-video");
  const bgVideos = [headerVideo, bodyVideo].filter(Boolean);

  // Smooth theme-matched preloader across fonts, images, and intro/header/body videos
  if (pageLoader) {
    const startTime = performance.now();
    const MIN_DISPLAY_MS = 650;
    const MAX_WAIT_MS = 8000;
    const ARC_CIRCUMFERENCE = 389.56;

    const preloadImageUrls = [
      "intro-poster.jpg?v=1",
      "header-poster.jpg?v=1",
      "body-poster.jpg?v=1",
      "groombridespelllogo.png",
      "Bismillah.png",
      "flower.png",
      "sairadha_hall.jpg",
      "venue_map_bg.jpg",
      "programtimeline.png?v=2",
      "flower-decor.png",
      "Decoration_elements_.png",
    ];

    const tasks = [];

    // 1. Webfonts readiness
    if (document.fonts && document.fonts.ready) {
      tasks.push(document.fonts.ready.catch(() => {}));
    }

    // 2. Window load event (initial stylesheet & eager assets)
    if (document.readyState !== "complete") {
      tasks.push(
        new Promise((resolve) => {
          window.addEventListener("load", resolve, { once: true });
        })
      );
    }

    // 3. Video preloading helper: waits cleanly for playable buffer, with mobile throttle guard
    const waitForVideo = (video, minReadyState) => {
      if (!video) return Promise.resolve();
      if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
        return Promise.resolve();
      }
      if (video.readyState >= minReadyState) return Promise.resolve();

      if (video.networkState === HTMLMediaElement.NETWORK_EMPTY) {
        try {
          video.load();
        } catch (_) {}
      }

      return new Promise((resolve) => {
        let settled = false;
        let graceTimer = null;

        const done = () => {
          if (settled) return;
          settled = true;
          if (graceTimer) {
            window.clearTimeout(graceTimer);
            graceTimer = null;
          }
          video.removeEventListener("canplay", onCanPlay);
          video.removeEventListener("canplaythrough", done);
          video.removeEventListener("loadeddata", onLoadedData);
          video.removeEventListener("error", done);
          video.removeEventListener("stalled", onStallOrSuspend);
          video.removeEventListener("suspend", onStallOrSuspend);
          resolve();
        };

        const onCanPlay = () => {
          if (video.readyState >= minReadyState || minReadyState <= 3) {
            done();
          }
        };

        const onLoadedData = () => {
          if (minReadyState <= 2) {
            done();
            return;
          }
          // On iOS/mobile browsers that pause after frame 1 until interaction, don't hang
          if (!graceTimer) {
            graceTimer = window.setTimeout(done, 1400);
          }
        };

        const onStallOrSuspend = () => {
          // Mobile iOS Safari fires suspend at readyState 0/1 until user gesture; don't stall loader
          if (!graceTimer) {
            graceTimer = window.setTimeout(done, video.readyState >= 2 ? 600 : 1100);
          }
        };

        video.addEventListener("canplaythrough", done, { once: true });
        video.addEventListener("canplay", onCanPlay);
        video.addEventListener("loadeddata", onLoadedData);
        video.addEventListener("error", done, { once: true });
        video.addEventListener("stalled", onStallOrSuspend);
        video.addEventListener("suspend", onStallOrSuspend);
      });
    };

    tasks.push(waitForVideo(introVideo, 3));
    tasks.push(waitForVideo(headerVideo, 3));
    tasks.push(waitForVideo(bodyVideo, 2));

    // 4. Warm and decode card & timeline images into cache even if marked loading="lazy"
    preloadImageUrls.forEach((src) => {
      tasks.push(
        new Promise((resolve) => {
          const img = new Image();
          const finish = () => resolve();
          const onReady = () => {
            if (typeof img.decode === "function") {
              img.decode().then(finish, finish);
            } else {
              finish();
            }
          };
          img.onload = onReady;
          img.onerror = finish;
          img.src = src;
          if (img.complete) onReady();
        })
      );
    });

    const totalTasks = Math.max(1, tasks.length);
    let completedTasks = 0;
    let targetRatio = 0.12;
    let currentRatio = 0;
    let isFinished = false;
    let maxCapTimer = null;

    const renderProgress = (ratio) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      if (loaderFill) {
        loaderFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
      }
      if (loaderArc) {
        loaderArc.style.strokeDashoffset = (ARC_CIRCUMFERENCE * (1 - clamped)).toFixed(2);
      }
      if (loaderPercent) {
        loaderPercent.textContent = `${Math.round(clamped * 100)}%`;
      }
    };

    const dismissLoader = () => {
      if (isFinished) return;
      isFinished = true;
      if (maxCapTimer) {
        window.clearTimeout(maxCapTimer);
        maxCapTimer = null;
      }
      targetRatio = 1;
      currentRatio = 1;
      renderProgress(1);

      if (introVideo && introVideo.paused && introVideo.readyState >= 2) {
        try {
          introVideo.currentTime = 0;
        } catch (_) {}
      }

      window.setTimeout(() => {
        document.body.classList.remove("is-loading");
        pageLoader.classList.add("is-loaded");
        const hideLoader = () => {
          pageLoader.hidden = true;
        };
        pageLoader.addEventListener(
          "transitionend",
          (event) => {
            if (event.propertyName === "opacity") {
              hideLoader();
            }
          },
          { once: true }
        );
        window.setTimeout(hideLoader, 950);
      }, 180);
    };

    tasks.forEach((promise) => {
      promise.then(() => {
        completedTasks += 1;
        targetRatio = Math.max(targetRatio, 0.12 + (completedTasks / totalTasks) * 0.88);
      });
    });

    const stepProgress = (now) => {
      if (isFinished) return;
      const elapsed = now - startTime;
      const allDone = completedTasks >= totalTasks;
      const minElapsedMet = elapsed >= MIN_DISPLAY_MS;

      // Smoothly glide bar toward target (never hits 100% until assets + min duration are ready)
      const visualGoal = allDone && minElapsedMet ? 1 : Math.min(0.94, targetRatio);
      currentRatio += (visualGoal - currentRatio) * 0.16;
      if (visualGoal === 1 && currentRatio > 0.985) {
        currentRatio = 1;
      }
      renderProgress(currentRatio);

      if (allDone && minElapsedMet && currentRatio >= 0.99) {
        dismissLoader();
        return;
      }
      window.requestAnimationFrame(stepProgress);
    };

    window.requestAnimationFrame(stepProgress);
    maxCapTimer = window.setTimeout(dismissLoader, MAX_WAIT_MS);
  } else {
    document.body.classList.remove("is-loading");
  }
  const invitationFrame = document.getElementById("invitation-frame");
  const frameSvg = document.getElementById("invitation-frame-svg");
  const frameFillPath = document.getElementById("frame-fill-path");
  const frameHighlightPath = document.getElementById("frame-highlight-path");
  const frameOuterPath = document.getElementById("frame-outer-path");
  const frameInnerPath = document.getElementById("frame-inner-path");

  const updateFrameSvg = () => {
    if (!invitationFrame || !frameSvg) return;
    const width = invitationFrame.clientWidth;
    const height = invitationFrame.clientHeight;
    if (!width || !height) return;

    const svgHeight = Math.max(460, Math.round((height * 600) / width));
    const wallEnd = svgHeight - 51;
    const outerCornerY = svgHeight - 31;
    const outerBottom = svgHeight - 17;
    const hlCornerY = svgHeight - 29;
    const hlBottom = svgHeight - 14;
    const innerWallEnd = svgHeight - 53;
    const innerCornerY = svgHeight - 37;
    const innerBottom = svgHeight - 27;

    const mainD =
      `M 300,14 C 318,36 346,55 382,62 C 409,56 434,66 450,98 ` +
      `C 478,94 500,110 509,144 C 534,145 548,167 552,200 ` +
      `C 571,202 582,224 578,258 L 578,${wallEnd} ` +
      `C 578,${outerCornerY} 562,${outerBottom} 542,${outerBottom} ` +
      `L 58,${outerBottom} C 38,${outerBottom} 22,${outerCornerY} 22,${wallEnd} ` +
      `L 22,258 C 18,224 29,202 48,200 C 52,167 66,145 91,144 ` +
      `C 100,110 122,94 150,98 C 166,66 191,56 218,62 ` +
      `C 254,55 282,36 300,14 Z`;

    const hlD =
      `M 300,10 C 319,33 347,52 382,59 C 409,53 435,63 451,95 ` +
      `C 478,91 501,106 510,141 C 534,142 549,163 553,197 ` +
      `C 573,199 585,222 581,258 L 581,${wallEnd} ` +
      `C 581,${hlCornerY} 564,${hlBottom} 542,${hlBottom} ` +
      `L 58,${hlBottom} C 36,${hlBottom} 19,${hlCornerY} 19,${wallEnd} ` +
      `L 19,258 C 15,222 27,199 47,197 C 51,163 66,142 90,141 ` +
      `C 99,106 122,91 149,95 C 165,63 191,53 218,59 ` +
      `C 253,52 281,33 300,10 Z`;

    const innerD =
      `M 300,27 C 317,48 345,66 379,73 C 406,68 430,78 446,109 ` +
      `C 473,106 494,121 503,154 C 526,156 539,177 543,208 ` +
      `C 561,210 571,230 568,260 L 568,${innerWallEnd} ` +
      `C 568,${innerCornerY} 556,${innerBottom} 540,${innerBottom} ` +
      `L 60,${innerBottom} C 44,${innerBottom} 32,${innerCornerY} 32,${innerWallEnd} ` +
      `L 32,260 C 29,230 39,210 57,208 C 61,177 74,156 97,154 ` +
      `C 106,121 127,106 154,109 C 170,78 194,68 221,73 ` +
      `C 255,66 283,48 300,27 Z`;

    frameSvg.setAttribute("viewBox", `0 0 600 ${svgHeight}`);
    if (frameFillPath) frameFillPath.setAttribute("d", mainD);
    if (frameOuterPath) frameOuterPath.setAttribute("d", mainD);
    if (frameHighlightPath) frameHighlightPath.setAttribute("d", hlD);
    if (frameInnerPath) frameInnerPath.setAttribute("d", innerD);
  };

  if (invitationFrame && frameSvg) {
    updateFrameSvg();
    if ("ResizeObserver" in window) {
      new ResizeObserver(updateFrameSvg).observe(invitationFrame);
    } else {
      window.addEventListener("resize", updateFrameSvg);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateFrameSvg);
    }
  }

  const scratchCanvas = document.getElementById("scratch-heart-canvas");
  const nikahTime = document.getElementById("nikah-time");
  if (scratchCanvas) {
    const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
    const logicalW = 400;
    const logicalH = 370;
    let isDrawing = false;
    let isRevealed = false;
    let lastPoint = null;
    let moveCount = 0;
    let heartMaskAlphaPixels = 0;

    const traceHeartPath = (context) => {
      context.beginPath();
      context.moveTo(200, 92);
      context.bezierCurveTo(228, 46, 306, 42, 344, 90);
      context.bezierCurveTo(378, 134, 360, 204, 294, 262);
      context.bezierCurveTo(254, 296, 220, 316, 200, 330);
      context.bezierCurveTo(180, 316, 146, 296, 106, 262);
      context.bezierCurveTo(40, 204, 22, 134, 56, 90);
      context.bezierCurveTo(94, 42, 172, 46, 200, 92);
      context.closePath();
    };

    const drawSparkleStar = (context, x, y, r) => {
      context.save();
      context.translate(x, y);
      context.fillStyle = "rgba(255, 253, 240, 0.95)";
      context.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        context.lineTo(
          Math.cos(angle + Math.PI / 4) * (r * 0.24),
          Math.sin(angle + Math.PI / 4) * (r * 0.24)
        );
      }
      context.closePath();
      context.fill();
      context.restore();
    };

    const initScratchGlitter = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      scratchCanvas.width = logicalW * dpr;
      scratchCanvas.height = logicalH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, logicalW, logicalH);

      ctx.save();
      traceHeartPath(ctx);
      ctx.clip();

      // Rich antique-gold base gradient
      const baseGrad = ctx.createLinearGradient(45, 55, 355, 330);
      baseGrad.addColorStop(0, "#755214");
      baseGrad.addColorStop(0.28, "#b78728");
      baseGrad.addColorStop(0.55, "#d8af49");
      baseGrad.addColorStop(0.8, "#a6781f");
      baseGrad.addColorStop(1, "#6b4a10");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, logicalW, logicalH);

      // Dense multi-tone metallic gold glitter flakes
      const palette = [
        "#fffbe6",
        "#fae38c",
        "#e6b94c",
        "#c49229",
        "#8d6214",
        "#5d3e09",
        "#f6d46b",
        "#b48220",
      ];
      let seed = 4219;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      for (let i = 0; i < 14000; i++) {
        const gx = 20 + rand() * 360;
        const gy = 40 + rand() * 295;
        const size = 0.9 + rand() * 2.3;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(rand() * Math.PI);
        ctx.globalAlpha = 0.55 + rand() * 0.45;
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(-size / 2, -size / 2, size, size * (0.65 + rand() * 0.55));
        ctx.restore();
      }

      // Bright star-glints matching reference glitter
      for (let s = 0; s < 26; s++) {
        const sx = 55 + rand() * 290;
        const sy = 65 + rand() * 235;
        drawSparkleStar(ctx, sx, sy, 3.5 + rand() * 5);
      }

      // Soft inner shadow along upper-left rim so glitter sits inside porcelain dish
      ctx.globalAlpha = 1;
      const recessGrad = ctx.createRadialGradient(215, 200, 95, 200, 180, 185);
      recessGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
      recessGrad.addColorStop(1, "rgba(74, 51, 16, 0.34)");
      ctx.fillStyle = recessGrad;
      ctx.fillRect(0, 0, logicalW, logicalH);

      ctx.restore();

      // Count opaque pixels inside heart once for accurate scratch progress
      const data = ctx.getImageData(
        0,
        0,
        scratchCanvas.width,
        scratchCanvas.height
      ).data;
      let total = 0;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] > 20) total++;
      }
      heartMaskAlphaPixels = total;
    };

    const getCanvasPoint = (event) => {
      const rect = scratchCanvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * logicalW,
        y: ((event.clientY - rect.top) / rect.height) * logicalH,
      };
    };

    const eraseAt = (x, y) => {
      const radius = 26;
      const grad = ctx.createRadialGradient(x, y, radius * 0.25, x, y, radius);
      grad.addColorStop(0, "rgba(0, 0, 0, 1)");
      grad.addColorStop(0.7, "rgba(0, 0, 0, 0.85)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const scratchTo = (point) => {
      if (isRevealed) return;
      ctx.save();
      traceHeartPath(ctx);
      ctx.clip();
      ctx.globalCompositeOperation = "destination-out";

      if (!lastPoint) {
        eraseAt(point.x, point.y);
      } else {
        const dx = point.x - lastPoint.x;
        const dy = point.y - lastPoint.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / 6));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          eraseAt(lastPoint.x + dx * t, lastPoint.y + dy * t);
        }
      }
      ctx.restore();
      lastPoint = point;
    };

    function celebrate() {
      if (typeof confetti !== "function") return;
      const goldColors = ["#D4AF37", "#FFD700", "#C9A227", "#E6BE8A"];
      confetti({
        particleCount: 80,
        spread: 70,
        startVelocity: 20,
        gravity: 0.6,
        scalar: 0.9,
        colors: goldColors,
      });

      let duration = 500;
      let end = Date.now() + duration;
      (function frame() {
        confetti({
          particleCount: 4,
          angle: 60,
          spread: 60,
          startVelocity: 15,
          gravity: 0.5,
          origin: { x: 0 },
          colors: goldColors,
        });
        confetti({
          particleCount: 4,
          angle: 120,
          spread: 60,
          startVelocity: 15,
          gravity: 0.5,
          origin: { x: 1 },
          colors: goldColors,
        });
        if (Date.now() < end) requestAnimationFrame(frame);
      })();
    }

    const revealFullHeart = () => {
      if (isRevealed) return;
      isRevealed = true;
      isDrawing = false;
      scratchCanvas.classList.add("is-revealed");
      scratchCanvas.setAttribute("tabindex", "-1");
      if (nikahTime) {
        nikahTime.classList.add("is-revealed");
        nikahTime.removeAttribute("aria-hidden");
      }
      celebrate();
    };

    const checkScratchProgress = () => {
      if (isRevealed || !heartMaskAlphaPixels) return;
      const data = ctx.getImageData(
        0,
        0,
        scratchCanvas.width,
        scratchCanvas.height
      ).data;
      let remaining = 0;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] > 20) remaining++;
      }
      const clearedRatio = 1 - remaining / heartMaskAlphaPixels;
      if (clearedRatio >= 0.55) {
        revealFullHeart();
      }
    };

    initScratchGlitter();

    scratchCanvas.addEventListener("pointerdown", (event) => {
      if (isRevealed) return;
      isDrawing = true;
      scratchCanvas.setPointerCapture(event.pointerId);
      lastPoint = null;
      scratchTo(getCanvasPoint(event));
    });

    scratchCanvas.addEventListener("pointermove", (event) => {
      if (!isDrawing || isRevealed) return;
      scratchTo(getCanvasPoint(event));
      moveCount++;
      if (moveCount % 8 === 0) {
        checkScratchProgress();
      }
    });

    const endScratch = () => {
      if (!isDrawing) return;
      isDrawing = false;
      lastPoint = null;
      checkScratchProgress();
    };

    scratchCanvas.addEventListener("pointerup", endScratch);
    scratchCanvas.addEventListener("pointercancel", endScratch);

    scratchCanvas.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        revealFullHeart();
      }
    });
  }

  let hasStarted = false;
  let hasFaded = false;

  const venueMapStage = document.getElementById("venue-map-stage");
  if (venueMapStage) {
    if ("IntersectionObserver" in window) {
      const mapObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              venueMapStage.classList.add("is-visible");
              mapObserver.unobserve(venueMapStage);
            }
          });
        },
        { threshold: 0.22 }
      );
      mapObserver.observe(venueMapStage);
    } else {
      venueMapStage.classList.add("is-visible");
    }
  }

  const timelineScene = document.getElementById("timeline-scene");
  const timelineTrack = document.getElementById("timeline-track");
  const timelineFlower = document.getElementById("timeline-flower");

  if (timelineTrack && timelineFlower) {
    const timelineDots = Array.from(
      timelineTrack.querySelectorAll(".timeline-dot")
    );
    let dotPoints = [];
    let scrollRaf = 0;

    const measureTimeline = () => {
      const trackRect = timelineTrack.getBoundingClientRect();
      dotPoints = timelineDots.map((dot) => {
        const dotRect = dot.getBoundingClientRect();
        return {
          x: dotRect.left - trackRect.left + dotRect.width / 2,
          y: dotRect.top - trackRect.top + dotRect.height / 2,
        };
      });
    };

    const positionTimelineFlower = () => {
      scrollRaf = 0;
      if (!dotPoints.length) return;

      const firstPt = dotPoints[0];
      const lastPt = dotPoints[dotPoints.length - 1];
      const trackRect = timelineTrack.getBoundingClientRect();
      const scrollY = window.scrollY || window.pageYOffset;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - vh
      );

      const firstPageY = trackRect.top + scrollY + firstPt.y;
      const lastPageY = trackRect.top + scrollY + lastPt.y;
      const startScroll = Math.max(0, firstPageY - vh * 0.68);
      const idealEnd = lastPageY - vh * 0.42;
      const endScroll = Math.max(
        startScroll + 60,
        Math.min(idealEnd, maxScroll - 16)
      );

      const rawProgress = (scrollY - startScroll) / (endScroll - startScroll);
      const progress = Math.min(1, Math.max(0, rawProgress));

      const segments = dotPoints.length - 1;
      let targetX = firstPt.x;
      let targetY = firstPt.y;
      if (segments > 0) {
        const scaled = progress * segments;
        const idx = Math.min(segments - 1, Math.floor(scaled));
        const localT = scaled - idx;
        targetX =
          dotPoints[idx].x + (dotPoints[idx + 1].x - dotPoints[idx].x) * localT;
        targetY =
          dotPoints[idx].y + (dotPoints[idx + 1].y - dotPoints[idx].y) * localT;
      }

      const rotation = progress * segments * 360;
      timelineFlower.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) rotate(${rotation}deg)`;
    };

    const scheduleTimelineUpdate = () => {
      if (!scrollRaf) {
        scrollRaf = window.requestAnimationFrame(positionTimelineFlower);
      }
    };

    const syncTimeline = () => {
      measureTimeline();
      positionTimelineFlower();
    };

    syncTimeline();
    window.addEventListener("scroll", scheduleTimelineUpdate, { passive: true });
    window.addEventListener("resize", syncTimeline);
    if ("ResizeObserver" in window) {
      new ResizeObserver(syncTimeline).observe(timelineScene || timelineTrack);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncTimeline);
    }
    window.addEventListener("load", syncTimeline);
  }

  const countdownDays = document.getElementById("countdown-days");
  const countdownHours = document.getElementById("countdown-hours");
  const countdownMinutes = document.getElementById("countdown-minutes");
  const countdownSeconds = document.getElementById("countdown-seconds");

  if (countdownDays && countdownHours && countdownMinutes && countdownSeconds) {
    const targetTime = new Date("2026-12-27T16:30:00+05:30").getTime();
    let countdownTimer = null;

    const updateCountdown = () => {
      const diff = targetTime - Date.now();
      if (diff <= 0) {
        countdownDays.textContent = "0";
        countdownHours.textContent = "0";
        countdownMinutes.textContent = "0";
        countdownSeconds.textContent = "0";
        if (countdownTimer) {
          window.clearInterval(countdownTimer);
          countdownTimer = null;
        }
        return;
      }

      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      countdownDays.textContent = String(days);
      countdownHours.textContent = String(hours);
      countdownMinutes.textContent = String(minutes);
      countdownSeconds.textContent = String(seconds);
    };

    updateCountdown();
    countdownTimer = window.setInterval(updateCountdown, 1000);
  }

  const updateMusicToggle = (isPlaying) => {
    if (!musicToggle) return;
    musicToggle.classList.toggle("is-playing", isPlaying);
    musicToggle.setAttribute("aria-pressed", String(isPlaying));
    musicToggle.setAttribute(
      "aria-label",
      isPlaying ? "Pause background music" : "Play background music"
    );
  };

  if (bgMusic) {
    bgMusic.addEventListener("play", () => updateMusicToggle(true));
    bgMusic.addEventListener("pause", () => updateMusicToggle(false));
  }

  if (musicToggle && bgMusic) {
    musicToggle.addEventListener("click", () => {
      if (bgMusic.paused) {
        const playPromise = bgMusic.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
      } else {
        bgMusic.pause();
      }
    });
  }

  const playMutedVideo = (video) => {
    if (!video) return Promise.resolve();
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    if (!video.paused) return Promise.resolve();
    const playPromise = video.play();
    return playPromise !== undefined
      ? playPromise.catch(() => {})
      : Promise.resolve();
  };

  bgVideos.forEach((video) => {
    video.addEventListener("ended", () => {
      video.currentTime = 0;
      playMutedVideo(video);
    });
    playMutedVideo(video);
  });

  if (bodyVideo) {
    const siteBody = document.querySelector(".site-body");
    if (siteBody && "IntersectionObserver" in window) {
      const bodyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && bodyVideo.paused) {
              playMutedVideo(bodyVideo);
            }
          });
        },
        { threshold: 0.01 }
      );
      bodyObserver.observe(siteBody);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && bodyVideo.paused) {
        playMutedVideo(bodyVideo);
      }
    });

    window.addEventListener(
      "pointerdown",
      () => {
        if (!document.body.classList.contains("intro-active") && bodyVideo.paused) {
          playMutedVideo(bodyVideo);
        }
      },
      { passive: true }
    );
  }

  if (introVideo) {
    introVideo.pause();
    introVideo.addEventListener(
      "loadeddata",
      () => {
        if (!hasStarted) {
          introVideo.currentTime = 0;
          introVideo.pause();
        }
      },
      { once: true }
    );
  }

  const completeIntro = () => {
    if (!introOverlay) return;
    if (introVideo) {
      introVideo.pause();
    }
    introOverlay.hidden = true;
    document.body.classList.remove("intro-active");
    playMutedVideo(headerVideo);
    playMutedVideo(bodyVideo);
  };

  let introFallbackTimer = null;

  const startFadeOut = () => {
    if (hasFaded || !introOverlay) return;
    hasFaded = true;
    if (introFallbackTimer) {
      window.clearTimeout(introFallbackTimer);
      introFallbackTimer = null;
    }

    if (headerVideo) {
      if (headerVideo.readyState >= 1) {
        try {
          headerVideo.currentTime = 0;
        } catch (_) {}
      }
      playMutedVideo(headerVideo);
    }
    playMutedVideo(bodyVideo);

    introOverlay.classList.add("is-fading");

    const onTransitionEnd = (event) => {
      if (event.propertyName === "opacity") {
        introOverlay.removeEventListener("transitionend", onTransitionEnd);
        completeIntro();
      }
    };

    introOverlay.addEventListener("transitionend", onTransitionEnd);
    window.setTimeout(completeIntro, 2000);
  };

  if (sealTrigger && introOverlay && introVideo) {
    sealTrigger.addEventListener("click", () => {
      if (hasStarted) return;
      hasStarted = true;

      if (
        introVideo.error ||
        introVideo.networkState === HTMLMediaElement.NETWORK_NO_SOURCE
      ) {
        startFadeOut();
        return;
      }

      if (introVideo.readyState >= 1 && introVideo.currentTime > 0.05) {
        try {
          introVideo.currentTime = 0;
        } catch (_) {}
      }

      introVideo.muted = true;
      introVideo.defaultMuted = true;
      introVideo.setAttribute("muted", "");
      introVideo.setAttribute("playsinline", "");
      introVideo.setAttribute("webkit-playsinline", "");

      const onTimeUpdate = () => {
        if (
          introVideo.duration &&
          introVideo.currentTime >= Math.max(0, introVideo.duration - 2.0)
        ) {
          introVideo.removeEventListener("timeupdate", onTimeUpdate);
          startFadeOut();
        }
      };

      const maxPlaybackWait =
        Number.isFinite(introVideo.duration) && introVideo.duration > 0
          ? Math.ceil(introVideo.duration * 1000) + 1500
          : 12000;
      introFallbackTimer = window.setTimeout(startFadeOut, maxPlaybackWait);

      introVideo.addEventListener("timeupdate", onTimeUpdate);
      introVideo.addEventListener("ended", startFadeOut, { once: true });
      introVideo.addEventListener("error", startFadeOut, { once: true });

      const playPromise = introVideo.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          startFadeOut();
        });
      }

      // Unlock background videos synchronously inside user tap for iOS Safari
      bgVideos.forEach((video) => {
        playMutedVideo(video);
      });

      if (bgMusic) {
        if (bgMusic.readyState >= 1) {
          try {
            bgMusic.currentTime = 0;
          } catch (_) {}
        }
        const musicPromise = bgMusic.play();
        if (musicPromise !== undefined) {
          musicPromise
            .then(() => updateMusicToggle(true))
            .catch(() => updateMusicToggle(false));
        }
      }

      introOverlay.classList.add("is-playing");
      sealTrigger.disabled = true;
      if (sealHint) {
        const hideHint = () => {
          sealHint.hidden = true;
        };
        sealHint.addEventListener(
          "transitionend",
          (event) => {
            if (event.propertyName === "opacity") {
              hideHint();
            }
          },
          { once: true }
        );
        window.setTimeout(hideHint, 650);
      }
    });
  }

  const scrollIndicator = document.getElementById("scroll-indicator");
  if (scrollIndicator) {
    const invitationSection = document.querySelector(".invitation-section");
    scrollIndicator.addEventListener("click", () => {
      if (invitationSection) {
        invitationSection.scrollIntoView({ behavior: "smooth" });
      }
    });

    const syncScrollIndicator = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      scrollIndicator.classList.toggle("is-scrolled", y > 60);
    };

    syncScrollIndicator();
    window.addEventListener("scroll", syncScrollIndicator, { passive: true });
  }
});
