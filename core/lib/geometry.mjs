// Dock geometry: magnification and the dock's input region. Pure maths used by
// ui/Dock.qml.

/**
 * Zoom factor for the icon at `slot`. `hoverPos` is the pointer in slot
 * coordinates (slot + x / width), -1 when away. Cosine falloff over `range`
 * slots; `amount` (0..1) fades the whole effect in and out.
 */
export function zoomFor(slot, hoverPos, magnification, range, amount) {
  if (magnification <= 1.001 || hoverPos < 0 || amount <= 0) return 1
  range = Math.max(1, range)
  const d = Math.abs(slot + 0.5 - hoverPos)
  if (d >= range) return 1
  return 1 + ((magnification - 1) * amount * (Math.cos((d / range) * Math.PI) + 1)) / 2
}

/** Largest zoom across `count` slots: how much the shelf has to grow. */
export function peakZoom(count, hoverPos, magnification, range, amount) {
  let peak = 1
  for (let i = 0; i < count; i++) peak = Math.max(peak, zoomFor(i, hoverPos, magnification, range, amount))
  return peak
}

/** Sideways the reveal zone reaches this many times further than upwards. */
export const SIDE_REACH_FACTOR = 6

const EMPTY = { x: 0, y: 0, width: 0, height: 0 }

// A rect clamped to the window. (No object spread here: the shell's
// JavaScript engine doesn't support it.)
function rect(x, y, width, height, windowWidth) {
  const left = Math.max(0, x)
  const right = Math.min(windowWidth, x + width)
  const top = Math.max(0, y)
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, height - (top - y)) }
}

/**
 * The parts of the dock's layer surface that take pointer input, in window
 * coordinates. Everything else passes through to the windows behind.
 *
 * - `zone`: without show-on-hover, the shelf itself. With show-on-hover, the
 *   reveal zone: from `revealArea` above the shelf (while shown, the possibly
 *   magnified shelf; while hidden, its resting spot) down to the screen edge,
 *   and `revealArea * SIDE_REACH_FACTOR` past each end. The same reach applies
 *   either way, so leaving the zone of a shown dock also leaves the zone of the
 *   hidden one and can't reveal it again at once. Wayland only reports the
 *   pointer where the dock takes input, so this zone blocks the windows behind
 *   it.
 * - `bridge`: while a popup is open, the gap between it and the zone, so the
 *   pointer can cross from an icon to its preview without the dock hiding.
 */
export function inputZones({
  hoverMode,
  revealed,
  revealArea,
  shelfX,
  shelfY,
  shelfWidth,
  shelfHeight,
  restingTop,
  windowWidth,
  windowHeight,
  popupOpen = false,
  popupX = 0,
  popupY = 0,
  popupWidth = 0,
  popupHeight = 0,
}) {
  let zone = EMPTY
  if (hoverMode) {
    const reach = Math.max(0, revealArea)
    const side = reach * SIDE_REACH_FACTOR
    const top = (revealed ? shelfY : restingTop) - reach
    zone = rect(shelfX - side, top, shelfWidth + 2 * side, windowHeight - top, windowWidth)
  } else if (revealed) {
    zone = rect(shelfX, shelfY, shelfWidth, shelfHeight, windowWidth)
  }

  let bridge = EMPTY
  const popupBottom = popupY + popupHeight
  if (revealed && popupOpen && popupWidth > 0 && zone.y > popupBottom) {
    bridge = rect(popupX, popupBottom, popupWidth, zone.y - popupBottom, windowWidth)
  }

  return { zone, bridge }
}
