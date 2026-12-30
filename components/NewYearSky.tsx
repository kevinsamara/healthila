"use client";

import { useEffect, useRef } from "react";
import { fruitArt } from "@/lib/fruit-art";

/** Fruits thrown across the sky; 3D art shared with the parcel builder (lib/fruit-art). */
const FRUITS = ["jeruk", "anggur", "strawberry", "apel", "kiwi", "blueberry", "nanas", "cherry", "mangga", "semangka"]
  .map(fruitArt)
  .filter((u): u is string => !!u);

const COLORS = ["#f3c969", "#ffd166", "#ff4d5e", "#ff8ad8", "#ffffff", "#b5f60a", "#7dd3fc"];

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number };
type Rocket = { x: number; y: number; vy: number; burstAt: number; color: string; trail: [number, number][] };
type Flash = { x: number; y: number; life: number; color: string };
type Fruit = { img: HTMLImageElement; x: number; y: number; vx: number; vy: number; rot: number; vr: number; size: number };

/**
 * Tahun Baru hero sky on a canvas: rockets launch from the bottom and burst
 * into falling sparks, and fruits are tossed across the slide in arcs. Runs
 * only while its slide is showing, the hero is on screen and the tab is
 * visible; draws nothing for prefers-reduced-motion (the static decoration
 * in HeroCarousel shows instead).
 */
export function NewYearSky({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !active || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const images = FRUITS.map((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      return img;
    });

    let w = 0;
    let h = 0;
    let small = false;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      small = w < 768;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let onScreen = true;
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
    io.observe(canvas);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const fruits: Fruit[] = [];
    const flashes: Flash[] = [];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

    const launch = () => {
      // Over the photos, or high above the copy, so headings and buttons stay readable.
      const high = small || Math.random() < 0.25;
      const x = small ? rand(0.08, 0.92) * w : high ? rand(0.04, 0.42) * w : rand(0.5, 0.97) * w;
      const burstAt = (high ? rand(0.06, 0.2) : rand(0.12, 0.45)) * h;
      rockets.push({ x, y: h + 10, vy: -rand(h * 1.05, h * 1.3), burstAt, color: pick(COLORS), trail: [] });
    };
    const burst = (r: Rocket) => {
      const n = small ? 44 : 80;
      const speed = rand(h * 0.26, h * 0.42);
      flashes.push({ x: r.x, y: r.y, life: 0.35, color: r.color });
      const two = Math.random() < 0.4 ? pick(COLORS) : r.color;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
        const s = speed * rand(0.55, 1);
        const max = rand(1.1, 1.8);
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, color: i % 2 ? two : r.color, size: rand(2, 3.4) });
      }
    };
    const toss = () => {
      const ready = images.filter((i) => i.complete && i.naturalWidth > 0);
      if (!ready.length) return;
      const fromLeft = Math.random() < 0.5;
      const size = small ? rand(38, 56) : rand(56, 88);
      fruits.push({
        img: pick(ready),
        x: fromLeft ? rand(-0.05, 0.25) * w : rand(0.75, 1.05) * w,
        y: h + size,
        vx: (fromLeft ? 1 : -1) * rand(w * 0.12, w * 0.32),
        vy: -rand(h * 0.95, h * 1.3),
        rot: rand(0, Math.PI * 2),
        vr: rand(-2.5, 2.5),
        size,
      });
    };

    let raf = 0;
    let last = performance.now();
    let nextRocket = 300;
    let nextFruit = 600;
    const gravity = () => h * 0.9;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!onScreen || document.hidden) return;

      nextRocket -= dt * 1000;
      if (nextRocket <= 0) {
        launch();
        if (Math.random() < 0.3) launch();
        nextRocket = rand(small ? 1100 : 700, small ? 1900 : 1400);
      }
      nextFruit -= dt * 1000;
      if (nextFruit <= 0) {
        toss();
        if (!small && Math.random() < 0.35) toss();
        nextFruit = rand(small ? 1000 : 700, small ? 1800 : 1300);
      }

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += gravity() * 0.35 * dt;
        r.y += r.vy * dt;
        r.trail.push([r.x + rand(-0.6, 0.6), r.y]);
        if (r.trail.length > 10) r.trail.shift();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        r.trail.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        if (r.y <= r.burstAt || r.vy >= 0) {
          burst(r);
          rockets.splice(i, 1);
        }
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.life -= dt;
        if (f.life <= 0) {
          flashes.splice(i, 1);
          continue;
        }
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, h * 0.12);
        g.addColorStop(0, f.color);
        g.addColorStop(1, "transparent");
        ctx.globalAlpha = (f.life / 0.35) * 0.5;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, h * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 1 - 1.6 * dt;
        s.vy = s.vy * (1 - 1.6 * dt) + gravity() * 0.25 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const t = s.life / s.max;
        ctx.globalAlpha = t * (t < 0.3 && Math.random() < 0.3 ? 0.3 : 1);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.6 + t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = "source-over";
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        f.vy += gravity() * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vr * dt;
        if (f.y > h + f.size * 2 && f.vy > 0) {
          fruits.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 0.95;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(f.img, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      ctx.clearRect(0, 0, w, h);
    };
  }, [active]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full motion-reduce:hidden" />;
}
