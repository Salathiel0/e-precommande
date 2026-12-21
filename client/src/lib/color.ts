type Rgb = [number, number, number]
const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const toHex = (c: Rgb) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
const lum = (c: Rgb) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(parse(a)), lum(parse(b))].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
const mix = (a: string, b: string, t: number) => { const [x, y] = [parse(a), parse(b)]; return toHex(x.map((v, i) => v + (y[i] - v) * t) as Rgb) }

/** Rapproche la couleur du blanc ou du noir jusqu'à ce qu'elle se lise sur le fond. */
export function readable(color: string, background: string, min = 4.5) {
  const toward = lum(parse(background)) > 0.4 ? '#000000' : '#ffffff'
  for (let t = 0; t <= 1; t += 0.05) { const c = mix(color, toward, t); if (contrast(c, background) >= min) return c }
  return toward
}
const DARK = '#22101a', LIGHT = '#ffffff'
export const textOn = (color: string) => (contrast(color, LIGHT) >= contrast(color, DARK) ? LIGHT : DARK)

/** Variables CSS issues des deux couleurs réglées par la boutique. */
export function themeVars(site: string | null, button: string | null, dark: boolean): Record<string, string> {
  const bg = dark ? '#000000' : '#ffffff'
  const vars: Record<string, string> = {}
  if (site) {
    vars['--brand'] = readable(site, bg)
    vars['--veil'] = mix(site, bg, dark ? 0.72 : 0.82)
    vars['--chart'] = readable(site, bg, 3)
  }
  if (button) {
    vars['--primary'] = readable(button, bg, 3)
    vars['--primary-foreground'] = textOn(vars['--primary'])
  }
  return vars
}
