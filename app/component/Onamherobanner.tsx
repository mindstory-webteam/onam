"use client";

/**
 * OnamHero.tsx — pot-only edition
 * ------------------------------------------------------------------
 * HANGING POT → click → CRACK + BURST → FULL-SCREEN REVEAL VIDEO → POSTER
 * (with falling petals over the poster).
 *
 * No countdown, no background video, no typography/logo strip.
 * Dependencies: react, gsap, tailwindcss
 * ------------------------------------------------------------------
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";

/* ================================================================== */
/*  CONFIG — desktop and mobile are fully separate                    */
/* ================================================================== */

export interface OnamDeviceConfig {
  /** Looping, muted background video behind the hanging pot. */
  video: string;
  /** Full-screen video revealed when the pot is cracked. */
  revealVideo: string;
  /** Full-screen poster image shown after the reveal video finishes. */
  finalPoster: string;
}

export const ONAM_DEVICE: Record<"desktop" | "mobile", OnamDeviceConfig> = {
  desktop: {
    video: "/videos/desk.mp4",
    revealVideo: "/videos/revaling-desk.mp4",
    finalPoster: "/img/poster-dask.jpeg",
  },
  mobile: {
    video: "/videos/mobile.mp4",
    revealVideo: "/videos/revaling-mob.mp4",
    finalPoster: "/images/onam-poster-mobile.jpg",
  },
};

/** Where the pot hangs: "left" | "right" | "center". */
export const ONAM_POT_POSITION: Record<"desktop" | "mobile", "left" | "right" | "center"> = {
  desktop: "center",
  mobile: "center",
};

export const ONAM_SHARED = {
  crackButtonLabel: "Crack the pot",
  potReadyLabel: "The moment has arrived",
  ariaLabel: "Onam Festival Kerala 2026",
} as const;

/* ================================================================== */
/*  TYPES                                                             */
/* ================================================================== */

export interface OnamHeroProps {
  /** Landscape background video behind the pot (≥ 768px). */
  desktopVideo?: string;
  /** Portrait background video behind the pot (< 768px). */
  mobileVideo?: string;
  /** Optional poster frame shown before the background video can play. */
  poster?: string;
  /** Landscape reveal video, played full-screen after the pot is cracked (≥ 768px). */
  desktopRevealVideo?: string;
  /** Portrait reveal video, played full-screen after the pot is cracked (< 768px). */
  mobileRevealVideo?: string;
  /** Play the reveal video with sound (allowed because it follows a click). Falls back to muted if blocked. */
  revealVideoMuted?: boolean;
  /** Loop the reveal video. When true the final poster never shows (the video never ends). */
  revealVideoLoop?: boolean;
  /** Landscape poster shown full-screen after the reveal video ends (≥ 768px). */
  desktopFinalPoster?: string;
  /** Portrait poster shown full-screen after the reveal video ends (< 768px). */
  mobileFinalPoster?: string;
  /** Optional callback when the final poster is shown. */
  onPosterShown?: () => void;
  /** Optional callback once the full-video reveal has completed. */
  onRevealComplete?: () => void;
  /** Supporting sans-serif font family (button + label). */
  bodyFont?: string;
  /** Extra classes for the outer <section>. */
  className?: string;
}

interface Petal {
  id: number;
  x: number; // vw
  size: number; // px
  rotation: number; // deg
  opacity: number;
  duration: number; // s
  delay: number; // s
  drift: number; // px
  color: string;
  shape: number; // 0..2
}

/* ================================================================== */
/*  TOKENS                                                            */
/* ================================================================== */

const PALETTE = {
  jasmine: "#FBF6EA",
  cream: "#F1E3C2",
  marigold: "#E9A93A",
  saffron: "#D9782A",
  vermilion: "#C8412B",
  lotus: "#E89BB2",
  clay: "#8B4A2B",
  clayDark: "#4A2414",
  ink: "#0B1410",
} as const;

const PETAL_COLORS = [
  PALETTE.jasmine,
  PALETTE.cream,
  PALETTE.marigold,
  PALETTE.saffron,
  PALETTE.lotus,
  "#F2C14E",
  "#FFFFFF",
];

const MOBILE_QUERY = "(max-width: 767px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/* ================================================================== */
/*  HOOKS                                                             */
/* ================================================================== */

/** Subscribes to a media query; SSR-safe (returns `fallback` on the server). */
export function useMediaQuery(query: string, fallback = false): boolean {
  // Start with `fallback` on BOTH server and first client render so the
  // hydrated markup matches; the real value is applied right after mount.
  const [matches, setMatches] = useState<boolean>(fallback);

  useEffect(() => {
    if (typeof window === "undefined" || !("matchMedia" in window)) return;
    const mql = window.matchMedia(query);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    setMatches(mql.matches);
    // Modern API with legacy fallback.
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handler);
      return () => mql.removeEventListener("change", handler);
    }
    mql.addListener(handler);
    return () => mql.removeListener(handler);
  }, [query]);

  return matches;
}


/* ================================================================== */
/*  HELPERS                                                           */
/* ================================================================== */

/** Round to 2 dp — floating-point output can differ between server and client. */
const r2 = (n: number) => Math.round(n * 100) / 100;

