import fs from "node:fs";
import path from "node:path";

const artworkDir = path.join(process.cwd(), "public", "artwork");
const audioDir = path.join(process.cwd(), "public", "audio");

fs.mkdirSync(artworkDir, { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });

const covers = [
  { id: "01", title: "STATIC HORIZON", artist: "MAREN COLE", code: "AMP-01", bg: "#181C17", fg: "#F4F5F0", accent: "#C7F36B", motif: "rings" },
  { id: "02", title: "CONCRETE BLOOM", artist: "SORA & THE DRIFT", code: "AMP-02", bg: "#E7E3DA", fg: "#141713", accent: "#244D37", motif: "grid" },
  { id: "03", title: "NIGHT TRANSIT", artist: "KAIRO VALE", code: "AMP-03", bg: "#1E2A22", fg: "#F8F9F6", accent: "#D9B36C", motif: "bars" },
  { id: "04", title: "GLASS KILN", artist: "ELENA VOSS", code: "AMP-04", bg: "#D6CFC2", fg: "#1C1B18", accent: "#8C3B2B", motif: "arch" },
  { id: "05", title: "SUBURBAN ECHO", artist: "LOWLINE", code: "AMP-05", bg: "#121412", fg: "#EAECE6", accent: "#8FA88B", motif: "wave" },
  { id: "06", title: "AMBER FREQUENCY", artist: "NAO TANAKA", code: "AMP-06", bg: "#EFECE4", fg: "#1A1D18", accent: "#B7791F", motif: "disc" },
  { id: "07", title: "NORTHBOUND", artist: "CEDAR AVENUE", code: "AMP-07", bg: "#24352B", fg: "#F3F5EE", accent: "#C7F36B", motif: "split" },
  { id: "08", title: "SIGNAL PAPER", artist: "Hollis & Rue", code: "AMP-08", bg: "#F4F2EC", fg: "#141713", accent: "#3B4A3E", motif: "dots" },
  { id: "09", title: "DRY SEASON", artist: "TARIQ MANSOUR", code: "AMP-09", bg: "#2B2520", fg: "#F5EFE6", accent: "#D48C46", motif: "stripes" },
  { id: "10", title: "TAPE STUDY IV", artist: "JUNO PARK", code: "AMP-10", bg: "#DDE2D9", fg: "#141713", accent: "#244D37", motif: "cross" },
  { id: "11", title: "QUIET ENGINE", artist: "VESPERA", code: "AMP-11", bg: "#171A19", fg: "#F8F9F6", accent: "#C7F36B", motif: "frame" },
  { id: "12", title: "WINTER HARBOR", artist: "OSLO FIELD", code: "AMP-12", bg: "#E3E7E1", fg: "#171D19", accent: "#4A6151", motif: "horizon" },
  { id: "13", title: "SESSION CLIPS VOL. 1", artist: "MONOGRAM AUDIO", code: "CLIP-01", bg: "#101410", fg: "#F8F9F6", accent: "#C7F36B", motif: "reel" },
  { id: "14", title: "STUDIO BREAKDOWN", artist: "KINETIC LABS", code: "CLIP-02", bg: "#EAE8E1", fg: "#141713", accent: "#244D37", motif: "grid" },
  { id: "15", title: "BACKSTAGE ARCHIVE", artist: "NORTHERN PRESS", code: "CLIP-03", bg: "#222621", fg: "#F4F5F0", accent: "#D9B36C", motif: "bars" },
  { id: "16", title: "SOUNDCHECK CUTS", artist: "HARBOR RECORDS", code: "CLIP-04", bg: "#DCDFD7", fg: "#141713", accent: "#20864D", motif: "rings" },
];

