/**
 * Penanda motor kurir Healthila untuk peta Leaflet (Peta Kurir dan /lacak).
 * Motor gaya 3D dengan logo bulat Healthila di badan, menghadap ke arah jalan
 * (kiri/kanan), roda berputar dan asap knalpot saat bergerak, sedikit
 * memantul. Posisinya digeser halus di antara dua update.
 */

const CSS = `
.hl-moto{position:relative;width:76px;height:70px;pointer-events:auto}
.hl-moto .hl-moto-body{position:absolute;left:4px;top:4px;width:68px;height:54px;animation:hlBob 1.1s ease-in-out infinite;transform-origin:50% 100%}
.hl-moto.idle .hl-moto-body{animation:hlBob 2.6s ease-in-out infinite}
.hl-moto.left .hl-moto-flip{transform:scaleX(-1);transform-origin:50% 50%}
.hl-moto .hl-wheel{transform-box:fill-box;transform-origin:center;animation:hlSpin .5s linear infinite}
.hl-moto.idle .hl-wheel{animation:none}
.hl-moto .hl-shadow{position:absolute;left:14px;top:54px;width:48px;height:9px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.35),rgba(0,0,0,0) 70%);animation:hlShadow 1.1s ease-in-out infinite}
.hl-moto.idle .hl-shadow{animation:none}
.hl-moto .hl-puff{position:absolute;top:40px;width:9px;height:9px;border-radius:50%;background:rgba(160,160,160,.55);opacity:0;animation:hlPuff 1.2s ease-out infinite}
.hl-moto:not(.left) .hl-puff{left:0}
.hl-moto.left .hl-puff{right:0;animation-name:hlPuffL}
.hl-moto .hl-puff.p2{animation-delay:.6s}
.hl-moto.idle .hl-puff{display:none}
.hl-moto.stale{filter:grayscale(1) opacity(.75)}
.hl-moto .hl-tag{position:absolute;left:50%;top:-14px;transform:translateX(-50%);white-space:nowrap;background:#14532d;color:#fff;font:600 11px/1 system-ui,sans-serif;padding:4px 7px;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.3)}
@keyframes hlBob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-3px) rotate(-1.5deg)}}
@keyframes hlSpin{to{transform:rotate(360deg)}}
@keyframes hlShadow{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.88)}}
@keyframes hlPuff{0%{opacity:.7;transform:translate(0,0) scale(.6)}100%{opacity:0;transform:translate(-16px,-8px) scale(1.6)}}
@keyframes hlPuffL{0%{opacity:.7;transform:translate(0,0) scale(.6)}100%{opacity:0;transform:translate(16px,-8px) scale(1.6)}}
`;

