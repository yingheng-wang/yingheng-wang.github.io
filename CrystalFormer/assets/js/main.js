/* ==========================================================================
   CrystalFormer — Client-side interactivity
   1. Scroll progress fallback + active nav spy
   2. Native <dialog closedby="any"> figure lightbox + Safari light-dismiss fallback
   3. Accessible tabs (arrow keys + hidden="until-found" beforematch sync)
   4. Accessible copy buttons (Invoker Commands + fallback + VoiceOver dedup)
   5. Interactive Instrument 1: Hard-Cutoff vs Smooth Chemical-Shell w^d(d)
   6. Interactive Instrument 2: Intrinsic 2D Chart & Scale-Invariant Dirichlet Energy
   ========================================================================== */

(() => {
  'use strict';

  /* ---------- 1. Scroll progress fallback & active nav section ---------- */
  const progressBar = document.querySelector('.scroll-progress');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (progressBar && !reducedMotion && !CSS.supports('animation-timeline', 'scroll()')) {
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  const navLinks = Array.from(document.querySelectorAll('.primary-nav a[href^="#"]'));
  const observedSections = navLinks
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  if (navLinks.length && observedSections.length && 'IntersectionObserver' in window) {
    const setCurrent = (id) => {
      for (const link of navLinks) {
        if (link.getAttribute('href') === `#${id}`) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      }
    };

    const navObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length) setCurrent(visible[0].target.id);
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: [0, 0.25, 0.6] }
    );
    observedSections.forEach((sec) => navObserver.observe(sec));
  }

  /* ---------- 2. Native <dialog> figure lightbox ---------- */
  const lightbox = document.getElementById('figure-lightbox');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');

  if (lightbox && lightboxImg) {
    document.querySelectorAll('.figure-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const img = btn.querySelector('img');
        const figure = btn.closest('figure');
        const cap = figure ? figure.querySelector('figcaption') : null;
        lightboxTitle.textContent = btn.dataset.figTitle || 'Figure';
        lightboxImg.src = btn.dataset.fullSrc || (img ? img.currentSrc || img.src : '');
        lightboxImg.alt = img ? img.alt : '';
        lightboxCaption.innerHTML = cap ? cap.innerHTML : '';
        lightbox.showModal();
      });
    });

    // Fallback for browsers without native <dialog closedby="any"> (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = lightbox.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      lightbox.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e);
      });
      lightbox.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e)) lightbox.close();
      });
    }
  }

  /* ---------- 3. Accessible Tabs with hidden="until-found" sync ---------- */
  document.querySelectorAll('.tabs-shell').forEach((shell) => {
    const tablist = shell.querySelector('[role="tablist"]');
    const tabs = Array.from(shell.querySelectorAll('[role="tab"]'));
    const panels = Array.from(shell.querySelectorAll('[role="tabpanel"]'));
    if (!tablist || !tabs.length || tabs.length !== panels.length) return;

    const activate = (index, { focus = false } = {}) => {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        const panel = panels[i];
        if (active) {
          panel.removeAttribute('hidden');
        } else {
          panel.setAttribute('hidden', 'until-found');
        }
      });
      if (focus) {
        tabs[index].focus();
        tabs[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(idx));
      tab.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next !== null) {
          e.preventDefault();
          activate(next, { focus: true });
        }
      });
    });

    // Keep selected tab synced when browser find-in-page reveals a hidden="until-found" panel
    panels.forEach((panel, idx) => {
      panel.addEventListener('beforematch', () => activate(idx));
    });
  });

  /* ---------- 4. Accessible Copy Button (Invoker Commands + Fallback) ---------- */
  const copyTimers = new WeakMap();
  let lastCopyAnnouncement = '';

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } finally {
      field.remove();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }
  }

  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastCopyAnnouncement) msg += '\u00A0';
    lastCopyAnnouncement = msg;

    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    if (tip) requestAnimationFrame(() => { tip.textContent = msg; });

    copyTimers.set(
      button,
      setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        if (tip) tip.textContent = '';
      }, 2000)
    );
  }

  async function runCopy(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (!legacyCopy(text)) {
        throw new Error('Clipboard unavailable');
      }
      reportCopy(button, true);
    } catch {
      try {
        if (legacyCopy(text)) {
          reportCopy(button, true);
        } else {
          reportCopy(button, false);
        }
      } catch {
        reportCopy(button, false);
      }
    }
  }

  if ('CommandEvent' in window) {
    document.addEventListener(
      'command',
      (event) => {
        if (event.command === '--copy' && event.source && event.target) {
          runCopy(event.source, event.target);
        }
      },
      true
    );
  } else {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const button = event.target.closest('button[command="--copy"]');
      if (!button) return;
      const target = document.getElementById(button.getAttribute('commandfor'));
      if (target) runCopy(button, target);
    });
  }

  /* ---------- 5. Interactive Instrument 1: Perturbation Sensitivity ---------- */
  const drSlider = document.getElementById('dr-slider');
  if (drSlider) {
    const drReadout = document.getElementById('dr-val');
    const latticeSvg = document.getElementById('pert-lattice-svg');
    const curveSvg = document.getElementById('pert-curve-svg');
    const badgeHard = document.getElementById('badge-hard');
    const badgeSmooth = document.getElementById('badge-smooth');
    const outDist = document.getElementById('out-dist');
    const outHardW = document.getElementById('out-hard-w');
    const outSmoothW = document.getElementById('out-smooth-w');
    const outTripW = document.getElementById('out-trip-w');
    const presetBtns = Array.from(document.querySelectorAll('[data-dr-preset]'));

    // Physical parameters (normalized to Angstrom scale matching Eq. 4 offsets: d_high - d_low = 0.5 A)
    const D0 = 2.42;     // baseline B-C distance (A)
    const R_HARD = 2.52; // hard cutoff boundary (A)
    const D_LOW = 2.35;  // inner covalent shell (A)
    const D_HIGH = 2.85; // outer chemical shell (A), Delta_high - Delta_low = 0.50 A

    const smoothWd = (d) => {
      if (d <= D_LOW) return 1.0;
      if (d >= D_HIGH) return 0.0;
      const arg = (Math.PI * (d - D_LOW)) / (2 * (D_HIGH - D_LOW));
      return Math.sqrt(Math.max(0, Math.cos(arg)));
    };

    const renderPerturbation = (dr) => {
      const d = D0 + dr;
      const hardKeep = d <= R_HARD;
      const wd = smoothWd(d);
      // Assume neighbor A is well inside inner shell (w_tilde = 1.0), and C's normalized weight ~ (D0/d)*wd
      const wNormC = (D0 / d) * wd;
      const tripOmega = 1.0 * wNormC;

      drReadout.textContent = `+${dr.toFixed(2)} Å`;
      outDist.textContent = `${d.toFixed(2)} Å`;
      outHardW.textContent = hardKeep ? '1.00 (CN = 4)' : '0.00 (CN = 3)';
      outHardW.className = `readout-v ${hardKeep ? 'highlight-ok' : 'highlight-bad'}`;
      outSmoothW.textContent = wd > 0 ? `${wd.toFixed(3)} (CN = 4)` : '0.000 (filtered)';
      outSmoothW.className = `readout-v ${wd > 0 ? 'highlight-ok' : 'highlight-accent'}`;
      outTripW.textContent = tripOmega.toFixed(3);

      badgeHard.textContent = hardKeep ? 'Hard R: CN = 4' : 'Hard R: Bond Broken (CN 4→3)';
      badgeHard.className = `pane-badge ${hardKeep ? 'ok' : 'broken'}`;
      badgeSmooth.textContent = wd > 0 ? `Smooth wᵈ = ${wd.toFixed(2)} (Preserved)` : 'Outside chemical shell';
      badgeSmooth.className = `pane-badge ${wd > 0 ? 'ok' : 'neutral'}`;

      presetBtns.forEach((b) => {
        const target = parseFloat(b.dataset.drPreset);
        b.setAttribute('aria-pressed', String(Math.abs(target - dr) < 0.005));
      });

      // Left SVG: Side-by-side miniature lattice comparison (Hard cutoff vs Smooth shell)
      const scale = 31; // px per Angstrom
      const cx1 = 104, cy = 132;
      const cx2 = 296;
      const dA = 2.15 * scale;
      const angC1 = -Math.PI / 3;
      const angC2 = Math.PI / 3;
      const c1x = Math.cos(angC1) * D0 * scale;
      const c1y = Math.sin(angC1) * D0 * scale;
      const c2x0 = Math.cos(angC2) * D0 * scale;
      const c2y0 = Math.sin(angC2) * D0 * scale;
      const c2x = Math.cos(angC2) * d * scale;
      const c2y = Math.sin(angC2) * d * scale;

      const rHardPx = R_HARD * scale;
      const rLowPx = D_LOW * scale;
      const rHighPx = D_HIGH * scale;
      const smoothStrokeW = Math.max(1.2, 3.2 * wd);
      const smoothOpacity = Math.max(0.18, wd);

      latticeSvg.innerHTML = `
        <defs>
          <radialGradient id="shellGrad" cx="50%" cy="50%" r="50%">
            <stop offset="${((rLowPx / rHighPx) * 100).toFixed(1)}%" stop-color="#15803d" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#15803d" stop-opacity="0.01" />
          </radialGradient>
        </defs>
        <line x1="200" y1="12" x2="200" y2="224" stroke="#e2e8f0" stroke-width="1" />

        <!-- Left sub-panel: Hard cutoff -->
        <text x="104" y="20" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#64748b">HARD CUTOFF (R = ${R_HARD.toFixed(2)} Å)</text>
        <circle cx="${cx1}" cy="${cy}" r="${rHardPx.toFixed(1)}" fill="none" stroke="#b91c1c" stroke-opacity="0.45" stroke-width="1.3" stroke-dasharray="4 3" />
        <line x1="${cx1}" y1="${cy}" x2="${cx1 - dA}" y2="${cy}" stroke="#94a3b8" stroke-width="2.4" />
        <line x1="${cx1}" y1="${cy}" x2="${cx1 + dA}" y2="${cy}" stroke="#94a3b8" stroke-width="2.4" />
        <line x1="${cx1}" y1="${cy}" x2="${(cx1 + c1x).toFixed(1)}" y2="${(cy + c1y).toFixed(1)}" stroke="#94a3b8" stroke-width="2.4" />
        ${
          hardKeep
            ? `<line x1="${cx1}" y1="${cy}" x2="${(cx1 + c2x).toFixed(1)}" y2="${(cy + c2y).toFixed(1)}" stroke="#1d4ed8" stroke-width="2.8" />`
            : `<line x1="${cx1}" y1="${cy}" x2="${(cx1 + c2x).toFixed(1)}" y2="${(cy + c2y).toFixed(1)}" stroke="#b91c1c" stroke-width="1.8" stroke-dasharray="4 4" />
               <text x="${(cx1 + c2x * 0.54).toFixed(1)}" y="${(cy + c2y * 0.54 + 4).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#b91c1c">×</text>`
        }
        ${dr > 0.01 ? `<circle cx="${(cx1 + c2x0).toFixed(1)}" cy="${(cy + c2y0).toFixed(1)}" r="7" fill="none" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="2 2" />` : ''}
        <circle cx="${cx1 - dA}" cy="${cy}" r="7.5" fill="#1e3a5f" />
        <circle cx="${cx1 + dA}" cy="${cy}" r="7.5" fill="#1e3a5f" />
        <circle cx="${(cx1 + c1x).toFixed(1)}" cy="${(cy + c1y).toFixed(1)}" r="7.5" fill="#991b1b" />
        <circle cx="${(cx1 + c2x).toFixed(1)}" cy="${(cy + c2y).toFixed(1)}" r="8" fill="${hardKeep ? '#991b1b' : '#dc2626'}" stroke="#ffffff" stroke-width="1.5" />
        <circle cx="${cx1}" cy="${cy}" r="9.5" fill="#b45309" stroke="#ffffff" stroke-width="1.6" />
        <text x="${cx1}" y="${cy + 3.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">B</text>
        <text x="${(cx1 + c2x).toFixed(1)}" y="${(cy + c2y + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff">C</text>

        <!-- Right sub-panel: Smooth chemical shell -->
        <text x="296" y="20" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#15803d">OURS: SMOOTH SHELL wᵈ</text>
        <circle cx="${cx2}" cy="${cy}" r="${rHighPx.toFixed(1)}" fill="url(#shellGrad)" stroke="#15803d" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="3 3" />
        <circle cx="${cx2}" cy="${cy}" r="${rLowPx.toFixed(1)}" fill="none" stroke="#15803d" stroke-opacity="0.5" stroke-width="1.1" />
        <line x1="${cx2}" y1="${cy}" x2="${cx2 - dA}" y2="${cy}" stroke="#15803d" stroke-opacity="0.7" stroke-width="2.4" />
        <line x1="${cx2}" y1="${cy}" x2="${cx2 + dA}" y2="${cy}" stroke="#15803d" stroke-opacity="0.7" stroke-width="2.4" />
        <line x1="${cx2}" y1="${cy}" x2="${(cx2 + c1x).toFixed(1)}" y2="${(cy + c1y).toFixed(1)}" stroke="#15803d" stroke-opacity="0.7" stroke-width="2.4" />
        ${
          wd > 0
            ? `<line x1="${cx2}" y1="${cy}" x2="${(cx2 + c2x).toFixed(1)}" y2="${(cy + c2y).toFixed(1)}" stroke="#15803d" stroke-opacity="${smoothOpacity.toFixed(2)}" stroke-width="${smoothStrokeW.toFixed(2)}" />`
            : `<line x1="${cx2}" y1="${cy}" x2="${(cx2 + c2x).toFixed(1)}" y2="${(cy + c2y).toFixed(1)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3 3" />`
        }
        ${dr > 0.01 ? `<circle cx="${(cx2 + c2x0).toFixed(1)}" cy="${(cy + c2y0).toFixed(1)}" r="7" fill="none" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="2 2" />` : ''}
        <circle cx="${cx2 - dA}" cy="${cy}" r="7.5" fill="#1e3a5f" />
        <circle cx="${cx2 + dA}" cy="${cy}" r="7.5" fill="#1e3a5f" />
        <circle cx="${(cx2 + c1x).toFixed(1)}" cy="${(cy + c1y).toFixed(1)}" r="7.5" fill="#991b1b" />
        <circle cx="${(cx2 + c2x).toFixed(1)}" cy="${(cy + c2y).toFixed(1)}" r="8" fill="#991b1b" stroke="#ffffff" stroke-width="1.5" />
        <circle cx="${cx2}" cy="${cy}" r="9.5" fill="#b45309" stroke="#ffffff" stroke-width="1.6" />
        <text x="${cx2}" y="${cy + 3.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">B</text>
        <text x="${(cx2 + c2x).toFixed(1)}" y="${(cy + c2y + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff">C</text>
      `;

      // Right SVG: Live weight curve w(d) vs distance d in [2.1, 3.0] A
      const padL = 44, padR = 16, padT = 30, padB = 36;
      const W = 400, H = 236;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const dMin = 2.1, dMax = 3.0;
      const xOf = (val) => padL + ((val - dMin) / (dMax - dMin)) * plotW;
      const yOf = (val) => padT + (1 - val) * plotH;

      // Build smooth curve polyline
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const dd = dMin + (i / 90) * (dMax - dMin);
        pts.push(`${xOf(dd).toFixed(1)},${yOf(smoothWd(dd)).toFixed(1)}`);
      }
      const hardPath = `M ${xOf(dMin).toFixed(1)},${yOf(1).toFixed(1)} L ${xOf(R_HARD).toFixed(1)},${yOf(1).toFixed(1)} L ${xOf(R_HARD).toFixed(1)},${yOf(0).toFixed(1)} L ${xOf(dMax).toFixed(1)},${yOf(0).toFixed(1)}`;
      const curX = xOf(Math.min(dMax, Math.max(dMin, d)));

      curveSvg.innerHTML = `
        <!-- Shaded smooth decay band [d_low, d_high] -->
        <rect x="${xOf(D_LOW).toFixed(1)}" y="${padT}" width="${(xOf(D_HIGH) - xOf(D_LOW)).toFixed(1)}" height="${plotH}" fill="#15803d" fill-opacity="0.07" />
        <!-- Gridlines -->
        <line x1="${padL}" y1="${yOf(1)}" x2="${W - padR}" y2="${yOf(1)}" stroke="#e2e8f0" stroke-width="1" />
        <line x1="${padL}" y1="${yOf(0.5)}" x2="${W - padR}" y2="${yOf(0.5)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3 3" />
        <line x1="${padL}" y1="${yOf(0)}" x2="${W - padR}" y2="${yOf(0)}" stroke="#94a3b8" stroke-width="1.2" />
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${yOf(0)}" stroke="#94a3b8" stroke-width="1.2" />

        <!-- Threshold labels -->
        <text x="${xOf(D_LOW).toFixed(1)}" y="${padT - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#15803d">d_low</text>
        <text x="${xOf(R_HARD).toFixed(1)}" y="${padT - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#b91c1c">R</text>
        <text x="${xOf(D_HIGH).toFixed(1)}" y="${padT - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#15803d">d_high</text>

        <!-- Hard step function -->
        <path d="${hardPath}" fill="none" stroke="#b91c1c" stroke-width="2" stroke-dasharray="5 3" />
        <!-- Smooth chemical shell curve -->
        <polyline points="${pts.join(' ')}" fill="none" stroke="#15803d" stroke-width="2.4" />

        <!-- Live vertical cursor -->
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${yOf(0)}" stroke="#1d4ed8" stroke-width="1.2" stroke-dasharray="2 2" />
        <circle cx="${curX.toFixed(1)}" cy="${yOf(hardKeep ? 1 : 0).toFixed(1)}" r="4.8" fill="#b91c1c" stroke="#ffffff" stroke-width="1.5" />
        <circle cx="${curX.toFixed(1)}" cy="${yOf(wd).toFixed(1)}" r="5.2" fill="#15803d" stroke="#ffffff" stroke-width="1.6" />

        <!-- Axes ticks -->
        <text x="${padL - 8}" y="${yOf(1) + 3.5}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">1.0</text>
        <text x="${padL - 8}" y="${yOf(0.5) + 3.5}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">0.5</text>
        <text x="${padL - 8}" y="${yOf(0) + 3.5}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">0.0</text>
        <text x="${xOf(2.2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">2.2</text>
        <text x="${xOf(2.5).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">2.5</text>
        <text x="${xOf(2.8).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">2.8</text>
        <text x="${W - padR}" y="${H - 12}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#64748b">d (Å)</text>
      `;
    };

    drSlider.addEventListener('input', () => renderPerturbation(parseFloat(drSlider.value)));
    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = parseFloat(btn.dataset.drPreset);
        drSlider.value = String(val);
        renderPerturbation(val);
      });
    });
    renderPerturbation(parseFloat(drSlider.value));
  }

  /* ---------- 6. Interactive Instrument 2: Conformal Harmonic Chart ---------- */
  const ratioSlider = document.getElementById('ratio-slider');
  const scaleSlider = document.getElementById('scale-slider');
  if (ratioSlider && scaleSlider) {
    const ratioVal = document.getElementById('ratio-val');
    const scaleVal = document.getElementById('scale-val');
    const chartDomSvg = document.getElementById('chart-domain-svg');
    const chartImgSvg = document.getElementById('chart-image-svg');
    const confBadge = document.getElementById('badge-conformal');
    const outAngleErr = document.getElementById('out-angle-err');
    const outRawDiff = document.getElementById('out-raw-diff');
    const outNormDist = document.getElementById('out-norm-dist');
    const outSingVals = document.getElementById('out-sing-vals');
    const confPresetBtns = Array.from(document.querySelectorAll('[data-conf-preset]'));

    // Intrinsic bond-angle triangle T: c_k = (0,0), c_i = (1.0, 0), c_j = (0.92*cos(109.5°), 0.92*sin(109.5°)) (tetrahedral Si-like angle)
    const THETA_DEG = 109.5;
    const THETA = (THETA_DEG * Math.PI) / 180;
    const ci = [1.0, 0.0];
    const cj = [0.92 * Math.cos(THETA), 0.92 * Math.sin(THETA)];
    const A_DOM = 0.5 * Math.abs(ci[0] * cj[1] - ci[1] * cj[0]);

    // Fixed orientation angle for principal stretch axis so tetrahedral angle visibly distorts when s1/s2 > 1
    const PHI = (38 * Math.PI) / 180;
    const cP = Math.cos(PHI), sP = Math.sin(PHI);

    const applyJ = (p, s1, s2) => {
      // R(-phi) * diag(s1, s2) * R(phi) * p (symmetric positive-definite Jacobian with singular values s1, s2)
      const u = cP * p[0] + sP * p[1];
      const v = -sP * p[0] + cP * p[1];
      const su = s1 * u;
      const sv = s2 * v;
      return [cP * su - sP * sv, sP * su + cP * sv];
    };

    const drawTriangle = (svg, pI, pJ, { accent, labelAngle, thetaDeg, isMapped, scalePx }) => {
      const ox = 165, oy = 148;
      const ix = ox + pI[0] * scalePx;
      const iy = oy - pI[1] * scalePx;
      const jx = ox + pJ[0] * scalePx;
      const jy = oy - pJ[1] * scalePx;

      // Angle arc at origin
      const angI = Math.atan2(-pI[1], pI[0]); // SVG y down
      const angJ = Math.atan2(-pJ[1], pJ[0]);
      const rArc = 26;
      const a1x = ox + rArc * Math.cos(angI);
      const a1y = oy + rArc * Math.sin(angI);
      const a2x = ox + rArc * Math.cos(angJ);
      const a2y = oy + rArc * Math.sin(angJ);
      const midAng = (angI + angJ) / 2;
      const tx = ox + (rArc + 18) * Math.cos(midAng);
      const ty = oy + (rArc + 18) * Math.sin(midAng);

      // Background faint coordinate grid
      svg.innerHTML = `
        <line x1="20" y1="${oy}" x2="340" y2="${oy}" stroke="#e2e8f0" stroke-width="1" />
        <line x1="${ox}" y1="16" x2="${ox}" y2="188" stroke="#e2e8f0" stroke-width="1" />
        <polygon points="${ox},${oy} ${ix.toFixed(1)},${iy.toFixed(1)} ${jx.toFixed(1)},${jy.toFixed(1)}" fill="${accent}" fill-opacity="0.10" stroke="${accent}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="${isMapped ? '4 3' : 'none'}" />
        <path d="M ${a1x.toFixed(1)},${a1y.toFixed(1)} A ${rArc},${rArc} 0 0,0 ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="none" stroke="${accent}" stroke-width="2" />
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="${accent}">${thetaDeg.toFixed(1)}°</text>
        <line x1="${ox}" y1="${oy}" x2="${ix.toFixed(1)}" y2="${iy.toFixed(1)}" stroke="#0f172a" stroke-width="2.4" />
        <line x1="${ox}" y1="${oy}" x2="${jx.toFixed(1)}" y2="${jy.toFixed(1)}" stroke="#0f172a" stroke-width="2.4" />
        <circle cx="${ox}" cy="${oy}" r="5.5" fill="${accent}" stroke="#ffffff" stroke-width="1.5" />
        <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="5" fill="#0f172a" />
        <circle cx="${jx.toFixed(1)}" cy="${jy.toFixed(1)}" r="5" fill="#0f172a" />
        <text x="${ox - 10}" y="${oy + 17}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#475569">${isMapped ? 'f(c_k)' : 'c_k (0,0)'}</text>
        <text x="${(ix + 8).toFixed(1)}" y="${(iy + 4).toFixed(1)}" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#475569">${isMapped ? 'f(c_i)' : 'c_i'}</text>
        <text x="${(jx - 8).toFixed(1)}" y="${(jy - 8).toFixed(1)}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#475569">${isMapped ? 'f(c_j)' : 'c_j'}</text>
        <text x="14" y="20" font-family="IBM Plex Mono, monospace" font-size="10" fill="#64748b">${labelAngle}</text>
      `;
    };

    const renderConformal = () => {
      const ratio = parseFloat(ratioSlider.value); // sigma1 / sigma2
      const gamma = parseFloat(scaleSlider.value); // global rescaling
      // Keep geometric mean of (s1, s2) = gamma so area scales as gamma^2
      const s1 = gamma * Math.sqrt(ratio);
      const s2 = gamma / Math.sqrt(ratio);

      const ei = applyJ(ci, s1, s2);
      const ej = applyJ(cj, s1, s2);
      const normI = Math.hypot(ei[0], ei[1]);
      const normJ = Math.hypot(ej[0], ej[1]);
      const cosPrime = (ei[0] * ej[0] + ei[1] * ej[1]) / (normI * normJ);
      const thetaPrimeDeg = (Math.acos(Math.min(1, Math.max(-1, cosPrime))) * 180) / Math.PI;
      const dTheta = thetaPrimeDeg - THETA_DEG;

      // Exact Proposition 1 formulas
      const ed = 0.5 * (s1 * s1 + s2 * s2) * A_DOM;
      const area = s1 * s2 * A_DOM;
      const rawDiff = ed - area;
      const normDist = 1 - area / ed; // = (s1 - s2)^2 / (s1^2 + s2^2), strictly independent of gamma!

      ratioVal.textContent = `${ratio.toFixed(2)}×`;
      scaleVal.textContent = `γ = ${gamma.toFixed(2)}`;
      outAngleErr.textContent = `${dTheta >= 0 ? '+' : ''}${dTheta.toFixed(1)}°`;
      outAngleErr.className = `readout-v ${Math.abs(dTheta) < 0.2 ? 'highlight-ok' : 'highlight-bad'}`;
      outRawDiff.textContent = rawDiff.toFixed(4);
      outNormDist.textContent = normDist.toFixed(4);
      outNormDist.className = `readout-v ${normDist < 0.001 ? 'highlight-ok' : 'highlight-accent'}`;
      outSingVals.textContent = `${s1.toFixed(2)}, ${s2.toFixed(2)}`;

      if (normDist < 0.001) {
        confBadge.textContent = 'Conformal (σ₁ = σ₂, R_D = 0)';
        confBadge.className = 'pane-badge ok';
      } else {
        confBadge.textContent = `Anisotropic distortion (1 − A/E = ${normDist.toFixed(3)})`;
        confBadge.className = 'pane-badge broken';
      }

      confPresetBtns.forEach((b) => {
        const pr = parseFloat(b.dataset.confRatio);
        const pg = parseFloat(b.dataset.confScale);
        b.setAttribute('aria-pressed', String(Math.abs(pr - ratio) < 0.02 && Math.abs(pg - gamma) < 0.02));
      });

      drawTriangle(chartDomSvg, ci, cj, {
        accent: '#1d4ed8',
        labelAngle: 'INTRINSIC CHART T ⊂ ℝ² (TETRAHEDRAL 109.5°)',
        thetaDeg: THETA_DEG,
        isMapped: false,
        scalePx: 92,
      });

      // Keep mapped triangle comfortably framed while visually reflecting gamma rescaling
      const mappedAccent = normDist < 0.001 ? '#15803d' : '#b91c1c';
      drawTriangle(chartImgSvg, ei, ej, {
        accent: mappedAccent,
        labelAngle: `IMAGE f_T(T)  ·  γ = ${gamma.toFixed(2)}`,
        thetaDeg: thetaPrimeDeg,
        isMapped: true,
        scalePx: 62,
      });
    };

    ratioSlider.addEventListener('input', renderConformal);
    scaleSlider.addEventListener('input', renderConformal);
    confPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ratioSlider.value = btn.dataset.confRatio;
        scaleSlider.value = btn.dataset.confScale;
        renderConformal();
      });
    });
    renderConformal();
  }
})();
