import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import AdmZip from "adm-zip";

const ROOT = process.cwd();

async function ensureDir(dir) {
  await fs.promises.mkdir(dir, { recursive: true });
}

async function convertSingle(srcRel, destRel, quality = 85) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(ROOT, destRel);
  if (!fs.existsSync(src)) {
    console.warn(`[skip] Missing source: ${srcRel}`);
    return;
  }
  await ensureDir(path.dirname(dest));
  await sharp(src).webp({ quality }).toFile(dest);
  console.log(`[ok] ${srcRel} -> ${destRel}`);
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

async function sampleEdgeColor(buffer) {
  const { data, info } = await sharp(buffer)
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample 4 corner regions (10px inset) and average
  const pts = [
    [10, 10],
    [info.width - 11, 10],
    [10, info.height - 11],
    [info.width - 11, info.height - 11],
  ];
  let r = 0,
    g = 0,
    b = 0;
  for (const [x, y] of pts) {
    const idx = (y * info.width + x) * info.channels;
    r += data[idx];
    g += data[idx + 1];
    b += data[idx + 2];
  }
  return rgbToHex(r / pts.length, g / pts.length, b / pts.length);
}

async function convertFrames() {
  const newZipPath = path.join(
    ROOT,
    "media/Mascot/gemini_generated_video_fcd4b007-jpg-frames (1).zip"
  );
  const zipPath = fs.existsSync(newZipPath)
    ? newZipPath
    : path.join(ROOT, "media/Mascot/logoToMascot.zip");
  if (!fs.existsSync(zipPath)) {
    console.warn("[skip] Missing mascot frames zip");
    return;
  }

  const outBase = path.join(ROOT, "public/frames/mascot-intro");
  const desktopDir = path.join(outBase, "desktop");
  const mobileDir = path.join(outBase, "mobile");
  await fs.promises.rm(desktopDir, { recursive: true, force: true });
  await fs.promises.rm(mobileDir, { recursive: true, force: true });
  await ensureDir(desktopDir);
  await ensureDir(mobileDir);

  const zip = new AdmZip(zipPath);
  const allEntries = zip
    .getEntries()
    .filter((e) => !e.isDirectory && /\.(jpe?g|png|webp)$/i.test(e.entryName))
    .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }));

  // Trim the last ~31 wobbly idle frames when using the 241-frame sequence
  const entries = allEntries.length > 210 ? allEntries.slice(0, 210) : allEntries;

  console.log(`Found ${entries.length} frames in logoToMascot.zip`);

  let width = 1280;
  let height = 720;
  let sampledBg = "#5E131A";

  for (let i = 0; i < entries.length; i++) {
    const buf = entries[i].getData();
    const num = String(i + 1).padStart(4, "0");

    const desktopOut = path.join(desktopDir, `frame_${num}.webp`);
    const mobileOut = path.join(mobileDir, `frame_${num}.webp`);

    const desktopInfo = await sharp(buf)
      .resize({ width: 1280, withoutEnlargement: false })
      .webp({ quality: 80 })
      .toFile(desktopOut);

    await sharp(buf)
      .resize({ width: 720, withoutEnlargement: false })
      .webp({ quality: 75 })
      .toFile(mobileOut);

    if (i === 0) {
      width = desktopInfo.width;
      height = desktopInfo.height;
    }
    if (i === Math.min(entries.length - 1, 24)) {
      sampledBg = await sampleEdgeColor(buf);
    }
  }

  const manifest = {
    frameCount: entries.length,
    width,
    height,
    bgColor: sampledBg,
    idleStart: 24,
  };

  await fs.promises.writeFile(
    path.join(outBase, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );
  console.log("[ok] Wrote manifest.json:", manifest);
}

async function main() {
  await convertSingle("media/homepage/The Crumbs Club Café Glow.png", "public/art/hero-cafe-glow.webp", 85);
  await convertSingle("media/shopItems/Cozy Crumbs Club Bakery Flat Lay.png", "public/art/shop-scene.webp", 85);
  await convertSingle("media/Mascot/Confident Chef Mascot with Spoon.png", "public/mascot/standing.webp", 85);
  await convertSingle("media/Mascot/Smiling Chef Presenting a Classic Menu Board.png", "public/mascot/presenting-menu.webp", 85);
  await convertSingle("media/Mascot/Screenshot 2026-12-18 194538.png", "public/brand/logo-roundel.webp", 88);
  await convertFrames();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
