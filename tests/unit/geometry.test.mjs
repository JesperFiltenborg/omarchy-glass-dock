import { describe, it } from "node:test"
import assert from "node:assert/strict"
import * as G from "../../core/lib/geometry.mjs"

describe("zoomFor", () => {
  it("is 1 when magnification is off, the pointer is away, or faded out", () => {
    assert.equal(G.zoomFor(0, 0.5, 1, 3, 1), 1)
    assert.equal(G.zoomFor(0, -1, 1.5, 3, 1), 1)
    assert.equal(G.zoomFor(0, 0.5, 1.5, 3, 0), 1)
  })

  it("peaks at the hovered icon's centre", () => {
    assert.equal(G.zoomFor(2, 2.5, 1.5, 3, 1), 1.5)
  })

  it("falls off with distance and is symmetric", () => {
    const left = G.zoomFor(1, 2.5, 1.5, 3, 1)
    const right = G.zoomFor(3, 2.5, 1.5, 3, 1)
    assert.ok(left > 1 && left < 1.5)
    assert.ok(Math.abs(left - right) < 1e-9)
  })

  it("is 1 beyond the range", () => {
    assert.equal(G.zoomFor(9, 2.5, 1.5, 3, 1), 1)
  })

  it("scales with the fade amount", () => {
    assert.equal(G.zoomFor(2, 2.5, 1.5, 3, 0.5), 1.25)
  })
})

describe("peakZoom", () => {
  it("is the largest zoom across the icons", () => {
    assert.equal(G.peakZoom(5, 2.5, 1.6, 3, 1), 1.6)
    assert.equal(G.peakZoom(0, 2.5, 1.6, 3, 1), 1)
  })
})

describe("inputZones", () => {
  const base = {
    hoverMode: true,
    revealed: false,
    revealArea: 24,
    shelfX: 1000,
    shelfY: 380,
    shelfWidth: 200,
    shelfHeight: 110,
    restingTop: 400,
    windowWidth: 3440,
    windowHeight: 500,
  }
  const empty = { x: 0, y: 0, width: 0, height: 0 }
  const side = 24 * G.SIDE_REACH_FACTOR

  it("without show-on-hover is exactly the shelf, not the margin under it", () => {
    const zones = G.inputZones({ ...base, hoverMode: false, revealed: true })
    assert.deepEqual(zones.zone, { x: 1000, y: 380, width: 200, height: 110 })
    assert.deepEqual(G.inputZones({ ...base, hoverMode: false }).zone, empty)
  })

  it("while hidden reaches revealArea above the resting spot and 6x sideways", () => {
    assert.deepEqual(G.inputZones(base).zone, { x: 1000 - side, y: 376, width: 200 + 2 * side, height: 124 })
  })

  it("while shown follows the (magnified) shelf with the same reach", () => {
    const zone = G.inputZones({ ...base, revealed: true }).zone
    assert.equal(zone.y, 380 - 24)
    assert.equal(zone.width, G.inputZones(base).zone.width)
  })

  it("bridges the gap to an open popup, and only then", () => {
    const popup = { popupX: 950, popupY: 200, popupWidth: 300, popupHeight: 140 }
    const open = G.inputZones({ ...base, revealed: true, popupOpen: true, ...popup })
    assert.deepEqual(open.bridge, { x: 950, y: 340, width: 300, height: 16 })
    assert.deepEqual(G.inputZones({ ...base, revealed: true, ...popup }).bridge, empty)
    assert.deepEqual(G.inputZones({ ...base, popupOpen: true, ...popup }).bridge, empty)
  })

  it("is clamped to the window", () => {
    const zone = G.inputZones({ ...base, shelfX: 10, revealArea: 100 }).zone
    assert.equal(zone.x, 0)
    assert.ok(zone.x + zone.width <= base.windowWidth)
    const high = G.inputZones({ ...base, restingTop: 5, revealArea: 100 }).zone
    assert.equal(high.y, 0)
    assert.equal(high.height, base.windowHeight)
  })
})