function generatePetals(count: number, seed = 1): Petal[] {
  // Tiny seeded PRNG so SSR/CSR markup stays identical.
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: r2(rand() * 100),
    size: r2(8 + rand() * 14),
    rotation: r2(rand() * 360),
    opacity: r2(0.45 + rand() * 0.45),
    duration: r2(11 + rand() * 11),
    delay: r2(rand() * 14),
    drift: r2((rand() - 0.5) * 160),
    color: PETAL_COLORS[Math.floor(rand() * PETAL_COLORS.length)],
    shape: Math.floor(rand() * 3),
  }));
}

/** Organic petal outlines via asymmetric border-radius. */
const PETAL_SHAPES: React.CSSProperties[] = [
  { borderRadius: "100% 0 100% 0" },
  { borderRadius: "70% 30% 70% 30% / 50% 60% 40% 50%" },
  { borderRadius: "50% 50% 50% 50% / 70% 70% 30% 30%" },
];


/* ================================================================== */
/*  SUB-COMPONENTS                                                    */
/* ================================================================== */

/**
 * Hanging Onam pot — pure SVG, no image asset needed.
 *
 * A brass kalash with a kasavu (cream + gold) cloth band, marigold garland and
 * jasmine strands, suspended from the top of the screen by three ropes tied
 * with a marigold cluster. The body is rendered twice: once as a solid base
 * (data-pot-base) so no seams are visible, and once cut into shards
 * (data-shard) via clip-paths. On the break, the base is hidden and the shards
 * are thrown outward from POT_CENTER while golden light (data-pot-light)
 * floods out.
 *
 * viewBox 0 0 300 520 — ropes start at y=0 so the pot hangs from the top edge.
 */
const POT_CENTER = { x: 150, y: 318 };

/** Jagged wedge regions covering the body; edges double as crack lines. */
const POT_SHARDS: { id: string; points: string; cx: number; cy: number }[] = [
  { id: "w1", points: "150,318 125,295 100,230 215,230 190,290", cx: 160, cy: 272 },
  { id: "w2", points: "150,318 190,290 215,230 262,230 262,370 205,350", cx: 222, cy: 300 },
  { id: "w3", points: "150,318 205,350 262,370 262,440 170,440 165,380", cx: 218, cy: 385 },
  { id: "w4", points: "150,318 165,380 170,440 95,440 110,380", cx: 138, cy: 400 },
  { id: "w5", points: "150,318 110,380 95,440 38,440 38,330 115,335", cx: 84, cy: 388 },
  { id: "w6", points: "150,318 115,335 38,330 38,230 100,230 125,295", cx: 84, cy: 288 },
];

const POT_CRACKS = [
  "M150 318 L125 295 L100 230",
  "M150 318 L190 290 L215 230",
  "M150 318 L205 350 L260 370",
  "M150 318 L165 380 L170 430",
  "M150 318 L110 380 L95 430",
  "M150 318 L115 335 L42 330",
];

const GARLAND_COLORS = ["#F6A21B", "#FFD23A", "#C8412B", "#F6A21B", "#FFD23A"];

