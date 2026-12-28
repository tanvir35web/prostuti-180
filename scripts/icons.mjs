// আইকন বদলাতে চাইলে: node scripts/icons.mjs
// ইন্ডিগো চৌকোর মধ্যে খোলা বই আর টিক (lucide BookOpenCheck), অ্যাপের ভেতরের লোগোর মতো।
import sharp from "sharp";
const BOOK = [
  "M12 5v16",
  "m16 12 2 2 4-4",
  "M22 6V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2h4.001A2 2 0 0 0 22 17v-1.344",
];
/** r = কোণের গোলাই, scale = চিহ্ন কতটা বড় (maskable আইকনে ছোট রাখতে হয়) */
const svg = (r, scale) => {
  const s = (512 * 0.56 * scale) / 24;
  const paths = BOOK.map((d) => `<path d="${d}"/>`).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient></defs>
  <rect width="512" height="512" rx="${r}" fill="url(#g)"/>
  <g transform="translate(256 256) scale(${s}) translate(-12 -12)" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
</svg>`);
};
const out = (f, size, r, s) => sharp(svg(r, s)).resize(size).png().toFile(f);
await Promise.all([
  out("public/icon-192.png", 192, 112, 1), out("public/icon-512.png", 512, 112, 1),
  out("public/icon-maskable.png", 512, 0, 0.75), out("app/apple-icon.png", 180, 0, 1), out("app/icon.png", 64, 112, 1.05),
]);
