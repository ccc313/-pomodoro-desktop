/**
 * PNG → ICO 转换器
 * 将 icon.png 转为 Windows 标准的 icon.ico
 * ICO 格式：ICO 头 | 目录项 | BMP 数据
 */

const fs = require('fs');

function createICO(pngPath, icoPath, sizes) {
  const pngData = fs.readFileSync(pngPath);

  // 解析 PNG 获取宽高
  const width = pngData.readUInt32BE(16);
  const height = pngData.readUInt32BE(20);

  const images = [];

  // ICO 支持内嵌 PNG（Vista+），直接包裹 PNG 数据最简单
  for (const size of sizes) {
    // 对于非原始尺寸，我们只嵌入原始尺寸的 PNG
    // Windows 会自动缩放
    const entry = {
      width: size === 256 ? 0 : size,  // 256 -> 0 (表示256)
      height: size === 256 ? 0 : size,
      colors: 0,
      reserved: 0,
      planes: 1,
      bpp: 32,
      size: pngData.length,
      offset: 0, // 稍后计算
      data: pngData,
    };
    images.push(entry);
  }

  // 只嵌入一个尺寸（256x256），Windows 会自动缩放
  const imageData = images[0].data;

  // ICO 文件头
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);      // reserved
  header.writeUInt16LE(1, 2);      // type: ICO
  header.writeUInt16LE(images.length, 4); // count

  // 目录项
  const dirEntry = Buffer.alloc(16);
  dirEntry.writeUInt8(images[0].width, 0);
  dirEntry.writeUInt8(images[0].height, 1);
  dirEntry.writeUInt8(images[0].colors, 2);
  dirEntry.writeUInt8(images[0].reserved, 3);
  dirEntry.writeUInt16LE(images[0].planes, 4);
  dirEntry.writeUInt16LE(images[0].bpp, 6);
  dirEntry.writeUInt32LE(imageData.length, 8);
  const dataOffset = 6 + 16; // header + 1 dir entry
  dirEntry.writeUInt32LE(dataOffset, 12);

  const icoData = Buffer.concat([header, dirEntry, imageData]);
  fs.writeFileSync(icoPath, icoData);
  console.log(`✅ ${icoPath} (${icoData.length} bytes) 已生成`);
}

createICO('icon.png', 'icon.ico', [256]);
