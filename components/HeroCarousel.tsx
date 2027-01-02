"use client";

import Image from "next/image";
import Link from "next/link";
import { Snowflake } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { timeLeft } from "@/lib/new-year";
import { NewYearSky } from "./NewYearSky";
import { WhatsAppIcon } from "./WhatsAppFab";

/** `href` overrides the product link (own slide photos from the CRM). */
export type HeroPhoto = { id: string; slug: string; name: string; photo: string; href?: string; tag?: { price: string; was?: string } };
export type HeroSlide = {
  key: string;
  /** Background classes for the whole block. */
  bg: string;
  badge: string;
  badgeClass: string;
  heading: string;
  text: string;
  textClass: string;
  cta: { href: string; label: string; className: string };
  secondary?: { href: string; label: string };
  whatsapp: string;
  photos: HeroPhoto[];
  /** Falling-snow decoration (Natal). */
  snow?: boolean;
  /** Live countdown to `at` (ISO); from then on the slide shows `done`'s copy instead. */
  countdown?: { at: string; label: string; done: { badge: string; heading: string; text: string } };
  /** Fireworks and a big "2027" behind the copy (Tahun Baru). */
  fireworks?: boolean;
  /** Hanging lanterns, gold clouds and a faint 福 behind the copy (Imlek). */
  lanterns?: boolean;
  /** Artwork above the badge (e.g. the Imlek "2027" goat). */
  emblem?: { src: string; alt: string; width: number; height: number };
  /** Artwork overlapping the photo grid; `className` positions and sizes it. */
  overlay?: { src: string; alt: string; width: number; height: number; className: string };
  /** Drawn Imlek gift box in the photo column, used while the slide has fewer than two photos. */
  giftArt?: boolean;
  /** Size and face of the heading; default text-5xl sm:text-7xl in the site font. */
  headingClass?: string;
  /** Cut-out person (transparent PNG/WebP) standing on the slide's bottom edge; photos become small floating cards. */
  model?: { src: string; alt: string; width: number; height: number };
};

const PER_SLIDE = 4;
const AUTOPLAY_MS = 7000;

/**
 * Full-width hero slider, each slide with its own colours, copy and a 2×2 grid
 * of product photos. Every slide is in the HTML. Photos are shuffled in the
 * browser because the page itself is cached.
 */
