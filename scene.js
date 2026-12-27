/* Anur Krvavac, 3D layer (Three.js, vendored locally) */
import * as THREE from "./assets/vendor/three.module.js";

const VIOLET = 0x6fd6e8;
const BLUE = 0x6fd6e8;
const PALE = 0x8d98a6;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Soft round sprite texture for THREE.Points (avoids square pixels) */
function makeSoftSprite() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
const SOFT_SPRITE = makeSoftSprite();

/* Lighter scenes on obviously modest hardware */
const lowPower =
  (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4;
/* 3D is skipped only on narrow viewports for performance. Reduced motion still
   gets a composed static scene (canvases stay visible, one frame rendered). */
const isMobileWidth = () => window.innerWidth < 768;
const detail = (count) => Math.round(count * (isMobileWidth() ? 0.33 : (lowPower ? 0.45 : 1)));

/* Shared pointer, normalised to -1..1 */
const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
let isDragging = false;

window.addEventListener(
  "pointermove",
  (event) => {
    pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = (event.clientY / window.innerHeight) * 2 - 1;
  },
  { passive: true }
);
window.addEventListener("pointerout", (event) => {
  if (!event.relatedTarget) {
    pointer.targetX = 0;
    pointer.targetY = 0;
  }
});

/* Soft additive glow, drawn once */
let glowTexture = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.28, "rgba(255, 255, 255, 0.42)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

/* Cool studio gradient as an environment map so chrome has something to reflect */
function buildEnvironment(renderer) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;

  const context = canvas.getContext("2d");
  const gradient = context.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, "#cfe0ee");
  gradient.addColorStop(0.34, "#151a21");
  gradient.addColorStop(0.66, "#1a2028");
  gradient.addColorStop(1, "#6fd6e8");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(texture).texture;

  texture.dispose();
  pmrem.dispose();
  return envMap;
}

function glowSprite(color, scale, opacity) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sprite.scale.setScalar(scale);
  return sprite;
}

function scrollProgress(container) {
  const rect = container.getBoundingClientRect();
  const viewport = window.innerHeight || 1;
  const raw = 1 - (rect.top + rect.height * 0.5) / viewport;
  return Math.max(0, Math.min(1, raw));
}

function particleShell(count, minRadius, maxRadius) {
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    const radius = minRadius + Math.random() * (maxRadius - minRadius);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return geometry;
}

function makeRenderer(container, pixelCap) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
  } catch (error) {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(pixelCap || 1.5, 1.5)));
  renderer.setClearAlpha(0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  container.appendChild(renderer.domElement);
  return renderer;
}

function watchVisibility(container, start, stop) {
  let visible = true;

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visible = entry.isIntersecting;
          if (visible && !document.hidden) start();
          else stop();
        });
      },
      { threshold: 0.01 }
    ).observe(container);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else if (visible) start();
  });
}

function attachDrag(container, group, drag) {
  const startDrag = (event) => {
    if (typeof event.button === "number" && event.button !== 0) return;

    drag.active = true;
    isDragging = true;
    drag.pointerId = event.pointerId;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.velocityX = 0;
    drag.velocityY = 0;
    container.classList.add("is-dragging");

    if (container.setPointerCapture && event.pointerType !== "touch") {
      try {
        container.setPointerCapture(event.pointerId);
      } catch (error) {
        /* capture is optional */
      }
    }
  };

  const moveDrag = (event) => {
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;

    drag.rotY += dx * 0.008;
    drag.rotX = Math.max(-1.1, Math.min(1.1, drag.rotX + dy * 0.008));
    drag.velocityY = dx * 0.0018;
    drag.velocityX = dy * 0.0018;
  };

  const endDrag = (event) => {
    if (!drag.active) return;
    if (event && event.pointerId !== undefined && event.pointerId !== drag.pointerId) {
      return;
    }

    drag.active = false;
    isDragging = false;
    container.classList.remove("is-dragging");

    if (container.releasePointerCapture && drag.pointerId !== null) {
      try {
        container.releasePointerCapture(drag.pointerId);
      } catch (error) {
        /* already released */
      }
    }

    drag.pointerId = null;
  };

  container.addEventListener("pointerdown", startDrag);
  container.addEventListener("pointermove", moveDrag);
  container.addEventListener("pointerup", endDrag);
  container.addEventListener("pointercancel", endDrag);
  container.addEventListener("pointerleave", endDrag);

  return { startDrag, moveDrag, endDrag };
}

/* ---------------------------------------------------------
   Decorative objects (hero / band / contact)
--------------------------------------------------------- */
function mount(container, variant) {
  if (!container) return;

  const renderer = makeRenderer(container, (isMobileWidth() || lowPower) ? 1 : 1.5);
  if (!renderer) {
    container.remove();
    return;
  }

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const heroDistance = 7.5;
  camera.position.set(0, 0, variant === "hero" ? heroDistance : variant === "band" ? 8.0 : 6.0);

  const group = new THREE.Group();
  scene.add(group);

  const wireframeOf = (geometry, opacity, color) => {
    const wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(geometry),
      new THREE.LineBasicMaterial({ color: color || VIOLET, transparent: true, opacity })
    );
    wire.scale.setScalar(1.012);
    return wire;
  };

  const orbiter = (angle, color, distance, size, emissive) => {
    const material = new THREE.MeshStandardMaterial({
      color,
      metalness: emissive ? 0.2 : 0.6,
      roughness: emissive ? 0.3 : 0.45,
      emissive: emissive ? color : 0x000000,
      emissiveIntensity: emissive ? 2.2 : 0
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 24), material);
    sphere.position.set(distance * Math.cos(angle), 0, distance * Math.sin(angle));
    return sphere;
  };

  const metalMaterial = () =>
    new THREE.MeshStandardMaterial({
      color: 0x8d98a6,
      metalness: 1,
      roughness: 0.16,
      flatShading: true
    });

  const orbiters = new THREE.Group();
  group.add(orbiters);

  let orbitRings = null;
  let shell = null;

  if (variant === "hero") {
    const geometry = new THREE.IcosahedronGeometry(1.55, 1);
    group.add(new THREE.Mesh(geometry, metalMaterial()));
    group.add(wireframeOf(geometry, 0.34, BLUE));

    const inner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.7, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0b0f14,
        metalness: 0.7,
        roughness: 0.45,
        flatShading: true,
        emissive: VIOLET,
        emissiveIntensity: 0.9
      })
    );
    group.add(inner);

    const ring = (radius, color, opacity, tiltX, tiltZ) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.0045, 6, 180),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
      );
      mesh.rotation.set(tiltX, 0, tiltZ);
      return mesh;
    };

    orbitRings = new THREE.Group();
    orbitRings.add(ring(2.25, VIOLET, 0.55, 1.15, 0.18));
    orbitRings.add(ring(2.6, PALE, 0.14, -0.92, 0.52));
    orbitRings.add(ring(1.98, PALE, 0.09, 0.34, -1.12));
    group.add(orbitRings);




    const stars = new THREE.Points(
      particleShell(detail(260), 6, 10),
      new THREE.PointsMaterial({
        map: getGlowTexture(),
        color: PALE,
        size: 0.035,
        transparent: true,
        opacity: 0.5,
        alphaTest: 0.01,
        sizeAttenuation: true,
        depthWrite: false
      })
    );
    scene.add(stars);
  } else if (variant === "band") {
    const knotGeometry = new THREE.TorusKnotGeometry(1.12, 0.31, 220, 36, 2, 3);
    group.add(new THREE.Mesh(knotGeometry, metalMaterial()));

    group.add(
      new THREE.LineSegments(
        new THREE.WireframeGeometry(
          new THREE.TorusKnotGeometry(1.13, 0.315, 84, 12, 2, 3)
        ),
        new THREE.LineBasicMaterial({
          color: VIOLET,
          transparent: true,
          opacity: 0.5
        })
      )
    );

    const halo = glowSprite(VIOLET, 8.6, 0.28);
    halo.position.set(0, 0, -1.6);
    scene.add(halo);

    shell = new THREE.Points(
      particleShell(detail(760), 2.3, 3.9),
      new THREE.PointsMaterial({
        map: getGlowTexture(),
        color: PALE,
        size: 0.016,
        transparent: true,
        opacity: 0.42,
        alphaTest: 0.01,
        sizeAttenuation: true,
        depthWrite: false
      })
    );
    scene.add(shell);

    orbiters.add(orbiter(0.7, VIOLET, 2.65, 0.07, true));
    orbiters.add(orbiter(3.5, PALE, 2.5, 0.045, false));
    orbiters.add(orbiter(5.1, PALE, 2.9, 0.038, false));
  } else {
    const geometry = new THREE.TorusGeometry(1.25, 0.33, 26, 96);
    group.add(new THREE.Mesh(geometry, metalMaterial()));
    group.add(wireframeOf(geometry, 0.28, BLUE));
    orbiters.add(orbiter(1.1, VIOLET, 2.05, 0.09, true));
    orbiters.add(orbiter(3.6, PALE, 2.25, 0.055, false));
    group.rotation.x = 0.5;
  }

  scene.add(new THREE.AmbientLight(0xffffff, 0.5));

  const key = new THREE.DirectionalLight(0xcfe0ee, 3.6);
  key.position.set(4, 5, 6);
  scene.add(key);

  const rim = new THREE.PointLight(VIOLET, 140, 28, 2);
  rim.position.set(-5, -2.5, 4);
  scene.add(rim);

  const kicker = new THREE.PointLight(BLUE, 55, 26, 2);
  kicker.position.set(4, 3.5, -3);
  scene.add(kicker);

  const back = new THREE.DirectionalLight(0xcfe0ee, 1.3);
  back.position.set(-4, 2, -6);
  scene.add(back);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (reduceMotion) renderer.render(scene, camera);
  };

  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(container);
  } else {
    window.addEventListener("resize", resize);
  }

  const drag = {
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    rotX: 0,
    rotY: 0,
    velocityX: 0,
    velocityY: 0
  };

  attachDrag(container, group, drag);

  const clock = new THREE.Clock();
  let frameId = 0;

  const animate = () => {
    frameId = window.requestAnimationFrame(animate);

    const pace = reduceMotion ? 0.3 : 1;
    const time = clock.getElapsedTime();
    const follow = reduceMotion || isDragging ? 0 : 1;

    pointer.x += (pointer.targetX * follow - pointer.x) * 0.045;
    pointer.y += (pointer.targetY * follow - pointer.y) * 0.045;

    if (!drag.active) {
      drag.velocityY *= 0.94;
      drag.velocityX *= 0.94;
      drag.rotY += drag.velocityY;
      drag.rotX = Math.max(-1.1, Math.min(1.1, drag.rotX + drag.velocityX));
    }

    const spin = (variant === "hero" ? 0.22 : variant === "band" ? 0.14 : -0.28) * pace;
    const tilt = variant === "contact" ? 0.5 : variant === "band" ? 0.38 : 0;
    const scroll = variant === "band" ? scrollProgress(container) : 0;

    group.rotation.y = time * spin + pointer.x * 0.4 + scroll * 2.6 + drag.rotY;
    group.rotation.x =
      Math.sin(time * 0.45 * pace) * 0.11 - pointer.y * 0.24 + tilt + drag.rotX;
    group.position.y = Math.sin(time * 0.7 * pace) * (variant === "band" ? 0.05 : 0.07);

    if (variant === "hero" && !reduceMotion) {
      camera.position.z = heroDistance;
      camera.position.x = pointer.x * 0.18;
      camera.position.y = -pointer.y * 0.14;
    }

    orbiters.rotation.y =
      time * (variant === "hero" ? 0.48 : variant === "band" ? 0.3 : -0.66) * pace;
    orbiters.rotation.z = Math.sin(time * 0.35 * pace) * 0.24;

    if (orbitRings) {
      orbitRings.rotation.y = -time * 0.18 * pace;
      orbitRings.rotation.z = Math.sin(time * 0.3 * pace) * 0.06;
    }

    if (shell) {
      shell.rotation.y = -time * 0.06 * pace;
      shell.rotation.x = Math.sin(time * 0.12 * pace) * 0.1;
    }

    renderer.render(scene, camera);
  };

  const start = () => {
    if (frameId) return;
    clock.start();
    animate();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  watchVisibility(container, start, stop);

  if (reduceMotion) {
    pointer.x = 0.4;
    pointer.y = -0.2;
    group.rotation.set(-0.1, variant === "band" ? 0.5 : 0.7, 0);
    renderer.render(scene, camera);
  }

  if (!reduceMotion) start();
}

