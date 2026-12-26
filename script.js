/* Anur Krvavac — portfolio interactions */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Desktop (fine pointer) gets the hover wording; default HTML is tap-friendly.
  if (finePointer && !(navigator.maxTouchPoints > 0)) {
    const hint = document.getElementById("systemHint");
    if (hint) hint.textContent = "Hover a planet · click to fly";
  }

  // mouse-following CSS variables for hero background gradient
  const heroDoc = document.documentElement;
  let mouseX = 0.5, mouseY = 0.5;
  const updateMouse = (event) => {
    const rect = heroDoc.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / rect.width;
    mouseY = (event.clientY - rect.top) / rect.height;
    heroDoc.style.setProperty("--mouse-x", Math.max(0, Math.min(1, mouseX)).toString());
    heroDoc.style.setProperty("--mouse-y", Math.max(0, Math.min(1, mouseY)).toString());
  };
  document.addEventListener("mousemove", updateMouse);
  // also update on load so the gradient starts in the right spot
  const heroRect = document.documentElement.getBoundingClientRect();
  updateMouse({ clientX: heroRect.left + heroRect.width / 2, clientY: heroRect.top + heroRect.height / 2 });

  /* -------------------------------------------------------
     Clock + year
  ------------------------------------------------------- */
  const clockEl = document.getElementById("clock");
  if (clockEl) {
    const timeFormat = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC"
    });
    const tick = () => {
      clockEl.textContent = timeFormat.format(new Date());
    };
    tick();
    window.setInterval(tick, 30000);
  }

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* -------------------------------------------------------
     Boot overlay: get out of the way as soon as we can
  ------------------------------------------------------- */
  const boot = document.getElementById("boot");
  if (boot) {
    const dismiss = () => {
      boot.style.animation = "none";
      boot.style.opacity = "0";
      boot.style.visibility = "hidden";
    };
    window.addEventListener("load", () => window.setTimeout(dismiss, 260), { once: true });
    window.setTimeout(dismiss, 2400);
  }

  /* -------------------------------------------------------
     Reveals
  ------------------------------------------------------- */
  const revealItems = document.querySelectorAll(".reveal");
  const showAll = () => revealItems.forEach((el) => el.classList.add("is-in"));
  if (reduceMotion) { showAll(); }
  else {
    /* Above-the-fold content shows immediately, so the hero is never blank. */
    revealItems.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-in");
    });
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              observer.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.04 }
      );
      revealItems.forEach((el) => { if (!el.classList.contains("is-in")) observer.observe(el); });
    } else {
      showAll();
    }
    /* Fallback: never leave content hidden if IO never fires. */
    window.setTimeout(showAll, 1600);
  }

  const staggerGroups = [
    ".work-grid",
    ".stats",
    ".interest-list",
    ".service-grid",
    ".security-links",
    ".stack-fallback",
    ".hero-actions",
    ".info-grid",
    ".method-list"
  ];

  staggerGroups.forEach((selector) => {
    const group = document.querySelector(selector);
    if (!group) return;

    Array.prototype.forEach.call(group.children, (child, index) => {
      const target = child.classList.contains("reveal")
        ? child
        : child.querySelector(".reveal");
      if (target) target.style.transitionDelay = index * 70 + "ms";
    });
  });

  /* Section-level stagger: heading, lead, body (skip hero; it shows at once). */
  document.querySelectorAll("main > section:not(#top)").forEach((section) => {
    const reveals = Array.prototype.slice.call(section.querySelectorAll(".reveal"));
    reveals.forEach((el, index) => {
      if (!el.style.transitionDelay) {
        el.style.transitionDelay = (index * 120) + "ms";
      }
    });
  });

  /* Hero always visible: no delay, no IO dependency. */
  const heroReveals = document.querySelectorAll("#top .reveal");
  heroReveals.forEach((el) => {
    el.classList.add("is-in");
    el.style.transitionDelay = "0ms";
    el.style.opacity = "1";
    el.style.transform = "none";
  });

  /* -------------------------------------------------------
     Cursor glow (soft, on dark panels)
  ------------------------------------------------------- */
  const cursorGlow = document.getElementById("cursorGlow");
  if (cursorGlow && finePointer && !reduceMotion) {
    let gx = -9999, gy = -9999;
    let shown = false;
    const moveGlow = (e) => {
      gx = e.clientX;
      gy = e.clientY;
      if (!shown) { cursorGlow.style.opacity = "1"; shown = true; }
      cursorGlow.style.transform = "translate3d(" + gx + "px, " + gy + "px, 0)";
    };
    window.addEventListener("pointermove", moveGlow, { passive: true });
    window.addEventListener("pointerleave", () => { cursorGlow.style.opacity = "0"; shown = false; });
  }

  /* -------------------------------------------------------
     Hero title: letter reveal
  ------------------------------------------------------- */
  const heroTitle = document.getElementById("hero-title");
  if (heroTitle && !reduceMotion) {
    const lines = heroTitle.querySelectorAll(".line");
    lines.forEach((line) => {
      const text = line.textContent;
      line.textContent = "";
      [...text].forEach((ch, i) => {
        const s = document.createElement("span");
        s.className = "letter";
        s.textContent = ch === " " ? "\u00A0" : ch;
        s.style.transitionDelay = (i * 35) + "ms";
        line.appendChild(s);
      });
    });
  }

  /* -------------------------------------------------------
     Header: border, hide on scroll down, active section
  ------------------------------------------------------- */
  const head = document.getElementById("siteHead");
  let lastY = window.scrollY;

  const sections = [
    { id: "work", el: document.getElementById("work") },
    { id: "about", el: document.getElementById("about") },
    { id: "skills", el: document.getElementById("skills") },
    { id: "stack", el: document.getElementById("stack") },
    { id: "neural", el: document.getElementById("neural") },
    { id: "security", el: document.getElementById("security") },
    { id: "now", el: document.getElementById("now") },
    { id: "contact", el: document.getElementById("contact") }
  ];

  const navLinks = Array.prototype.slice.call(
    document.querySelectorAll(".site-nav a[data-nav]")
  );

  const setActiveNav = () => {
    const anchor = window.innerHeight * 0.42;
    let current = null;

    sections.forEach((section) => {
      if (!section.el) return;
      const rect = section.el.getBoundingClientRect();
      if (rect.top <= anchor && rect.bottom > anchor) current = section.id;
    });

    navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.dataset.nav === current);
    });
  };

  setActiveNav();

  /* -------------------------------------------------------
     Scroll: progress, header state, nav state
  ------------------------------------------------------- */
  const progressBar = document.getElementById("scrollProgress");
  let scrollQueued = false;

  const onScroll = () => {
    scrollQueued = false;
    const y = window.scrollY || window.pageYOffset;

    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }

    if (head) {
      head.classList.toggle("is-scrolled", y > 8);
      if (Math.abs(y - lastY) > 6) {
        head.classList.toggle("is-hidden", y > lastY && y > 280);
      }
    }

    lastY = y;
    setActiveNav();
  };

  const queueScroll = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(onScroll);
  };

  window.addEventListener("scroll", queueScroll, { passive: true });
  window.addEventListener("resize", queueScroll);
  onScroll();

  /* -------------------------------------------------------
     Custom cursor
  ------------------------------------------------------- */
  if (finePointer && !reduceMotion) {
    const cursor = document.querySelector(".cursor");
    const dot = cursor && cursor.querySelector(".cursor-dot");
    const ring = cursor && cursor.querySelector(".cursor-ring");

    if (cursor && dot && ring) {
      document.documentElement.classList.add("has-cursor");

      let mx = window.innerWidth / 2;
      let my = window.innerHeight / 2;
      let rx = mx;
      let ry = my;

      window.addEventListener(
        "pointermove",
        (event) => {
          mx = event.clientX;
          my = event.clientY;
          dot.style.transform =
            "translate3d(" + mx + "px, " + my + "px, 0) translate(-50%, -50%)";
        },
        { passive: true }
      );

      const loop = () => {
        rx += (mx - rx) * 0.16;
        ry += (my - ry) * 0.16;
        ring.style.transform =
          "translate3d(" + rx.toFixed(2) + "px, " + ry.toFixed(2) + "px, 0) translate(-50%, -50%)";
        window.requestAnimationFrame(loop);
      };
      window.requestAnimationFrame(loop);

      const interactive = "a, button, [data-tilt], [data-cursor], .stack-canvas";

      document.addEventListener("pointerover", (event) => {
        if (event.target.closest && event.target.closest(interactive)) {
          cursor.classList.add("is-hover");
        }
      });

      document.addEventListener("pointerout", (event) => {
        if (event.target.closest && event.target.closest(interactive)) {
          cursor.classList.remove("is-hover");
        }
      });

      document.addEventListener("pointerdown", () => cursor.classList.add("is-down"));
      document.addEventListener("pointerup", () => cursor.classList.remove("is-down"));
    }
  }

  /* -------------------------------------------------------
     Portrait parallax (pointer, gentle)
  ------------------------------------------------------- */
  const portrait = document.getElementById("portrait");
  if (portrait && finePointer && !reduceMotion) {
    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    let running = false;

    const paint = () => {
      px += (tx - px) * 0.08;
      py += (ty - py) * 0.08;
      portrait.style.setProperty("--px", px.toFixed(3));
      portrait.style.setProperty("--py", py.toFixed(3));
      if (Math.abs(tx - px) > 0.001 || Math.abs(ty - py) > 0.001) {
        window.requestAnimationFrame(paint);
      } else {
        running = false;
      }
    };

    const kick = () => {
      if (running) return;
      running = true;
      window.requestAnimationFrame(paint);
    };

    window.addEventListener(
      "pointermove",
      (event) => {
        tx = (event.clientX / window.innerWidth) * 2 - 1;
        ty = (event.clientY / window.innerHeight) * 2 - 1;
        kick();
      },
      { passive: true }
    );
  }

  /* -------------------------------------------------------
     Magnetic buttons
  ------------------------------------------------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll("[data-magnetic]").forEach((element) => {
      let raf = 0;
      let cx = 0;
      let cy = 0;
      let txx = 0;
      let tyy = 0;

      const animate = () => {
        cx += (txx - cx) * 0.18;
        cy += (tyy - cy) * 0.18;
        element.style.transform =
          "translate3d(" + cx.toFixed(2) + "px, " + cy.toFixed(2) + "px, 0)";
        if (Math.abs(txx - cx) > 0.05 || Math.abs(tyy - cy) > 0.05) {
          raf = window.requestAnimationFrame(animate);
        } else {
          raf = 0;
        }
      };

      const kick = () => {
        if (!raf) raf = window.requestAnimationFrame(animate);
      };

      element.addEventListener("pointermove", (event) => {
        const rect = element.getBoundingClientRect();
        txx = ((event.clientX - rect.left) / rect.width - 0.5) * 14;
        tyy = ((event.clientY - rect.top) / rect.height - 0.5) * 10;
        kick();
      });

      element.addEventListener("pointerleave", () => {
        txx = 0;
        tyy = 0;
        kick();
      });
    });
  }

  /* -------------------------------------------------------
     3D tilt on cards and the featured project
  ------------------------------------------------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll("[data-tilt]").forEach((element) => {
      const max = element.classList.contains("feature-visual") ? 5 : 6.5;

      element.addEventListener("pointermove", (event) => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        element.style.setProperty("--ry", (x * max).toFixed(2) + "deg");
        element.style.setProperty("--rx", (-y * max).toFixed(2) + "deg");
        element.style.setProperty("--tz", "12px");
        const mx = ((event.clientX - rect.left) / rect.width * 100).toFixed(1);
        const my = ((event.clientY - rect.top) / rect.height * 100).toFixed(1);
        element.style.setProperty("--mx", mx + "%");
        element.style.setProperty("--my", my + "%");
      });

      element.addEventListener("pointerleave", () => {
        element.style.setProperty("--ry", "0deg");
        element.style.setProperty("--rx", "0deg");
        element.style.setProperty("--tz", "0px");
      });
    });
  }

// --- terminal easter egg (hidden, toggle with ` key) ---
  const termOverlay = document.getElementById("termOverlay");
  const termInput = document.getElementById("termInput");
  const termBody = document.getElementById("termBody");
  const termClose = document.getElementById("termClose");

  if (!termOverlay || !termInput || !termBody || !termClose) return;

  const commands = {
    help: () => {
      termOut("Available commands:");
      termOut("  help  -- show this message");
      termOut("  about -- about me");
      termOut("  work  -- selected work");
      termOut("  stack -- my stack");
      termOut("  neural -- neural network demo");
      termOut("  exit  -- close terminal");
    },
    about: () => {
      termOut("Anur Krvavac — Software Engineer & Security");
      termOut("Full-stack developer and student");
      termOut("Focus: products, TypeScript / Python, offensive security");
    },
    work: () => {
      termOut("Current projects:");
      termOut("  Zero Ascent — Godot 4 C# game");
      termOut("  AETHER — atmospheric simulation");
      termOut("  ZERO DESK — developer command center");
      termOut("  Map Engine — interactive mapping with Cesium");
      termOut("  Nasilje nije šala — anti-bullying platform");
      termOut("  Lumify — self-hosted media player");
      termOut("  CRM — Flask · Python CRM");
    },
    stack: () => {
      termOut("Languages: Python · TypeScript · JavaScript");
      termOut("Frontend: Next.js · Three.js · HTML · CSS");
      termOut("Backend: Flask · SQLite · Cloudflare Workers");
      termOut("Security: offensive labs, pentesting");
      termOut("Tools: Git · Docker · Bash");
    },
    neural: () => {
      termOut("Forward-pass demo: 5 tokens · attention · MLP");
      termOut("Next-token prediction over softmax distribution.");
      termOut("Try: help\nabout\nwork\nstack");
    },
    exit: () => {
      termOut("Closing terminal...");
      setTimeout(() => termOverlay.classList.remove("is-open"), 300);
    },
  };

  let termActive = false;

  termInput.focus();

  const termOut = (text, isError = false) => {
    const line = document.createElement("div");
    line.className = "term-line" + (isError ? " err" : " ok");
    line.textContent = text;
    termBody.appendChild(line);
    termBody.scrollTop = termBody.scrollHeight;
  };

  termInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      const cmd = termInput.value.trim();
      termBody.appendChild(document.createElement("div"));
      const termLine = termBody.lastElementChild;
      termLine.className = "term-line cmd";
      termLine.textContent = "❯ " + cmd;
      termInput.value = "";

      if (!cmd) return;

      const lower = cmd.toLowerCase();
      if (commands[lower]) {
        commands[lower]();
      } else {
        termOut("Unknown command. Type 'help'.", true);
      }
    }
  });

  termClose.addEventListener("click", () => {
    termOverlay.classList.remove("is-open");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "`" && !termActive) {
      event.preventDefault();
      termActive = true;
      termOverlay.classList.add("is-open");
      termInput.focus();
    }
  });

  termOverlay.addEventListener("click", (event) => {
    if (event.target === termOverlay) {
      termOverlay.classList.remove("is-open");
    }
  });


  })();


/* Defer the 3D layer so Three.js does not block initial load. */
setTimeout(() => {
  import('./scene.js?v=20261226rr').catch(() => {});
}, 3500);

