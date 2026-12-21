// Vérifie que les 4 langues ont les mêmes textes et que chaque texte appelé existe.
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(import.meta.dirname, '../client/src')
const read = (l, n) => JSON.parse(fs.readFileSync(path.join(root, 'i18n', l, `${n}.json`), 'utf8'))
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]))
const base = (k) => k.replace(/_(zero|one|other)$/, '')
const vars = (s) => [...new Set(s.match(/\{\{\w+\}\}|<\/?\d>/g) ?? [])].sort().join()
let bad = 0
const fail = (m) => { console.log(m); bad++ }
const known = {}
for (const n of ['common', 'admin']) {
  const fr = new Map(flat(read('fr', n)))
  known[n] = new Set([...fr.keys()].map(base))
  for (const l of ['en', 'es', 'zh']) {
    const o = new Map(flat(read(l, n)))
    const keys = new Set([...o.keys()].map(base))
    for (const k of known[n]) if (!keys.has(k)) fail(`${l}/${n} : ${k} manque`)
    for (const [k, v] of o) { const ref = fr.get(k); if (ref === undefined) fail(`${l}/${n} : ${k} en trop`); else if (vars(ref) !== vars(v)) fail(`${l}/${n} : ${k}, variables différentes`) }
    for (const k of fr.keys()) if (!o.has(k) && !(l === 'zh' && k.endsWith('_one'))) fail(`${l}/${n} : ${k} manque`)
  }
}
const files = fs.readdirSync(root, { recursive: true }).filter((f) => /\.tsx?$/.test(f))
const all = [...known.common, ...known.admin]
for (const f of files) {
  const src = fs.readFileSync(path.join(root, f), 'utf8')
  for (const m of src.matchAll(/\b(?:t|c|i18n\.t)\(\s*'([\w-]+(?:\.[\w-]+)*)'/g)) if (!all.includes(base(m[1])) && !all.includes(m[1])) fail(`${f} : ${m[1]} n’existe pas`)
}
console.log(bad ? `${bad} problème(s)` : 'Textes complets dans les 4 langues.')
process.exit(bad ? 1 : 0)