export function HeroCarousel({ slides: initial }: { slides: HeroSlide[] }) {
  const [slides, setSlides] = useState(initial);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;
  const now = useNow(slides.some((s) => s.countdown));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shuffle once after hydration
    setSlides(initial.map((s) => ({ ...s, photos: shuffle(s.photos) })));
  }, [initial]);

  useEffect(() => {
    if (count <= 1 || paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [count, paused]);

  const go = (i: number) => setIndex((i + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Kategori Healthila"
      className="relative overflow-clip text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        if (start == null) return;
        const dx = e.changedTouches[0].clientX - start;
        if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <h1 className="sr-only">Toko buah & parcel buah Malang</h1>
      <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, si) => {
          const photos = s.photos.slice(0, PER_SLIDE);
          const at = s.countdown ? Date.parse(s.countdown.at) : null;
          // Before hydration `now` is null: keep the copy the server rendered.
          const done = at != null && now != null && now >= at;
          const copy = done && s.countdown ? s.countdown.done : { badge: s.badge, heading: s.heading, text: s.text };
          return (
            <div
              key={s.key}
              role="group"
              aria-roledescription="slide"
              aria-label={`${si + 1} dari ${count}`}
              inert={si !== index}
              className={`relative flex w-full shrink-0 flex-col ${s.bg}`}
            >
              <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-white/5" />
              {s.snow && <Snow />}
              {s.fireworks && <Fireworks />}
              {s.lanterns && <ImlekDecor />}
              {s.model && <Ornaments />}
              <div
                className={`relative mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-4 pt-16 md:grid-cols-2 md:pt-24 ${
                  s.model ? "pb-0 md:gap-6" : "pb-20 md:pb-28"
                }`}
              >
                <div className={s.model ? "md:pb-28" : undefined}>
                  {s.emblem && (
                    <Image
                      src={s.emblem.src}
                      alt={s.emblem.alt}
                      width={s.emblem.width}
                      height={s.emblem.height}
                      priority={si === 0}
                      sizes="(min-width: 640px) 300px, 200px"
                      className="mb-5 h-20 w-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)] sm:h-28"
                    />
                  )}
                  <p className={`inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${s.badgeClass}`}>{copy.badge}</p>
                  <h2 className={`mt-5 leading-[1.05] font-extrabold ${s.headingClass ?? "text-5xl sm:text-7xl"}`}>{copy.heading}</h2>
                  {copy.text && <p className={`mt-5 max-w-md text-lg ${s.textClass}`}>{copy.text}</p>}
                  {s.countdown && at != null && !done && <Countdown at={at} now={now} label={s.countdown.label} />}
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link href={s.cta.href} className={`flex h-13 items-center rounded-full px-7 font-bold ${s.cta.className}`}>
                      {s.cta.label}
                    </Link>
                    {s.secondary ? (
                      <Link
                        href={s.secondary.href}
                        className="flex h-13 items-center rounded-full border border-white/50 px-6 font-semibold hover:bg-white/10"
                      >
                        {s.secondary.label}
                      </Link>
                    ) : (
                      <a
                        href={s.whatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-13 items-center gap-2 rounded-full border border-white/50 px-6 font-semibold hover:bg-white/10"
                      >
                        <WhatsAppIcon className="h-5 w-5" /> Chat WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                {s.model ? (
                  <ModelScene model={s.model} photos={photos.slice(0, 2)} priority={si === 0} />
                ) : s.giftArt && photos.length < 2 ? (
                  <ImlekGiftArt />
                ) : photos.length > 0 && (
                  <div className="relative grid grid-cols-2 gap-4 pb-8">
                    {s.overlay && (
                      <Image
                        src={s.overlay.src}
                        alt={s.overlay.alt}
                        width={s.overlay.width}
                        height={s.overlay.height}
                        sizes="(min-width: 768px) 260px, 160px"
                        className={`pointer-events-none absolute z-10 h-auto drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)] ${s.overlay.className}`}
                      />
                    )}
                    {photos.map((p, i) => (
                      <Link
                        key={p.id}
                        href={p.href ?? `/produk/${p.slug}`}
                        className={`group relative aspect-square overflow-hidden rounded-3xl bg-white/10 shadow-xl shadow-black/20 ${
                          i % 2 ? "translate-y-8" : ""
                        }`}
                      >
                        <Image
                          src={p.photo}
                          alt={p.name}
                          fill
                          sizes="(min-width: 768px) 25vw, 50vw"
                          priority={si === 0 && i < 2}
                          className="object-cover transition duration-500 group-hover:scale-105"
                        />
                        {p.tag && (
                          <span className="absolute top-2 left-2 flex flex-col rounded-2xl bg-[#f3c969] px-2.5 py-1 leading-tight text-[#0b1736] shadow-lg">
                            <span className="text-sm font-extrabold">{p.tag.price}</span>
                            {p.tag.was && <span className="text-[10px] font-semibold line-through opacity-70">{p.tag.was}</span>}
                          </span>
                        )}
                        <span className="absolute inset-x-2 bottom-2 translate-y-2 truncate rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
                          {p.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              {s.fireworks && <NewYearSky active={si === index} />}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <div className="absolute inset-x-0 bottom-6 flex justify-center gap-2">
            {slides.map((s, i) => (
              <button
                key={s.key}
                type="button"
                aria-label={`Slide ${i + 1}`}
                aria-current={i === index}
                onClick={() => go(i)}
                className={`h-2 rounded-full transition-all ${i === index ? "w-7 bg-white" : "w-2 bg-white/45 hover:bg-white/75"}`}
              />
            ))}
          </div>
          <Arrow dir={-1} onClick={() => go(index - 1)} />
          <Arrow dir={1} onClick={() => go(index + 1)} />
        </>
      )}
    </section>
  );
}

/**
 * Right side of a slide with a model: the cut-out stands on the slide's bottom
 * edge (over the red circle), two product photos float beside as small cards.
 */
function ModelScene({ model, photos, priority }: { model: NonNullable<HeroSlide["model"]>; photos: HeroPhoto[]; priority: boolean }) {
  const spots = [
    // Clear spots around the cut-out: left of the head, above the raised hand.
    "left-0 top-8 w-24 -rotate-6 sm:w-32 md:top-12 md:w-36",
    "right-0 top-0 w-24 rotate-6 sm:w-28 md:w-32",
  ];
  return (
    <div className="relative mx-auto h-[440px] w-full max-w-lg self-end sm:h-[480px] md:mt-0 md:h-[600px] lg:h-[640px]">
      {photos.map((p, i) => (
        <Link
          key={p.id}
          href={p.href ?? `/produk/${p.slug}`}
          className={`group absolute z-0 aspect-square overflow-hidden rounded-3xl bg-white/10 shadow-xl ring-4 shadow-black/25 ring-white/90 ${spots[i]}`}
        >
          <Image src={p.photo} alt={p.name} fill sizes="160px" className="object-cover transition duration-500 group-hover:scale-105" />
        </Link>
      ))}
      <p className="absolute bottom-16 left-0 z-20 -rotate-6 rounded-2xl bg-[#f3c969] px-3 py-2 text-center text-xs leading-tight font-extrabold text-[#0a3b2c] shadow-lg ring-4 ring-white sm:text-sm md:bottom-24">
        Gratis kartu
        <br />
        ucapan Natal
      </p>
      <p className="absolute right-0 bottom-28 z-20 rotate-6 rounded-2xl bg-[#e23a4f] px-3 py-2 text-center text-xs leading-tight font-extrabold text-white shadow-lg ring-4 ring-white sm:text-sm md:bottom-28">
        Free delivery
        <br />
        Kota Malang
        <span className="mt-0.5 block text-[10px] font-semibold text-white/85">s.d. Rp10.000</span>
      </p>
      <Image
        src={model.src}
        alt={model.alt}
        width={model.width}
        height={model.height}
        priority={priority}
        sizes="(min-width: 768px) 460px, 320px"
        className="pointer-events-none absolute bottom-0 left-1/2 z-10 h-full w-auto max-w-none -translate-x-1/2 object-contain object-bottom drop-shadow-[0_20px_30px_rgba(0,0,0,0.35)]"
      />
    </div>
  );
}

/** [left % of the right column, string length px, ball size px, colour, kind, swing delay s] */
const BAUBLES: [number, number, number, string, "ball" | "star", number][] = [
  [6, 70, 26, "#e23a4f", "ball", 0],
  [16, 130, 34, "#f3c969", "ball", 0.6],
  [27, 46, 20, "#ffffff", "ball", 1.1],
  [72, 54, 22, "#f3c969", "star", 0.3],
  [84, 120, 30, "#e23a4f", "ball", 0.9],
  [95, 78, 24, "#ffffff", "ball", 1.4],
];

/** Christmas baubles hanging from the top edge over the right column (desktop). */
function Ornaments() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 mx-auto hidden max-w-7xl grid-cols-2 px-4 md:grid">
      <div />
      <div className="relative">
        {BAUBLES.map(([left, len, size, color, kind, delay]) => (
          <span key={left} className="hero-swing absolute top-0 flex flex-col items-center" style={{ left: `${left}%`, animationDelay: `${delay}s` }}>
            <span className="w-px bg-white/45" style={{ height: len }} />
            {kind === "star" ? (
              <svg viewBox="0 0 24 24" width={size} height={size} className="-mt-0.5 drop-shadow">
                <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7Z" fill={color} />
              </svg>
            ) : (
              <svg viewBox="0 0 32 36" width={size} height={size * 1.12} className="drop-shadow">
                <rect x="12" y="0" width="8" height="5" rx="1.5" fill="#d4a83c" />
                <circle cx="16" cy="20" r="15" fill={color} />
                <path d="M3 18q13 6 26 0" stroke={color === "#ffffff" ? "#e23a4f" : "#ffffff"} strokeOpacity=".55" strokeWidth="2.2" fill="none" />
                <ellipse cx="10.5" cy="13" rx="3.5" ry="5" fill="#fff" opacity=".35" />
              </svg>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** [left %, top %, size px, opacity]: scattered flakes that stay clear of the copy's centre line. */
const FLAKES = [
  [4, 12, 28, 0.2],
  [20, 8, 16, 0.28],
  [36, 16, 22, 0.16],
  [47, 6, 14, 0.3],
  [44, 84, 24, 0.18],
  [8, 88, 18, 0.26],
  [62, 4, 20, 0.2],
  [93, 14, 30, 0.2],
  [96, 62, 18, 0.26],
  [60, 92, 16, 0.24],
];

function Snow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden text-white">
      <span className="absolute -right-32 -bottom-40 h-[34rem] w-[34rem] rounded-full bg-[#a3162e] md:h-[46rem] md:w-[46rem]" />
      {FLAKES.map(([left, top, size, opacity]) => (
        <Snowflake key={`${left}-${top}`} className="absolute hidden md:block" style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, opacity }} />
      ))}
    </div>
  );
}

/** Current time, ticking every second while some slide has a countdown; null until hydrated. */
function useNow(active: boolean) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the clock right after hydration
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function Countdown({ at, now, label }: { at: number; now: number | null; label: string }) {
  const left = now == null ? null : timeLeft(at, now);
  const cells: [string, number | undefined][] = [
    ["Hari", left?.days],
    ["Jam", left?.hours],
    ["Menit", left?.minutes],
    ["Detik", left?.seconds],
  ];
  return (
    <div className="mt-7" role="timer" aria-live="off">
      <p className="text-xs font-bold tracking-widest text-[#f3c969] uppercase">{label}</p>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {cells.map(([unit, v]) => (
          <span key={unit} className="flex w-16 flex-col items-center rounded-2xl bg-white/10 py-2 ring-1 ring-white/25 backdrop-blur sm:w-20 sm:py-3">
            <span className="font-mono text-3xl font-extrabold tabular-nums sm:text-4xl">{v == null ? "--" : String(v).padStart(2, "0")}</span>
            <span className="text-[11px] font-semibold text-white/70 uppercase">{unit}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** [left %, top %, size px, colour, delay s]: bursts kept to the edges, clear of the copy. */
const BURSTS: [number, number, number, string, number][] = [
  [6, 10, 90, "#f3c969", 0],
  [44, 6, 60, "#ff4d5e", 1.1],
  [58, 14, 110, "#ffffff", 0.5],
  [90, 8, 80, "#b5f60a", 1.7],
  [86, 70, 100, "#f3c969", 0.8],
  [38, 86, 70, "#ff8ad8", 1.4],
];

/**
 * Tahun Baru backdrop: a big faint "2027", plus still bursts for
 * prefers-reduced-motion (NewYearSky animates over the slide otherwise).
 */
function Fireworks() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute -right-6 bottom-0 font-display text-[11rem] leading-none font-extrabold text-white/[0.06] select-none md:text-[22rem]">
        2027
      </span>
      {BURSTS.map(([left, top, size, color, delay]) => (
        <svg
          key={`${left}-${top}`}
          viewBox="-50 -50 100 100"
          width={size}
          height={size}
          className="absolute hidden opacity-40 motion-reduce:md:block"
          style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }}
        >
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return (
              <g key={i} stroke={color} strokeWidth="3" strokeLinecap="round">
                <line x1={Math.cos(a) * 16} y1={Math.sin(a) * 16} x2={Math.cos(a) * 40} y2={Math.sin(a) * 40} />
                <circle cx={Math.cos(a) * 46} cy={Math.sin(a) * 46} r="2.5" fill={color} stroke="none" />
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}

/** [left % of the right column, string px, lantern width px, swing delay s] */
const LANTERNS: [number, number, number, number][] = [
  [4, 40, 44, 0],
  [22, 96, 30, 0.7],
  [80, 64, 38, 0.35],
  [96, 118, 28, 1.1],
];

/**
 * Imlek backdrop: red lanterns hanging over the photo column (desktop), soft
 * gold clouds in the corners and a big faint 福 (fu, good fortune).
 */
function ImlekDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute -top-40 -right-40 h-[34rem] w-[34rem] rounded-full bg-[#e9c46a]/10 blur-3xl" />
      <span className="absolute -right-4 -bottom-10 font-serif text-[12rem] leading-none font-bold text-[#e9c46a]/[0.08] select-none md:text-[24rem]">福</span>
      <Cloud className="absolute top-10 left-[3%] hidden w-40 text-[#e9c46a]/25 md:block" />
      <Cloud className="absolute bottom-16 left-[38%] hidden w-28 text-[#e9c46a]/20 md:block" />
      <div className="absolute inset-x-0 top-0 mx-auto hidden max-w-7xl grid-cols-2 px-4 md:grid">
        <div />
        <div className="relative">
          {LANTERNS.map(([left, len, w, delay]) => (
            <span key={left} className="hero-swing absolute top-0 flex flex-col items-center" style={{ left: `${left}%`, animationDelay: `${delay}s` }}>
              <span className="w-px bg-[#e9c46a]/60" style={{ height: len }} />
              <Lantern width={w} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Drawn gift box for the Imlek cover while no Imlek product has photos yet:
 * lacquer-red box, gold ribbon and bow, apples and a mandarin on top, and a
 * gold tag with 福 (fu, good fortune).
 */
function ImlekGiftArt() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md pb-8">
      <span className="absolute inset-x-10 bottom-6 h-10 rounded-full bg-black/30 blur-2xl" />
      <svg viewBox="0 0 400 360" className="relative w-full drop-shadow-[0_18px_30px_rgba(0,0,0,0.35)]">
        <circle cx="128" cy="118" r="44" fill="#d7261e" />
        <ellipse cx="114" cy="104" rx="12" ry="18" fill="#fff" opacity=".2" />
        <path d="M128 76q4-16 14-22" stroke="#5c3a1a" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d="M142 58q20-6 30 6-18 10-30-6Z" fill="#4f8a3a" />
        <circle cx="272" cy="118" r="44" fill="#c81f2a" />
        <ellipse cx="258" cy="104" rx="12" ry="18" fill="#fff" opacity=".2" />
        <path d="M272 76q-2-16-10-24" stroke="#5c3a1a" strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="200" cy="104" r="50" fill="#f29a1f" />
        <ellipse cx="184" cy="88" rx="13" ry="20" fill="#fff" opacity=".22" />
        <circle cx="200" cy="56" r="5" fill="#8a5a1a" />
        <path d="M204 54q18-14 34-6-14 16-34 6Z" fill="#4f8a3a" />
        <rect x="52" y="150" width="296" height="40" rx="10" fill="#a8141f" />
        <rect x="70" y="186" width="260" height="154" rx="14" fill="#8e1620" />
        <path d="M70 212h260" stroke="#5c0a14" strokeWidth="2" opacity=".5" />
        <rect x="186" y="150" width="28" height="190" fill="#e9c46a" />
        <rect x="52" y="160" width="296" height="12" fill="#e9c46a" opacity=".9" />
        <path d="M200 156q-46-40-66-14 0 24 66 14Z" fill="#e9c46a" />
        <path d="M200 156q46-40 66-14 0 24-66 14Z" fill="#e9c46a" />
        <path d="M200 156q-26-22-40-10M200 156q26-22 40-10" stroke="#c9a24a" strokeWidth="3" fill="none" />
        <circle cx="200" cy="156" r="12" fill="#f2d88f" />
        <path d="M200 166l-20 44M200 166l20 44" stroke="#e9c46a" strokeWidth="10" strokeLinecap="round" />
        <g transform="rotate(-8 292 266)">
          <path d="M240 236l26-10 56 0 0 80-82 0Z" fill="#e9c46a" />
          <circle cx="252" cy="246" r="4" fill="#8e1620" />
          <rect x="268" y="236" width="46" height="60" rx="4" fill="none" stroke="#8e1620" strokeWidth="2" />
          <text x="291" y="279" textAnchor="middle" fontSize="38" fontWeight="700" fill="#8e1620" fontFamily="serif">福</text>
        </g>
        <path d="M96 232q14 10 0 20M96 272q14 10 0 20" stroke="#e9c46a" strokeWidth="3" fill="none" opacity=".6" />
      </svg>
    </div>
  );
}

function Lantern({ width }: { width: number }) {
  return (
    <svg viewBox="0 0 40 64" width={width} height={width * 1.6} className="-mt-0.5 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]">
      <rect x="13" y="0" width="14" height="6" rx="1.5" fill="#e9c46a" />
      <ellipse cx="20" cy="26" rx="19" ry="20" fill="#d7261e" />
      <path d="M20 6v40M9 9q-6 17 0 34M31 9q6 17 0 34" stroke="#8e1620" strokeWidth="1.4" fill="none" opacity=".55" />
      <ellipse cx="13" cy="19" rx="4" ry="7" fill="#fff" opacity=".18" />
      <rect x="13" y="44" width="14" height="6" rx="1.5" fill="#e9c46a" />
      <path d="M17 50v12M20 50v14M23 50v12" stroke="#e9c46a" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Stylised auspicious cloud, drawn in currentColor. */
function Cloud({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 48" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M6 40h96a12 12 0 0 0 0-24 16 16 0 0 0-30-6 14 14 0 0 0-24 4 11 11 0 0 0-18 8A10 10 0 0 0 6 40Z" />
      <path d="M40 30a8 8 0 0 1 14 0M66 26a9 9 0 0 1 16 2" />
    </svg>
  );
}

function Arrow({ dir, onClick }: { dir: 1 | -1; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir < 0 ? "Sebelumnya" : "Berikutnya"}
      className={`absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl backdrop-blur transition hover:bg-white/30 xl:flex ${
        dir < 0 ? "left-4" : "right-4"
      }`}
    >
      {dir < 0 ? "‹" : "›"}
    </button>
  );
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
