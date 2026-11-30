window.VocabIsland = window.VocabIsland || {};

(function initIslandController() {
  let rootContainer = null;
  let lastSproutCount = 0;
  let burstTimeout = null;

  // 20 sprout positions laid carefully on the isometric grass plateau
  const SPROUT_SLOTS = [
    { x: 145, y: 235, type: "tree", scale: 0.78, tint: "#10B981" },
    { x: 355, y: 235, type: "bush", scale: 0.85, tint: "#34D399" },
    { x: 185, y: 270, type: "flower", scale: 0.9, tint: "#F472B6" },
    { x: 325, y: 272, type: "tree", scale: 0.82, tint: "#059669" },
    { x: 118, y: 252, type: "bush", scale: 0.75, tint: "#6EE7B7" },
    { x: 382, y: 256, type: "flower", scale: 0.88, tint: "#FBBF24" },
    { x: 255, y: 315, type: "flower", scale: 0.95, tint: "#38BDF8" },
    { x: 295, y: 298, type: "bush", scale: 0.9, tint: "#10B981" },
    { x: 215, y: 304, type: "tree", scale: 0.74, tint: "#34D399" },
    { x: 350, y: 288, type: "tree", scale: 0.86, tint: "#047857" },
    { x: 162, y: 292, type: "bush", scale: 0.82, tint: "#4ADE80" },
    { x: 282, y: 205, type: "flower", scale: 0.82, tint: "#A78BFA" },
    { x: 218, y: 206, type: "flower", scale: 0.82, tint: "#F472B6" },
    { x: 332, y: 218, type: "tree", scale: 0.72, tint: "#10B981" },
    { x: 168, y: 218, type: "bush", scale: 0.72, tint: "#34D399" },
    { x: 248, y: 338, type: "tree", scale: 0.7, tint: "#059669" },
    { x: 280, y: 324, type: "flower", scale: 0.85, tint: "#FB7185" },
    { x: 222, y: 324, type: "bush", scale: 0.78, tint: "#6EE7B7" },
    { x: 310, y: 245, type: "flower", scale: 0.8, tint: "#FACC15" },
    { x: 192, y: 245, type: "tree", scale: 0.76, tint: "#10B981" }
  ];

  function createSproutMarkup(slot, idx) {
    const s = slot.scale;
    if (slot.type === "tree") {
      return `
        <g class="island-sprout" data-sprout="${idx}" transform="translate(${slot.x}, ${slot.y}) scale(${s})">
          <g class="sprout-inner">
            <ellipse cx="0" cy="4" rx="11" ry="5" fill="#065F46" opacity="0.18"/>
            <polygon points="-2,4 0,5 0,-8 -2,-7" fill="#92400E"/>
            <polygon points="0,5 2,4 2,-7 0,-8" fill="#78350F"/>
            <!-- Low-poly faceted canopy tier 1 -->
            <polygon points="0,-24 -13,-4 0,1" fill="#34D399"/>
            <polygon points="0,-24 13,-4 0,1" fill="${slot.tint}"/>
            <!-- Low-poly faceted canopy tier 2 -->
            <polygon points="0,-36 -10,-15 0,-11" fill="#6EE7B7"/>
            <polygon points="0,-36 10,-15 0,-11" fill="#10B981"/>
          </g>
        </g>
      `;
    }

    if (slot.type === "bush") {
      return `
        <g class="island-sprout" data-sprout="${idx}" transform="translate(${slot.x}, ${slot.y}) scale(${s})">
          <g class="sprout-inner">
            <ellipse cx="0" cy="3" rx="10" ry="4.5" fill="#065F46" opacity="0.16"/>
            <polygon points="0,-13 -11,-3 -5,3 0,4" fill="#6EE7B7"/>
            <polygon points="0,-13 11,-3 5,3 0,4" fill="${slot.tint}"/>
            <polygon points="-6,-9 -13,0 -5,3" fill="#A7F3D0"/>
            <polygon points="6,-9 13,0 5,3" fill="#059669"/>
          </g>
        </g>
      `;
    }

    // Crystal flower
    return `
      <g class="island-sprout" data-sprout="${idx}" transform="translate(${slot.x}, ${slot.y}) scale(${s})">
        <g class="sprout-inner">
          <ellipse cx="0" cy="3" rx="6" ry="3" fill="#065F46" opacity="0.14"/>
          <polygon points="-1,3 1,3 0,-6" fill="#059669"/>
          <polygon points="0,-12 -6,-6 0,-4" fill="#FDE68A"/>
          <polygon points="0,-12 6,-6 0,-4" fill="${slot.tint}"/>
          <polygon points="0,-4 -5,-1 0,1" fill="#FFFBEB"/>
          <polygon points="0,-4 5,-1 0,1" fill="${slot.tint}" opacity="0.85"/>
        </g>
      </g>
    `;
  }

  function buildIslandSVG() {
    const sproutsMarkup = SPROUT_SLOTS.map((slot, idx) => createSproutMarkup(slot, idx)).join("");

    return `
      <svg class="island-svg w-full h-full select-none" viewBox="0 0 500 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Đảo bay 3D Isometric học từ vựng">
        <defs>
          <!-- Soft Sky / Island Lighting Gradients -->
          <linearGradient id="portalBeamGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.62"/>
            <stop offset="55%" stop-color="#818CF8" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="portalCoreGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="35%" stop-color="#67E8F9"/>
            <stop offset="75%" stop-color="#6366F1"/>
            <stop offset="100%" stop-color="#4338CA" stop-opacity="0.1"/>
          </radialGradient>
          <radialGradient id="aoShadowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#0C4A6E" stop-opacity="0.24"/>
            <stop offset="65%" stop-color="#0284C7" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#0284C7" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="screenGlowGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#E0F2FE"/>
            <stop offset="100%" stop-color="#38BDF8"/>
          </linearGradient>
          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          <filter id="strongGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="8" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <!-- Ground Ambient Occlusion Drop Shadow -->
        <ellipse class="island-shadow-ellipse" cx="250" cy="404" rx="165" ry="26" fill="url(#aoShadowGrad)"/>

        <!-- Orbiting Small Floating Pebbles (Background Depth) -->
        <g class="island-pebble-left">
          <polygon points="56,285 74,276 88,286 70,295" fill="#6EE7B7"/>
          <polygon points="56,285 70,295 69,312 58,302" fill="#D97757"/>
          <polygon points="70,295 88,286 84,304 69,312" fill="#9A4932"/>
        </g>

        <g class="island-pebble-right">
          <polygon points="416,272 436,263 449,273 431,283" fill="#86EFAC"/>
          <polygon points="416,272 431,283 429,302 419,291" fill="#C96B4B"/>
          <polygon points="431,283 449,273 445,294 429,302" fill="#8C3E2A"/>
        </g>

        <!-- Main Floating Island Group -->
        <g class="island-float-group">

          <!-- ========== UNDERSIDE LOW-POLY ROCK MASS ========== -->
          <g class="island-rock-underside">
            <!-- Left lit rock facets -->
            <polygon points="68,246 135,292 146,336 96,294" fill="#E08B67"/>
            <polygon points="135,292 204,335 198,376 146,336" fill="#CE7352"/>
            <polygon points="204,335 250,354 248,392 198,376" fill="#BA6041"/>
            <polygon points="146,336 198,376 168,365" fill="#A95236"/>

            <!-- Right shadowed rock facets -->
            <polygon points="432,246 365,292 354,336 404,294" fill="#9F4A33"/>
            <polygon points="365,292 296,335 302,376 354,336" fill="#883D29"/>
            <polygon points="296,335 250,354 248,392 302,376" fill="#733020"/>
            <polygon points="354,336 302,376 332,365" fill="#632719"/>

            <!-- Central deep spire facet -->
            <polygon points="198,376 248,392 250,406 218,390" fill="#8C3E2A"/>
            <polygon points="302,376 248,392 250,406 282,390" fill="#5B2216"/>
          </g>

          <!-- ========== GRASS RIM / SOIL EDGE ========== -->
          <g class="island-grass-rim">
            <!-- Left edge strip -->
            <polygon points="62,232 250,336 250,354 68,246" fill="#10B981"/>
            <polygon points="62,232 145,278 145,295 68,246" fill="#34D399"/>
            <!-- Right edge strip -->
            <polygon points="438,232 250,336 250,354 432,246" fill="#059669"/>
            <polygon points="438,232 355,278 355,295 432,246" fill="#047857"/>
          </g>

          <!-- ========== LOW-POLY GRASS PLATEAU TOP ========== -->
          <g class="island-grass-top">
            <!-- Base diamond divided into clean low-poly triangles -->
            <polygon points="250,136 156,184 250,214" fill="#A7F3D0"/>
            <polygon points="250,136 344,184 250,214" fill="#6EE7B7"/>

            <polygon points="156,184 62,232 158,242" fill="#86EFAC"/>
            <polygon points="156,184 250,214 158,242" fill="#6EE7B7"/>

            <polygon points="344,184 438,232 342,242" fill="#34D399"/>
            <polygon points="344,184 250,214 342,242" fill="#4ADE80"/>

            <polygon points="62,232 158,284 158,242" fill="#6EE7B7"/>
            <polygon points="158,242 250,214 250,276" fill="#86EFAC"/>
            <polygon points="158,242 158,284 250,276" fill="#4ADE80"/>

            <polygon points="438,232 342,284 342,242" fill="#10B981"/>
            <polygon points="342,242 250,214 250,276" fill="#34D399"/>
            <polygon points="342,242 342,284 250,276" fill="#22C55E"/>

            <polygon points="158,284 250,336 250,276" fill="#6EE7B7"/>
            <polygon points="342,284 250,336 250,276" fill="#34D399"/>

            <!-- Subtle isometric stepping stone path from desk to portal -->
            <polygon points="214,252 228,245 240,252 226,259" fill="#E2E8F0" opacity="0.88"/>
            <polygon points="229,238 243,231 255,238 241,245" fill="#F1F5F9" opacity="0.9"/>
            <polygon points="242,223 256,216 268,223 254,230" fill="#E2E8F0" opacity="0.88"/>
          </g>

          <!-- ========== BASE STATIC VEGETATION & ROCKS (PERMANENT CHARM) ========== -->
          <g class="island-base-decor">
            <!-- Back-left low-poly pine -->
            <g transform="translate(106, 224)">
              <ellipse cx="0" cy="5" rx="13" ry="6" fill="#065F46" opacity="0.18"/>
              <polygon points="-3,4 0,6 0,-10 -3,-9" fill="#92400E"/>
              <polygon points="0,6 3,4 3,-9 0,-10" fill="#78350F"/>
              <polygon points="0,-32 -16,-6 0,0" fill="#34D399"/>
              <polygon points="0,-32 16,-6 0,0" fill="#059669"/>
              <polygon points="0,-46 -12,-20 0,-15" fill="#6EE7B7"/>
              <polygon points="0,-46 12,-20 0,-15" fill="#10B981"/>
            </g>

            <!-- Back-right twin pines -->
            <g transform="translate(394, 224)">
              <ellipse cx="0" cy="5" rx="13" ry="6" fill="#065F46" opacity="0.18"/>
              <polygon points="-3,4 0,6 0,-10 -3,-9" fill="#92400E"/>
              <polygon points="0,6 3,4 3,-9 0,-10" fill="#78350F"/>
              <polygon points="0,-30 -15,-5 0,1" fill="#34D399"/>
              <polygon points="0,-30 15,-5 0,1" fill="#047857"/>
              <polygon points="0,-44 -11,-18 0,-13" fill="#6EE7B7"/>
              <polygon points="0,-44 11,-18 0,-13" fill="#059669"/>
            </g>

            <!-- Low-poly decorative stones -->
            <g transform="translate(362, 200)">
              <ellipse cx="0" cy="3" rx="10" ry="4" fill="#064E3B" opacity="0.16"/>
              <polygon points="-8,2 -2,-7 5,-3 0,4" fill="#CBD5E1"/>
              <polygon points="-2,-7 8,-2 6,4 0,4" fill="#94A3B8"/>
            </g>
            <g transform="translate(132, 202)">
              <ellipse cx="0" cy="3" rx="8" ry="3.5" fill="#064E3B" opacity="0.16"/>
              <polygon points="-6,2 -1,-5 4,-2 0,3" fill="#E2E8F0"/>
              <polygon points="-1,-5 6,-1 5,3 0,3" fill="#94A3B8"/>
            </g>
          </g>

          <!-- ========== GLOWING PORTAL GATE (UPPER BACK TERRACE) ========== -->
          <g class="portal-gate-group" id="portal-gate">
            <!-- Stone Dais Base -->
            <ellipse cx="250" cy="196" rx="46" ry="18" fill="#065F46" opacity="0.16"/>
            <polygon points="212,188 250,170 288,188 250,206" fill="#E2E8F0"/>
            <polygon points="212,188 250,206 250,213 212,195" fill="#94A3B8"/>
            <polygon points="288,188 250,206 250,213 288,195" fill="#64748B"/>

            <!-- Upward Light Beam (Visible when 100% Complete) -->
            <polygon class="portal-beam" points="218,188 282,188 308,16 192,16" fill="url(#portalBeamGrad)"/>

            <!-- Portal Energy Core -->
            <g class="portal-core-wrap">
              <ellipse class="portal-core-bg" cx="250" cy="146" rx="22" ry="34" fill="url(#portalCoreGrad)"/>
              <ellipse class="portal-energy-ring" cx="250" cy="146" rx="18" ry="29" fill="none" stroke="#38BDF8" stroke-width="3" stroke-dasharray="150" stroke-dashoffset="150" stroke-linecap="round"/>
              <ellipse class="portal-inner-swirl" cx="250" cy="146" rx="12" ry="21" fill="none" stroke="#FDE68A" stroke-width="2" stroke-dasharray="14 10"/>
            </g>

            <!-- Left Stone Pillar -->
            <polygon points="218,188 228,193 228,125 218,120" fill="#CBD5E1"/>
            <polygon points="228,193 236,189 236,121 228,125" fill="#94A3B8"/>
            <polygon points="218,120 228,125 236,121 226,116" fill="#F1F5F9"/>
            <!-- Left Rune Strip -->
            <line class="portal-rune" x1="223" y1="176" x2="223" y2="134" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/>

            <!-- Right Stone Pillar -->
            <polygon points="264,189 272,193 272,125 264,121" fill="#CBD5E1"/>
            <polygon points="272,193 282,188 282,120 272,125" fill="#64748B"/>
            <polygon points="264,121 272,125 282,120 274,116" fill="#E2E8F0"/>
            <!-- Right Rune Strip -->
            <line class="portal-rune" x1="268" y1="176" x2="268" y2="134" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/>

            <!-- Arch Capstone -->
            <polygon points="216,120 250,100 284,120 272,125 250,113 228,125" fill="#F8FAFC"/>
            <polygon points="250,100 284,120 284,112 250,92" fill="#94A3B8"/>
            <polygon points="216,120 250,100 250,92 216,112" fill="#CBD5E1"/>

            <!-- Floating Crown Crystal -->
            <g class="portal-crystal">
              <polygon points="250,76 242,88 250,94" fill="#BAE6FD"/>
              <polygon points="250,76 258,88 250,94" fill="#38BDF8"/>
              <polygon points="250,94 242,88 250,100" fill="#7DD3FC"/>
              <polygon points="250,94 258,88 250,100" fill="#0284C7"/>
            </g>

            <!-- Portal Sparkle Particles (animated on completion) -->
            <g class="portal-sparkles">
              <circle class="p-spark sp-1" cx="236" cy="155" r="2.5" fill="#FDE68A"/>
              <circle class="p-spark sp-2" cx="264" cy="145" r="2" fill="#BAE6FD"/>
              <circle class="p-spark sp-3" cx="250" cy="130" r="2.8" fill="#FFFFFF"/>
              <circle class="p-spark sp-4" cx="242" cy="112" r="2" fill="#A5F3FC"/>
              <circle class="p-spark sp-5" cx="260" cy="122" r="2.2" fill="#FDE68A"/>
            </g>
          </g>

          <!-- ========== DYNAMIC 20 SPROUT SLOTS ========== -->
          <g class="island-sprouts-layer">
            ${sproutsMarkup}
          </g>

          <!-- ========== MINI STUDY WORKSPACE (DESK + COMPUTER + CHAIR) ========== -->
          <g class="island-workspace" transform="translate(198, 260)">
            <!-- Soft Ambient Occlusion under desk & chair -->
            <ellipse cx="4" cy="16" rx="34" ry="14" fill="#065F46" opacity="0.22"/>

            <!-- Cute Low-Poly Chair (front-left of desk) -->
            <g transform="translate(-18, 12)">
              <polygon points="-8,0 0,4 8,0 0,-4" fill="#38BDF8"/>
              <polygon points="-8,0 0,4 0,7 -8,3" fill="#0284C7"/>
              <polygon points="0,4 8,0 8,3 0,7" fill="#0369A1"/>
              <!-- Chair backrest -->
              <polygon points="-8,-11 -2,-8 -2,1 -8,-2" fill="#7DD3FC"/>
              <polygon points="-2,-8 0,-9 0,0 -2,1" fill="#0284C7"/>
              <!-- Chair stand -->
              <line x1="0" y1="5" x2="0" y2="11" stroke="#475569" stroke-width="2"/>
              <line x1="-5" y1="12" x2="5" y2="10" stroke="#475569" stroke-width="1.8" stroke-linecap="round"/>
            </g>

            <!-- Desk Legs -->
            <line x1="-22" y1="2" x2="-22" y2="17" stroke="#9A3412" stroke-width="2.8" stroke-linecap="round"/>
            <line x1="0" y1="13" x2="0" y2="27" stroke="#9A3412" stroke-width="2.8" stroke-linecap="round"/>
            <line x1="28" y1="-1" x2="28" y2="14" stroke="#7C2D12" stroke-width="2.8" stroke-linecap="round"/>

            <!-- Isometric Wooden Desk Top -->
            <polygon points="-28,-2 6,-19 34,-5 0,12" fill="#FDBA74"/>
            <polygon points="-28,-2 0,12 0,17 -28,3" fill="#EA580C"/>
            <polygon points="0,12 34,-5 34,0 0,17" fill="#C2410C"/>

            <!-- Miniature Desktop Computer / Monitor -->
            <g transform="translate(5, -6)">
              <!-- Stand -->
              <polygon points="-4,2 4,-2 7,0 -1,4" fill="#64748B"/>
              <line x1="1" y1="1" x2="1" y2="-4" stroke="#475569" stroke-width="2.5"/>
              <!-- Monitor Body -->
              <polygon points="-13,-3 11,-15 11,-31 -13,-19" fill="#1E293B"/>
              <polygon points="-13,-19 11,-31 14,-29 -10,-17" fill="#475569"/>
              <polygon points="11,-31 14,-29 14,-13 11,-15" fill="#0F172A"/>
              <!-- Glowing Screen -->
              <polygon points="-11,-5 9,-15 9,-28 -11,-18" fill="url(#screenGlowGrad)" filter="url(#softGlow)"/>
              <!-- Tiny UI lines on screen -->
              <line x1="-8" y1="-16" x2="3" y2="-21" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" opacity="0.9"/>
              <line x1="-8" y1="-12" x2="6" y2="-19" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
              <line x1="-8" y1="-8" x2="0" y2="-12" stroke="#FDE047" stroke-width="1.4" stroke-linecap="round"/>
            </g>

            <!-- Tiny Keyboard -->
            <polygon points="-10,1 2,-5 8,-2 -4,4" fill="#E2E8F0"/>

            <!-- Miniature Warm Desk Lamp -->
            <g transform="translate(-16, -5)">
              <ellipse cx="0" cy="2" rx="4" ry="2" fill="#475569"/>
              <polyline points="0,1 -3,-9 4,-14" fill="none" stroke="#64748B" stroke-width="1.8" stroke-linecap="round"/>
              <polygon points="1,-15 8,-12 5,-8 -1,-11" fill="#FBBF24"/>
              <circle cx="5" cy="-10" r="3" fill="#FEF08A" opacity="0.65" filter="url(#softGlow)"/>
            </g>

            <!-- Tiny Coffee Mug & Stack of Books -->
            <g transform="translate(21, -4)">
              <ellipse cx="0" cy="1" rx="3" ry="1.5" fill="#F8FAFC"/>
              <rect x="-3" y="-4" width="6" height="5" rx="1" fill="#FB7185"/>
              <ellipse cx="0" cy="-4" rx="3" ry="1.3" fill="#78350F"/>
            </g>
          </g>

          <!-- ========== CORRECT ANSWER SPARKLE BURST LAYER ========== -->
          <g class="island-burst-layer" id="island-burst">
            <circle cx="204" cy="240" r="3" fill="#FDE047"/>
            <circle cx="250" cy="210" r="3.5" fill="#34D399"/>
            <circle cx="288" cy="238" r="2.8" fill="#38BDF8"/>
            <circle cx="232" cy="195" r="2.5" fill="#FDE047"/>
            <circle cx="268" cy="195" r="3" fill="#6EE7B7"/>
          </g>

        </g>
      </svg>
    `;
  }

  function render(containerEl) {
    if (!containerEl) return;
    rootContainer = containerEl;
    containerEl.innerHTML = buildIslandSVG();
    lastSproutCount = 0;
  }

  function setProgress(ratio, isComplete = false) {
    if (!rootContainer) return;
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    const targetSprouts = isComplete ? SPROUT_SLOTS.length : Math.round(clamped * SPROUT_SLOTS.length);

    const sprouts = rootContainer.querySelectorAll(".island-sprout");
    sprouts.forEach((el, idx) => {
      if (idx < targetSprouts) {
        if (!el.classList.contains("is-visible")) {
          el.classList.add("is-visible");
        }
      } else {
        el.classList.remove("is-visible");
      }
    });

    lastSproutCount = targetSprouts;

    const portal = rootContainer.querySelector("#portal-gate");
    const ring = rootContainer.querySelector(".portal-energy-ring");
    if (ring) {
      const circumference = 150;
      const offset = circumference - circumference * clamped;
      ring.style.strokeDashoffset = String(offset);
      ring.style.opacity = clamped > 0 ? String(0.35 + 0.65 * clamped) : "0.18";
    }

    if (portal) {
      if (isComplete) {
        portal.classList.add("is-ignited");
        portal.classList.remove("is-charging");
      } else if (clamped > 0) {
        portal.classList.add("is-charging");
        portal.classList.remove("is-ignited");
      } else {
        portal.classList.remove("is-charging", "is-ignited");
      }
    }
  }

  function triggerCorrectBurst() {
    if (!rootContainer) return;
    const burst = rootContainer.querySelector("#island-burst");
    if (!burst) return;
    burst.classList.remove("is-bursting");
    // Force reflow so rapid consecutive answers re-trigger the animation
    void burst.getBoundingClientRect();
    burst.classList.add("is-bursting");

    if (burstTimeout) clearTimeout(burstTimeout);
    burstTimeout = setTimeout(() => {
      burst.classList.remove("is-bursting");
    }, 950);
  }

  function triggerPortalCelebration() {
    if (!rootContainer) return;
    setProgress(1, true);
    triggerCorrectBurst();
  }

  window.VocabIsland.IslandController = {
    render,
    setProgress,
    triggerCorrectBurst,
    triggerPortalCelebration,
    getLastSproutCount: () => lastSproutCount
  };
})();
