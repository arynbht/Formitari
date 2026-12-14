// Writes the PWA icons (flat blue square, white dumbbell) as PNGs with no dependency. Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => {
  const t = Buffer.from(type), len = Buffer.alloc(4), sum = Buffer.alloc(4)
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, sum])
}
function png(size, rounded) {
  const bg = [0x2b, 0x45, 0xd4], fg = [255, 255, 255], u = size / 100
  // Shapes in a 100 unit box, kept inside the central 60% so a maskable crop never cuts them.
  const rects = [[30, 40, 8, 20], [62, 40, 8, 20], [38, 47, 24, 6], [24, 44, 6, 12], [70, 44, 6, 12]]
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const px = x / u, py = y / u
      let a = 255, col = bg
      if (rounded) { const r = 18, cx = Math.min(Math.max(px, r), 100 - r), cy = Math.min(Math.max(py, r), 100 - r); if ((px - cx) ** 2 + (py - cy) ** 2 > r * r) a = 0 }
      if (rects.some(([rx, ry, rw, rh]) => px >= rx && px < rx + rw && py >= ry && py < ry + rh)) col = fg
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = col[0]; raw[o + 1] = col[1]; raw[o + 2] = col[2]; raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
writeFileSync('public/icon-192.png', png(192, true))
writeFileSync('public/icon-512.png', png(512, true))
writeFileSync('public/icon-maskable-512.png', png(512, false))
writeFileSync('public/apple-touch-icon.png', png(180, false))
console.log('icons written')
