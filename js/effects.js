/* ═══════════════════════════════════════════════════════════
   EFFECTS MODULE — Particles · Neon Rings · Shimmer · Perf fix
   ═══════════════════════════════════════════════════════════ */

/* ══════════════════════════════════
   1. PARTICLE SYSTEM
   ══════════════════════════════════ */
const Particles = (() => {
  let canvas, ctx, W, H, particles = [], raf;

  const CONFIG = {
    count:      55,
    colors:     ['rgba(79,121,246,', 'rgba(168,85,247,', 'rgba(20,184,166,', 'rgba(249,115,22,'],
    minR: 1, maxR: 3,
    minSpeed: 0.12, maxSpeed: 0.45,
    connectDist: 130,
    connectOpacity: 0.12,
  };

  function rand(min, max) { return min + Math.random() * (max - min); }

  function createParticle() {
    const colorBase = CONFIG.colors[Math.floor(Math.random() * CONFIG.colors.length)];
    return {
      x: rand(0, W), y: rand(0, H),
      r: rand(CONFIG.minR, CONFIG.maxR),
      vx: rand(-CONFIG.maxSpeed, CONFIG.maxSpeed) || CONFIG.minSpeed,
      vy: rand(-CONFIG.maxSpeed, CONFIG.maxSpeed) || CONFIG.minSpeed,
      alpha: rand(0.3, 0.8),
      colorBase,
    };
  }

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // Connect nearby particles
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx   = particles[i].x - particles[j].x;
        const dy   = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < CONFIG.connectDist) {
          const op = CONFIG.connectOpacity * (1 - dist / CONFIG.connectDist);
          ctx.beginPath();
          ctx.strokeStyle = particles[i].colorBase + op + ')';
          ctx.lineWidth   = 0.7;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }

    // Draw particles
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.colorBase + p.alpha + ')';
      ctx.shadowColor = p.colorBase + '0.9)';
      ctx.shadowBlur  = p.r * 4;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Move
      p.x += p.vx; p.y += p.vy;
      if (p.x < -10) p.x = W + 10;
      if (p.x > W + 10) p.x = -10;
      if (p.y < -10) p.y = H + 10;
      if (p.y > H + 10) p.y = -10;
    });

    raf = requestAnimationFrame(draw);
  }

  return {
    init() {
      canvas = document.getElementById('particleCanvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      particles = Array.from({ length: CONFIG.count }, createParticle);
      window.addEventListener('resize', resize);
      draw();
    },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
    }
  };
})();


/* ══════════════════════════════════
   2. NEON RING BUILDER (SVG)
   ══════════════════════════════════ */
