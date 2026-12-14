const fs = require('node:fs')

function frequencies(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.length)
  const short = new Int32Array(27 ** 3)
  // Each slot holds the hash, offset, byte length and frequency.
  let slots = new Int32Array(4 * 262144)
  let occupied = new Int32Array(slots.length / 8 + 1)
  let mask = slots.length - 4
  let used = 0

  function expand() {
    const old = slots
    slots = new Int32Array(old.length * 2)
    mask = slots.length - 4
    const previous = occupied
    occupied = new Int32Array(slots.length / 8 + 1)
    for (let n = 0; n < used; n++) {
      const i = previous[n]
      let j = (old[i] << 2) & mask
      while (slots[j + 3]) j = (j + 4) & mask
      for (let k = 0; k < 4; k++) slots[j + k] = old[i + k]
      occupied[n] = j
    }
  }

  function same(a, b, length) {
    if (length > 16) return data.compare(data, a, a + length, b, b + length) === 0
    for (let i = 0; i < length; i++) {
      if (data[a + i] !== data[b + i]) return false
    }
    return true
  }

  let pos = 0
  while (pos < data.length) {
    if (data[pos] < 97) {
      pos++
      continue
    }
    const begin = pos
    let hash = 0
    // All letters have bit 6 set. None of the four separators do.
    while (pos + 4 <= data.length) {
      const block = view.getInt32(pos, true)
      if ((block & 0x40404040) !== 0x40404040) break
      hash = Math.imul(hash ^ block, 16777619)
      // Feed the fourth letter into the low bits for the next multiply.
      hash ^= block >>> 24
      pos += 4
    }
    while (pos < data.length && data[pos] >= 97) {
      hash = Math.imul(hash ^ data[pos++], 16777619)
    }
    const length = pos - begin
    if (length <= 3) {
      let key = (data[begin] - 96) * 729
      if (length >= 2) key += (data[begin + 1] - 96) * 27
      if (length === 3) key += data[begin + 2] - 96
      short[key]++
      continue
    }

    hash ^= hash >>> 16
    let p = (hash << 2) - 4
    do {
      p = (p + 4) & mask
    } while (slots[p + 3] && (slots[p] !== hash || slots[p + 2] !== length ||
      !same(slots[p + 1], begin, length)))
    if (slots[p + 3]) {
      slots[p + 3]++
    } else {
      slots[p] = hash
      slots[p + 1] = begin
      slots[p + 2] = length
      slots[p + 3] = 1
      occupied[used++] = p
      if (used > slots.length / 8) expand()
    }
  }

  return select(data, short, slots, occupied, used)
}

function select(data, short, slots, occupied, used) {
  const best = []
  let cutoff = 0
  function offer(word, count) {
    let i = best.length
    while (i && (best[i - 1].count < count ||
      (best[i - 1].count === count && best[i - 1].word > word))) i--
    if (i === 10) return
    best.splice(i, 0, { word, count })
    if (best.length > 10) best.pop()
    if (best.length === 10) cutoff = best[9].count
  }

  // A zero digit ends the word. This traversal visits short ties in order.
  for (let key = 0; key < short.length; key++) {
    if (short[key] <= cutoff) continue
    let word = String.fromCharCode(96 + Math.floor(key / 729))
    const second = Math.floor(key / 27) % 27
    if (second) word += String.fromCharCode(96 + second)
    if (key % 27) word += String.fromCharCode(96 + key % 27)
    offer(word, short[key])
  }
  for (let n = 0; n < used; n++) {
    const i = occupied[n]
    const count = slots[i + 3]
    if (count < cutoff) continue
    const start = slots[i + 1]
    if (count === cutoff && data[start] > best[9].word.charCodeAt(0)) continue
    offer(data.toString('latin1', start, start + slots[i + 2]), count)
  }
  return best.map(item => item.word + ' ' + item.count + '\n').join('')
}

const input = process.env.MAKEFUN_INPUT_DIR || '/input'
const output = process.env.MAKEFUN_OUTPUT_DIR || '/output'
const [file] = fs.readdirSync(input)
const answer = frequencies(fs.readFileSync(input + '/' + file))
fs.writeFileSync(output + '/' + file.slice(0, -3) + '.out', answer)