/* ---------------------------------------------------------
   Stack: an interactive, connected 3D graph
--------------------------------------------------------- */
const CATEGORIES = {
  language: { label: "Language", color: 0x6fd6e8 },
  frontend: { label: "Frontend", color: 0x6fd6e8 },
  backend: { label: "Backend", color: 0x6fd6e8 },
  data: { label: "Data", color: 0xe8dcc4 },
  systems: { label: "Systems", color: 0x8d98a6 },
  security: { label: "Security", color: 0xe8dcc4 },
  ai: { label: "AI", color: 0xe8dcc4 },
  craft: { label: "Craft", color: 0x6fd6e8 }
};

const STACK = [
  { name: "Python", cat: "language", desc: "The language behind most of my back-ends, scripts and small tools." },
  { name: "JavaScript", cat: "language", desc: "Interfaces, interactions, and the browser side of every project." },
  { name: "TypeScript", cat: "language", desc: "Types on the front-end, mostly through Next.js projects." },
  { name: "Next.js", cat: "frontend", desc: "The framework under Star.study, routing, rendering and the interface." },
  { name: "HTML", cat: "frontend", desc: "Structure first. The layer everything else is built on." },
  { name: "CSS", cat: "frontend", desc: "Layout, motion and the visual system, including this site." },
  { name: "Three.js", cat: "frontend", desc: "WebGL scenes and interactions: the objects on this page." },
  { name: "Flask", cat: "backend", desc: "Python back-ends for Lumify, the CRM and smaller services." },
  { name: "Cloudflare Workers", cat: "backend", desc: "Small edge back-ends when a full server is more than the job needs." },
  { name: "SQLite", cat: "data", desc: "The database in most of my self-hosted projects, small, fast, local." },
  { name: "Linux", cat: "systems", desc: "My daily environment, and the thing I keep learning underneath." },
  { name: "Bash", cat: "systems", desc: "Automation, setup scripts and the glue between tools." },
  { name: "Git", cat: "systems", desc: "Version control for everything, from experiments to shipped work." },
  { name: "Docker", cat: "systems", desc: "Packaging services so they run the same way everywhere." },
  { name: "Networking", cat: "security", desc: "Protocols, packet flow and topology, the ground security sits on." },
  { name: "Pentesting labs", cat: "security", desc: "Offensive practice: web exploitation, enumeration, privilege escalation." },
  { name: "Reverse engineering", cat: "systems", desc: "Taking software apart to understand how it really works." },
  { name: "Operating systems", cat: "systems", desc: "Processes, memory and the boundary between software and hardware." },
  { name: "TryHackMe", cat: "security", desc: "Guided rooms and labs that keep the security side sharp." },
  { name: "Hack The Box", cat: "security", desc: "Harder, less guided machines, enumeration and exploitation." },
  { name: "Figma", cat: "craft", desc: "Where interfaces start, before any of the code exists." },
  { name: "Rust", cat: "language", desc: "Systems-level work and performance-critical code." },
  { name: "C", cat: "language", desc: "Low-level programming and understanding how machines really run." },
  { name: "C++", cat: "language", desc: "Performance-focused software and deeper systems work." },
  { name: "SQL", cat: "language", desc: "Querying and shaping data across projects." },
  { name: "PowerShell", cat: "systems", desc: "Automation and administration on Windows environments." },
  { name: "React", cat: "frontend", desc: "Component-driven interfaces, including Blacksite." },
  { name: "FastAPI", cat: "backend", desc: "Python back-ends with typed, async APIs." },
  { name: "SQLAlchemy", cat: "data", desc: "Python ORM for structured, relational data models." },
  { name: "Wireshark", cat: "systems", desc: "Capturing and reading network traffic by hand." },
  { name: "Ethical hacking", cat: "security", desc: "Offensive concepts practiced in controlled labs." },
  { name: "Application security", cat: "security", desc: "Input handling, auth and what an attacker sees first." },
  { name: "Local LLMs", cat: "ai", desc: "Running and experimenting with models on my own hardware." },
  { name: "AI agents", cat: "ai", desc: "Agent loops, tool use and automation built from the inside." }
];

const STACK_EDGES = [
  ["Python", "Flask"],
  ["Python", "SQLite"],
  ["Flask", "SQLite"],
  ["Flask", "Docker"],
  ["Python", "Bash"],
  ["JavaScript", "TypeScript"],
  ["TypeScript", "Next.js"],
  ["JavaScript", "Next.js"],
  ["Next.js", "HTML"],
  ["HTML", "CSS"],
  ["Next.js", "CSS"],
  ["JavaScript", "Three.js"],
  ["Three.js", "CSS"],
  ["Next.js", "Cloudflare Workers"],
  ["Cloudflare Workers", "Docker"],
  ["Git", "Docker"],
  ["Git", "Linux"],
  ["Linux", "Bash"],
  ["Linux", "Docker"],
  ["Linux", "Networking"],
  ["Linux", "Operating systems"],
  ["Networking", "Pentesting labs"],
  ["Networking", "TryHackMe"],
  ["Networking", "Hack The Box"],
  ["Pentesting labs", "TryHackMe"],
  ["Pentesting labs", "Hack The Box"],
  ["Reverse engineering", "Linux"],
  ["Reverse engineering", "Operating systems"],
  ["Networking", "Cloudflare Workers"],
  ["Figma", "CSS"],
  ["Figma", "HTML"],
  ["SQLite", "Next.js"],
  ["Python", "Rust"],
  ["Rust", "C"],
  ["C", "C++"],
  ["SQL", "SQLite"],
  ["SQL", "Python"],
  ["PowerShell", "Bash"],
  ["PowerShell", "Linux"],
  ["React", "TypeScript"],
  ["React", "Next.js"],
  ["FastAPI", "Python"],
  ["FastAPI", "Flask"],
  ["SQLAlchemy", "SQL"],
  ["SQLAlchemy", "Python"],
  ["Wireshark", "Networking"],
  ["Ethical hacking", "Pentesting labs"],
  ["Application security", "Ethical hacking"],
  ["Local LLMs", "AI agents"],
  ["AI agents", "Python"]
];

