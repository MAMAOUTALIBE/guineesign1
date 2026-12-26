import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'packages/assets');
const publicDir = path.join(root, 'apps/remix/public');

const logo = await fs.readFile(path.join(assets, 'guineesign1/logo.svg'));
const icon = await fs.readFile(path.join(assets, 'guineesign1/icon.svg'));

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

const renderPng = async (svg, width, height, background = TRANSPARENT) =>
  sharp(svg, { density: 600 })
    .resize(width, height, { fit: 'contain', background })
    .flatten(background.alpha === 0 ? false : { background })
    .png()
    .toBuffer();

// ICO container with embedded PNGs, supported by every current browser.
const createIco = (images) => {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  let offset = header.length;

  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });

  return Buffer.concat([header, ...images.map(({ data }) => data)]);
};

const icons = {
  'favicon-16x16.png': await renderPng(icon, 16, 16),
  'favicon-32x32.png': await renderPng(icon, 32, 32),
  'android-chrome-192x192.png': await renderPng(icon, 192, 192),
  'android-chrome-512x512.png': await renderPng(icon, 512, 512),
  // iOS paints transparent pixels black.
  'apple-touch-icon.png': await renderPng(icon, 180, 180, { r: 255, g: 255, b: 255, alpha: 1 }),
};

icons['favicon.ico'] = createIco(
  await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await renderPng(icon, size, size) }))),
);

for (const [name, data] of Object.entries(icons)) {
  await fs.writeFile(path.join(assets, name), data);
  await fs.writeFile(path.join(publicDir, name), data);
}

const emailLogo = await sharp(logo, { density: 600 }).resize({ height: 110 }).png().toBuffer();

await fs.writeFile(path.join(assets, 'static/logo.png'), emailLogo);
await fs.writeFile(path.join(publicDir, 'static/logo.png'), emailLogo);
await fs.writeFile(
  path.join(assets, 'logo.png'),
  await sharp(logo, { density: 600 }).resize({ height: 320 }).png().toBuffer(),
);
await fs.writeFile(path.join(assets, 'logo_icon.png'), await renderPng(icon, 320, 320));
