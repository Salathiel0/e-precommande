export const normalizeText = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export const slugify = (s: string) =>
  normalizeText(s).replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'article'

/** Accepte 07…, 225 07…, +225 07…, 00225… et les numéros étrangers écrits avec +. */
export function normalizeWhatsapp(input: string): string | null {
  let v = input.replace(/[\s().\-\u00a0]/g, '')
  if (v.startsWith('00')) v = '+' + v.slice(2)
  if (/^\d{10}$/.test(v)) v = '+225' + v
  else if (/^225\d{10}$/.test(v)) v = '+' + v
  if (v.startsWith('+225')) return /^\+225\d{10}$/.test(v) ? v : null
  return /^\+[1-9]\d{7,14}$/.test(v) ? v : null
}

export const formatFcfa = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