function labelTexture(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;

  const context = canvas.getContext("2d");
  context.clearRect(0, 0, 1024, 256);
  context.font = '500 54px "JetBrains Mono", ui-monospace, monospace';
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillStyle = "rgba(236, 238, 246, 0.78)";
  context.fillText(text, 8, 132);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function mountStack(container, ui) {
  if (!container || !ui || !ui.panel) return false;

  const renderer = makeRenderer(container, (isMobileWidth() || lowPower) ? 1 : 1.5);
  if (!renderer) return false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 15.5);

  const group = new THREE.Group();
  scene.add(group);

  const nodes = [];
  const hitTargets = [];
  const edges = [];

  /* Fibonacci sphere, flattened slightly on z for a readable field */
  const golden = Math.PI * (3 - Math.sqrt(5));
  const radius = 5.1;
  const indexByName = new Map();

  STACK.forEach((item, index) => {
    const y = 1 - (index / (STACK.length - 1)) * 2;
    const ringRadius = Math.sqrt(1 - y * y);
    const theta = golden * index;

    const position = new THREE.Vector3(
      Math.cos(theta) * ringRadius * radius,
      y * radius * 0.86,
      Math.sin(theta) * ringRadius * radius * 0.62
    );

    const category = CATEGORIES[item.cat] || CATEGORIES.language;
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, isMobileWidth() ? 12 : 20, isMobileWidth() ? 10 : 20),
      new THREE.MeshBasicMaterial({ color: category.color })
    );
    node.position.copy(position);
    group.add(node);

    const halo = glowSprite(category.color, 0.86, 0.42);
    halo.position.copy(position);
    group.add(halo);

    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: labelTexture(item.name),
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    label.center.set(0, 0.5);
    label.position.set(position.x + 0.26, position.y + 0.2, position.z);
    label.scale.set(2.15, 0.54, 1);
    group.add(label);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.copy(position);
    hit.userData.index = index;
    group.add(hit);
    hitTargets.push(hit);

    const entry = {
      data: item,
      category,
      node,
      halo,
      label,
      hit,
      position,
      hover: 0
    };

    node.userData.entry = entry;
    label.userData.entry = entry;
    nodes.push(entry);
    indexByName.set(item.name, entry);
  });

  STACK_EDGES.forEach(([from, to]) => {
    const a = indexByName.get(from);
    const b = indexByName.get(to);
    if (!a || !b) return;

    const geometry = new THREE.BufferGeometry().setFromPoints([a.position, b.position]);
    const material = new THREE.LineBasicMaterial({
      color: 0x8d98a6,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const line = new THREE.Line(geometry, material);
    group.add(line);
    edges.push({ a: a.data.name, b: b.data.name, material, base: 0.13 });
  });

  const dust = new THREE.Points(
    particleShell(detail(320), 7.5, 12),
    new THREE.PointsMaterial({
      map: getGlowTexture(),
      color: PALE,
      size: 0.02,
      transparent: true,
      opacity: 0.34,
      alphaTest: 0.01,
      sizeAttenuation: true,
      depthWrite: false
    })
  );
  scene.add(dust);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(container);
  } else {
    window.addEventListener("resize", resize);
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null;
  let selected = null;

  const relatedTo = (name) =>
    STACK_EDGES.filter((edge) => edge[0] === name || edge[1] === name)
      .map((edge) => (edge[0] === name ? edge[1] : edge[0]))
      .slice(0, 3);

  const showEntry = (entry) => {
    if (!entry) return;

    const { data, category } = entry;
    ui.cat.textContent = category.label + " / " + STACK.length + " nodes";
    ui.name.textContent = data.name;
    ui.desc.textContent = data.desc;

    const tags = [category.label, ...relatedTo(data.name)];
    ui.tags.innerHTML = "";
    tags.forEach((tag) => {
      const li = document.createElement("li");
      li.textContent = tag;
      ui.tags.appendChild(li);
    });

    ui.panel.classList.remove("is-live");
    // restart the small entrance animation
    void ui.panel.offsetWidth;
    ui.panel.classList.add("is-live");
    if (ui.hint) ui.hint.classList.add("is-hidden");
  };

  const showDefault = () => {
    ui.cat.textContent = "Stack / " + STACK.length + " nodes";
    ui.name.textContent = "The ecosystem";
    ui.desc.textContent =
      "Everything I use sits in one connected graph, drag the field, hover a node, and you'll see what it is and where it fits.";
    ui.tags.innerHTML = "<li>Drag</li><li>Hover</li><li>Read</li>";
  };

  const setHovered = (entry) => {
    if (entry === hovered) return;
    hovered = entry;
    container.style.cursor = entry ? "pointer" : "grab";
    if (entry) {
      showEntry(entry);
    } else if (selected) {
      showEntry(selected);
    } else {
      showDefault();
    }
  };

  const pick = (clientX, clientY) => {
    const rect = container.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitTargets, false);
    return hits.length ? nodes[hits[0].object.userData.index] : null;
  };

  const drag = {
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    rotX: 0,
    rotY: 0,
    velocityX: 0,
    velocityY: 0
  };

  let spinOffset = 0;
  let spinTarget = 0;
  let spinVelocity = 0;

  container.addEventListener("pointerdown", (event) => {
    if (typeof event.button === "number" && event.button !== 0) return;

    if (event.pointerType !== "touch") {
      const entry = pick(event.clientX, event.clientY);
      if (entry) {
        selected = entry;
        setHovered(entry);
        return;
      }
    }

    drag.active = true;
    isDragging = true;
    drag.pointerId = event.pointerId;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.velocityX = 0;
    drag.velocityY = 0;
    container.classList.add("is-dragging");
    container.style.cursor = "grabbing";

    if (container.setPointerCapture) {
      try {
        container.setPointerCapture(event.pointerId);
      } catch (error) {
        /* optional */
      }
    }
  });

  container.addEventListener("pointermove", (event) => {
    if (drag.active && event.pointerId === drag.pointerId) {
      const dx = event.clientX - drag.lastX;
      const dy = event.clientY - drag.lastY;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      spinOffset += dx * 0.006;
      drag.rotX = Math.max(-0.9, Math.min(0.9, drag.rotX + dy * 0.004));
      spinVelocity = dx * 0.0009;
      return;
    }

    setHovered(pick(event.clientX, event.clientY));
  });

  const endStackDrag = (event) => {
    if (!drag.active) return;
    if (event && event.pointerId !== undefined && event.pointerId !== drag.pointerId) {
      return;
    }
    drag.active = false;
    isDragging = false;
    container.classList.remove("is-dragging");
    container.style.cursor = hovered ? "pointer" : "grab";
    if (container.releasePointerCapture && drag.pointerId !== null) {
      try {
        container.releasePointerCapture(drag.pointerId);
      } catch (error) {
        /* already released */
      }
    }
    drag.pointerId = null;
  };

  container.addEventListener("pointerup", endStackDrag);
  container.addEventListener("pointercancel", endStackDrag);

  container.addEventListener("pointerleave", () => {
    if (drag.active) return;
    selected = null;
    if (hovered) {
      hovered = null;
      container.style.cursor = "grab";
      showDefault();
    }
    spinTarget = 0;
  });

  const localPointer = { x: 0, y: 0, tx: 0, ty: 0 };

  container.addEventListener("pointermove", (event) => {
    const rect = container.getBoundingClientRect();
    localPointer.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    localPointer.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  });

  const clock = new THREE.Clock();
  let frameId = 0;

  const animate = () => {
    frameId = window.requestAnimationFrame(animate);

    const pace = reduceMotion ? 0.25 : 1;
    const time = clock.getElapsedTime();

    spinTarget = hovered || drag.active ? 0 : 0.06;
    spinOffset += spinTarget * 0.016 + spinVelocity;
    spinVelocity *= 0.94;

    localPointer.x += (localPointer.tx - localPointer.x) * 0.05;
    localPointer.y += (localPointer.ty - localPointer.y) * 0.05;

    group.rotation.y = spinOffset + localPointer.x * 0.22;
    group.rotation.x = drag.rotX - localPointer.y * 0.16 + Math.sin(time * 0.24 * pace) * 0.05;

    nodes.forEach((entry, index) => {
      const target = entry === hovered ? 1 : 0;
      entry.hover += (target - entry.hover) * 0.14;

      const scale = 1 + entry.hover * 1.3;
      entry.node.scale.setScalar(scale);
      entry.halo.scale.setScalar(0.86 + entry.hover * 1.3);
      entry.halo.material.opacity = 0.4 + entry.hover * 0.4;
      entry.label.material.opacity = 0.66 + entry.hover * 0.34;

      if (entry.hover > 0.02) {
        entry.label.position.y = entry.position.y + 0.2 + entry.hover * 0.06;
      }
    });

    edges.forEach((edge) => {
      const active =
        hovered && (edge.a === hovered.data.name || edge.b === hovered.data.name);
      const target = active ? 0.62 : edge.base;
      edge.material.opacity += (target - edge.material.opacity) * 0.12;
    });

    dust.rotation.y = time * 0.02 * pace;
    dust.rotation.x = Math.sin(time * 0.08 * pace) * 0.06;

    renderer.render(scene, camera);
  };

  const start = () => {
    if (frameId) return;
    clock.start();
    animate();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  watchVisibility(container, start, stop);
  start();
  return true;
}

/* ---------------------------------------------------------
   Band sculpture: procedural GPU particle system
   ~96k points, three analytic forms, morphed on scroll,
   displaced by a flow field and repelled by the pointer.
--------------------------------------------------------- */
const SCULPTURE_VERT = `
uniform float uTime;
uniform float uMorph;
uniform float uSize;
uniform float uPixelRatio;
uniform vec3 uPointer;
uniform float uPointerStrength;
uniform float uTurbulence;
uniform vec3 uShockPoint;
uniform float uShockTime;

varying vec3 vColor;
varying float vAlpha;

const float TAU = 6.28318530718;

vec3 shapeKnot(vec3 s) {
  float t = s.x * TAU;
  float w = 1.08 + 0.4 * cos(3.0 * t);
  return vec3(w * cos(2.0 * t), w * sin(2.0 * t), 0.42 * sin(3.0 * t));
}

vec3 shapeSphere(vec3 s) {
  float y = 1.0 - 2.0 * s.x;
  float ring = sqrt(max(0.0, 1.0 - y * y));
  float a = s.y * TAU;
  return vec3(cos(a) * ring, y, sin(a) * ring) * 1.45;
}

vec3 shapeDisc(vec3 s) {
  float rr = 0.3 + 1.7 * pow(s.z, 0.7);
  float a = s.y * TAU + rr * 2.6;
  float thickness = (s.x - 0.5) * 0.16 * (1.15 - rr * 0.35);
  return vec3(cos(a) * rr, thickness, sin(a) * rr);
}

vec3 shapeAt(float index, vec3 s) {
  if (index < 1.0) return shapeKnot(s);
  if (index < 2.0) return shapeSphere(s);
  return shapeDisc(s);
}

void main() {
  vec3 s = position;

  float m = clamp(uMorph, 0.0, 2.0);
  float base = min(floor(m), 1.0);
  float blend = smoothstep(0.0, 1.0, m - base);

  vec3 a = shapeAt(base, s);
  vec3 b = shapeAt(base + 1.0, s);
  vec3 p = mix(a, b, blend);

  /* give the forms grain so they breathe instead of reading as meshes */
  p += (s - 0.5) * 0.075;

  float t = uTime;
  vec3 flow = vec3(
    sin(p.y * 1.7 + t * 0.7) + sin(p.z * 2.3 - t * 0.4),
    sin(p.z * 1.9 - t * 0.55) + sin(p.x * 2.5 + t * 0.35),
    sin(p.x * 2.1 + t * 0.45) + sin(p.y * 2.7 - t * 0.3)
  ) * 0.5;

  float grain = 0.35 + 0.65 * fract(s.x * 7.13 + s.y * 3.31);
  p += flow * uTurbulence * grain;

  /* pointer pushes the cloud aside in 3D, so it keeps following
     the cursor even when the cloud is rotated sideways */
  vec3 d = p - uPointer;
  float dist = length(d) + 0.0001;
  float push = exp(-dist * dist * 1.6) * uPointerStrength;
  p += (d / dist) * push;

  /* click sends a decaying ripple through the cloud */
  vec3 sd = p - uShockPoint;
  float sdist = length(sd) + 0.001;
  float age = max(0.0, uTime - uShockTime);
  float wave =
    sin(age * 7.0 - sdist * 3.2) * exp(-age * 1.8) * exp(-sdist * 0.5);
  p += (sd / sdist) * wave * 0.35;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float rnd = fract(s.z * 5.7 + s.x * 2.1);
  float depthScale = 6.0 / max(1.0, -mv.z);
  gl_PointSize = clamp(
    uSize * (0.6 + 0.9 * rnd) * depthScale * uPixelRatio,
    1.0,
    14.0
  );

  vec3 violet = vec3(0.482, 0.42, 1.0);
  vec3 blue = vec3(0.357, 0.549, 1.0);
  vec3 pale = vec3(0.9, 0.91, 0.97);

  float k = fract(s.y * 4.7 + s.x * 1.9);
  vec3 tone = mix(violet, blue, smoothstep(0.1, 0.72, k));
  vColor = mix(tone, pale, smoothstep(0.78, 1.0, k) * 0.75);

  vAlpha = (0.28 + 0.6 * fract(s.z * 9.7)) * smoothstep(16.0, 4.0, -mv.z);
}
`;

const SCULPTURE_FRAG = `
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);

  if (d > 0.5) discard;

  float glow = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, glow * glow * vAlpha);
}
`;

function mountSculpture(container) {
  if (!container) return false;

  const renderer = makeRenderer(container, (isMobileWidth() || lowPower) ? 1 : 1.5);
  if (!renderer) return false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
  camera.position.set(0, 0, 5.8);

  const count = lowPower ? 26000 : window.innerWidth < 900 ? 48000 : 96000;
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < seeds.length; i += 1) seeds[i] = Math.random();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));

  const uniforms = {
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uSize: { value: lowPower ? 1.8 : 2.1 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uPointer: { value: new THREE.Vector3(80, 80, 0) },
    uPointerStrength: { value: 0 },
    uTurbulence: { value: 0.16 },
    uShockPoint: { value: new THREE.Vector3(80, 80, 0) },
    uShockTime: { value: -100 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SCULPTURE_VERT,
    fragmentShader: SCULPTURE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  const core = glowSprite(VIOLET, 7.2, 0.16);
  core.position.z = -1.8;
  scene.add(core);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    uniforms.uPixelRatio.value = renderer.getPixelRatio();

    if (reduceMotion) renderer.render(scene, camera);
  };

  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(container);
  } else {
    window.addEventListener("resize", resize);
  }

  /* Map the pointer onto the z = 0 plane in the cloud's local space,
     so the repulsion keeps following the cursor after the cloud is spun */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2(0, 0);
  const pointerTarget = new THREE.Vector3(80, 80, 0);
  const hitPoint = new THREE.Vector3();
  let pointerInside = false;

  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

  const projectPointer = () => {
    raycaster.setFromCamera(ndc, camera);

    if (raycaster.ray.intersectPlane(plane, hitPoint)) {
      points.updateMatrixWorld();
      pointerTarget.copy(points.worldToLocal(hitPoint));
    }
  };

  container.addEventListener("pointermove", (event) => {
    const rect = container.getBoundingClientRect();
    ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    pointerInside = true;
    uniforms.uPointerStrength.value = 0.85;
    projectPointer();
  });

  container.addEventListener("pointerleave", () => {
    pointerInside = false;
    uniforms.uPointerStrength.value = 0;
  });

  container.addEventListener("pointerdown", (event) => {
    const rect = container.getBoundingClientRect();
    ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (raycaster.ray.intersectPlane(plane, hitPoint)) {
      points.updateMatrixWorld();
      uniforms.uShockPoint.value.copy(points.worldToLocal(hitPoint));
      uniforms.uShockTime.value = uniforms.uTime.value;
    }
  });

  const drag = {
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    rotX: 0,
    rotY: 0,
    velocityX: 0,
    velocityY: 0
  };

  attachDrag(container, points, drag);

  const clock = new THREE.Clock();
  let frameId = 0;
  let lastScroll = window.scrollY;
  let impulse = 0;

  const animate = () => {
    frameId = window.requestAnimationFrame(animate);

    const pace = reduceMotion ? 0.25 : 1;
    const time = clock.getElapsedTime();

    const progress = scrollProgress(container);
    const jump = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    impulse += Math.max(-1, Math.min(1, jump * 0.002));
    impulse *= 0.92;

    const follow = reduceMotion ? 0 : 1;
    pointer.x += (pointer.targetX * follow - pointer.x) * 0.05;
    pointer.y += (pointer.targetY * follow - pointer.y) * 0.05;

    if (!drag.active) {
      drag.velocityY *= 0.94;
      drag.velocityX *= 0.94;
      drag.rotY += drag.velocityY;
      drag.rotX = Math.max(-0.9, Math.min(0.9, drag.rotX + drag.velocityX));
    }

    // dynamic rotation: drag + auto-spin + gentle mouse gravity
    const spin = time * 0.1 * pace + drag.rotY;
    const tilt = Math.sin(time * 0.22 * pace) * 0.08 + drag.rotX * 0.4;
    const mouseGravity = (pointer.x - 80) * 0.02 + (pointer.y - 80) * 0.02;
    points.rotation.y = spin + mouseGravity;
    points.rotation.x = tilt - mouseGravity;
    points.rotation.z = Math.cos(time * 0.15 * pace) * 0.03;

    /* morph between forms + turbulence + pointer repulsion */
    const phase = progress * 1.2 + time * 0.025 * pace;
    const wrapped = ((phase % 2) + 2) % 2;

    uniforms.uTime.value = time;
    uniforms.uMorph.value = 2 * Math.abs(wrapped - 1);
    uniforms.uTurbulence.value =
      0.14 + Math.abs(impulse) * 0.55 + Math.sin(time * 0.5 * pace) * 0.03;
    // stronger pointer repulsion when inside, falls off gently
    const ptrDist = Math.hypot(pointer.x - 80, pointer.y - 80);
    const ptrInfluence = ptrDist < 100 ? Math.max(0, 1 - ptrDist / 100) : 0;
    uniforms.uPointer.value.lerp(pointerTarget, 0.09 * (1 + ptrInfluence * 1.5));

    // dynamic color shift - driven by time and pointer, via existing uniforms
    uniforms.uTime.value = time;
    uniforms.uPointer.value.lerp(pointerTarget, 0.09);
    // subtle pulsing of the base tone through the existing morph knob
    uniforms.uMorph.value = 0.5 + 0.5 * Math.sin(time * 0.15);
    // vColor is already computed per-fragment from the original shader;
    // the uniforms above drive the existing color rhythm

    renderer.render(scene, camera);
  };

  const start = () => {
    if (frameId) return;
    clock.start();
    animate();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  watchVisibility(container, start, stop);

  if (reduceMotion) {
    points.rotation.set(-0.08, 0.4, 0);
    renderer.render(scene, camera);
  }

  if (!reduceMotion) start();
  return true;
}

/* ---------------------------------------------------------
   Neural: a transformer forward pass as a living diagram
--------------------------------------------------------- */
function mountNeural(container) {
  if (!container) return { run() {} };

  const renderer = makeRenderer(container, (isMobileWidth() || lowPower) ? 1 : 1.5);

  if (!renderer) {
    container.classList.add("is-empty");
    return { run() {} };
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0.4, 9.8);

  const group = new THREE.Group();
  scene.add(group);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const layers = [
    { x: -4.7, count: 5, hex: 0x8d98a6, radius: 0.042 },
    { x: -3.2, count: 6, hex: 0x6fd6e8, radius: 0.068 },
    { x: -1.55, count: 6, hex: 0x6fd6e8, radius: 0.08 },
    { x: 0.15, count: 6, hex: 0x6fd6e8, radius: 0.08 },
    { x: 1.95, count: 8, hex: 0x6fd6e8, radius: 0.068 },
    { x: 3.8, count: 5, hex: 0xe8dcc4, radius: 0.082 }
  ];

  const span = 2.7;
  const nodes = [];

  layers.forEach((layer, layerIndex) => {
    const step = layer.count > 1 ? span / (layer.count - 1) : 0;

    for (let i = 0; i < layer.count; i += 1) {
      const anchor = new THREE.Vector3(
        layer.x + (Math.random() - 0.5) * 0.1,
        span / 2 - i * step + (Math.random() - 0.5) * 0.06,
        (Math.random() - 0.5) * 0.55
      );
      nodes.push({
        layer: layerIndex,
        hex: layer.hex,
        radius: layer.radius,
        pulse: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2,
        active: 0,
        basePos: anchor,
        pos: anchor.clone()
      });
    }
  });

  /* Wires between every pair of neighbouring layers, thinned unevenly */
  const edges = [];

  for (let layer = 0; layer < layers.length - 1; layer += 1) {
    const from = nodes.filter((node) => node.layer === layer);
    const to = nodes.filter((node) => node.layer === layer + 1);

    from.forEach((a) => {
      to.forEach((b) => {
        if (Math.random() < 0.34) return;
        edges.push([a, b]);
      });
    });
  }

  const wirePositions = new Float32Array(edges.length * 6);
  const wireColors = new Float32Array(edges.length * 6);

  edges.forEach(([a, b], i) => {
    wirePositions.set([a.pos.x, a.pos.y, a.pos.z, b.pos.x, b.pos.y, b.pos.z], i * 6);

    color.setHex(a.hex);
    wireColors.set([color.r * 0.45, color.g * 0.45, color.b * 0.45], i * 6);
    color.setHex(b.hex);
    wireColors.set([color.r * 0.45, color.g * 0.45, color.b * 0.45], i * 6 + 3);
  });

  const wireGeometry = new THREE.BufferGeometry();
  wireGeometry.setAttribute("position", new THREE.BufferAttribute(wirePositions, 3));
  wireGeometry.setAttribute("color", new THREE.BufferAttribute(wireColors, 3));

  const wires = new THREE.LineSegments(
    wireGeometry,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  group.add(wires);

  /* Residual stream: two arcs running around the whole stack */
  [-1, 1].forEach((side) => {
    const arc = [];

    for (let i = 0; i <= 72; i += 1) {
      const t = i / 72;
      arc.push(
        new THREE.Vector3(
          -4.95 + t * 9.15,
          Math.sin(t * Math.PI) * 0.42 * side + 1.6 * side,
          -0.9
        )
      );
    }

    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(arc),
        new THREE.LineBasicMaterial({
          color: 0x6fd6e8,
          transparent: true,
          opacity: 0.3,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );
  });

  /* Nodes: one instanced sphere each, coloured by layer */
  const nodeMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }),
    nodes.length
  );
  nodeMesh.frustumCulled = false;
  nodeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  nodes.forEach((node, i) => {
    nodeMesh.setColorAt(i, color.setHex(node.hex));
  });

  if (nodeMesh.instanceColor) nodeMesh.instanceColor.needsUpdate = true;
  group.add(nodeMesh);

  /* Pulses riding the wires, like activations through the block */
  const pulseCount = lowPower ? 42 : 96;
  const pulsePositions = new Float32Array(pulseCount * 3);
  const pulseColors = new Float32Array(pulseCount * 3);
  const pulses = [];

  for (let i = 0; i < pulseCount; i += 1) {
    pulses.push({
      edge: edges[(Math.random() * edges.length) | 0],
      t: Math.random(),
      speed: 0.4 + Math.random() * 1.2
    });
  }

  const pulseGeometry = new THREE.BufferGeometry();
  pulseGeometry.setAttribute("position", new THREE.BufferAttribute(pulsePositions, 3));
  pulseGeometry.setAttribute("color", new THREE.BufferAttribute(pulseColors, 3));

  const pulseField = new THREE.Points(
    pulseGeometry,
    new THREE.PointsMaterial({
      map: getGlowTexture(),
      size: 0.05,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      alphaTest: 0.01,
      depthWrite: false,
      sizeAttenuation: true
    })
  );
  pulseField.frustumCulled = false;
  group.add(pulseField);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(container);
  } else {
    window.addEventListener("resize", resize);
  }

  const drag = {
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    rotX: 0,
    rotY: 0,
    velocityX: 0,
    velocityY: 0
  };

  attachDrag(container, group, drag);

  const placeNode = (node, index, boost) => {
    node.pulse += 0.014 * boost;
    node.active *= 0.955;

    const scale = node.radius * (1 + Math.sin(node.pulse) * 0.32 + node.active * 1.8);

    dummy.position.copy(node.pos);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    nodeMesh.setMatrixAt(index, dummy.matrix);
  };

  const draw = (time, delta) => {
    /* Slow morph: nodes breathe around their anchors; wires follow */
    const morph = time * 0.32;
    nodes.forEach((node) => {
      node.pos.x = node.basePos.x + Math.sin(morph + node.phase) * 0.06;
      node.pos.y = node.basePos.y + Math.cos(morph * 0.8 + node.phase) * 0.075;
      node.pos.z = node.basePos.z + Math.sin(morph * 0.6 + node.phase * 1.4) * 0.1;
    });
    edges.forEach(([a, b], i) => {
      wirePositions[i * 6] = a.pos.x;
      wirePositions[i * 6 + 1] = a.pos.y;
      wirePositions[i * 6 + 2] = a.pos.z;
      wirePositions[i * 6 + 3] = b.pos.x;
      wirePositions[i * 6 + 4] = b.pos.y;
      wirePositions[i * 6 + 5] = b.pos.z;
    });
    wireGeometry.attributes.position.needsUpdate = true;

    nodes.forEach((node, i) => placeNode(node, i, delta * 60));
    nodeMesh.instanceMatrix.needsUpdate = true;

    pulses.forEach((pulse, i) => {
      pulse.t += pulse.speed * delta;

      if (pulse.t > 1) {
        pulse.t = 0;
        pulse.edge = edges[(Math.random() * edges.length) | 0];
      }

      const t = Math.max(0, pulse.t);
      const [a, b] = pulse.edge;

      pulsePositions[i * 3] = a.pos.x + (b.pos.x - a.pos.x) * t;
      pulsePositions[i * 3 + 1] = a.pos.y + (b.pos.y - a.pos.y) * t;
      pulsePositions[i * 3 + 2] = a.pos.z + (b.pos.z - a.pos.z) * t;

      const fade = pulse.t < 0 ? 0.15 : Math.sin(t * Math.PI);
      color.setHex(0xcfe0ee).multiplyScalar(0.2 + fade * 1.6);

      pulseColors[i * 3] = color.r;
      pulseColors[i * 3 + 1] = color.g;
      pulseColors[i * 3 + 2] = color.b;
    });

    pulseGeometry.attributes.position.needsUpdate = true;
    pulseGeometry.attributes.color.needsUpdate = true;

    const follow = reduceMotion ? 0 : 1;
    pointer.x += (pointer.targetX * follow - pointer.x) * 0.05;
    pointer.y += (pointer.targetY * follow - pointer.y) * 0.05;

    if (!drag.active) {
      drag.velocityX *= 0.94;
      drag.velocityY *= 0.94;
      drag.rotX = Math.max(-0.6, Math.min(0.6, drag.rotX + drag.velocityX));
      drag.rotY += drag.velocityY;
    }

    group.rotation.y =
      Math.max(-0.7, Math.min(0.7, drag.rotY)) +
      pointer.x * 0.26 +
      Math.sin(time * 0.12) * 0.05;
    group.rotation.x = drag.rotX * 0.5 - pointer.y * 0.16;
  };

  const run = () => {
    if (reduceMotion) {
      draw(0, 0);
      renderer.render(scene, camera);
      return;
    }

    pulses.forEach((pulse) => {
      pulse.edge = edges[(Math.random() * edges.length) | 0];
      pulse.t = -Math.random() * 0.5;
      pulse.speed = 0.5 + Math.random() * 1.2;
    });

    nodes.forEach((node) => {
      node.active = Math.max(node.active, Math.random() * 0.6);
      node.pulse += 0.4 + Math.random() * 0.6;
    });
  };

  /* Run the forward pass on an actual tap/click, not on a drag or scroll. */
  let neuralDownX = 0;
  let neuralDownY = 0;
  let neuralDownTime = 0;
  let neuralMoved = false;

  container.addEventListener("pointerdown", (event) => {
    neuralDownX = event.clientX;
    neuralDownY = event.clientY;
    neuralDownTime = Date.now();
    neuralMoved = false;
  });

  container.addEventListener("pointermove", (event) => {
    if (Math.hypot(event.clientX - neuralDownX, event.clientY - neuralDownY) > 8) {
      neuralMoved = true;
    }
  });

  container.addEventListener("pointerup", () => {
    if (!neuralMoved && Date.now() - neuralDownTime < 450) {
      run();
    }
  });

  const clock = new THREE.Clock();
  let frameId = 0;

  const animate = () => {
    frameId = window.requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05) * (reduceMotion ? 0.25 : 1);

    draw(clock.elapsedTime, delta);
    renderer.render(scene, camera);
  };

  const start = () => {
    if (frameId) return;
    animate();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  watchVisibility(container, start, stop);

  if (reduceMotion) {
    draw(0, 0);
    renderer.render(scene, camera);
  }

  if (!reduceMotion) start();

  return { run };
}

