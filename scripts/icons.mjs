// Fabrique les icônes et l'image de partage par défaut à partir du cintre. À relancer si le dessin change.
import sharp from 'sharp'
const hanger = 'M12.5 8.2a3.6 3.6 0 1 1 5.4 3.1c-1.2.7-1.9 1.5-1.9 2.9v.8L3.6 23.4c-1.3.9-.7 2.6.9 2.6h23c1.6 0 2.2-1.7.9-2.6L16 15'
const svg = (w, h, size, bg = '#7a1039', fg = '#ffffff') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/><g transform="translate(${(w - size) / 2} ${(h - size) / 2 - size * 0.02}) scale(${size / 32})" fill="none" stroke="${fg}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${hanger}"/></g></svg>`)
const out = 'client/public'
await Promise.all([
  sharp(svg(192, 192, 136)).png().toFile(`${out}/icons/icon-192.png`), sharp(svg(512, 512, 360)).png().toFile(`${out}/icons/icon-512.png`),
  sharp(svg(512, 512, 270)).png().toFile(`${out}/icons/maskable-512.png`), sharp(svg(180, 180, 120)).png().toFile(`${out}/icons/apple-touch-icon.png`),
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><g transform="scale(3)" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${hanger}"/></g></svg>`)).png().toFile(`${out}/icons/badge-96.png`),
  sharp(svg(1200, 630, 340, '#ffffff', '#7a1039')).png().toFile(`${out}/og.png`),
])