window.snowLevel = 0;

/* Falling snow overlay */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.matchMedia("(max-width: 760px)").matches;
  const count = reduce ? 0 : (isMobile ? 60 : 120);

  const canvas = document.createElement("canvas");
  canvas.className = "snow-overlay";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let w = 0, h = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let resizeTimer = null;
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  };
  const debouncedResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  };
  resize();
  setTimeout(resize, 0);
  setTimeout(resize, 100);
  window.addEventListener("resize", debouncedResize);

  const flakes = [];
  const baseCount = count;
  for (let i = 0; i < baseCount; i++) {
    const big = Math.random() < 0.08;
    flakes.push({
      x: Math.random() * (w || window.innerWidth),
      y: Math.random() * (h || window.innerHeight),
      r: big ? (2.5 + Math.random() * 1.5) : (1 + Math.random() * 1.5),
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.4 + Math.random() * 0.9,
      a: 0.25 + Math.random() * 0.25
    });
  }
  // grow flakes with snowLevel
  window.addEventListener('snowlevel', (e) => {
    const lvl = e.detail || 0;
    const target = baseCount + Math.round(lvl * baseCount);
    while (flakes.length < target) {
      flakes.push({
        x: Math.random() * (w || window.innerWidth),
        y: Math.random() * (h || window.innerHeight),
        r: 1 + Math.random() * 1.5,
        vx: (Math.random() - 0.5) * 0.5,
        vy: 0.4 + Math.random() * 0.9,
        a: 0.25 + Math.random() * 0.25
      });
    }
  });

  // still sprinkle for reduced motion
  if (reduce) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * window.innerWidth, Math.random() * window.innerHeight, 1 + Math.random() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  let running = true;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) loop();
  });

  function loop() {
    if (!running) return;
    if (w !== window.innerWidth || h !== window.innerHeight) resize();
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.x += f.vx;
      f.y += f.vy;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      if (f.x > w + 5) f.x = -5;
      if (f.x < -5) f.x = w + 5;
      const rr = f.r * (1 + window.snowLevel * 0.15);
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr * 2);
      grad.addColorStop(0, "rgba(255,255,255," + f.a + ")");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rr * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }
  loop();
})();