/* ---------------------------------------------------------
   Neural panel: next-token illustration, honestly labelled
--------------------------------------------------------- */
function setupNeuralPanel(runButton, tokenEl, barsEl, onRun) {
  if (!barsEl || !tokenEl) return null;

  const candidates = [
    { token: "build it", weight: 41 },
    { token: "break it", weight: 24 },
    { token: "read it", weight: 16 },
    { token: "measure it", weight: 11 },
    { token: "ask", weight: 8 }
  ];

  const render = (list) => {
    barsEl.innerHTML = "";

    list.forEach((item) => {
      const row = document.createElement("li");
      row.className = "neural-bar";

      const label = document.createElement("span");
      label.className = "neural-bar-token mono";
      label.textContent = item.token;

      const track = document.createElement("span");
      track.className = "neural-bar-track";

      const fill = document.createElement("span");
      fill.className = "neural-bar-fill";
      fill.style.setProperty("--w", item.weight + "%");
      track.appendChild(fill);

      const value = document.createElement("span");
      value.className = "neural-bar-pct mono";
      value.textContent = item.weight + "%";

      row.append(label, track, value);
      barsEl.appendChild(row);
    });
  };

  render(candidates);

  const run = () => {
    const raw = candidates.map(() => 0.55 + Math.random() * 0.9);
    const total = raw.reduce((sum, value) => sum + value, 0);

    const list = candidates.map((item, i) => ({
      token: item.token,
      weight: Math.round((raw[i] / total) * 100)
    }));

    let best = 0;
    list.forEach((item, i) => {
      if (item.weight > list[best].weight) best = i;
    });

    tokenEl.textContent = list[best].token;
    render(list);

    if (onRun) onRun();
  };

  if (runButton) runButton.addEventListener("click", run);

  return { run };
}