function buildMotif(motif, fg, accent) {
  switch (motif) {
    case "rings":
      return `
        <circle cx="240" cy="240" r="140" fill="none" stroke="${fg}" stroke-opacity="0.18" stroke-width="1.5"/>
        <circle cx="240" cy="240" r="102" fill="none" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="240" cy="240" r="64" fill="none" stroke="${fg}" stroke-opacity="0.35" stroke-width="1"/>
        <circle cx="240" cy="240" r="14" fill="${accent}"/>
      `;
    case "grid":
      return `
        <rect x="64" y="64" width="352" height="248" fill="none" stroke="${fg}" stroke-opacity="0.22" stroke-width="1.5"/>
        <line x1="181" y1="64" x2="181" y2="312" stroke="${fg}" stroke-opacity="0.18" stroke-width="1"/>
        <line x1="298" y1="64" x2="298" y2="312" stroke="${fg}" stroke-opacity="0.18" stroke-width="1"/>
        <line x1="64" y1="146" x2="416" y2="146" stroke="${fg}" stroke-opacity="0.18" stroke-width="1"/>
        <line x1="64" y1="229" x2="416" y2="229" stroke="${fg}" stroke-opacity="0.18" stroke-width="1"/>
        <rect x="181" y="146" width="117" height="83" fill="${accent}"/>
      `;
    case "bars":
      return Array.from({ length: 12 }, (_, i) => {
        const h = 48 + ((i * 37) % 150);
        const x = 64 + i * 30;
        const fill = i === 7 || i === 8 ? accent : fg;
        const op = i === 7 || i === 8 ? "1" : "0.22";
        return `<rect x="${x}" y="${280 - h}" width="18" height="${h}" fill="${fill}" fill-opacity="${op}" rx="2"/>`;
      }).join("");
    case "arch":
      return `
        <path d="M120 310 V190 A120 120 0 0 1 360 190 V310 Z" fill="none" stroke="${fg}" stroke-opacity="0.28" stroke-width="2"/>
        <path d="M165 310 V200 A75 75 0 0 1 315 200 V310 Z" fill="${accent}"/>
      `;
    case "wave":
      return `
        <path d="M40 210 Q110 130 180 210 T320 210 T440 210" fill="none" stroke="${accent}" stroke-width="4"/>
        <path d="M40 240 Q110 160 180 240 T320 240 T440 240" fill="none" stroke="${fg}" stroke-opacity="0.3" stroke-width="1.5"/>
        <path d="M40 270 Q110 190 180 270 T320 270 T440 270" fill="none" stroke="${fg}" stroke-opacity="0.16" stroke-width="1.5"/>
      `;
    case "disc":
      return `
        <circle cx="240" cy="200" r="110" fill="${fg}" fill-opacity="0.08"/>
        <circle cx="240" cy="200" r="78" fill="${accent}"/>
        <rect x="236" y="75" width="8" height="125" fill="${fg}"/>
      `;
    case "split":
      return `
        <rect x="64" y="72" width="170" height="230" fill="${accent}"/>
        <rect x="246" y="72" width="170" height="230" fill="none" stroke="${fg}" stroke-opacity="0.35" stroke-width="2"/>
        <line x1="246" y1="187" x2="416" y2="187" stroke="${fg}" stroke-opacity="0.35" stroke-width="2"/>
      `;
    case "dots":
      return Array.from({ length: 24 }, (_, i) => {
        const cx = 88 + (i % 6) * 60;
        const cy = 92 + Math.floor(i / 6) * 56;
        const isAcc = i === 9 || i === 10 || i === 15;
        return `<circle cx="${cx}" cy="${cy}" r="${isAcc ? 12 : 6}" fill="${isAcc ? accent : fg}" fill-opacity="${isAcc ? 1 : 0.24}"/>`;
      }).join("");
    case "stripes":
      return Array.from({ length: 8 }, (_, i) => {
        const y = 76 + i * 28;
        return `<rect x="64" y="${y}" width="${i % 3 === 0 ? 352 : 240}" height="12" fill="${i === 3 ? accent : fg}" fill-opacity="${i === 3 ? 1 : 0.22}"/>`;
      }).join("");
    case "cross":
      return `
        <line x1="120" y1="80" x2="360" y2="300" stroke="${fg}" stroke-opacity="0.24" stroke-width="2"/>
        <line x1="360" y1="80" x2="120" y2="300" stroke="${accent}" stroke-width="4"/>
        <rect x="190" y="140" width="100" height="100" fill="none" stroke="${fg}" stroke-width="2"/>
      `;
    case "frame":
      return `
        <rect x="76" y="76" width="328" height="220" fill="none" stroke="${fg}" stroke-opacity="0.3" stroke-width="1.5"/>
        <rect x="116" y="108" width="248" height="156" fill="none" stroke="${accent}" stroke-width="3"/>
        <line x1="76" y1="186" x2="404" y2="186" stroke="${fg}" stroke-opacity="0.2" stroke-width="1"/>
      `;
    case "reel":
      return `
        <rect x="70" y="96" width="340" height="180" rx="6" fill="none" stroke="${fg}" stroke-opacity="0.3" stroke-width="2"/>
        <circle cx="165" cy="186" r="46" fill="none" stroke="${accent}" stroke-width="3"/>
        <circle cx="315" cy="186" r="46" fill="none" stroke="${fg}" stroke-opacity="0.4" stroke-width="2"/>
        <line x1="165" y1="140" x2="315" y2="140" stroke="${accent}" stroke-width="2"/>
      `;
    default:
      return `
        <line x1="56" y1="220" x2="424" y2="220" stroke="${accent}" stroke-width="4"/>
        <rect x="56" y="110" width="140" height="110" fill="${fg}" fill-opacity="0.14"/>
        <circle cx="340" cy="165" r="45" fill="${accent}"/>
      `;
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

for (const c of covers) {
  const safeTitle = escapeXml(c.title);
  const safeArtist = escapeXml(c.artist);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
  <rect width="480" height="480" fill="${c.bg}"/>
  <rect x="20" y="20" width="440" height="440" fill="none" stroke="${c.fg}" stroke-opacity="0.14" stroke-width="1"/>
  ${buildMotif(c.motif, c.fg, c.accent)}
  <line x1="36" y1="356" x2="444" y2="356" stroke="${c.fg}" stroke-opacity="0.2" stroke-width="1"/>
  <text x="36" y="392" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="700" letter-spacing="1.2" fill="${c.fg}">${safeTitle}</text>
  <text x="36" y="422" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" letter-spacing="2" fill="${c.fg}" fill-opacity="0.68">${safeArtist}</text>
  <rect x="360" y="405" width="84" height="22" rx="3" fill="${c.accent}"/>
  <text x="402" y="420" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#141713">DEMO ${c.code}</text>
</svg>`;
  fs.writeFileSync(path.join(artworkDir, `cover-${c.id}.svg`), svg, "utf8");
}

// Generate 16 clean 12-second musical instrumental WAV loops (22050Hz, 16-bit mono)
const scales = [
  [220.0, 261.63, 329.63, 392.0],   // Am7
  [196.0, 246.94, 293.66, 369.99],  // Gmaj7
  [174.61, 220.0, 261.63, 329.63],  // Fmaj7
  [164.81, 196.0, 246.94, 293.66],  // Em7
];

function writeWav(filePath, seedIndex) {
  const sampleRate = 22050;
  const durationSec = 12;
  const numSamples = sampleRate * durationSec;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  // RIFF header
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  const transpose = 1 + (seedIndex % 5) * 0.06;
  const bpm = 92 + (seedIndex % 4) * 10;
  const stepSec = 60 / bpm / 2;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / (stepSec * 8)) % scales.length;
    const step = Math.floor(t / stepSec) % 4;
    const chord = scales[(bar + seedIndex) % scales.length];
    const localT = t % stepSec;
    const env = Math.exp(-localT * 4.5) * Math.min(1, localT / 0.015);

    const root = chord[0] * 0.5 * transpose;
    const arp = chord[step] * transpose;
    const pad = chord[2] * transpose;

    const fadeIn = Math.min(1, t / 0.25);
    const fadeOut = Math.min(1, (durationSec - t) / 0.4);

    const sampleVal =
      (Math.sin(2 * Math.PI * root * t) * 0.22 +
        Math.sin(2 * Math.PI * arp * t) * 0.28 * env +
        Math.sin(2 * Math.PI * pad * t) * 0.14) *
      fadeIn *
      fadeOut;

    const clamped = Math.max(-1, Math.min(1, sampleVal));
    buffer.writeInt16LE(Math.round(clamped * 28000), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

for (let i = 1; i <= 16; i++) {
  const num = String(i).padStart(2, "0");
  writeWav(path.join(audioDir, `track-${num}.wav`), i);
}

console.log("Generated 16 editorial demo SVG covers and 16 WAV audio previews.");
