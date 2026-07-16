// Script to generate tab icon PNGs from inline SVGs
// Uses expo-svg approach — we'll create simple PNG files with canvas

const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, '..', 'assets', 'images', 'tabIcons');

// Simple 1-bit PNGs — minimal valid PNG with basic shapes
// For NativeTabs with renderingMode="template", only the alpha channel matters

function createMinimalPNG(width, height, pixelData) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 4; // color type: grayscale + alpha
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const ihdr = createChunk('IHDR', ihdrData);

  // IDAT chunk — raw image data
  const rawData = Buffer.alloc((width * 2 + 1) * height);
  for (let y = 0; y < height; y++) {
    rawData[y * (width * 2 + 1)] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const idx = y * (width * 2 + 1) + 1 + x * 2;
      const pixel = pixelData(x, y, width, height);
      rawData[idx] = pixel ? 0 : 0; // gray value (doesn't matter for template)
      rawData[idx + 1] = pixel ? 255 : 0; // alpha
    }
  }

  const zlib = require('zlib');
  const compressed = zlib.deflateSync(rawData);
  const idat = createChunk('IDAT', compressed);

  // IEND chunk
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuffer, data]);

  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcData), 0);

  return Buffer.concat([length, typeBuffer, data, crc]);
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// Timeline icon (clock shape)
function timelinePixel(x, y, w, h) {
  const cx = w / 2, cy = h / 2, r = w * 0.4;
  const dx = x - cx, dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);

  // Circle outline
  if (Math.abs(dist - r) < 1.5) return true;

  // Hour hand (pointing up-right)
  if (x >= cx - 0.8 && x <= cx + 0.8 && y >= cy - r * 0.6 && y <= cy) return true;

  // Minute hand (pointing right)
  if (y >= cy - 0.8 && y <= cy + 0.8 && x >= cx && x <= cx + r * 0.5) return true;

  return false;
}

// Map icon (location pin)
function mapPixel(x, y, w, h) {
  const cx = w / 2;
  const r = w * 0.35;
  const pinTop = h * 0.1;
  const pinBottom = h * 0.85;

  // Pin circle at top
  const circleY = pinTop + r;
  const dx = x - cx, dy = y - circleY;
  const dist = Math.sqrt(dx * dx + dy * dy);

  // Outer circle
  if (Math.abs(dist - r) < 1.5) return true;

  // Inner dot
  const innerR = r * 0.35;
  if (dist < innerR) return true;

  // Pin point triangle
  if (y > circleY + r * 0.5 && y < pinBottom) {
    const progress = (y - (circleY + r * 0.5)) / (pinBottom - (circleY + r * 0.5));
    const halfWidth = r * (1 - progress * 0.85);
    if (Math.abs(x - cx) < halfWidth && Math.abs(x - cx) > halfWidth - 1.5) return true;
    // Bottom point
    if (progress > 0.9 && Math.abs(x - cx) < halfWidth) return true;
  }

  return false;
}

// Settings icon (gear shape)
function settingsPixel(x, y, w, h) {
  const cx = w / 2, cy = h / 2;
  const outerR = w * 0.42;
  const innerR = w * 0.28;
  const dotR = w * 0.15;
  const dx = x - cx, dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);

  // Inner circle
  if (Math.abs(dist - dotR) < 1.2) return true;

  // Gear teeth
  const angle = Math.atan2(dy, dx);
  const teeth = 8;
  const toothAngle = (Math.PI * 2) / teeth;
  const toothPhase = ((angle % toothAngle) + toothAngle) % toothAngle;
  const isOnTooth = toothPhase < toothAngle * 0.4;

  const effectiveR = isOnTooth ? outerR : innerR;

  if (dist > innerR - 1 && dist < effectiveR + 1) {
    if (Math.abs(dist - effectiveR) < 1.5 || Math.abs(dist - innerR) < 1.5) return true;
    if (isOnTooth && dist > innerR && dist < outerR) {
      // Tooth edges
      const toothEdge1 = toothAngle * 0.0;
      const toothEdge2 = toothAngle * 0.4;
      if (Math.abs(toothPhase - toothEdge1) < 0.15 || Math.abs(toothPhase - toothEdge2) < 0.15) return true;
    }
  }

  return false;
}

// Generate icons at 1x, 2x, 3x
const sizes = { '': 24, '@2x': 48, '@3x': 72 };
const icons = {
  timeline: timelinePixel,
  map: mapPixel,
  settings: settingsPixel,
};

for (const [name, pixelFn] of Object.entries(icons)) {
  for (const [suffix, size] of Object.entries(sizes)) {
    const png = createMinimalPNG(size, size, pixelFn);
    const filename = `${name}${suffix}.png`;
    fs.writeFileSync(path.join(iconsDir, filename), png);
    console.log(`Created ${filename} (${size}x${size})`);
  }
}

console.log('Done! All icons generated.');