/* ---------------------------------------------------------
   Site-wide particle field: 3D dust drifting over every section
--------------------------------------------------------- */
function mountField(container) {
  if (!container) return;

  const renderer = makeRenderer(container, (isMobileWidth() || lowPower) ? 1 : 1.5);
  if (!renderer) {
    container.remove();
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 90);
  const baseZ = 9.6;
  camera.position.set(0, 0, baseZ);

  const group = new THREE.Group();
  scene.add(group);

  const palette = [VIOLET, VIOLET, BLUE, PALE];
  const compact = window.innerWidth <= 760 || lowPower;
  const mobileFactor = window.innerWidth <= 760 ? 0.33 : 0.55;
  const budget = (count) => Math.round(count * (compact ? mobileFactor : 1));

  /* Two depth layers: fine dust far away, bigger motes up close */
  const cloud = (count, minZ, maxZ, spread, size, opacity) => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const color = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = (Math.random() - 0.5) * spread * 0.82;
      positions[i * 3 + 2] = minZ + Math.random() * (maxZ - minZ);

      color.setHex(palette[(Math.random() * palette.length) | 0]);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;

      speeds[i] = 0.1 + Math.random() * 0.22;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        map: getGlowTexture(),
        size,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        alphaTest: 0.01,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );

    group.add(points);
    return { points, geometry, positions, speeds, count, spread };
  };

  const far = cloud(budget(900), -13, -2, 26, 0.085, 0.5);
  const near = cloud(budget(240), -2, 3, 14, 0.07, 0.55);

  /* A few soft bokeh lights so the depth actually reads */
  const bokeh = [];
  const bokehCount = compact ? 2 : 11;

  for (let i = 0; i < bokehCount; i += 1) {
    const sprite = glowSprite(
      i % 3 === 0 ? BLUE : VIOLET,
      0.5 + Math.random() * 0.7,
      0.09 + Math.random() * 0.05
    );
    sprite.position.set(
      (Math.random() - 0.5) * 24,
      (Math.random() - 0.5) * 15,
      -8 + Math.random() * 9
    );
    sprite.userData.baseY = sprite.position.y;
    sprite.userData.phase = Math.random() * Math.PI * 2;
    sprite.userData.drift = 0.12 + Math.random() * 0.2;
    bokeh.push(sprite);
    group.add(sprite);
  }

  const resize = () => {
    const width = container.clientWidth || window.innerWidth || 1;
    const height = container.clientHeight || window.innerHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (reduceMotion) renderer.render(scene, camera);
  };

  resize();
  window.addEventListener("resize", resize);

  const clock = new THREE.Clock();
  let frameId = 0;
  let lastTime = 0;

  const animate = () => {
    frameId = window.requestAnimationFrame(animate);

    const pace = reduceMotion ? 0.3 : 1;
    const time = clock.getElapsedTime();
    const delta = Math.min(0.05, Math.max(0, time - lastTime));
    lastTime = time;

    /* Keep the field stable while scrolling: no scroll-based dolly or inertia */
    const follow = reduceMotion ? 0 : 1;
    pointer.x += (pointer.targetX * follow - pointer.x) * 0.04;
    pointer.y += (pointer.targetY * follow - pointer.y) * 0.04;

    camera.position.x = pointer.x * 0.8;
    camera.position.y = -pointer.y * 0.5;
    camera.position.z = baseZ;
    camera.lookAt(0, 0, -2);

    group.rotation.y = time * 0.014 * pace;
    group.rotation.x =
      Math.sin(time * 0.05 * pace) * 0.05 + pointer.y * 0.06;

    /* Near motes slowly climb, wrapping back to the bottom */
    const positions = near.positions;

    for (let i = 0; i < near.count; i += 1) {
      const index = i * 3 + 1;
      positions[index] += near.speeds[i] * delta * pace * 0.6;
      if (positions[index] > near.spread * 0.41) {
        positions[index] -= near.spread * 0.82;
      }
    }

    near.geometry.attributes.position.needsUpdate = true;
    far.points.rotation.z = time * 0.004 * pace;
    far.points.material.opacity = 0.44 + Math.sin(time * 0.6 * pace) * 0.06;

    bokeh.forEach((sprite) => {
      const { baseY, phase, drift } = sprite.userData;
      sprite.position.y = baseY + Math.sin(time * drift * pace + phase) * 1.2;
      sprite.material.opacity = 0.1 + Math.sin(time * 0.5 * pace + phase) * 0.03;
    });

    renderer.render(scene, camera);
  };

  const start = () => {
    if (frameId) return;
    clock.start();
    animate();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  watchVisibility(container, start, stop);

  if (reduceMotion) {
    group.rotation.set(0.05, 0.3, 0);
    renderer.render(scene, camera);
  }

  if (!reduceMotion) start();
}

/* ---------------------------------------------------------
   System map: a small solar system that navigates the site
--------------------------------------------------------- */
const SYSTEM = [
  {
    id: "projects",
    name: "Projects",
    color: 0x6fd6e8,
    radius: 0.42,
    orbit: 2.1,
    speed: 0.18,
    phase: 4.5,
    kicker: "Destination 01 · Projects",
    desc: "Nine real builds: a mapping app, a study platform, an anti-bullying site, a media player, a CRM and more.",
    items: [
      "Map Engine, Cesium · geospatial",
      "Star.buddy, Next.js · TypeScript",
      "Nasilje nije šala, HTML · CSS · JS",
      "Lumify, Flask · Vanilla JS",
      "CRM, Flask · Python"
    ],
    link: "#work",
    cta: "See the work"
  },
  {
    id: "skills",
    name: "Skills",
    color: 0x6fd6e8,
    radius: 0.38,
    orbit: 2.94,
    speed: 0.14,
    phase: 1.8,
    moons: 1,
    kicker: "Destination 03 · Skills",
    desc: "The stack as one connected graph, languages, frontend, backend, data, systems and security.",
    items: [
      "Python · Flask · SQLite",
      "JavaScript · TypeScript · Next.js",
      "Three.js · HTML · CSS",
      "Linux · Bash · Git · Docker",
      "Cloudflare Workers"
    ],
    link: "#stack",
    cta: "Open the stack"
  },
  {
    id: "security",
    name: "Security",
    color: 0xe8dcc4,
    radius: 0.36,
    orbit: 3.92,
    speed: 0.10,
    phase: 4.4,
    ring: true,
    moons: 2,
    kicker: "Destination 05 · Security",
    desc: "Offensive labs and the layer underneath: web exploitation, networking and privilege escalation.",
    items: [
      "TryHackMe, /p/Zeroi",
      "Hack The Box, profile",
      "Networking & packet flow",
      "Reverse engineering"
    ],
    link: "#security",
    cta: "Security section"
  },
  {
    id: "about",
    name: "About",
    color: 0x6fd6e8,
    radius: 0.32,
    orbit: 5.04,
    speed: 0.07,
    phase: 4.4,
    moons: 1,
    kicker: "Destination 07 · About",
    desc: "Student developer across product and security, the interface, the type and the Flask or Next.js underneath.",
    items: ["Full-stack developer", "Student", "Python · TypeScript · Rust", "AI · Security · Full-stack"],
    link: "#about",
    cta: "About me"
  },
  {
    id: "contact",
    name: "Contact",
    color: 0xe8dcc4,
    radius: 0.3,
    orbit: 6.02,
    speed: 0.055,
    phase: 5.5,
    kicker: "Destination 08 · Contact",
    desc: "Open for 2026, a project, a half-idea, or a site that needs rebuilding.",
    items: ["krvavacanur@gmail.com", "GitHub, @IlZerolI", "Instagram, @anur_kc"],
    link: "#contact",
    cta: "Contact"
  },
  {
    id: "mapengine",
    name: "Map Engine",
    color: 0x6fd6e8,
    radius: 0.36,
    orbit: 2.52,
    speed: 0.16,
    phase: 1.5,
    ring: true,
    moons: 1,
    kicker: "Destination 02 · Map Engine",
    desc: "An interactive mapping app built with Cesium, geospatial visualization, search, clustering and camera controls.",
    items: ["Cesium", "Geospatial", "Search", "Clustering"],
    link: "#work",
    cta: "See it in the work"
  },
  {
    id: "design",
    name: "Design",
    color: 0x6fd6e8,
    radius: 0.32,
    orbit: 3.5,
    speed: 0.12,
    phase: 4.6,
    kicker: "Destination 04 · Design",
    desc: "Product and interface design, design systems, prototypes, type and layout.",
    items: ["Product & interface design", "Design systems", "Prototyping", "Type & layout"],
    link: "#about",
    cta: "What I do"
  },
  {
    id: "labs",
    name: "Labs",
    color: 0xe8dcc4,
    radius: 0.3,
    orbit: 4.48,
    speed: 0.085,
    phase: 4.3,
    moons: 1,
    kicker: "Destination 06 · Labs",
    desc: "Offensive practice on TryHackMe and Hack The Box, web exploitation, enumeration and privilege escalation.",
    items: ["TryHackMe, /p/Zeroi", "Hack The Box, profile", "Web exploitation", "Privilege escalation"],
    link: "#security",
    cta: "Security section"
  }
];