const NeonRing = {
  /**
   * Returns HTML string for a neon circular progress ring.
   * @param {number} pct      — 0..100
   * @param {string} grade    — letter grade
   * @param {string} color    — hex/rgb color for the stroke
   * @param {string} size     — 'sm' | 'md' | 'lg'
   * @param {string} [extraClass]
   */
  html(pct, grade, color, size = 'sm', extraClass = '') {
    const dims   = { sm: 52, md: 68, lg: 90 };
    const sw     = size === 'lg' ? 5 : size === 'md' ? 4.5 : 3.5;
    const D      = dims[size] || 52;
    const R      = (D - sw * 2) / 2;
    const cx     = D / 2;
    const cy     = D / 2;
    const circ   = 2 * Math.PI * R;
    const offset = circ - (pct / 100) * circ;

    const fs  = size === 'lg' ? '14px' : size === 'md' ? '12px' : '11px';
    const fsg = size === 'lg' ? '10px' : '8px';

    // Neon glow filter id (unique per call to avoid conflicts)
    const filterId = 'rglow_' + Math.random().toString(36).slice(2, 7);

    return `
      <div class="ring-wrap ring-${size} ${extraClass}" style="width:${D}px;height:${D}px">
        <svg width="${D}" height="${D}" viewBox="0 0 ${D} ${D}">
          <defs>
            <filter id="${filterId}" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur"/>
              <feComposite in="SourceGraphic" in2="blur" operator="over"/>
            </filter>
          </defs>
          <!-- Track -->
          <circle class="ring-track" cx="${cx}" cy="${cy}" r="${R}" stroke="rgba(0,0,0,0.08)" stroke-width="${sw}" fill="none"/>
          <!-- Glow layer -->
          <circle cx="${cx}" cy="${cy}" r="${R}" fill="none"
            stroke="${color}" stroke-width="${sw + 2}" opacity="0.18"
            stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
            stroke-linecap="round"
            transform="rotate(-90 ${cx} ${cy})"
            filter="url(#${filterId})"/>
          <!-- Main fill -->
          <circle class="ring-fill" cx="${cx}" cy="${cy}" r="${R}" fill="none"
            stroke="${color}" stroke-width="${sw}"
            stroke-dasharray="${circ}"
            stroke-dashoffset="${offset}"
            stroke-linecap="round"
            transform="rotate(-90 ${cx} ${cy})"
            style="color:${color}"/>
        </svg>
        <div class="ring-label" style="color:${color}">
          <span class="ring-pct" style="font-size:${fs}">${Math.round(pct)}%</span>
          <span class="ring-grade" style="font-size:${fsg}">${grade}</span>
        </div>
      </div>`;
  },

  /** Pick neon color from score */
  colorFor(score) {
    if (score >= 90) return '#22c55e';
    if (score >= 80) return '#4f79f6';
    if (score >= 70) return '#14b8a6';
    if (score >= 60) return '#eab308';
    if (score >= 50) return '#f97316';
    return '#ef4444';
  }
};


/* ══════════════════════════════════
   3. SHIMMER SKELETON TABLE
   ══════════════════════════════════ */
const Shimmer = {
  /** Replace tbody content with N shimmer rows */
  show(tbodyId, cols = 9, rows = 8) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const cells = Array.from({ length: cols }, (_, i) => {
      if (i === 0) return `<td style="width:20px"><div class="skeleton-line" style="width:16px;height:16px;border-radius:4px"></div></td>`;
      if (i === 2) return `<td><div style="display:flex;gap:8px;align-items:center">
        <div class="skeleton-line" style="width:36px;height:36px;border-radius:10px"></div>
        <div><div class="skeleton-line" style="width:110px;margin-bottom:5px"></div>
        <div class="skeleton-line" style="width:70px;height:9px"></div></div></div></td>`;
      if (i === 4) return `<td><div class="skeleton-line" style="width:${50 + Math.random()*60|0}px"></div></td>`;
      return `<td><div class="skeleton-line" style="width:${40 + Math.random()*50|0}px"></div></td>`;
    }).join('');
    tbody.innerHTML = Array.from({ length: rows }, () =>
      `<tr class="shimmer-row">${cells}</tr>`
    ).join('');
  },

  hide(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (tbody) {
      tbody.querySelectorAll('.shimmer-row').forEach(r => r.remove());
    }
  }
};


/* ══════════════════════════════════
   4. PAGE TRANSITION FLASH
   ══════════════════════════════════ */
function pageFlash() {
  const el = document.getElementById('pageTransition');
  if (!el) return;
  el.classList.add('flash');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('flash')));
}


/* ══════════════════════════════════
   5. DEFERRED CHART RENDERING
      Renders charts after first paint
      so the page shows instantly.
   ══════════════════════════════════ */
const DeferredRender = {
  _queue: [],
  _running: false,

  schedule(fn, delay = 0) {
    this._queue.push({ fn, delay });
    if (!this._running) this._flush();
  },

  _flush() {
    this._running = true;
    const item = this._queue.shift();
    if (!item) { this._running = false; return; }
    setTimeout(() => {
      requestAnimationFrame(() => {
        try { item.fn(); } catch(e) { console.warn('DeferredRender error:', e); }
        this._flush();
      });
    }, item.delay);
  }
};


/* ══════════════════════════════════
   6. INIT — called from app.js
   ══════════════════════════════════ */
function initEffects() {
  // Start particles after loader hides (keep it light during boot)
  setTimeout(() => Particles.init(), 2000);
}
