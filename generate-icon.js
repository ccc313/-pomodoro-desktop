/**
 * 番茄钟图标生成器
 * 用法：node generate-icon.js
 * 输出：icon.png (256x256)
 */

const fs = require('fs');

/**
 * 生成最小 PNG 文件（含番茄图形）
 * PNG 格式：签名 | IHDR | IDAT | IEND
 */

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeB = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeB, data]);
  const crcVal = Buffer.alloc(4);
  crcVal.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeB, data, crcVal]);
}

function generatePNG(size) {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - Math.floor(size * 0.06);

  // 逐行生成未压缩的像素数据（filter byte + RGB per pixel）
  const rawData = [];
  for (let y = 0; y < size; y++) {
    rawData.push(0); // filter: none
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      let r = 0, g = 0, b = 0;

      // 叶子
      const leafCx = cx;
      const leafCy = cy - outerR * 0.7;
      const leafDx = (x - leafCx) / 1.3;
      const leafDy = (y - leafCy) / 0.6;
      const leafDist = Math.sqrt(leafDx * leafDx + leafDy * leafDy);
      const leafR = size * 0.16;

      if (leafDist < leafR) {
        r = 0x4d; g = 0xc9; b = 0x5c;
      }
      // 茎
      else if (Math.abs(x - cx) < size * 0.04 &&
               y > cy - outerR * 0.85 &&
               y < cy - outerR * 0.42) {
        r = 0x4d; g = 0xb9; b = 0x4c;
      }
      // 番茄主体
      else if (dist < outerR) {
        const highlight = Math.max(0, 1 - dist / outerR);
        const topLight = Math.max(0, (cy - y) / outerR) * 0.25;
        const brightness = Math.min(1, highlight * 0.35 + topLight + 0.7);
        r = Math.min(255, Math.round(0xf5 * brightness));
        g = Math.min(255, Math.round(0x3b * brightness));
        b = Math.min(255, Math.round(0x2b * brightness));
      }

      rawData.push(r, g, b);
    }
  }

  const raw = Buffer.from(rawData);

  // 使用 zlib 压缩
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(raw);

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]); // PNG signature

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);   // width
  ihdr.writeUInt32BE(size, 4);   // height
  ihdr[8] = 8;                    // bit depth
  ihdr[9] = 2;                    // color type (RGB)
  ihdr[10] = 0;                   // compression
  ihdr[11] = 0;                   // filter
  ihdr[12] = 0;                   // interlace

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const png = generatePNG(256);
fs.writeFileSync('icon.png', png);
console.log('✅ icon.png (256x256) 已生成');
