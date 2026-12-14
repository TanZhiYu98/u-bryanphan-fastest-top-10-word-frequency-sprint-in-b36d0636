import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

const program = resolve(import.meta.dirname, '../main.ts')
const temp = mkdtempSync(tmpdir() + '/word-count-')
const input = temp + '/in'
const output = temp + '/out'
const env = { MAKEFUN_INPUT_DIR: input, MAKEFUN_OUTPUT_DIR: output }

function oracle(text) {
  const counts = new Map()
  for (const [word] of text.matchAll(/[a-z]+/g)) counts.set(word, 1 + (counts.get(word) ?? 0))
  return [...counts].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, 10).map(([word, count]) => word + ' ' + count + '\n').join('')
}

function check(id, text, expected = oracle(text)) {
  const src = input + '/' + id + '.in'
  const dest = output + '/' + id + '.out'
  writeFileSync(src, text)
  const run = () => {
    execFileSync(process.execPath, [program], { env, timeout: 1500 })
    const bytes = readFileSync(dest)
    unlinkSync(dest)
    return bytes
  }
  const answer = run()
  assert.deepEqual(answer, Buffer.from(expected), id)
  assert.deepEqual(run(), answer, id + ' repeat')
  unlinkSync(src)
  if (!id.startsWith('fuzz')) console.log('PASS', id)
}

let seed = 0x4ddc3209
function pick(limit) {
  seed ^= seed << 13
  seed ^= seed >>> 17
  seed ^= seed << 5
  return (seed >>> 0) % limit
}
function word(size) {
  return Array.from({ length: size }, () => String.fromCharCode(97 + pick(26))).join('')
}

// Mirror the entry's full 32-bit hash for eight-byte words only.
function collision() {
  const seen = new Map()
  for (let i = 0; i < 400000; i++) {
    const key = 'a' + word(6) + 'z'
    const bytes = Buffer.from(key)
    const low = Math.imul(0x1000193, bytes.readUInt32LE(0))
    const h = Math.imul(0x1000193, low ^ bytes.readUInt32LE(4))
    const code = h ^ (h >>> 16)
    if (seen.has(code) && seen.get(code) !== key) return [seen.get(code), key]
    seen.set(code, key)
  }
  assert.fail('no collision found')
}

try {
  mkdirSync(input)
  mkdirSync(output)
  if (process.argv[2]) {
    const examples = resolve(process.argv[2], 'examples')
    const manifest = JSON.parse(readFileSync(examples + '/reference/manifest.json'))
    for (const { id } of manifest.cases) {
      check(id, readFileSync(examples + '/input/' + id + '.in'),
        readFileSync(examples + '/reference/' + id + '.out', 'utf8'))
    }
  }
  check('empty', '')
  check('separators', '\r\n \t\r')
  check('whitespace', '\r \tconstructor\r\n  a\n\n \t\nabc\ra\tconstructor')
  check('few', 'constructor solo constructor')
  check('large-counts', 'cat '.repeat(131074) + 'constructor '.repeat(65536) + 'bat '.repeat(65535))
  check('prefix', 'aba abaa ab aaa b abb a abab abc aaaa')
  const leaders = 'p q r s t u v w '.repeat(9)
  check('cross-table', leaders + 'abd abc abca abca abc abd')
  check('tenth', leaders + 'x x x zzzzz zzzza zzzzb zzzz')

  const prefix = word(2999)
  const stem = prefix.slice(0, 600)
  const middle = prefix.slice(0, 1500) + (prefix[1500] === 'a' ? 'b' : 'a') + prefix.slice(1501)
  const family = [prefix, prefix + 'z', prefix + 'a', prefix.slice(0, 1500), middle, stem, stem + stem]
  check('long-prefix', [...family, ...family, ...family.slice(0, 4)].join('\r'))
  const [a, b] = collision()
  console.log('Collision pair', a, b)
  check('collision', [a, b, a, b, a, 'filler'].join(' '))

  const unique = new Set()
  while (unique.size < 200000) unique.add(word(6))
  const words = [...unique]
  const ties = words.slice(0, 5000).sort().reverse()
  check('late-ties', ties.map(w => (w + '\n').repeat(3)).join(''))
  check('growth', [...words.slice(0, 5), ...words, ...words.slice(-5), words[0]].join(' '))

  const gaps = [' ', '\n', '\r', '\r\n', '\t', '\n \t\n', '\t  \r']
  for (let trial = 0; trial < 64; trial++) {
    const pool = Array.from({ length: 1 + pick(180) }, () => word(1 + pick(12)))
    const tokens = Array.from({ length: 1 + pick(2000) }, () => pool[pick(pool.length)])
    check('fuzz-' + trial, tokens.map((w, i) => (i ? gaps[pick(gaps.length)] : '') + w).join(''))
  }
  console.log('PASS 64 seeded fuzz cases, all outputs checked twice')
} finally {
  rmSync(temp, { recursive: true })
}
