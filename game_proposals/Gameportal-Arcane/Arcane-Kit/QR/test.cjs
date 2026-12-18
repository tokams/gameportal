'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { inflateSync } = require('node:zlib')
const QR = require('./vendor/QRCode')
const { render } = require('./portal.cjs')

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const sample = name => readFileSync(join(__dirname, '..', 'Scan-samples', name + '.png'))
const joinPage = 'https://gameportal.hereme.no/join'
const tokenURL = joinPage + '#h8jOezXd4zxI6oqoLB-__Q'

// Compare uncompressed rows to tolerate zlib differences between Node releases.
function rows(png) {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 768)
  assert.equal(png.readUInt32BE(20), 768)
  assert.equal(png.toString('ascii', 37, 41), 'IDAT')
  const data = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)))
  assert.equal(data.length, (3*768 + 1)*768)
  return data
}

test('Arcane defaults to the full-strength iPhone-tested image', () => {
  const original = sample('100')
  assert.equal(digest(original), '29ef2b586765df01a337f5c5b38c11a92a17f01a427f06f185335753c9c5eceb')
  const expected = digest(rows(original))
  assert.equal(digest(rows(render(joinPage))), expected)
  assert.equal(digest(rows(render(joinPage, 'arcane', 1))), expected)
  assert.notEqual(digest(rows(render(tokenURL))), expected)
})

test('zero opacity has no URL-dependent pixels, text chunks or extra metadata', () => {
  const background = render(joinPage, 'arcane', 0)
  assert.equal(digest(rows(background)), digest(rows(sample('000'))))
  assert.deepEqual(render(tokenURL, 'arcane', 0), background)
  assert.deepEqual(render(joinPage + '#' + 'Z'.repeat(64), 'arcane', 0), background)
  const chunks = []
  for (let i = 8; i < background.length; i += 12 + background.readUInt32BE(i)) {
    chunks.push(background.toString('ascii', i + 4, i + 8))
  }
  assert.deepEqual(chunks, ['IHDR', 'IDAT', 'IEND'])
})

test('each sample is a per-channel sRGB mix of the two static endpoints', () => {
  const bg = rows(sample('000')), fg = rows(sample('100'))
  for (const [name, a] of [['0425', .425], ['070', .70], ['085', .85]]) {
    const rendered = rows(render(joinPage, 'arcane', a))
    const expected = Buffer.alloc(bg.length)
    for (let i = 0; i < expected.length; i++) {
      expected[i] = Math.round((1 - a) * bg[i] + a * fg[i])
    }
    assert.equal(digest(rendered), digest(expected))
    assert.equal(digest(rendered), digest(rows(sample(name))))
  }
})

test('opacity is a finite fraction and applies only to Arcane', () => {
  for (const value of [-1, -0.001, 1.000001, 85, NaN, Infinity, -Infinity, null, true, '0.5']) {
    assert.throws(() => render(joinPage, 'arcane', value), RangeError)
  }
  for (const style of ['control', 'plain', 'mist', 'glacier']) {
    assert.throws(() => render(joinPage, style, .5))
  }
})

test('full and matched-size monochrome codes preserve the matrix and margins', () => {
  assert.equal(digest(rows(sample('Plain'))), digest(rows(render(joinPage, 'plain'))))
  for (const url of [joinPage, tokenURL, joinPage + '#' + 'x'.repeat(64)]) {
    assertMonochrome(url, render(url, 'plain'), 768)
    assertMonochrome(url, render(url, 'control'), 306 * 1.6)
  }
})

function assertMonochrome(url, png, width) {
  const rgb = rows(png)
  const model = new QR(0, 0)
  model.addData(url)
  model.make()
  const side = model.modules.length, pitch = Math.floor(width / (side + 8))
  for (let y = -4; y < side + 4; y++) {
    for (let x = -4; x < side + 4; x++) {
      const cx = Math.floor(384 + (x + .5 - side/2) * pitch)
      const cy = Math.floor(384 + (y + .5 - side/2) * pitch)
      const offset = cy * (3*768+1) + 1 + 3*cx
      const expected = model.modules[y]?.[x] ? 0 : 255
      for (let k = 0; k < 3; k++) assert.equal(rgb[offset + k], expected)
    }
  }
}

test('only the canonical join route and a short optional token are accepted', () => {
  for (const invalid of [
    'http://gameportal.hereme.no/join', 'https://gameportal.hereme.no/admin',
    'https://gameportal.hereme.no.example.org/join', 'https://example.org/join',
    'http://192.168.1.10:8080/join', joinPage + '?token=123', joinPage + '#',
    joinPage + '#x/y', joinPage + '#x\n', joinPage + '#' + 'x'.repeat(65), undefined
  ]) assert.throws(() => render(invalid))
  assert.throws(() => render(joinPage, 'unknown'))
})
