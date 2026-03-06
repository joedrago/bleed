import { createCanvas } from "canvas"
import fs from "fs"

// --- Parse CLI arguments ---
const args = process.argv.slice(2)

function usage() {
    console.log("Usage: node generate-bleed.js [width] [height] [output]")
    console.log("  width   - pixel width  (default: 2560)")
    console.log("  height  - pixel height (default: 1440)")
    console.log("  output  - filename     (default: WIDTHxHEIGHT.png)")
    process.exit(1)
}

if (args.includes("--help") || args.includes("-h")) usage()

const WIDTH = parseInt(args[0], 10) || 2560
const HEIGHT = parseInt(args[1], 10) || 1440
const OUTPUT = args[2] || `${WIDTH}x${HEIGHT}.png`

if (WIDTH < 1 || HEIGHT < 1) {
    console.error("Error: width and height must be positive integers.")
    process.exit(1)
}

// --- Canvas setup ---
const canvas = createCanvas(WIDTH, HEIGHT)
const ctx = canvas.getContext("2d")

// Solid black base
ctx.fillStyle = "#000000"
ctx.fillRect(0, 0, WIDTH, HEIGHT)

// IPS backlight bleed is caused by uneven pressure from the bezel / frame on
// the LCD panel.  It shows up as soft, warm-white / slightly-yellow glows that
// leak in from the corners and occasionally along edges.  The effect is
// strongest in the four corners, with weaker secondary glow along the bottom
// edge (gravity pushes the panel against the backlight there).
//
// We model this with large, soft radial gradients placed at realistic positions.
// Every gradient fades from a faint warm tone to fully transparent so the centre
// of the screen stays perfectly black.

// Colour constants — typical IPS bleed tints (r,g,b strings for rgba())
const WARM = "255,241,224" // warm white / slightly yellow
const COOL = "220,225,255" // cooler tint some panels show on one side
const NEUTRAL = "245,245,245" // neutral white

/**
 * Paint a single radial bleed spot.
 *
 * @param {number} cx        - centre X (px)
 * @param {number} cy        - centre Y (px)
 * @param {number} radius    - outer radius of the gradient (px)
 * @param {string} color     - "r,g,b" colour string
 * @param {number} intensity - peak alpha multiplier (0-1)
 * @param {number} squeeze   - vertical squeeze (< 1 = wider than tall)
 */
function bleedSpot(cx, cy, radius, color, intensity = 1, squeeze = 1) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, squeeze)
    ctx.globalCompositeOperation = "lighter"

    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
    grad.addColorStop(0.0, `rgba(${color}, ${(0.22 * intensity).toFixed(3)})`)
    grad.addColorStop(0.3, `rgba(${color}, ${(0.13 * intensity).toFixed(3)})`)
    grad.addColorStop(0.6, `rgba(${color}, ${(0.06 * intensity).toFixed(3)})`)
    grad.addColorStop(1.0, `rgba(${color}, 0)`)

    ctx.fillStyle = grad
    // Draw rect large enough to cover the full gradient in both axes
    const drawH = radius / squeeze
    ctx.fillRect(-radius, -drawH, radius * 2, drawH * 2)

    ctx.restore()
}

// ---- Corner bleeds (the most prominent artefact) ----

// Bottom-left — usually the worst on most IPS panels
bleedSpot(0, HEIGHT, WIDTH * 0.38, WARM, 1.0, 0.75)

// Bottom-right
bleedSpot(WIDTH, HEIGHT, WIDTH * 0.32, WARM, 0.85, 0.8)

// Top-left
bleedSpot(0, 0, WIDTH * 0.28, COOL, 0.6, 0.7)

// Top-right
bleedSpot(WIDTH, 0, WIDTH * 0.25, NEUTRAL, 0.5, 0.75)

// ---- Secondary / mid-edge bleeds ----

// Bottom centre — slight glow from panel resting on backlight
bleedSpot(WIDTH * 0.48, HEIGHT, WIDTH * 0.3, WARM, 0.3, 0.5)

// Left edge — faint mid-edge bloom
bleedSpot(0, HEIGHT * 0.45, WIDTH * 0.18, WARM, 0.3, 1.2)

// Right edge — very faint
bleedSpot(WIDTH, HEIGHT * 0.55, WIDTH * 0.14, COOL, 0.2, 1.1)

// ---- Write output ----
const buf = canvas.toBuffer("image/png")
fs.writeFileSync(OUTPUT, buf)
console.log(`Wrote ${OUTPUT} (${WIDTH}x${HEIGHT}, ${(buf.length / 1024).toFixed(0)} KB)`)