function setupSystem(ui) {
  if (!ui || !ui.stage || !ui.host || !ui.panel) return;

  let focusedIndex = -1;
  let pendingScrollEl = null;

  const selectById = (id) => {
    const index = SYSTEM.findIndex((item) => item.id === id);
    if (index < 0) return;

    const item = SYSTEM[index];
    focusedIndex = index;

    ui.kicker.textContent = item.kicker;
    ui.name.textContent = item.name;
    ui.desc.textContent = item.desc;
    ui.items.innerHTML = item.items.map((line) => "<li>" + line + "</li>").join("");
    ui.link.href = item.link;
    ui.link.innerHTML = item.cta + ' <span aria-hidden="true">↗</span>';
    ui.link.hidden = false;
    ui.reset.hidden = false;
    ui.hint.classList.add("is-hidden");

    ui.panel.classList.remove("is-live");
    void ui.panel.offsetWidth;
    ui.panel.classList.add("is-live");

    Array.from(ui.nav.children).forEach((button) => {
      button.classList.toggle("is-active", button.dataset.planet === id);
    });

    const target = document.querySelector(item.link);
    if (target) {
      if (reduceMotion) {
        try {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (error) {
          /* smooth scroll not supported */
        }
      } else {
        /* Fly to the planet first, open the section when the flight lands. */
        pendingScrollEl = target;
      }
    }
  };

  const reset = () => {
    focusedIndex = -1;
    pendingScrollEl = null;

    ui.kicker.textContent = "Jump to";
    ui.name.textContent = "Pick a section";
    ui.desc.textContent =
      "Fly to a planet to open that section.";
    ui.items.innerHTML = "";
    ui.link.hidden = true;
    ui.reset.hidden = true;
    ui.hint.classList.remove("is-hidden");

    Array.from(ui.nav.children).forEach((button) => {
      button.classList.remove("is-active");
    });
  };

  ui.nav.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-planet]");
    if (button) selectById(button.dataset.planet);
  });

  ui.reset.addEventListener("click", reset);

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && focusedIndex >= 0) reset();
  });

  const host = ui.host;

  /* Mobile-aware layout: scale the solar system and widen the camera so the
     planets stay inside a narrow portrait viewport instead of being cropped. */
  const isMobile = () => window.innerWidth < 768;
  const mobile = isMobile();
  const orbitScale = mobile ? 0.65 : 1;
  const cameraFov = mobile ? 62 : 42;
  const cameraZ = mobile ? 9.0 : 15.5;
  const cameraY = mobile ? 7.5 : 5.0;
  const hitScale = mobile ? 2.0 : 1;

  const renderer = makeRenderer(host, (isMobileWidth() || lowPower) ? 1 : 1.5);

  if (!renderer) {
    ui.stage.classList.add("is-empty");
    return;
  }

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(cameraFov, 1, 0.1, 140);
  camera.position.set(0, mobile ? 6.5 : 4.2, mobile ? 7.5 : 13.4);

  const system = new THREE.Group();
  system.frustumCulled = false;
  system.position.x = 2.5;
  system.position.y = 0.37;
  system.rotation.x = mobile ? 0.55 : 0.1;
  if (mobile) system.scale.setScalar(orbitScale);
  else system.scale.setScalar(0.82);
  scene.add(system);

  const sunGlow = glowSprite(0xe8dcc4, 2.1, 0.4);
  sunGlow.frustumCulled = false;
  system.add(sunGlow);

  // Small bright star disc with white-hot centre fading to bone at rim
  const sunTex = (function() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.42, 'rgba(255,248,232,1)');
    g.addColorStop(0.7, 'rgba(232,220,196,1)');
    g.addColorStop(1, 'rgba(232,220,196,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.66),
    new THREE.MeshBasicMaterial({
      map: sunTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  sun.position.set(2.5, 0.37, 0);
  sun.frustumCulled = false;
  scene.add(sun);


  scene.add(new THREE.AmbientLight(0x8d98a6, 1.1));

  const sunLight = new THREE.PointLight(0xe8dcc4, 120, 40, 2);
  sunLight.position.set(2.5, 0.37, 0);
  scene.add(sunLight);

  const rimLight = new THREE.PointLight(VIOLET, 60, 30, 2);
  rimLight.position.set(-6, 5, 7);
  scene.add(rimLight);

  /* Three star layers at different depths: camera drift gives real parallax */
  const starLayer = (count, zFar, zNear, size, opacity, color) => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = -20 + Math.random() * 48;
      positions[i * 3 + 1] = -10 + Math.random() * 24;
      positions[i * 3 + 2] = zFar + Math.random() * (zNear - zFar);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: getGlowTexture(),
        color,
        size,
        transparent: true,
        opacity,
        alphaTest: 0.01,
        sizeAttenuation: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    pts.frustumCulled = false;
    scene.add(pts);
    return pts;
  };
  const starFar = starLayer(detail(340), -34, -19, 0.085, 0.5, 0xcfe0ee);
  const starMid = starLayer(detail(170), -19, -10, 0.1, 0.42, 0x9db7d6);
  const starNear = starLayer(detail(56), -10, -3, 0.14, 0.26, 0x8d98a6);

  /* GPU snow in the hero: falling flakes with wind and a soft push from the cursor */
  let snowField = null;
  let snowUniforms = null;
  if (!reduceMotion) {
    const snowCount = mobile ? 90 : (lowPower ? 120 : 220);
    const seeds = new Float32Array(snowCount * 3);
    const flakeSpeeds = new Float32Array(snowCount);
    const flakeSizes = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i += 1) {
      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = Math.random();
      seeds[i * 3 + 2] = Math.random();
      flakeSpeeds[i] = 0.5 + Math.random() * 0.9;
      flakeSizes[i] = 1.4 + Math.random() * 2.2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
    snowGeo.setAttribute("aSpeed", new THREE.BufferAttribute(flakeSpeeds, 1));
    snowGeo.setAttribute("aSize", new THREE.BufferAttribute(flakeSizes, 1));
    snowUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uCursor: { value: new THREE.Vector3(2, 0, 0) }
    };
    const snowMat = new THREE.ShaderMaterial({
      uniforms: snowUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSpeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec3 uCursor;
        varying float vAlpha;
        void main() {
          float seed = position.x * 31.7 + position.y * 17.3 + position.z * 13.1;
          vec3 p;
          p.x = mix(-6.5, 21.0, position.x);
          p.z = mix(-6.0, 8.0, position.z);
          float fall = fract(position.y - uTime * (0.035 + aSpeed * 0.03));
          p.y = mix(9.5, -5.5, fall);
          p.x += sin(uTime * 0.32 + seed) * 0.5 + sin(seed * 0.7 + uTime * 0.11) * 0.5;
          p.z += cos(uTime * 0.24 + seed * 1.3) * 0.35;
          vec2 d = p.xy - uCursor.xy;
          float dist = length(d) + 0.0001;
          float push = smoothstep(2.4, 0.15, dist);
          p.xy += (d / dist) * push * 0.95;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPixelRatio * (24.0 / max(0.1, -mv.z));
          vAlpha = smoothstep(0.0, 0.08, fall) * (1.0 - smoothstep(0.88, 1.0, fall));
          vAlpha *= 0.55 + 0.45 * push;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.06, d);
          gl_FragColor = vec4(vec3(0.84, 0.91, 0.97), a * vAlpha * 0.5);
        }
      `
    });
    snowField = new THREE.Points(snowGeo, snowMat);
    snowField.frustumCulled = false;
    scene.add(snowField);
  }

  const entries = [];
  const hitTargets = [];

  SYSTEM.forEach((data, index) => {
    const orbit = new THREE.Group();
    orbit.rotation.x = data.tilt || 0;
    system.add(orbit);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, (isMobileWidth() || lowPower) ? 12 : 28, (isMobileWidth() || lowPower) ? 8 : 20),
      new THREE.MeshStandardMaterial({
        color: data.color,
        emissive: data.color,
        emissiveIntensity: 0.45,
        roughness: 0.45,
        metalness: 0.3
      })
    );
    mesh.position.set(data.orbit, 0, 0);
    mesh.frustumCulled = false;
    orbit.add(mesh);

    if (data.ring) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(data.radius * 1.9, 0.012, 6, isMobileWidth() ? 60 : 110),
        new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2.2;
      ring.frustumCulled = false;
      mesh.add(ring);
    }

    let moonPivot = null;

    if (data.moons) {
      moonPivot = new THREE.Group();
      moonPivot.rotation.x = 0.45;
      mesh.add(moonPivot);

      for (let m = 0; m < data.moons; m += 1) {
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(data.radius * 0.22, isMobileWidth() ? 8 : 12, isMobileWidth() ? 6 : 10),
          new THREE.MeshStandardMaterial({ color: 0x8d98a6, roughness: 0.85, metalness: 0.2 })
        );
        moon.position.set(data.radius * 2.2 + m * 0.16, 0.04, 0);
        moon.frustumCulled = false;
        moonPivot.add(moon);
      }
    }


    const path = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 128 }, (_, step) => {
          const a = (step / 128) * Math.PI * 2;
          return new THREE.Vector3(Math.cos(a) * data.orbit, 0, Math.sin(a) * data.orbit);
        })
      ),
      new THREE.LineBasicMaterial({ color: 0x8d98a6, transparent: true, opacity: 0.13 })
    );
    path.frustumCulled = false;
    orbit.add(path);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.6, data.radius * 2.4 * hitScale), isMobileWidth() ? 6 : 8, isMobileWidth() ? 6 : 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.copy(mesh.position);
    hit.userData.index = index;
    orbit.add(hit);
    hitTargets.push(hit);

    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: labelTexture(data.name),
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    label.center.set(0.5, 0);
    label.position.set(data.orbit, data.radius + 0.34, 0);
    label.scale.set(1.5, 0.375, 1);
    orbit.add(label);

    const halo = glowSprite(data.color, data.radius * 2.2, 0.22);
    halo.position.copy(mesh.position);
    halo.frustumCulled = false;
    orbit.add(halo);

    entries.push({
      data,
      index,
      orbit,
      mesh,
      halo,
      hit,
      label,
      path,
      moonPivot,
      angle: data.phase || 0,
      hover: 0
    });
  });

  /* panel buttons highlight the matching planet on hover */
  Array.from(ui.nav.children).forEach((button) => {
    const entry = entries.find((e) => e.data.id === button.dataset.planet);
    if (!entry) return;
    button.addEventListener("mouseenter", () => {
      hovered = entry;
      host.style.cursor = "pointer";
    });
    button.addEventListener("mouseleave", () => {
      if (hovered === entry) {
        hovered = null;
        host.style.cursor = "grab";
      }
    });
  });

  /* asteroid belt between the middle worlds */
  const beltCount = lowPower ? 60 : 200;
  const belt = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.05, 0),
    new THREE.MeshStandardMaterial({
      color: 0x8d98a6,
      roughness: 0.95,
      metalness: 0.15,
      flatShading: true
    }),
    beltCount
  );
  belt.frustumCulled = false;
  system.add(belt);

  const rocks = [];
  const rockDummy = new THREE.Object3D();

  for (let i = 0; i < beltCount; i += 1) {
    rocks.push({
      angle: Math.random() * Math.PI * 2,
      radius: 5.35 + Math.random() * 0.25,
      y: (Math.random() - 0.5) * 0.12,
      scale: 0.35 + Math.random() * 0.55,
      speed: 0.012 + Math.random() * 0.02,
      spin: Math.random() * Math.PI
    });
  }

  /* stars so the system sits in actual space */
  const stars = new THREE.Points(
    particleShell(lowPower ? 120 : 300, 16, 36),
    new THREE.PointsMaterial({
      map: getGlowTexture(),
      color: PALE,
      size: 0.055,
      transparent: true,
      opacity: 0.5,
      alphaTest: 0.01,
      sizeAttenuation: true,
      depthWrite: false
    })
  );
  system.add(stars);

  /* comet on an eccentric path, with a tail that trails its motion */
  const comet = new THREE.Group();
  comet.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xcfe0ee })
    )
  );

  const cometTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 1.6, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xcfe0ee,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  comet.add(cometTail);
  system.add(comet);

  const cometDir = new THREE.Vector3();
  const cometUp = new THREE.Vector3(0, 1, 0);

  const sunHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  system.add(sunHit);

  const resize = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    if (reduceMotion) renderer.render(scene, camera);
  };

  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(host);
  } else {
    window.addEventListener("resize", resize);
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const aim = (clientX, clientY) => {
    const rect = host.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
  };

  const pick = (clientX, clientY) => {
    aim(clientX, clientY);
    const hits = raycaster.intersectObjects(hitTargets, false);
    return hits.length ? entries[hits[0].object.userData.index] : null;
  };

  let hovered = null;
  let downX = 0;
  let downY = 0;

  host.addEventListener("pointermove", (event) => {
    if (isDragging) return;

    const entry = pick(event.clientX, event.clientY);

    if (entry !== hovered) {
      hovered = entry;
      host.style.cursor = entry ? "pointer" : "grab";
    }
  });

  host.addEventListener("pointerleave", () => {
    hovered = null;
    host.style.cursor = "grab";
  });

  host.addEventListener("pointerdown", (event) => {
    downX = event.clientX;
    downY = event.clientY;
  });

  host.addEventListener("pointerup", (event) => {
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 8) return;

    const entry = pick(event.clientX, event.clientY);

    if (entry) {
      selectById(entry.data.id);
      return;
    }

    aim(event.clientX, event.clientY);

    if (raycaster.intersectObject(sunHit, false).length) reset();
  });

  const drag = {
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    rotX: 0,
    rotY: 0,
    velocityX: 0,
    velocityY: 0
  };

  attachDrag(host, system, drag);

  const clock = new THREE.Clock();
  const lookAt = new THREE.Vector3(0, 0, 0);
  const origin = new THREE.Vector3(0, 0, 0);
  const desired = new THREE.Vector3(0, 4.2, 13.4);
  const planetPos = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  let frameId = 0;
  let lastTime = 0;
  let focusBlend = 0;
  let lastFocused = -1;
  let camAnimStart = -1;
  const camAnimDuration = 0.55;
  const camFromPos = new THREE.Vector3();
  const camFromLook = new THREE.Vector3();
  const camToPos = new THREE.Vector3();
  const camToLook = new THREE.Vector3();

  const animate = () => {
    frameId = window.requestAnimationFrame(animate);

    const pace = reduceMotion ? 0.3 : 1;
    const time = clock.getElapsedTime();
    const delta = Math.min(0.05, Math.max(0, time - lastTime));
    lastTime = time;

    const follow = reduceMotion ? 0 : 1;
    pointer.x += (pointer.targetX * follow - pointer.x) * 0.035;
    pointer.y += (pointer.targetY * follow - pointer.y) * 0.035;

    if (!drag.active) {
      drag.velocityY *= 0.94;
      drag.velocityX *= 0.94;
      drag.rotY += drag.velocityY;
      drag.rotX = Math.max(-0.5, Math.min(0.5, drag.rotX + drag.velocityX));
    }

    // gentle gravitational pull toward mouse, feels weighty, not jittery
    const G = 0.03;
    const dx = (pointer.x - 80) * G;
    const dy = (pointer.y - 80) * G;
    system.rotation.y = drag.rotY + pointer.x * 0.25 + dx;
    system.rotation.x = 0.1 + drag.rotX * 0.4 - pointer.y * 0.12 + dy;

    // subtle color-shift based on system focus
    const focusWeight = focusedIndex >= 0 ? 1 : 0;
    const t = time * 0.15;
    const snow = 0.5 + 0.5 * Math.sin(t + focusedIndex * 2);
    const rock = 0.3 + 0.4 * Math.cos(t * 0.7 + focusedIndex);
    const violetShift = 0.1 * Math.sin(t * 0.4 + focusedIndex * 0.5);

    entries.forEach((entry) => {
      entry.angle += entry.data.speed * delta * pace;
      entry.orbit.rotation.y = entry.angle;

      const target = entry === hovered ? 1 : 0;
      entry.hover += (target - entry.hover) * 0.12;

      const active = entry.index === focusedIndex;
      entry.mesh.scale.setScalar(1 + entry.hover * 0.18 + (active ? 0.1 : 0));
      entry.mesh.rotation.y = time * 0.35 * pace;
      entry.halo.material.opacity = 0.22 + entry.hover * 0.3 + (active ? 0.2 : 0);
      entry.label.material.opacity +=
        ((entry.hover > 0.02 || active ? 0.85 : 0) - entry.label.material.opacity) * 0.12;

      const orbitOpacity = active ? 0.5 : entry.hover > 0.4 ? 0.32 : 0.13;
      entry.path.material.opacity += (orbitOpacity - entry.path.material.opacity) * 0.1;

      if (entry.moonPivot) {
        entry.moonPivot.rotation.y = time * 0.8 * pace + entry.index;
      }
    });

    focusBlend += ((focusedIndex >= 0 ? 1 : 0) - focusBlend) * 0.06;

    // billboard the sun disc toward the camera
    sun.quaternion.copy(camera.quaternion);
    sunGlow.material.opacity =
      (0.42 + Math.sin(time * 0.8 * pace) * 0.03) * (1 - focusBlend * 0.8);

    if (snowField && snowUniforms) {
      snowUniforms.uTime.value = time * pace;
      snowUniforms.uCursor.value.set(pointer.x * 8.0 + 1.5, 0.8 - pointer.y * 4.6, 0);
    }
    starFar.rotation.z = time * 0.0018 * pace;
    starMid.rotation.z = -time * 0.0028 * pace;
    starNear.rotation.z = time * 0.004 * pace;

    rocks.forEach((rock, index) => {
      rock.angle += rock.speed * delta * pace;
      rockDummy.position.set(
        Math.cos(rock.angle) * rock.radius,
        rock.y,
        Math.sin(rock.angle) * rock.radius
      );
      rockDummy.rotation.set(rock.spin, rock.angle * 2, rock.spin * 0.5);
      rockDummy.scale.setScalar(rock.scale);
      rockDummy.updateMatrix();
      belt.setMatrixAt(index, rockDummy.matrix);
    });

    belt.instanceMatrix.needsUpdate = true;
    stars.rotation.y = time * 0.008 * pace;

    const ca = time * 0.13 * pace + 1.2;
    comet.position.set(
      Math.cos(ca) * 6.1,
      Math.sin(ca * 0.8) * 1.5,
      Math.sin(ca) * 4.0
    );
    cometDir
      .set(-Math.sin(ca) * 6.1, Math.cos(ca * 0.8) * 1.5 * 0.8, Math.cos(ca) * 4.0)
      .normalize();
    cometTail.position.copy(cometDir).multiplyScalar(-0.8);
    cometTail.quaternion.setFromUnitVectors(cometUp, cometDir);

    if (focusedIndex !== lastFocused) {
      camFromPos.copy(camera.position);
      camFromLook.copy(lookAt);

      if (focusedIndex >= 0) {
        const entry = entries[focusedIndex];
        entry.mesh.getWorldPosition(planetPos);
        const dist = (0.55 + entry.data.radius * 5) * (mobile ? 0.55 : 1);
        offset.copy(planetPos).normalize().applyAxisAngle(up, 0.5).multiplyScalar(dist);
        camToPos.copy(planetPos).add(offset);
        camToPos.y += 0.55;
        camToLook.copy(planetPos);
      } else {
        if (mobile) {
          camToPos.set(pointer.x * 0.28, 6.5 - pointer.y * 0.22, 7.5);
        } else {
          camToPos.set(pointer.x * 0.45, 4.2 - pointer.y * 0.32, 13.4);
        }
        camToLook.copy(origin);
      }

      camAnimStart = time;
      lastFocused = focusedIndex;
    }

    let animT = 1;
    if (camAnimStart >= 0) {
      const elapsed = time - camAnimStart;
      animT = Math.min(1, elapsed / camAnimDuration);
      if (animT >= 1) camAnimStart = -1;
    }

    if (pendingScrollEl && animT >= 1) {
      const target = pendingScrollEl;
      pendingScrollEl = null;
      try {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (error) {
        target.scrollIntoView();
      }
    }

    if (camAnimStart >= 0 || animT < 1) {
      const eased = animT * animT * (3 - 2 * animT);
      camera.position.lerpVectors(camFromPos, camToPos, eased);
      lookAt.lerpVectors(camFromLook, camToLook, eased);
      camera.lookAt(lookAt);
    } else {
      if (focusedIndex >= 0) {
        const entry = entries[focusedIndex];
        entry.mesh.getWorldPosition(planetPos);
        const dist = (0.55 + entry.data.radius * 5) * (mobile ? 0.55 : 1);
        offset.copy(planetPos).normalize().applyAxisAngle(up, 0.5).multiplyScalar(dist);
        desired.copy(planetPos).add(offset);
        desired.y += 0.55;
        lookAt.lerp(planetPos, 0.12);
      } else {
        if (mobile) {
          desired.set(pointer.x * 0.28, 6.5 - pointer.y * 0.22, 7.5);
        } else {
          desired.set(pointer.x * 0.45, 4.2 - pointer.y * 0.32, 13.4);
        }
        lookAt.lerp(origin, 0.08);
      }
      camera.position.lerp(desired, 0.055);
      camera.lookAt(lookAt);
    }

    renderer.render(scene, camera);
  };

  const start = () => {
    if (frameId) return;
    clock.start();
    animate();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  watchVisibility(host, start, stop);

  if (reduceMotion) {
    renderer.render(scene, camera);
  }

  if (!reduceMotion) start();
}

function mountWinter(container) {
  if (!container) return;

  const renderer = makeRenderer(container, isMobileWidth() ? 1 : 1.5);
  if (!renderer) return;

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);
  scene.fog = new THREE.FogExp2(0x0b0f14, 0.06);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 1.6, 8.0);
  camera.lookAt(0, 0, 0);

  const group = new THREE.Group();
  scene.add(group);

  scene.add(new THREE.AmbientLight(0xcfe0ee, 0.5));
  const key = new THREE.DirectionalLight(0xcfe0ee, 1.3);
  key.position.set(4, 6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fd6e8, 0.9);
  rim.position.set(-4, 3, -5);
  scene.add(rim);
  const fill = new THREE.PointLight(0xcfe0ee, 1.2, 12);
  fill.position.set(0, 1.5, 2);
  scene.add(fill);

  /* Faceted ice: clearcoat + refraction on desktop, matte-sheen on phones */
  const icePhysical = !isMobileWidth() && !lowPower;
  const makeIce = (opts) => {
    const base = {
      color: opts.color,
      emissive: opts.emissive,
      emissiveIntensity: opts.emissiveIntensity,
      roughness: opts.roughness,
      metalness: opts.metalness,
      transparent: true,
      opacity: opts.opacity,
      envMapIntensity: 1.5,
      flatShading: true
    };
    if (icePhysical) {
      return new THREE.MeshPhysicalMaterial(
        Object.assign({}, base, {
          clearcoat: 1,
          clearcoatRoughness: 0.06,
          transmission: opts.transmission,
          thickness: 0.7,
          ior: 1.31,
          specularIntensity: 1
        })
      );
    }
    return new THREE.MeshStandardMaterial(
      Object.assign({}, base, { opacity: Math.min(1, opts.opacity + 0.08) })
    );
  };

  // frosty pond base
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x151a21, emissive: 0x1a2028, emissiveIntensity: 0.35,
    roughness: 0.15, metalness: 0.75, transparent: true, opacity: 0.92
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.18, 48), baseMat);
  base.position.y = -0.5;
  group.add(base);

  // rim ice ring
  const rimIce = new THREE.Mesh(
    new THREE.TorusGeometry(2.7, 0.06, 12, 64),
    new THREE.MeshStandardMaterial({ color: 0xcfe0ee, emissive: 0xcfe0ee, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.85 })
  );
  rimIce.rotation.x = Math.PI / 2;
  rimIce.position.y = -0.4;
  group.add(rimIce);

  // ice crystals: faceted shards
  const crystalCount = isMobileWidth() ? 8 : 14;
  const crystals = [];
  const crystalMats = [];
  const registerCrystal = (m, driftScale) => {
    const basePos = m.position.clone();
    const dir = new THREE.Vector3(basePos.x, 0.35 + Math.random() * 0.35, basePos.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
    dir.normalize().multiplyScalar(driftScale);
    m.userData.basePos = basePos;
    m.userData.baseRot = m.rotation.clone();
    m.userData.dir = dir;
    m.userData.hover = 0;
    m.userData.hoverTarget = 0;
    m.userData.wasHover = false;
    m.userData.outer = Math.hypot(basePos.x, basePos.z) > 0.95 || basePos.y > 0.8;
    crystals.push(m);
  };
  for (let i = 0; i < crystalCount; i++) {
    const h = 1.2 + Math.random() * 2.4;
    const r = 0.08 + Math.random() * 0.18;
    const geo = new THREE.ConeGeometry(r, h, 5 + Math.floor(Math.random() * 3));
    const mat = makeIce({
      color: new THREE.Color().setHSL(0.52 + Math.random() * 0.04, 0.35, 0.78 + Math.random() * 0.12),
      emissive: 0x6fd6e8,
      emissiveIntensity: 0.34 + Math.random() * 0.22,
      roughness: 0.08,
      metalness: 0.18,
      opacity: 0.86,
      transmission: 0.45
    });
    crystalMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    const a = Math.random() * Math.PI * 2;
    const rad = 0.3 + Math.random() * 1.9;
    m.position.set(Math.cos(a) * rad, h * 0.5 - 0.4, Math.sin(a) * rad);
    m.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * Math.PI, (Math.random() - 0.5) * 0.7);
    const sc = 0.7 + Math.random() * 0.6;
    m.scale.setScalar(sc);
    group.add(m);
    registerCrystal(m, 0.72);
  }

  // smaller secondary shards near base
  const shardCount = isMobileWidth() ? 6 : 12;
  for (let i = 0; i < shardCount; i++) {
    const h = 0.4 + Math.random() * 0.9;
    const geo = new THREE.ConeGeometry(0.05 + Math.random() * 0.08, h, 4);
    const mat = makeIce({
      color: 0xcfe0ee,
      emissive: 0xcfe0ee,
      emissiveIntensity: 0.4,
      roughness: 0.06,
      metalness: 0.3,
      opacity: 0.8,
      transmission: 0.5
    });
    crystalMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    const a = Math.random() * Math.PI * 2;
    const rad = 1.0 + Math.random() * 1.6;
    m.position.set(Math.cos(a) * rad, h * 0.5 - 0.45, Math.sin(a) * rad);
    m.rotation.set((Math.random() - 0.5) * 1.0, Math.random() * Math.PI, (Math.random() - 0.5) * 1.0);
    group.add(m);
    registerCrystal(m, 0.55);
  }

  // cold fog near base
  const fogPlane = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 48),
    new THREE.MeshBasicMaterial({ color: 0xcfe0ee, transparent: true, opacity: 0.12, side: THREE.DoubleSide })
  );
  fogPlane.rotation.x = -Math.PI / 2;
  fogPlane.position.y = -0.35;
  group.add(fogPlane);

  // centre the cluster
  const box = new THREE.Box3().setFromObject(group);
  const size3 = new THREE.Vector3();
  box.getSize(size3);
  const center = new THREE.Vector3();
  box.getCenter(center);
  group.position.sub(center);

  // fit camera to the object: ~62% fill, handle portrait by shorter axis
  const fitCamera = () => {
    const b = new THREE.Box3().setFromObject(group);
    const sz = b.getSize(new THREE.Vector3());
    const ct = b.getCenter(new THREE.Vector3());
    const fov = camera.fov * (Math.PI / 180);
    const aspect = (container.clientWidth || 1) / (container.clientHeight || 1);
    const fitH = sz.y / (2 * Math.tan(fov / 2));
    const fitW = sz.x / (2 * Math.tan(fov / 2) * aspect);
    const dist = Math.max(fitH, fitW) / 0.62;
    camera.aspect = aspect;
    camera.position.set(ct.x, ct.y + sz.y * 0.05, ct.z + dist);
    camera.lookAt(ct);
    camera.updateProjectionMatrix();
  };

  // drifting snow particles (added after scaling)
  const snowCount = isMobileWidth() ? 120 : 280;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i*3] = (Math.random() - 0.5) * 6;
    snowPos[i*3+1] = Math.random() * 4 - 0.5;
    snowPos[i*3+2] = (Math.random() - 0.5) * 6;
    snowVel[i] = 0.004 + Math.random() * 0.006;
  }
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: getGlowTexture(), color: 0xffffff, size: 0.005, transparent: true, opacity: 0.1, alphaTest: 0.01, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(snow);

  // dust starfield
  const dustCount = isMobileWidth() ? 80 : 200;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i*3] = (Math.random() - 0.5) * 16;
    dustPos[i*3+1] = (Math.random() - 0.5) * 12;
    dustPos[i*3+2] = (Math.random() - 0.5) * 16;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: getGlowTexture(), color: 0xcfe0ee, size: 0.005, transparent: true, opacity: 0.1, alphaTest: 0.01, sizeAttenuation: true, depthWrite: false }));
  scene.add(dust);

  // interaction
  let dragging = false, lastX = 0, lastY = 0;
  let dragRotX = 0, dragRotY = 0;
  let spin = 0;
  let scrollSpin = 0;
  const hoverEnabled = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reduceMotion;
  const hoverRay = new THREE.Raycaster();
  const hoverNdc = new THREE.Vector2();

  const setHover = (clientX, clientY) => {
    const rect = container.getBoundingClientRect();
    hoverNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    hoverNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    hoverRay.setFromCamera(hoverNdc, camera);
    const hits = hoverRay.intersectObjects(crystals, false);
    const hot = hits.length ? hits[0].object : null;
    crystals.forEach((c) => {
      c.userData.hoverTarget = hoverEnabled && hot === c && c.userData.outer ? 1 : 0;
    });
  };

  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; container.style.cursor = "grabbing"; };
  const onMove = (e) => {
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragRotY += dx * 0.005;
      dragRotX = Math.max(-0.6, Math.min(0.6, dragRotX + dy * 0.005));
      lastX = e.clientX; lastY = e.clientY;
    }
    if (hoverEnabled) setHover(e.clientX, e.clientY);
  };
  const onUp = () => { dragging = false; container.style.cursor = "grab"; };
  container.addEventListener("pointerleave", () => {
    crystals.forEach((c) => { c.userData.hoverTarget = 0; });
  });
  container.style.cursor = "grab";
  container.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);

  const clock = new THREE.Clock();
  let frameId = 0;

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    fitCamera();
  };
  resize();
  window.addEventListener("resize", resize);

  const animate = () => {
    frameId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    /* Slow scroll-linked turn, plus drag and a quiet idle spin */
    if (!dragging && !reduceMotion) spin += 0.0012;
    const scrollTarget = window.scrollY * 0.0016;
    scrollSpin += (scrollTarget - scrollSpin) * 0.05;
    group.rotation.y = spin + scrollSpin + dragRotY;
    group.rotation.x = dragRotX;

    /* Outer facets drift away on hover, then settle back into the cluster */
    crystals.forEach((c, i) => {
      const u = c.userData;
      u.hover += ((u.hoverTarget || 0) - u.hover) * 0.075;
      if (u.hover > 0.002) {
        const k = u.hover;
        c.position.set(
          u.basePos.x + u.dir.x * k + Math.sin(t * 0.9 + i) * 0.05 * k,
          u.basePos.y + u.dir.y * k + Math.cos(t * 0.8 + i) * 0.06 * k,
          u.basePos.z + u.dir.z * k + Math.sin(t * 0.7 + i * 2) * 0.05 * k
        );
        c.rotation.set(
          u.baseRot.x + k * u.dir.y * 1.3,
          u.baseRot.y + k * (0.75 + i * 0.05),
          u.baseRot.z + k * u.dir.x * 1.1
        );
        u.wasHover = true;
      } else if (u.wasHover) {
        u.hover = 0;
        u.wasHover = false;
        c.position.copy(u.basePos);
        c.rotation.copy(u.baseRot);
      }
    });

    crystalMats.forEach((m, i) => {
      m.emissiveIntensity = 0.3 + 0.14 * Math.sin(t * 1.6 + i);
    });
    const arr = snow.geometry.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      arr[i*3+1] -= snowVel[i];
      arr[i*3] += Math.sin(t * 0.5 + i) * 0.001;
      if (arr[i*3+1] < -1.5) {
        arr[i*3+1] = 3.5;
        arr[i*3] = (Math.random() - 0.5) * 6;
        arr[i*3+2] = (Math.random() - 0.5) * 6;
      }
    }
    snow.geometry.attributes.position.needsUpdate = true;
    dust.rotation.y = t * 0.02;
    renderer.render(scene, camera);
  };

  const start = () => { if (frameId) return; clock.start(); animate(); };
  const stop = () => { if (!frameId) return; cancelAnimationFrame(frameId); frameId = 0; };

  watchVisibility(container, start, stop);

  if (reduceMotion) {
    renderer.render(scene, camera);
  } else {
    start();
  }
}

/* ---------------------------------------------------------
   Boot
--------------------------------------------------------- */
let booted = false;
/* Only fall back to CSS art when WebGL is unavailable. */
function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
}

function update3DClass() {
  if (!webglAvailable()) document.documentElement.classList.add("no-webgl");
  else document.documentElement.classList.remove("no-webgl");
}
update3DClass();

function boot3D() {
  if (booted) return;
  if (!webglAvailable()) {
    document.documentElement.classList.add("no-webgl");
    return;
  }
  booted = true;
  {
  if (!isMobileWidth()) mountField(document.getElementById("particleField"));

  const systemUi = {
    stage: document.getElementById("systemStage"),
    host: document.getElementById("systemObject"),
    hint: document.getElementById("systemHint"),
    reset: document.getElementById("systemReset"),
    panel: document.getElementById("systemPanel"),
    kicker: document.getElementById("systemKicker"),
    name: document.getElementById("systemName"),
    desc: document.getElementById("systemDesc"),
    items: document.getElementById("systemItems"),
    link: document.getElementById("systemLink"),
    nav: document.getElementById("systemNav")
  };

  if (!isMobileWidth()) {
    const bandObject = document.getElementById("bandObject");
    if (!mountSculpture(bandObject)) mount(bandObject, "band");
  }

  mount(document.getElementById("contactObject"), "contact");

  const mountHero3D = () => {
    setTimeout(() => { try { setupSystem(systemUi); } catch (e) { console.error('3D layer failed', e); } }, 0);
  };
  setTimeout(mountHero3D, 0);

  // lazy-mount the below-fold 3D scenes when they scroll into view
  const lazyMount = (el, fn) => {
    if (!el) return;
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      try { fn(el); } catch (e) { /* ignore */ }
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { run(); io.disconnect(); }
        });
      }, { rootMargin: "200px" });
      io.observe(el);
    } else {
      setTimeout(run, 1000);
    }
  };
  lazyMount(document.getElementById("winterObject"), mountWinter);

  const stackSection = document.querySelector(".stack");
  const stackUi = {
    panel: document.getElementById("stackPanel"),
    cat: document.getElementById("stackCat"),
    name: document.getElementById("stackName"),
    desc: document.getElementById("stackDesc"),
    tags: document.getElementById("stackTags"),
    hint: document.getElementById("stackHint")
  };

  const mountBelowFold = () => {
    if (stackUi.panel) {
      const live = mountStack(document.getElementById("stackObject"), stackUi);
      if (live) {
        stackSection.classList.add("is-live");
        stackUi.panel.classList.add("is-live");
      }
    }

    setTimeout(() => {
      const neural = mountNeural(document.getElementById("neuralObject"));
      setupNeuralPanel(
        document.getElementById("neuralRun"),
        document.getElementById("neuralToken"),
        document.getElementById("neuralBars"),
        neural ? neural.run : null
      );
    }, 0);

    // winter is lazy-mounted via IntersectionObserver above
  };

  setTimeout(mountBelowFold, 100);
  }
}

boot3D();
window.addEventListener("resize", () => {
  update3DClass();
  boot3D();
});
