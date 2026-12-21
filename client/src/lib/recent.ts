const KEY = 'vus-v1'
/** Derniers articles ouverts, gardés sur l'appareil. */
export const recentIds = (): number[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => Number.isInteger(x) && x > 0) : [] } catch { return [] } }
export const remember = (id: number) => { try { localStorage.setItem(KEY, JSON.stringify([id, ...recentIds().filter((x) => x !== id)].slice(0, 9))) } catch { /* stockage bloqué */ } }