const ClayPot: React.FC<{ sizeClass: string }> = ({ sizeClass }) => {
  // Garland positions around the rim (ellipse cx150 cy238 rx100 ry16)
  const garland = Array.from({ length: 13 }, (_, i) => {
    const t = Math.PI * (i / 12); // front half only
    return {
      x: r2(150 - Math.cos(t) * 100),
      y: r2(238 + Math.sin(t) * 16),
      r: 11 + (i % 2) * 2,
      color: GARLAND_COLORS[i % GARLAND_COLORS.length],
    };
  });
  const jasmineStrands = [62, 100, 150, 200, 238];

  return (
    <div className={`relative ${sizeClass}`} data-pot-body>
      <svg
        viewBox="0 0 300 520"
        className="absolute inset-0 h-full w-full overflow-visible"
        style={{ filter: "drop-shadow(0 24px 36px rgba(0,0,0,0.55))" }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="onam-brass" cx="36%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#FFF0B8" />
            <stop offset="22%" stopColor="#F4CD5E" />
            <stop offset="55%" stopColor="#D9A030" />
            <stop offset="85%" stopColor="#8F5C12" />
            <stop offset="100%" stopColor="#5E3A08" />
          </radialGradient>
          <linearGradient id="onam-brass-lip" x1="0" x2="1">
            <stop offset="0%" stopColor="#8F5C12" />
            <stop offset="45%" stopColor="#FFE69A" />
            <stop offset="100%" stopColor="#8F5C12" />
          </linearGradient>
          <linearGradient id="onam-kasavu" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBF4E2" />
            <stop offset="100%" stopColor="#E9DCC0" />
          </linearGradient>
          <linearGradient id="onam-rope" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8A6433" />
            <stop offset="50%" stopColor="#C79A5B" />
            <stop offset="100%" stopColor="#8A6433" />
          </linearGradient>
          <radialGradient id="onam-pot-light" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={PALETTE.jasmine} />
            <stop offset="35%" stopColor={PALETTE.marigold} />
            <stop offset="70%" stopColor={PALETTE.saffron} stopOpacity="0.6" />
            <stop offset="100%" stopColor={PALETTE.saffron} stopOpacity="0" />
          </radialGradient>
          <filter id="onam-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
          <filter id="onam-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="8" />
          </filter>

          {/* The brass body artwork, drawn once and reused by base + shards */}
          <g id="onam-body-art">
            <ellipse cx="150" cy="330" rx="112" ry="102" fill="url(#onam-brass)" />
            {/* kasavu cloth band */}
            <path
              d="M40 332 Q150 350 260 332 L256 384 Q150 406 44 384 Z"
              fill="url(#onam-kasavu)"
            />
            <path d="M42 346 Q150 364 258 346" stroke="#D9A441" strokeWidth="4" fill="none" />
            <path d="M44 374 Q150 392 256 374" stroke="#D9A441" strokeWidth="6" fill="none" />
            <path d="M46 362 Q150 380 254 362" stroke="#D9A441" strokeWidth="1.5" fill="none" opacity="0.7" />
            {/* brass highlight */}
            <ellipse cx="98" cy="292" rx="16" ry="40" fill="#FFF6D6" opacity="0.35" transform="rotate(-18 98 292)" />
          </g>

          {POT_SHARDS.map((s) => (
            <clipPath key={s.id} id={`onam-clip-${s.id}`}>
              <polygon points={s.points} />
            </clipPath>
          ))}
        </defs>

        {/* ---------- Ropes (hang from the very top) ---------- */}
        <g data-rope strokeLinecap="round" fill="none">
          {[
            "M150 0 C150 60 70 150 64 236",
            "M150 0 C150 70 150 150 150 230",
            "M150 0 C150 60 230 150 236 236",
          ].map((d, i) => (
            <g key={i}>
              <path d={d} stroke="url(#onam-rope)" strokeWidth="6" />
              <path d={d} stroke="#6A4820" strokeWidth="6" strokeDasharray="3 6" opacity="0.5" />
            </g>
          ))}
          {/* knot cluster: leaves + marigolds */}
          <path d="M150 92 Q118 96 104 118 Q132 120 150 100 Z" fill="#2F7A2B" stroke="none" />
          <path d="M150 92 Q182 96 196 118 Q168 120 150 100 Z" fill="#3F9A37" stroke="none" />
          <circle cx="150" cy="68" r="17" fill="#F6A21B" stroke="none" />
          <circle cx="150" cy="68" r="10" fill="#FFC83A" stroke="none" opacity="0.8" />
          <circle cx="150" cy="96" r="15" fill="#E8611F" stroke="none" />
          <circle cx="150" cy="96" r="8" fill="#F6A21B" stroke="none" opacity="0.8" />
        </g>

        {/* ---------- Inner golden light (hidden until the break) ---------- */}
        <ellipse
          data-pot-light
          cx={POT_CENTER.x}
          cy={POT_CENTER.y}
          rx="90"
          ry="95"
          fill="url(#onam-pot-light)"
          filter="url(#onam-soft)"
          opacity="0"
        />

        {/* ---------- Solid body (hides seams until the break) ---------- */}
        <use href="#onam-body-art" data-pot-base />

        {/* ---------- Shards (same artwork, clipped into wedges) ---------- */}
        {POT_SHARDS.map((s) => (
          <g key={s.id} data-shard data-cx={s.cx} data-cy={s.cy} clipPath={`url(#onam-clip-${s.id})`}>
            <use href="#onam-body-art" />
          </g>
        ))}

        {/* ---------- Mouth + lip ---------- */}
        <g data-shard data-cx="150" data-cy="232">
          <ellipse cx="150" cy="236" rx="54" ry="14" fill="url(#onam-brass-lip)" />
          <ellipse cx="150" cy="232" rx="46" ry="10" fill="#3A2006" />
          <ellipse cx="150" cy="231" rx="40" ry="7" fill="#6E4410" />
        </g>

        {/* ---------- Marigold garland around the neck ---------- */}
        {garland.map((f, i) => (
          <g key={i} data-shard data-cx={f.x} data-cy={f.y}>
            <circle cx={f.x} cy={f.y} r={f.r} fill={f.color} />
            <circle cx={f.x} cy={f.y} r={r2(f.r * 0.55)} fill="#FFFFFF" opacity="0.22" />
          </g>
        ))}
        {/* leaves tucked into the garland */}
        {[70, 150, 230].map((x, i) => (
          <path
            key={i}
            data-shard
            data-cx={x}
            data-cy={262}
            d={`M${x} 250 Q${x - 18} 262 ${x - 10} 280 Q${x + 2} 268 ${x} 250 Z`}
            fill={i % 2 ? "#2F7A2B" : "#3F9A37"}
          />
        ))}
        {/* jasmine strands */}
        {jasmineStrands.map((x, i) => (
          <g key={i} data-shard data-cx={x} data-cy={290}>
            {Array.from({ length: 6 }, (_, j) => (
              <circle key={j} cx={r2(x + Math.sin(j) * 2)} cy={262 + j * 9} r="3.6" fill="#FFFDF5" />
            ))}
          </g>
        ))}

        {/* ---------- Bottom tassel ---------- */}
        <g data-shard data-cx="150" data-cy="470">
          <path d="M150 436 L134 520 L150 506 L166 520 Z" fill="url(#onam-kasavu)" />
          <path d="M140 486 L160 486" stroke="#D9A441" strokeWidth="3" />
          <path d="M138 498 L162 498" stroke="#D9A441" strokeWidth="2" />
          <path d="M150 440 Q120 444 110 466 Q140 466 150 450 Z" fill="#2F7A2B" />
          <path d="M150 440 Q180 444 190 466 Q160 466 150 450 Z" fill="#3F9A37" />
          <circle cx="150" cy="438" r="13" fill="#F6A21B" />
          <circle cx="150" cy="438" r="7" fill="#FFC83A" opacity="0.8" />
        </g>

        {/* ---------- Cracks (follow the shard seams) ---------- */}
        <g data-cracks stroke={PALETTE.jasmine} strokeLinecap="round" fill="none" filter="url(#onam-glow)">
          {POT_CRACKS.map((d, i) => (
            <path key={i} data-crack d={d} strokeWidth={i < 3 ? 2.4 : 1.8} />
          ))}
        </g>
      </svg>
    </div>
  );
};


/* ================================================================== */
/*  MAIN COMPONENT                                                    */
/* ================================================================== */

const OnamHero: React.FC<OnamHeroProps> = ({
  desktopVideo = ONAM_DEVICE.desktop.video,
  mobileVideo = ONAM_DEVICE.mobile.video,
  poster,
  desktopRevealVideo = ONAM_DEVICE.desktop.revealVideo,
  mobileRevealVideo = ONAM_DEVICE.mobile.revealVideo,
  revealVideoMuted = false,
  revealVideoLoop = false,
  desktopFinalPoster = ONAM_DEVICE.desktop.finalPoster,
  mobileFinalPoster = ONAM_DEVICE.mobile.finalPoster,
  onPosterShown,
  onRevealComplete,
  bodyFont = '"Manrope", "Inter", system-ui, sans-serif',
  className = "",
}) => {
  /* -------------------------- environment -------------------------- */
  const isMobile = useMediaQuery(MOBILE_QUERY, false);
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY, false);
  const videoSrc = isMobile ? mobileVideo : desktopVideo;
  const revealSrc = isMobile ? mobileRevealVideo : desktopRevealVideo;
  const finalPosterSrc = isMobile ? mobileFinalPoster : desktopFinalPoster;
  const potPosition = isMobile ? ONAM_POT_POSITION.mobile : ONAM_POT_POSITION.desktop;

  /* -------------------------- state -------------------------- */
  const [isPotReady, setIsPotReady] = useState(false);
  const [isExploding, setIsExploding] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isPosterShown, setIsPosterShown] = useState(false);
  const hasCrackedRef = useRef(false);

  /* -------------------------- refs -------------------------- */
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const revealVideoRef = useRef<HTMLVideoElement>(null);
  const crackButtonRef = useRef<HTMLButtonElement>(null);
  const potGlowTweenRef = useRef<gsap.core.Tween | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const petalsRef = useRef<HTMLDivElement>(null);
  const potStageRef = useRef<HTMLDivElement>(null);
  const potRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);

  /* -------------------------- derived data -------------------------- */
  const petals = useMemo(
    () => (prefersReducedMotion ? [] : generatePetals(isMobile ? 18 : 34, isMobile ? 7 : 3)),
    [isMobile, prefersReducedMotion]
  );
  const burstCount = isMobile ? 42 : 70;

  /* ================================================================ */
  /*  BACKGROUND VIDEO: reload when the source changes (matchMedia)     */
  /* ================================================================ */
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.load();
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(() => undefined);
  }, [videoSrc]);

  /* ================================================================ */
  /*  PETALS                                                            */
  /* ================================================================ */
  useEffect(() => {
    if (!petalsRef.current || petals.length === 0) return;

    const ctx = gsap.context(() => {
      const nodes = petalsRef.current!.querySelectorAll<HTMLElement>("[data-petal]");
      nodes.forEach((el, i) => {
        const p = petals[i];
        if (!p) return;
        gsap.set(el, { y: -40, x: 0, rotation: p.rotation, opacity: 0 });

        // Vertical fall
        gsap.to(el, {
          y: () => window.innerHeight + 60,
          duration: p.duration,
          delay: p.delay,
          repeat: -1,
          ease: "none",
          onRepeat: () => gsap.set(el, { y: -40 }),
        });
        // Horizontal sway
        gsap.to(el, {
          x: p.drift,
          duration: 3 + Math.abs(p.drift) / 60,
          delay: p.delay,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        // Tumble
        gsap.to(el, {
          rotation: `+=${p.drift > 0 ? 360 : -360}`,
          duration: p.duration * 0.8,
          delay: p.delay,
          repeat: -1,
          ease: "none",
        });
        // Fade in
        gsap.to(el, { opacity: p.opacity, duration: 1.5, delay: p.delay, ease: "power1.out" });
      });
    }, petalsRef);

    return () => ctx.revert();
  }, [petals]);

  /* ================================================================ */
  /*  STAGE 1 — countdown hits zero: pot appears and waits              */
  /* ================================================================ */
  const runPotEntrance = useCallback(() => {
    const stage = potStageRef.current;
    const pot = potRef.current;
    const overlay = overlayRef.current;
    const button = crackButtonRef.current;
    if (!stage || !pot || !overlay) return;

    const cracks = pot.querySelectorAll<SVGPathElement>("[data-crack]");
    cracks.forEach((c) => {
      const len = c.getTotalLength();
      gsap.set(c, { strokeDasharray: len, strokeDashoffset: len, opacity: 0 });
    });

    gsap.set(stage, { autoAlpha: 1 });

    if (prefersReducedMotion) {
      const tl = gsap.timeline();
      tl.to(overlay, { opacity: 1, duration: 0.5 });
      tl.set(pot, { opacity: 1, yPercent: 0, rotation: 0 });
      tl.set(button, { opacity: 1, y: 0 });
      return () => tl.kill();
    }

    gsap.set(pot, { yPercent: -110, opacity: 0, rotation: 0, transformOrigin: "50% 0%" });
    gsap.set(button, { opacity: 0, y: 16 });

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

    // Backdrop settles in
    tl.to(overlay, { opacity: 1, duration: 0.8, ease: "power2.inOut" });

    // Pot lowers in on its ropes and settles with a gentle swing
    tl.to(pot, { yPercent: 0, opacity: 1, duration: 1.4, ease: "elastic.out(1, 0.55)" }, "-=0.2");
    tl.fromTo(pot, { rotation: -6 }, { rotation: 0, duration: 1.6, ease: "elastic.out(1, 0.4)" }, "<0.1");
    tl.to(
      pot,
      {
        filter: `drop-shadow(0 0 28px ${PALETTE.marigold}CC) drop-shadow(0 0 70px ${PALETTE.saffron}88)`,
        duration: 0.9,
      },
      "-=0.5"
    );
    // Button invites the click
    tl.to(button, { opacity: 1, y: 0, duration: 0.7 }, "-=0.3");

    // Idle: slow swing + breathing glow until the pot is cracked
    tl.add(() => {
      potGlowTweenRef.current = gsap.timeline({ repeat: -1, yoyo: true })
        .to(pot, { rotation: 2.2, duration: 2.2, ease: "sine.inOut" })
        .to(
          pot,
          { filter: `drop-shadow(0 0 44px ${PALETTE.marigold}) drop-shadow(0 0 110px ${PALETTE.saffron}AA)`, duration: 2.2, ease: "sine.inOut" },
          0
        ) as unknown as gsap.core.Tween;
    });

    return () => {
      tl.kill();
      potGlowTweenRef.current?.kill();
      potGlowTweenRef.current = null;
    };
  }, [prefersReducedMotion]);

  /* ================================================================ */
  /*  STAGE 2 — click: pot cracks, bursts, reveal video plays           */
  /* ================================================================ */
  const runCrackSequence = useCallback(() => {
    const reveal = revealVideoRef.current;
    const stage = potStageRef.current;
    const pot = potRef.current;
    const flash = flashRef.current;
    const burst = burstRef.current;
    const overlay = overlayRef.current;
    const button = crackButtonRef.current;
    if (!stage || !pot || !flash || !burst || !overlay) return;

    potGlowTweenRef.current?.kill();
    potGlowTweenRef.current = null;

    const playReveal = () => {
      if (!reveal) return;
      reveal.currentTime = 0;
      reveal.muted = revealVideoMuted;
      reveal.play().catch(() => {
        // Autoplay with sound blocked — fall back to muted playback.
        reveal.muted = true;
        reveal.play().catch(() => undefined);
      });
    };

    const finishReveal = () => {
      videoRef.current?.pause();
      setIsRevealed(true);
      onRevealComplete?.();
    };

    /* ---- Reduced motion: simple cross-fade to the reveal video ---- */
    if (prefersReducedMotion) {
      const tl = gsap.timeline({ onComplete: finishReveal });
      tl.add(playReveal);
      tl.set(reveal, { autoAlpha: 1, clipPath: "none", scale: 1 });
      tl.to([stage, overlay], { autoAlpha: 0, duration: 0.8 });
      return () => tl.kill();
    }

    const cracks = pot.querySelectorAll<SVGPathElement>("[data-crack]");
    const shards = burst.querySelectorAll<HTMLElement>("[data-burst]");
    const potShards = pot.querySelectorAll<SVGGraphicsElement>("[data-shard]");
    const potLight = pot.querySelector<SVGElement>("[data-pot-light]");
    const potBase = pot.querySelector<SVGElement>("[data-pot-base]");
    const ropes = pot.querySelector<SVGElement>("[data-rope]");
    gsap.set(pot, { transformOrigin: "50% 0%" });

    gsap.set(flash, { opacity: 0 });
    gsap.set(shards, { x: 0, y: 0, scale: 0, opacity: 0, rotation: 0 });
    gsap.set(reveal, { autoAlpha: 0 });

    const tl = gsap.timeline({
      defaults: { ease: "power2.out" },
      onComplete: finishReveal,
    });

    // Button fades away
    tl.to(button, { opacity: 0, y: 10, duration: 0.3 });

    // Vibration on the rope (gentle → stronger)
    tl.to(pot, { rotation: 1.2, duration: 0.05, repeat: 16, yoyo: true, ease: "sine.inOut" }, "<");
    tl.to(pot, { rotation: -2.6, duration: 0.04, repeat: 22, yoyo: true, ease: "sine.inOut" }, "-=0.2");

    // Cracks draw on, golden light leaks through
    tl.to(cracks, { opacity: 1, strokeDashoffset: 0, duration: 0.9, stagger: 0.12, ease: "power1.inOut" }, "-=0.9");
    tl.to(
      pot,
      {
        filter: `drop-shadow(0 0 40px ${PALETTE.marigold}) drop-shadow(0 0 90px ${PALETTE.saffron}AA)`,
        duration: 0.8,
      },
      "-=0.5"
    );
    // Light starts leaking through the seams
    tl.to(potLight, { opacity: 0.9, duration: 0.6, ease: "power2.in" }, "-=0.6");
    tl.to(pot, { rotation: 0, scale: 1.04, duration: 0.3, ease: "power1.in" });

    // Burst: the SVG shards are thrown outward from the pot centre, light floods out
    tl.addLabel("burst");
    tl.set(potBase, { opacity: 0 }, "burst");
    tl.to(ropes, { opacity: 0, y: -40, duration: 0.6, ease: "power2.in" }, "burst+=0.2");
    tl.to(
      potShards,
      {
        x: (_i, el) => (Number(el.dataset.cx) - POT_CENTER.x) * gsap.utils.random(2.2, 3.4),
        y: (_i, el) => (Number(el.dataset.cy) - POT_CENTER.y) * gsap.utils.random(2.0, 3.0) - gsap.utils.random(20, 80),
        rotation: () => gsap.utils.random(-160, 160),
        scale: () => gsap.utils.random(0.7, 1.1),
        svgOrigin: (_i, el) => `${el.dataset.cx} ${el.dataset.cy}`,
        duration: 1.1,
        ease: "expo.out",
      },
      "burst"
    );
    tl.to(potShards, { opacity: 0, duration: 0.5, ease: "power2.in" }, "burst+=0.45");
    tl.to(potLight, { opacity: 1, scale: 2.4, svgOrigin: `${POT_CENTER.x} ${POT_CENTER.y}`, duration: 0.5, ease: "power3.out" }, "burst");
    tl.to(potLight, { opacity: 0, duration: 0.6 }, "burst+=0.5");
    tl.to(cracks, { opacity: 0, duration: 0.15 }, "burst");
    tl.to(
      shards,
      {
        x: () => gsap.utils.random(-1, 1) * (isMobile ? 260 : 520),
        y: () => gsap.utils.random(-1, 1) * (isMobile ? 420 : 460),
        scale: () => gsap.utils.random(0.6, 1.6),
        rotation: () => gsap.utils.random(-540, 540),
        opacity: 1,
        duration: 1.3,
        stagger: { each: 0.006, from: "center" },
        ease: "expo.out",
      },
      "burst"
    );
    tl.to(shards, { opacity: 0, duration: 0.6, stagger: { each: 0.004 } }, "burst+=0.8");
    tl.fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power1.in" }, "burst+=0.05");

    // Reveal video scales from the centre (~1.3s)
    tl.add(playReveal, "burst+=0.2");
    tl.set(
      reveal,
      { autoAlpha: 1, clipPath: "circle(0% at 50% 50%)", scale: 1.18, transformOrigin: "50% 50%" },
      "burst+=0.2"
    );
    tl.to(flash, { opacity: 0, duration: 0.9, ease: "power2.out" }, "burst+=0.25");
    tl.to(overlay, { opacity: 0, duration: 0.8 }, "burst+=0.3");
    tl.to(reveal, { clipPath: "circle(120% at 50% 50%)", scale: 1, duration: 1.3, ease: "expo.inOut" }, "burst+=0.3");
    tl.to(stage, { autoAlpha: 0, duration: 0.3 }, "burst+=1.4");
    tl.set(reveal, { clearProps: "clipPath,transform" });

    return () => tl.kill();
  }, [isMobile, onRevealComplete, prefersReducedMotion, revealVideoMuted]);

  // Pot hangs in as soon as the component mounts.
  useEffect(() => {
    setIsPotReady(true);
  }, []);

  useEffect(() => {
    if (!isPotReady) return;
    const cleanup = runPotEntrance();
    return () => {
      if (typeof cleanup === "function") cleanup();
    };
  }, [isPotReady, runPotEntrance]);

  // User cracks the pot → burst + reveal (once).
  const handleCrack = useCallback(() => {
    if (hasCrackedRef.current || !isPotReady) return;
    hasCrackedRef.current = true;
    setIsExploding(true);
  }, [isPotReady]);

  useEffect(() => {
    if (!isExploding) return;
    // Wait one frame so burst shards are in the DOM before the timeline queries them.
    let cleanup: (() => void) | void;
    const raf = window.requestAnimationFrame(() => {
      cleanup = runCrackSequence();
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (typeof cleanup === "function") cleanup();
    };
  }, [isExploding, runCrackSequence]);

  /* ================================================================ */
  /*  STAGE 3 — reveal video ends: full-screen poster + falling petals  */
  /* ================================================================ */
  useEffect(() => {
    const reveal = revealVideoRef.current;
    if (!reveal || !isRevealed || revealVideoLoop) return;

    const showPoster = () => {
      if (isPosterShown) return;
      setIsPosterShown(true);
      onPosterShown?.();
    };
    reveal.addEventListener("ended", showPoster);
    return () => reveal.removeEventListener("ended", showPoster);
  }, [isRevealed, isPosterShown, revealVideoLoop, onPosterShown]);

  useEffect(() => {
    if (!isPosterShown) return;
    const poster = posterRef.current;
    const reveal = revealVideoRef.current;
    if (!poster) return;

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

    if (prefersReducedMotion) {
      tl.to(poster, { autoAlpha: 1, duration: 0.8 });
      tl.to(reveal, { autoAlpha: 0, duration: 0.8 }, "<");
      return () => {
        tl.kill();
      };
    }

    // Poster fades in with a slow cinematic settle, video fades under it
    tl.fromTo(poster, { autoAlpha: 0, scale: 1.06 }, { autoAlpha: 1, scale: 1, duration: 1.6, ease: "power3.out" });
    tl.to(reveal, { autoAlpha: 0, duration: 1.0 }, "<0.4");
    // Petals return, now layered above the poster
    tl.to(petalsRef.current, { opacity: 1, duration: 1.2 }, "-=0.8");

    return () => {
      tl.kill();
    };
  }, [isPosterShown, prefersReducedMotion]);

  // Reload the reveal video if the device class changes before reveal.
  useEffect(() => {
    const r = revealVideoRef.current;
    if (!r || isRevealed) return;
    r.load();
  }, [revealSrc, isRevealed]);

  /* ================================================================ */
  /*  RENDER                                                            */
  /* ================================================================ */
  const burstShapes = useMemo(
    () =>
      Array.from({ length: burstCount }, (_, i) => ({
        id: i,
        color: PETAL_COLORS[i % PETAL_COLORS.length],
        size: 6 + ((i * 7919) % 12),
        shape: i % 3,
      })),
    [burstCount]
  );

  return (
    <section
      ref={sectionRef}
      className={`relative isolate h-[100svh] min-h-[560px] w-full overflow-hidden bg-[#0B1410] text-white ${className}`}
      style={{ fontFamily: bodyFont }}
      aria-label={ONAM_SHARED.ariaLabel}
    >
      {/* ---------------------------------------------------------- */}
      {/* 1. BACKGROUND VIDEO                                         */}
      {/* ---------------------------------------------------------- */}
      <video
        ref={videoRef}
        key={videoSrc}
        className="absolute inset-0 z-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster={poster}
        disablePictureInPicture
        aria-hidden="true"
      >
        <source media="(max-width: 767px)" src={mobileVideo} type="video/mp4" />
        <source media="(min-width: 768px)" src={desktopVideo} type="video/mp4" />
        <source src={videoSrc} type="video/mp4" />
      </video>

      {/* ---------------------------------------------------------- */}
      {/* 1a. CINEMATIC OVERLAY (keeps the pot readable on the video)  */}
      {/* ---------------------------------------------------------- */}
      <div
        ref={overlayRef}
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          opacity: 0,
          background: `radial-gradient(ellipse at 50% 30%, rgba(233,169,58,0.14) 0%, rgba(11,20,16,0) 55%), linear-gradient(180deg, rgba(11,20,16,0.45) 0%, rgba(11,20,16,0.25) 45%, rgba(11,20,16,0.65) 100%)`,
        }}
      />
      {/* faint vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }}
      />

      {/* ---------------------------------------------------------- */}
      {/* 1b. REVEAL VIDEO (full-screen, shown after the pot cracks)  */}
      {/* ---------------------------------------------------------- */}
      <video
        ref={revealVideoRef}
        key={revealSrc}
        className="absolute inset-0 z-[35] h-full w-full object-cover will-change-transform"
        style={{ opacity: 0, visibility: "hidden" }}
        loop={revealVideoLoop}
        muted={revealVideoMuted}
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-label="Onam reveal video"
      >
        <source src={revealSrc} type="video/mp4" />
      </video>

      {/* ---------------------------------------------------------- */}
      {/* 1c. FINAL POSTER (full-screen, after the reveal video ends)  */}
      {/* ---------------------------------------------------------- */}
      <div
        ref={posterRef}
        className="absolute inset-0 z-[36] will-change-transform"
        style={{ opacity: 0, visibility: "hidden" }}
        aria-hidden={!isPosterShown}
      >
        {/* Blurred, cover-fitted copy fills the screen behind the poster */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={`${finalPosterSrc}-bg`}
          src={finalPosterSrc}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-110 object-cover select-none"
          style={{ filter: "blur(28px) brightness(0.55) saturate(1.15)" }}
          draggable={false}
          loading="eager"
        />
        {/* The poster itself — fully visible, never cropped */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={finalPosterSrc}
          src={finalPosterSrc}
          alt="Onam 2026 poster"
          className="relative h-full w-full object-contain select-none"
          style={{ filter: "drop-shadow(0 24px 60px rgba(0,0,0,0.55))" }}
          draggable={false}
          loading="eager"
        />
        {/* soft vignette so petals read against bright posters */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(0,0,0,0.35) 100%)" }}
        />
      </div>

      {/* ---------------------------------------------------------- */}
      {/* 3. FALLING PETALS                                           */}
      {/* ---------------------------------------------------------- */}
      <div
        ref={petalsRef}
        className={`pointer-events-none absolute inset-0 overflow-hidden ${isPosterShown ? "z-[38]" : "z-20"}`}
        aria-hidden="true"
      >
        {petals.map((p) => (
          <span
            key={p.id}
            data-petal
            className="absolute top-0 block will-change-transform"
            style={{
              left: `${p.x}vw`,
              width: p.size,
              height: p.size * 1.5,
              background: `linear-gradient(160deg, ${p.color} 0%, ${p.color}CC 60%, ${p.color}66 100%)`,
              boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
              opacity: 0,
              ...PETAL_SHAPES[p.shape],
            }}
          />
        ))}
      </div>

      {/* ---------------------------------------------------------- */}
      {/* 11. POT STAGE (hidden until countdown completes)            */}
      {/* ---------------------------------------------------------- */}
      <div
        ref={potStageRef}
        className={`pointer-events-none absolute inset-0 z-40 flex items-start px-6 sm:px-10 lg:px-20 ${
          potPosition === "left" ? "justify-start" : potPosition === "right" ? "justify-end" : "justify-center"
        }`}
        style={{ opacity: 0, visibility: "hidden" }}
        aria-hidden="true"
      >
        {/* Pot (clickable) — hangs from the top edge */}
        <div className="relative flex h-full flex-col items-center gap-4 md:gap-6">
          {/* Burst particles (centred on the pot body, wherever it sits) */}
          <div ref={burstRef} className="absolute left-1/2 top-[42%] h-0 w-0">
            {isExploding &&
              burstShapes.map((b) => (
                <span
                  key={b.id}
                  data-burst
                  className="absolute block will-change-transform"
                  style={{
                    left: -b.size / 2,
                    top: -b.size * 0.75,
                    width: b.size,
                    height: b.size * 1.5,
                    background: b.color,
                    opacity: 0,
                    ...PETAL_SHAPES[b.shape],
                  }}
                />
              ))}
          </div>

          <div
            ref={potRef}
            role="button"
            tabIndex={isPotReady && !isExploding ? 0 : -1}
            aria-label={ONAM_SHARED.crackButtonLabel}
            onClick={handleCrack}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleCrack();
              }
            }}
            className={`relative will-change-transform outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent ${
              isPotReady && !isExploding ? "pointer-events-auto cursor-pointer" : ""
            }`}
            style={{ opacity: 0, ["--tw-ring-color" as string]: PALETTE.marigold }}
          >
            <ClayPot sizeClass={isMobile ? "h-[58svh] aspect-[300/520]" : "h-[68vh] aspect-[300/520]"} />
          </div>

          <div className="flex flex-col items-center gap-3">
            <p
              className="text-[0.6rem] md:text-[0.7rem] uppercase tracking-[0.4em]"
              style={{ color: `${PALETTE.cream}B3`, opacity: isPotReady ? 1 : 0 }}
            >
              {ONAM_SHARED.potReadyLabel}
            </p>
            <button
              ref={crackButtonRef}
              type="button"
              onClick={handleCrack}
              disabled={!isPotReady || isExploding}
              className={`rounded-full border px-7 py-3 text-[0.7rem] md:text-[0.75rem] uppercase tracking-[0.35em] transition-colors duration-300 outline-none focus-visible:ring-2 ${
                isPotReady && !isExploding ? "pointer-events-auto cursor-pointer" : ""
              }`}
              style={{
                opacity: 0,
                borderColor: `${PALETTE.marigold}CC`,
                color: PALETTE.jasmine,
                background: "rgba(11,20,16,0.35)",
                backdropFilter: "blur(6px)",
                WebkitBackdropFilter: "blur(6px)",
                boxShadow: `0 0 30px ${PALETTE.marigold}40`,
                ["--tw-ring-color" as string]: PALETTE.marigold,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = `${PALETTE.marigold}33`)}
              onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(11,20,16,0.35)")}
            >
              {ONAM_SHARED.crackButtonLabel}
            </button>
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------------- */}
      {/* Golden flash                                                */}
      {/* ---------------------------------------------------------- */}
      <div
        ref={flashRef}
        className="pointer-events-none absolute inset-0 z-50"
        style={{
          opacity: 0,
          background: `radial-gradient(circle at 50% 50%, ${PALETTE.jasmine} 0%, ${PALETTE.marigold} 30%, ${PALETTE.saffron}CC 55%, rgba(11,20,16,0) 80%)`,
        }}
        aria-hidden="true"
      />
    </section>
  );
};

export default OnamHero;