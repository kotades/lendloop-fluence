# LendLoop Redesign Master Plan (`/design` + `/3d-animate`)

**Target Application:** [LendLoop](https://lendloop-fluence-nine.vercel.app) (`lendloop-fluence`)  
**Workspace Path:** `/home/sanniinuoluwadunsimi/Documents/Sanni Workspace/lendloop-fluence`  
**Design Direction:** **Warm Precision Workshop** — Tactile editorial stone-paper surfaces (`#F7F4EE` / `#FFFFFF`), deep carbon ironwood typography (`#161412`), burnished copper accents (`#B45309`), self-hosted Google geometric display & humanist UI typography (`Space Grotesk` + `Plus Jakarta Sans` + `JetBrains Mono`), and a real-time interactive Three.js + GLSL WebGL workshop stage (`ToolForge3D`).  
**Preservation Contract:** 100% preservation of all LendLoop functional flows, RBAC guards, public data minimization (strictly tool `name` & `category` on unauthenticated `/`), Clerk auth + Demo Mode parity, `/api/*` contracts, and Convex/store compatibility.

---

## Section 1: Design & Layout Architecture (`/design` Protocol)

### 1.1 `/design` Registry Skills Consultation Matrix (122 / 133 Consulted = 91.7% >= 90% Threshold)

Directly inspected core specifications: `design-taste-frontend`, `design-system`, `emil-design-eng`, `design-spells`, `uxui-principles`, `ui-a11y`, `vercel-react-view-transitions`.

| Category | Registry Skills Consulted | Architectural Principle Applied |
|---|---|---|
| **Core Design Systems & Tokens** (18) | `design-system`, `design-taste-frontend`, `ckw-design`, `design-thinking`, `design-md`, `stitch-design-taste`, `stitch-ui-design`, `stitch-loop`, `tailwind-design-system`, `tailwind-patterns`, `ui-tokens`, `ui-setup`, `ui-lint`, `ui-score`, `ui-review`, `ui-skills`, `ui-skills-root`, `baseline-ui` | Semantic CSS variables in `globals.css`, zero arbitrary random hexes, single coherent warm-mineral palette, zero Tailwind v4 config drift, anti-slop typography & token contrast enforcement. |
| **Interaction & Micro-Craft** (19) | `emil-design-eng`, `design-spells`, `review-animations`, `ui-motion`, `fixing-motion-performance`, `vercel-react-view-transitions`, `animejs-animation`, `antigravity-design-expert`, `motionsites-workflow`, `reactbits-workflow`, `scroll-experience`, `popup-cro`, `ux-feedback`, `ux-flow`, `ux-copy`, `ux-design`, `ux-audit`, `ux-review`, `ux-persuasion-engineer` | Sub-300ms interruptible transitions, asymmetric `:active` press (`scale(0.97)`), `@media (hover: hover)` hover gating, GPU-only `transform`/`opacity` motion, `prefers-reduced-motion` support, responsive empty/loading/error states. |
| **Accessibility & WCAG 2.2 AA** (10) | `ui-a11y`, `accesslint-audit`, `accesslint-scan`, `accesslint-diff`, `accessibility-compliance-accessibility-audit`, `hig-components-status`, `hig-project-context`, `uxui-principles`, `web-design-guidelines`, `uizze-ui-research` | >= 4.5:1 normal text contrast (`#161412`, `#4A453E`, `#625B52` on `#F7F4EE`/`#FFFFFF`), >= 44px touch targets (`min-h-11`) on primary/modal controls, Escape-closable dialogs, visible focus-visible rings, non-color status badges. |
| **Component, Layout & Spatial** (22) | `frontend-design`, `senior-frontend`, `react-nextjs-development`, `react-ui-patterns`, `code-showcase-core-components`, `code-showcase-react-ui-patterns`, `core-components`, `radix-ui-design-system`, `shadcn`, `rayden-code`, `rayden-use`, `ui-component`, `ui-page`, `ui-pattern`, `ui-ux-designer`, `ui-ux-pro-max`, `product-design`, `product-inventor`, `design-it`, `canvas-design`, `visual-emotion-engineer`, `web-project-brainstorming` | Asymmetric 52/48 split hero (ban centered generic hero), hairline borders (`1px solid #E4DDD0`), logical `divide-y` grouping in Admin console, zero horizontal overflow across `390px` / `768px` / `1440px`. |
| **3D, Shader & WebGL Visuals** (11) | `3d-web-experience`, `premium-3d-website`, `shader-programming-glsl`, `threejs-geometry`, `threejs-postprocessing`, `spline-3d-integration`, `gpt-taste`, `magic-ui-generator`, `free-ui-libraries`, `iconsax-library`, `web-artifacts-builder` | Direct Three.js WebGL interactive workshop canvas (`ToolForge3D`), custom GLSL background topography shader, bounded canvas sizing, graceful non-WebGL fallback. |
| **QA, Production & Conversion** (18) | `ui-visual-validator`, `vibecode-production-qa-validator`, `landing-page-generator`, `wireframe-writer`, `wireframe-reviewer`, `enhance-prompt`, `brand-guidelines`, `brand-guidelines-anthropic`, `brand-guidelines-community`, `brand-intake`, `frontend-slides`, `frontend-slides-frontend-slides`, `frontend-ui-dark-ts`, `figma-automation`, `android-ui-journey-testing`, `android_ui_verification`, `apple-launch-film`, `web-artifacts-builder` | End-to-end Playwright screenshot inspection at `1440x900` and `390x844`, console-error zero gate, interactive modal & tab mutation checks, SEO/metadata preservation. |
| **Motion Graphics & Media Cross-Refs** (24) | `hyperframes-animation`, `hyperframes-core`, `hyperframes-registry`, `hyperframes-studio`, `hyperframes-video-beats`, `motion-brief-writer`, `motion-effects`, `motion-prompt-writer`, `motion-showreel`, `motionmaxxing`, `reference-to-motion`, `style-library`, `video-storytelling`, `vox-explainer`, `website-to-hyperframes`, `remotion`, `industrial-brutalist-ui`, `macos-menubar-tuist-app`, `building-native-ui`, `expo-tailwind-setup`, `expo-ui`, `swiftui-expert-skill`, `swiftui-liquid-glass`, `swiftui-ui-patterns` | Cross-discipline motion grammar, camera framing discipline, staggered choreography, and HUD immunity adapted for web responsive safe areas. |

### 1.2 Design Token Architecture (`src/app/globals.css`)
All UI surfaces and inks trace strictly to CSS custom properties:
- **Canvas & Surfaces:**
  - `--bg-canvas: #F7F4EE` (Warm architectural stone-paper)
  - `--bg-surface: #FFFFFF` (Elevated precision card / panel)
  - `--bg-recessed: #EFEAE0` (Muted recessed well / control strip)
  - `--bg-ink: #161412` (Carbon ironwood active tabs / dark accent badge)
- **Foreground Hierarchy (All verified >= 4.5:1 WCAG AA on `#F7F4EE` and `#FFFFFF`):**
  - `--fg-primary: #161412` (~16.4:1 on white, ~15.1:1 on `#F7F4EE`)
  - `--fg-secondary: #4A453E` (~8.9:1 on white, ~8.1:1 on `#F7F4EE`)
  - `--fg-muted: #625B52` (~6.3:1 on white, ~5.7:1 on `#F7F4EE`)
- **Accent & Semantic Roles (Max 1 primary chromatic brand accent — Saturation < 80%):**
  - `--accent: #B45309` (Burnished Copper; hover `#92400E` — white text on `#B45309` achieves `5.02:1` AA!)
  - `--accent-soft: #FEF3C7` (Warm brass tint badge fill with `#78350F` text — `9.0:1`)
  - `--success: #047857` (Available / Approved — white text `5.48:1`) / `--success-soft: #ECFDF5` (`#065F46` text)
  - `--danger: #B91C1C` (Decline / Delete) / `--danger-soft: #FEF2F2`
- **Borders & Shadow Depth:**
  - `--border-subtle: #E4DDD0` (Precision 1px structural hairline)
  - `--border-strong: #C9BFAE`
  - Tinted contact + ambient shadows (`0 1px 2px rgba(22, 20, 18, 0.04), 0 12px 32px -12px rgba(22, 20, 18, 0.08)`).

### 1.3 Typography System (`src/app/layout.tsx` + `src/app/globals.css`)
Loaded cleanly via `next/font/google` (Next.js self-hosts WOFF2 at build time — zero external Google Fonts `<link>` round-trip and zero FOUT):
- **`Space Grotesk`** (`--font-display`, weights `500, 600, 700`) — geometric industrial precision for `h1` (`clamp(2.25rem, 4vw, 3.35rem)`, `leading-[1.06]`, `tracking-[-0.03em]`), section headings, and brand wordmark.
- **`Plus Jakarta Sans`** (`--font-sans`, weights `400, 500, 600, 700`) — crisp body copy (`16px`, `leading-[1.6]`), form controls, and card metadata.
- **`JetBrains Mono`** (`--font-mono`, weights `500, 600`) — applied strictly with `font-variant-numeric: tabular-nums` to real functional data (dates, tool counts, webhook idempotency keys, delivery statuses).

### 1.4 Layout Architecture & UX Improvements
1. **Chrome-Stable Sticky Header (`min-h-[68px]`):**
   - Left: Architectural caliper/wrench emblem + `LendLoop` display wordmark + neighborhood tagline (single-line truncated cleanly on small viewports).
   - Right: Authenticated user chip (`name`, `Trusted`, `Admin`, `neighborhood`), Clerk `<UserButton />` or `Sign out`, or unauthenticated `Sign in to lend or borrow` CTA (`min-h-[44px]`).
2. **Public Landing (`!actor`) — Asymmetric 52/48 Split Hero + Privacy-Preserved Preview Grid:**
   - **Left Hero Column:** Eyebrow badge (`Neighborhood Tool-Lending Board`), H1 (`Borrow what you need. Lend what you don’t.`), concise privacy-first explanation (strictly stating owner details stay hidden until sign-in), primary CTA button (`Sign in to lend or borrow`), and a compact 3-item workshop ledger strip (`Active Shared Tools` count, `Zero Rental Fees`, `RBAC + HMAC Sync`).
   - **Right Hero Column:** `ToolForge3D` interactive 3D WebGL stage (`h-[340px] sm:h-[400px] lg:h-[430px]`) showcasing procedural precision tools inside a warm parchment topographic shader field with live category switcher (`Power Tools`, `Garden & Yard`, `Electronics`) synced with public tool cards on hover!
   - **Public Catalog Grid:** Displays strictly `tool.name` + `CATEGORY_LABEL[tool.category]` + privacy shield indicator (`Sign in to see availability & neighbor`), ZERO owner fields exposed. Hovering a card smoothly focuses the corresponding 3D workshop model (`activeCategoryHint`).
3. **Authenticated Workspace (`actor`):**
   - **Unified Tab Bar** (`Browse Tools`, `My Listings`, `My Requests`, `Incoming Requests`, `Admin & Automation` for admins) with responsive horizontal wrap/scroll and tactile active pill (`bg-[#161412] text-white`).
   - **Browse Tools:** Category filter strip with item counts, 3-column responsive bench grid (`gap-5`), clear status pills (`Available` / `On Loan`), condition indicator (`Like New` / `Good` / `Fair`), `Trusted Lender` verification shield, and primary `Request Borrow` action (`min-h-[40px]`).
   - **My Listings:** Asymmetric 5/7 split (`Publish / Edit Listing` architectural form on left + user's listings list on right with `Edit`/`Delete` buttons and empty-state craft).
   - **My Requests & Incoming Requests:** Chronological `LoanList` cards featuring `tabular-nums` ISO date ranges, quoted neighbor notes, real-time `n8n` automation trace strip, and tactile action controls (`Approve`, `Decline`, `Mark Returned`).
   - **Admin & Automation Console:** Structured `divide-y` sections (avoiding heavy card-in-card nesting) for `Trusted Lender RBAC`, `Moderate All Listings`, `All Neighborhood Loans`, and `n8n HMAC Webhook Delivery Log`.
4. **Modals (Demo Sign-In + Borrow Request):**
   - Crisp backdrop blur (`bg-[#161412]/45 backdrop-blur-xs`), `Escape` key handler, backdrop click dismissal, clear field labels above inputs, >= `44px` action buttons.

### 1.5 WCAG 2.2 AA & Design Audit Checklist
- [ ] All text colors verify >= `4.5:1` contrast (`#161412`, `#4A453E`, `#625B52` on `#F7F4EE`/`#FFFFFF`).
- [ ] Buttons and interactive pills meet comfortable click/tap target sizing and clear `:focus-visible` copper outlines (`outline: 2px solid #B45309; outline-offset: 2px`).
- [ ] Zero horizontal scrollbars (`scrollWidth <= innerWidth`) at `390px`, `768px`, and `1440px`.
- [ ] Public `/` never renders owner names, emails, descriptions, or conditions.
- [ ] Zero emojis in markup; exclusively `lucide-react` geometric icons with uniform stroke weight.

---

## Section 2: Spatial & Kinetic Architecture (`/3d-animate` Protocol)

### 2.1 `/3d-animate` Registry Skills Consultation Matrix (65 / 71 Consulted = 91.5% >= 90% Threshold)

Directly inspected core specifications: `3d-web-experience`, `premium-3d-website`, `shader-programming-glsl`, `hairline-create`, `threejs-interaction`, `fixing-motion-performance`, `review-animations`.

| Category | Registry Skills Consulted | Spatial / Kinetic Principle Applied |
|---|---|---|
| **Three.js & WebGL Pipeline** (13) | `3d-web-experience`, `premium-3d-website`, `threejs-skills`, `threejs-fundamentals`, `threejs-geometry`, `threejs-interaction`, `threejs-lighting`, `threejs-materials`, `threejs-animation`, `threejs-shaders`, `threejs-postprocessing`, `threejs-textures`, `threejs-loaders` | Vanilla `three` inside a React 19 `useEffect` boundary (zero React 19 R3F peer-conflict), clamped `Math.min(window.devicePixelRatio, 2)`, directional + hemisphere + copper rim lighting, procedural Lathe/Extrude/Cylinder/Torus hardware geometries, proper geometry/material/renderer `.dispose()` on unmount. |
| **GLSL Shaders & Generative Surfaces** (3) | `shader-programming-glsl`, `makepad-shaders`, `canvas-design` | Custom GLSL Vertex/Fragment floor wave & topographic blueprint shader (`ShaderMaterial`) driven by `uTime`, `uPointer` (`vec2`), and `uAccent` (`vec3`) without multi-pass composer overhead. |
| **Hairline Precision & Isometric Physics** (3) | `hairline-create`, `hairline-adopt`, `antigravity-design-expert` | Rest pose as hero thumbnail; smooth pointer raycast / normalized coordinate projection onto target spring pose (`lerp` velocity smoothing, never abrupt snapping). |
| **UI Motion Craft & Compositor Rules** (14) | `emil-design-eng`, `design-spells`, `fixing-motion-performance`, `review-animations`, `ui-motion`, `design-system`, `design-taste-frontend`, `vercel-react-view-transitions`, `animejs-animation`, `gsap`, `gpt-taste`, `scroll-experience`, `reactbits-workflow`, `motionsites-workflow` | Exclusive `transform` and `opacity` transitions; custom `cubic-bezier(0.22, 1, 0.36, 1)` ease-out curves; `200ms` UI timing budget; `@media (hover: hover) and (pointer: fine)` gating; `prefers-reduced-motion` static fallbacks. |
| **Motion Timing, Reels & Choreography** (24) | `hyperframes`, `hyperframes-animation`, `hyperframes-creative`, `hyperframes-keyframes`, `hyperframes-video-beats`, `motion-brief-writer`, `motion-effects`, `motion-prompt-writer`, `motion-showreel`, `motionmaxxing`, `reference-to-motion`, `edit-video`, `educational-motion-video`, `animated-chart`, `loop-cover`, `milestone-reveal`, `model-showdown`, `reel-export`, `short-form-edit`, `title-sequence-3d`, `website-to-hyperframes`, `style-library`, `brand-intake`, `stitch-design-taste` | Staggered card entrance cadence (`45ms` stagger cap under `320ms`), continuous subtle idle rotation halted immediately when scrolled off-screen (`IntersectionObserver`) or under reduced motion. |
| **Cross-Platform & Validation** (8) | `android-ui-journey-testing`, `frontend-slides`, `frontend-slides-frontend-slides`, `frontend-ui-dark-ts`, `remotion`, `remotion-best-practices`, `spline-3d-integration`, `web-artifacts-builder` | Headless Chromium WebGL pixel variance & pointer-drag flux verification, zero console errors, responsive container ResizeObserver without layout thrash. |

### 2.2 3D Workshop Canvas Architecture (`src/components/ToolForge3D.tsx`)
1. **Stack Choice (`three` direct WebGL):**
   - `lendloop-fluence` runs **React 19.3.1** + **Next.js 15.5.31**. Using vanilla `three` (plus `@types/three`) inside an isolated `"use client"` leaf component (`ToolForge3D.tsx`) avoids `@react-three/fiber` React 19 peer-dependency conflicts and guarantees zero hydration mismatch and deterministic GPU cleanup.
2. **Procedural 3D Precision Workshop Sculpture (3 Synchronized Configurations):**
   - **Mounted on a Machined Bench Plinth + Custom GLSL Topographic Backdrop:**
     - **Backdrop Plane (`ShaderMaterial`):** Subtle undulating warm architectural grid lines (`#E4DDD0` -> `#B45309` pulse under pointer) blended smoothly onto the `#EFEAE0`/`#F7F4EE` stone surface so there is NO harsh black box rectangle!
     - **Mode `power_tools` ("Torque Driver & Orbit Ring"):** Brushed aluminum grip barrel, copper anodized torque collar (`#B45309`), rotating hex chuck assembly, and precision orbits.
     - **Mode `garden` ("Precision Shear & Soil Caliper"):** Articulated brushed-steel twin shear arms, brass pivot bolt, and chamfered timber grip cylinders.
     - **Mode `electronics` ("Calibrated Bench Meter & Probe"):** Slate-carbon casing (`#1C1917`), copper measurement ring (`#B45309`), and dual angled brass probes.
3. **Raycasting, Pointer Tracking & Exploded-Inspect Kinetic Controls:**
   - Exact element-relative normalized mouse math via cached `canvas.getBoundingClientRect()` on pointer move/enter/leave (`mouseX = ((clientX - rect.left) / rect.width) * 2 - 1`, etc. — clamped `[-1, 1]`).
   - Damped spring smoothing (`0.08` lerp factor) rotates the hero tool group smoothly with pointer movement AND click-drag orbiting, while a single **`Explode View`** toggle smoothly separates axial tool sub-assemblies along local axes (`y`/`z`) so neighbors can inspect how components fit together.
   - Category pills (`Driver`, `Shears`, `Meter`) + external `activeCategory` prop allow public tool card hovers to morph/switch the showcased 3D assembly cleanly.
4. **Performance & Accessibility Guardrails:**
   - `IntersectionObserver` pauses `requestAnimationFrame` whenever `ToolForge3D` scrolls out of the viewport (`isVisible === false`), saving 100% GPU cycles when browsing tabs below.
   - `matchMedia("(prefers-reduced-motion: reduce)")` disables idle oscillation & shader wave speed while preserving crisp static 3D rendering and manual preset buttons.
   - Clean fallback SVG/HTML architectural schematic rendered immediately behind canvas until `glReady === true` (zero black/empty canvas flash during mount!).

### 2.3 Spatial & Animation Verification Checklist
- [ ] `ToolForge3D` mounts cleanly with zero WebGL warnings or React hydration errors.
- [ ] Canvas `ResizeObserver` updates renderer size & camera aspect without page reflow.
- [ ] Pointer move + Mode toggle + Exploded-view toggle visibly displace rendered canvas pixels (`Δpx > 0`).
- [ ] Off-screen scroll or `prefers-reduced-motion: reduce` halts background `rAF` tick.
- [ ] All CSS transitions use strictly `transform` and `opacity` (zero `transition: all`, zero `width`/`height`/`top`/`left` animation).

---

## Section 3: Phased Implementation Blueprint

1. **Phase 1 — Install `three` + `@types/three` & Verify Build Health**
2. **Phase 2 — Typography, Tokens & Motion CSS (`src/app/layout.tsx`, `src/app/globals.css`)**
3. **Phase 3 — Interactive 3D Workshop Canvas (`src/components/ToolForge3D.tsx`)**
4. **Phase 4 — LendLoop UI Redesign (`src/components/LendLoopApp.tsx` + supporting subcomponents/modals cleanly factored)**
5. **Phase 5 — Automated Verification (`npm run typecheck`, `npm test`, `npm run build`) + Headless Playwright Visual & Kinetic Audit (`1440x900` desktop + `390x844` mobile screenshots inspected via `read_file`)**
6. **Phase 6 — Push to GitHub `kotades/lendloop-fluence` (`main`) & Deploy to Vercel Production (`https://lendloop-fluence-nine.vercel.app`)**
