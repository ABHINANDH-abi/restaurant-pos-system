/**
 * generate_icons.js
 * Resizes the source icon to all required PWA icon sizes.
 * Run with: node generate_icons.js
 * Requires: npm install sharp (run once in the client folder)
 */

const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

const SOURCE = path.join(__dirname, "pqm_icon_source.png");
const OUT_DIR = path.join(__dirname, "client", "public", "icons");
const SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

Promise.all(
  SIZES.map((size) =>
    sharp(SOURCE)
      .resize(size, size, { fit: "contain", background: { r: 9, g: 9, b: 11, alpha: 1 } })
      .png()
      .toFile(path.join(OUT_DIR, `icon-${size}.png`))
      .then(() => console.log(`✅ icon-${size}.png`))
  )
).then(() => {
  console.log("\n🎉 All icons generated in client/public/icons/");
}).catch(console.error);