/* Drifting snow tufts at page bottom */
(function () {
  const el = document.createElement("div");
  el.className = "snow-tufts";
  el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);
})();

/* Playable snowball / snowman */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stage = document.createElement("div");
  stage.className = "snowman-stage";
  stage.setAttribute("aria-hidden", "true");
  document.body.appendChild(stage);

  const parts = [];

  let ball = null; // current held ball
  let dragging = false;
  let moved = 0;
  let lastX = 0, lastY = 0;
  let size = 26;
  let x = 0, y = 0;

  function makeBall(px, py, psize) {
    const el = document.createElement("div");
    el.className = "snowball";
    el.style.width = psize + "px";
    el.style.height = psize + "px";
    el.style.left = (px - psize / 2) + "px";
    el.style.top = (py - psize / 2) + "px";
    stage.appendChild(el);
    return el;
  }

  function renderBall() {
    if (!ball) return;
    ball.style.width = size + "px";
    ball.style.height = size + "px";
    ball.style.left = (x - size / 2) + "px";
    ball.style.top = (y - size / 2) + "px";
  }

  function makePart(px, py, psize) {
    const el = document.createElement("div");
    el.className = "snowman-part";
    el.style.width = psize + "px";
    el.style.height = psize + "px";
    el.style.left = (px - psize / 2) + "px";
    el.style.top = (py - psize / 2) + "px";
    stage.appendChild(el);
    parts.push({ el, x: px, y: py, size: psize });
    return el;
  }

  function clearParts() {
    parts.forEach((p) => p.el.remove());
    parts.length = 0;
    const face = stage.querySelector(".snowman-face");
    if (face) face.remove();
    const arms = stage.querySelectorAll(".snowman-arm");
    arms.forEach((a) => a.remove());
    const btns = stage.querySelectorAll(".snowman-button");
    btns.forEach((b) => b.remove());
  }

  function finishSnowman() {
    if (parts.length < 3) return;
    const sorted = [...parts].sort((a, b) => b.size - a.size);
    const base = sorted[0], mid = sorted[1], head = sorted[2];
    const cx = base.x;
    let curY = base.y;
    base.el.style.left = (cx - base.size / 2) + "px";
    base.el.style.top = (curY - base.size / 2) + "px";
    curY -= (base.size + mid.size) / 2 - 4;
    mid.el.style.left = (cx - mid.size / 2) + "px";
    mid.el.style.top = (curY - mid.size / 2) + "px";
    curY -= (mid.size + head.size) / 2 - 4;
    head.el.style.left = (cx - head.size / 2) + "px";
    head.el.style.top = (curY - head.size / 2) + "px";

    const face = document.createElement("div");
    face.className = "snowman-face";
    face.style.left = (cx - head.size / 2) + "px";
    face.style.top = (curY - head.size / 2) + "px";
    face.style.width = head.size + "px";
    face.style.height = head.size + "px";
    face.innerHTML = `
      <span class="eye" style="left:30%;top:35%"></span>
      <span class="eye" style="left:62%;top:35%"></span>
      <span class="nose" style="left:46%;top:50%"></span>
      <span class="mouth" style="left:34%;top:68%"></span>
    `;
    stage.appendChild(face);

    for (let i = 0; i < 2; i++) {
      const btn = document.createElement("span");
      btn.className = "snowman-button";
      btn.style.left = (cx - 3) + "px";
      btn.style.top = (mid.y - mid.size / 2 + mid.size * 0.35 + i * (mid.size * 0.2)) + "px";
      stage.appendChild(btn);
    }

    const armL = document.createElement("div");
    armL.className = "snowman-arm";
    armL.style.left = (cx - mid.size / 2 - 24) + "px";
    armL.style.top = (mid.y - 4) + "px";
    armL.style.transform = "rotate(-20deg)";
    stage.appendChild(armL);
    const armR = document.createElement("div");
    armR.className = "snowman-arm";
    armR.style.left = (cx + mid.size / 2 - 4) + "px";
    armR.style.top = (mid.y - 4) + "px";
    armR.style.transform = "rotate(20deg)";
    stage.appendChild(armR);
  }

  // grab from a snow cap: pointerdown on any element whose top area is a cap
  function cappedAncestor(target) {
    let el = target;
    while (el && el !== document.body) {
      // check if el has a snow cap (in our selector list)
      if (el.classList && (el.classList.contains("hero-panel") || el.classList.contains("system-panel") ||
          el.classList.contains("stack-panel") || el.classList.contains("solar-stage") ||
          el.classList.contains("winter-stage") || el.classList.contains("neural-stage") ||
          el.classList.contains("work") || el.matches("article") || el.classList.contains("info"))) {
        return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  function onDown(e) {
    if (e.button && e.button !== 0) return;
    const box = cappedAncestor(e.target);
    if (!box) return;
    // only grab from top ~14px (the cap)
    const r = box.getBoundingClientRect();
    if (e.clientY - r.top > 16) return;

    // create ball at grab point (page coords so it stays put on scroll)
    size = 26;
    x = e.clientX + window.scrollX;
    y = e.clientY + window.scrollY;
    ball = makeBall(x, y, size);
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    try { ball.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  }

  function onMove(e) {
    if (!dragging || !ball) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    x += dx;
    y += dy;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.hypot(dx, dy);
    size = Math.min(70, size + Math.hypot(dx, dy) * 0.15);
    renderBall();
  }

  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    if (ball) {
      try { ball.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    if (moved > 8 && size > 30 && ball) {
      const px = x, py = y, ps = size;
      ball.remove();
      ball = null;
      makePart(px, py, ps);
      if (parts.length >= 3) finishSnowman();
    } else {
      if (ball) { ball.remove(); ball = null; }
    }
    size = 26;
  }

  function onCancel(e) {
    onUp(e);
  }

  document.addEventListener("pointerdown", onDown, { capture: true });
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);


})();

/* Snow accumulation over time */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  const KEY = "portfolioSnowLevel";
  const MAX = 1.0;
  const GROW_STEP = 0.04;
  const GROW_INTERVAL = 20000; // 20s

  // melt on a later visit
  let stored = 0;
  try { stored = parseFloat(localStorage.getItem(KEY) || "0"); } catch (e) { stored = 0; }
  if (isNaN(stored)) stored = 0;
  let level = Math.max(0, stored * 0.5);
  window.snowLevel = level;
  document.documentElement.style.setProperty("--snow-level", level.toFixed(3));

  function apply(lvl) {
    window.snowLevel = lvl;
    document.documentElement.style.setProperty("--snow-level", lvl.toFixed(3));
    window.dispatchEvent(new CustomEvent("snowlevel", { detail: lvl }));
  }

  // grow over time
  const timer = setInterval(() => {
    if (document.hidden) return;
    level = Math.min(MAX, level + GROW_STEP);
    apply(level);
    try { localStorage.setItem(KEY, String(level)); } catch (e) {}
  }, GROW_INTERVAL);

  // save periodically
  setInterval(() => {
    try { localStorage.setItem(KEY, String(level)); } catch (e) {}
  }, 10000);

  window.addEventListener("beforeunload", () => {
    try { localStorage.setItem(KEY, String(level)); } catch (e) {}
  });

  // initial apply (after melt)
  apply(level);
})();