export function ensureMotoStyles(): void {
  if (typeof document === "undefined" || document.getElementById("hl-moto-css")) return;
  const s = document.createElement("style");
  s.id = "hl-moto-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}

const SVG = `
<svg class="hl-moto-flip" viewBox="0 0 68 54" width="68" height="54" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hlBodyG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9ff4d"/><stop offset=".55" stop-color="#b5e61d"/><stop offset="1" stop-color="#7fa60f"/>
    </linearGradient>
    <linearGradient id="hlSeatG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5b1a4d"/><stop offset="1" stop-color="#2e0b27"/>
    </linearGradient>
    <radialGradient id="hlTireG" cx=".4" cy=".35" r=".7">
      <stop offset="0" stop-color="#555"/><stop offset="1" stop-color="#111"/>
    </radialGradient>
    <linearGradient id="hlBoxG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8b2a78"/><stop offset="1" stop-color="#4f1244"/>
    </linearGradient>
    <clipPath id="hlLogoClip"><circle cx="31" cy="30" r="8.2"/></clipPath>
  </defs>
  <!-- kotak pengantaran -->
  <rect x="4" y="9" width="17" height="15" rx="3" fill="url(#hlBoxG)" stroke="#2e0b27" stroke-width="1"/>
  <rect x="6" y="11" width="13" height="3" rx="1.5" fill="#ffffff" opacity=".25"/>
  <!-- roda belakang -->
  <g class="hl-wheel"><circle cx="14" cy="43" r="9" fill="url(#hlTireG)"/><circle cx="14" cy="43" r="4" fill="#cfd4d8"/>
    <path d="M14 36v14M7 43h14" stroke="#8a9096" stroke-width="1.4"/></g>
  <!-- roda depan -->
  <g class="hl-wheel"><circle cx="54" cy="43" r="9" fill="url(#hlTireG)"/><circle cx="54" cy="43" r="4" fill="#cfd4d8"/>
    <path d="M54 36v14M47 43h14" stroke="#8a9096" stroke-width="1.4"/></g>
  <!-- badan skuter -->
  <path d="M8 34c0-6 5-9 11-9h14l6 8h8l6-14h4l-5 16c-1 4-4 6-8 6H20c-6 0-12-1-12-7z" fill="url(#hlBodyG)" stroke="#5c7a0a" stroke-width="1"/>
  <path d="M12 30c4-2 10-3 18-3" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".55" fill="none"/>
  <!-- jok -->
  <path d="M16 25c0-3 3-4 6-4h10c2 0 3 2 2 4z" fill="url(#hlSeatG)"/>
  <!-- garpu depan, setang & lampu -->
  <path d="M57 14l-3 29" stroke="#3a3f44" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M53 13h8" stroke="#3a3f44" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="59.5" cy="20" rx="2.8" ry="2.3" fill="#fff7c2" stroke="#c9a400" stroke-width=".8"/>
  <!-- kurir -->
  <path d="M24 23c1-7 5-12 11-12 3 0 5 2 5 4l-4 9z" fill="#14532d"/>
  <path d="M35 15c5 0 11-1 18-2" stroke="#14532d" stroke-width="3.2" stroke-linecap="round" fill="none"/>
  <circle cx="53.5" cy="13" r="1.8" fill="#f2c79b"/>
  <path d="M30 23l5 9" stroke="#1f2937" stroke-width="3.4" stroke-linecap="round"/>
  <circle cx="36" cy="6.5" r="6" fill="#7a1f6a" stroke="#4f1244" stroke-width="1"/>
  <path d="M37 3.5c3 0 5 1.5 5.5 4l-5 .5z" fill="#cfe9ff" stroke="#4f1244" stroke-width=".7"/>
  <path d="M32 4.5c1.5-1.5 3-2 4.5-2" stroke="#ffffff" stroke-width="1" opacity=".5" fill="none"/>
  <!-- logo bulat Healthila di badan -->
  <circle cx="31" cy="30" r="9.4" fill="#ffffff"/>
  <image href="/kurir/logo-bulat.png" x="21" y="20" width="20" height="20" clip-path="url(#hlLogoClip)" preserveAspectRatio="xMidYMid slice"/>
  <circle cx="31" cy="30" r="9.4" fill="none" stroke="#5c7a0a" stroke-width=".8"/>
</svg>`;

/** HTML penanda motor. facingLeft: jalan ke barat. moving: animasi roda & asap. */
export function motoHtml(o: { facingLeft?: boolean; moving?: boolean; stale?: boolean; label?: string | null }): string {
  const cls = ["hl-moto", o.facingLeft ? "left" : "", o.moving === false ? "idle" : "", o.stale ? "stale" : ""].filter(Boolean).join(" ");
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  return `<div class="${cls}"><div class="hl-shadow"></div><span class="hl-puff"></span><span class="hl-puff p2"></span><div class="hl-moto-body">${SVG}</div>${o.label ? `<span class="hl-tag">${esc(o.label)}</span>` : ""}</div>`;
}

export const MOTO_ICON_SIZE: [number, number] = [76, 70];
export const MOTO_ICON_ANCHOR: [number, number] = [38, 62];

/** Menghadap kiri kalau arah jalan ke barat (heading 180–360 derajat). */
export function facesLeft(heading: number | null | undefined, prevFacingLeft = false): boolean {
  if (heading == null || !Number.isFinite(heading)) return prevFacingLeft;
  const h = ((heading % 360) + 360) % 360;
  if (h > 10 && h < 170) return false;
  if (h > 190 && h < 350) return true;
  return prevFacingLeft; // utara/selatan: pertahankan arah sebelumnya
}

/** Geser penanda Leaflet dengan halus ke posisi baru. */
export function glideMarker(marker: { getLatLng(): { lat: number; lng: number }; setLatLng(p: [number, number]): void }, to: [number, number], ms = 1800): void {
  const from = marker.getLatLng();
  if (typeof requestAnimationFrame === "undefined" || (Math.abs(from.lat - to[0]) < 1e-7 && Math.abs(from.lng - to[1]) < 1e-7)) {
    marker.setLatLng(to);
    return;
  }
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    marker.setLatLng([from.lat + (to[0] - from.lat) * e, from.lng + (to[1] - from.lng) * e]);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
