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
  import('./scene.js?v=20261226ee').catch(() => {});
}, 3500);
