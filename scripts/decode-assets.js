const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const assetsDir = path.join(root, 'assets');
const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
const iosAppIconDir = path.join(root, 'ios', 'Images.xcassets', 'AppIcon.appiconset');

const files = [
  { b64: 'icon.b64', out: 'icon.png' },
  { b64: 'splash.b64', out: 'splash.png' },
  { b64: 'adaptive-icon.b64', out: 'adaptive-icon.png' },
  { b64: 'favicon.b64', out: 'favicon.png' },
  { b64: 'notification-icon.b64', out: 'notification-icon.png' }
];

function crc32(buf) {
  const table = crc32.table || (crc32.table = (function() {
    let c; const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
      table[n] = c >>> 0;
    }
    return table;
  })());
  let crc = 0 ^ (-1);
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
  return (crc ^ (-1)) >>> 0;
}

function createPng(width, height, rgba) {
  const zlib = require('zlib');
  const bytesPerPixel = 4;
  const rowSize = width * bytesPerPixel + 1; // filter byte
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // no filter
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * bytesPerPixel;
      raw[p] = rgba[0];
      raw[p+1] = rgba[1];
      raw[p+2] = rgba[2];
      raw[p+3] = rgba[3];
    }
  }

  const idat = zlib.deflateSync(raw);

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const buf = Buffer.alloc(4 + data.length + 4);
    buf.write(type, 0, 4, 'ascii');
    data.copy(buf, 4);
    const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
    buf.writeUInt32BE(crc, 4 + data.length);
    return Buffer.concat([len, buf]);
  }

  const pngSig = Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const png = Buffer.concat([
    pngSig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0))
  ]);
  return png;
}

function colorForName(name) {
  // simple hash to generate distinct colors
  let h = 0; for (let i = 0; i < name.length; i++) h = (h*31 + name.charCodeAt(i)) >>> 0;
  const r = (h & 0xFF);
  const g = (h >>> 8) & 0xFF;
  const b = (h >>> 16) & 0xFF;
  return [r, g, b, 255];
}

function decode() {
  if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

  files.forEach(f => {
    const b64Path = path.join(assetsDir, f.b64);
    if (!fs.existsSync(b64Path)) return;
    const b64 = fs.readFileSync(b64Path, 'utf8').trim();
    const outPath = path.join(assetsDir, f.out);
    fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
    console.log('Wrote', outPath);

    // create Android mipmap/ic_launcher PNGs at expected sizes
    const mipmapSizes = {
      'mipmap-mdpi': 48,
      'mipmap-hdpi': 72,
      'mipmap-xhdpi': 96,
      'mipmap-xxhdpi': 144,
      'mipmap-xxxhdpi': 192
    };
    Object.keys(mipmapSizes).forEach(m => {
      const size = mipmapSizes[m];
      const dir = path.join(androidRes, m);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const png = createPng(size, size, colorForName(f.out + m));
      fs.writeFileSync(path.join(dir, 'ic_launcher.png'), png);
    });

    // write to drawable
    const drawableDir = path.join(androidRes, 'drawable');
    if (!fs.existsSync(drawableDir)) fs.mkdirSync(drawableDir, { recursive: true });
    fs.copyFileSync(outPath, path.join(drawableDir, f.out));

    // populate iOS app iconset with generated sizes (use solid-color placeholders)
    if (fs.existsSync(iosAppIconDir)) {
      // map of logical sizes (points) and scales handled later
      const iosIconSpecs = [
        { size: 20, scales: [1,2,3] },
        { size: 29, scales: [1,2,3] },
        { size: 40, scales: [1,2,3] },
        { size: 60, scales: [2,3] },
        { size: 76, scales: [1,2] },
        { size: 83.5, scales: [2] },
        { size: 1024, scales: [1] }
      ];
      iosIconSpecs.forEach(spec => {
        spec.scales.forEach(scale => {
          const px = Math.round(spec.size * scale);
          let filenameBase = (spec.size === 1024) ? 'icon-1024' : `icon-${spec.size.toString().replace('.','.')}`;
          let filename = filenameBase + (scale===1 ? '.png' : `@${scale}x.png`);
          try {
            const png = createPng(px, px, colorForName(filename));
            fs.writeFileSync(path.join(iosAppIconDir, filename), png);
          } catch (e) {
            // ignore
          }
        });
      });
    }
  });

  // update iOS Contents.json minimally
  const contentsPath = path.join(iosAppIconDir, 'Contents.json');
  // write a fuller Contents.json for iOS AppIcon
  const iosIconSpecs = [
    { size: '20x20', scales: ['1x','2x','3x'], idiom: 'notification' },
    { size: '29x29', scales: ['1x','2x','3x'], idiom: 'settings' },
    { size: '40x40', scales: ['1x','2x','3x'], idiom: 'spotlight' },
    { size: '60x60', scales: ['2x','3x'], idiom: 'iphone' },
    { size: '76x76', scales: ['1x','2x'], idiom: 'ipad' },
    { size: '83.5x83.5', scales: ['2x'], idiom: 'ios-marketing' },
    { size: '1024x1024', scales: ['1x'], idiom: 'ios-marketing' }
  ];

  const images = [];
  iosIconSpecs.forEach(spec => {
    spec.scales.forEach(scale => {
      const filenameBase = spec.size === '1024x1024' ? 'icon-1024.png' : `icon-${spec.size.replace('.0','').split('x')[0]}`;
      // map scale to filename suffix
      let filename = filenameBase;
      if (scale === '2x') filename = filenameBase + '@2x.png';
      else if (scale === '3x') filename = filenameBase + '@3x.png';
      else filename = filenameBase + '.png';
      images.push({
        idiom: spec.idiom,
        size: spec.size,
        filename: filename,
        scale: scale
      });
    });
  });

  const contents = { images, info: { version: 1, author: 'xcode' } };
  try {
    fs.writeFileSync(contentsPath, JSON.stringify(contents, null, 2));
    console.log('Updated', contentsPath);
  } catch (e) {
    // ignore write errors
  }

  console.log('Done.');
}

decode();
