// Renderiza story.html a un MP4 1080x1920 listo para historia de Instagram.
// Uso:
//   node render.js                      -> sin foto (usa el emoji)
//   node render.js --photo mi-foto.jpg  -> con tu foto en el círculo
//   node render.js --photo fotos/mono-platillos.jpg --frames 21 --cols 7 --fps 20   -> foto animada (grilla de cuadros)
//   node render.js --still 9.5          -> guarda un PNG de ese segundo (para revisar)
//   node render.js --audio cancion.mp3  -> le pone música (si no, va sin sonido)
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : null; };
const photo = opt("photo");
const audio = opt("audio");
const still = opt("still");
const out = opt("out") || path.join(__dirname, "claude-wrapped-story.mp4");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  // servimos los archivos desde un origen http falso para que la foto no "ensucie" el canvas
  const types = { ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };
  await page.route("http://story.local/**", (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname.startsWith("/__photo") ? path.resolve(photo) : path.join(__dirname, decodeURIComponent(u.pathname));
    if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ status: 200, contentType: types[path.extname(p).toLowerCase()] || "application/octet-stream", body: fs.readFileSync(p) });
  });
  let url = "http://story.local/story.html?render=1";
  if (photo) url += "&photo=" + encodeURIComponent("/__photo" + path.extname(photo));
  for (const k of ["frames", "cols", "fps"]) if (opt(k)) url += `&${k}=${opt(k)}`;
  await page.goto(url);
  await page.waitForFunction(() => window.READY === true);
  const duration = await page.evaluate(() => window.DURATION);
  const fps = await page.evaluate(() => window.FPS);

  if (still) {
    const data = await page.evaluate((t) => window.renderFrame(t), parseFloat(still));
    const file = opt("out") || path.join(__dirname, `still-${still}.jpg`);
    fs.writeFileSync(file, Buffer.from(data.split(",")[1], "base64"));
    console.log("ok", file);
    await browser.close();
    return;
  }

  const ff = ["-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-"];
  if (audio) ff.push("-i", audio);
  else ff.push("-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100");
  ff.push(
    "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-maxrate", "14M", "-bufsize", "28M", "-profile:v", "high", "-level", "4.1",
    "-pix_fmt", "yuv420p", "-r", String(fps),
    "-c:a", "aac", "-b:a", "192k",
    "-t", String(duration), "-movflags", "+faststart", out
  );
  if (audio) ff.splice(ff.indexOf("-t"), 0, "-af", `afade=t=out:st=${duration - 1}:d=1`);
  const proc = spawn("ffmpeg", ff, { stdio: ["pipe", "inherit", "inherit"] });

  const total = Math.round(duration * fps);
  for (let f = 0; f < total; f++) {
    const data = await page.evaluate((t) => window.renderFrame(t), f / fps);
    const buf = Buffer.from(data.split(",")[1], "base64");
    if (!proc.stdin.write(buf)) await new Promise((r) => proc.stdin.once("drain", r));
    if (f % 60 === 0) process.stderr.write(`frame ${f}/${total}\n`);
  }
  proc.stdin.end();
  await new Promise((r) => proc.on("close", r));
  await browser.close();
  console.log("listo:", out);
})();
