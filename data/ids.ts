/** Stable UUID-shaped ids so reseeds update the same rows. */
export function deterministicUuid(name: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  const value = `manulife-hk-wealth:${name}`
  for (let i = 0; i < value.length; i++) {
    h1 ^= value.charCodeAt(i)
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= value.charCodeAt(value.length - 1 - i)
    h2 = Math.imul(h2, 0x01000193)
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0')
  const raw = `${hex(h1)}${hex(h2)}${hex(h1 ^ h2)}${hex((h1 + h2) >>> 0)}`.slice(0, 32).split('')
  raw[12] = '5'
  raw[16] = '89ab'[Number.parseInt(raw[16], 16) & 3]
  const h = raw.join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export function isoDaysFromToday(days: number): string {
  const hongKong = new Date(Date.now() + 8 * 60 * 60 * 1000)
  hongKong.setUTCDate(hongKong.getUTCDate() + days)
  return hongKong.toISOString().slice(0, 10)
}
