// Keep the sign-in mark, browser tabs, push notifications and install icons in sync.
// Use the Sharp dependency installed with Next. Only read the public brand asset.
import sharp from "sharp";
import {writeFile} from "node:fs/promises";

const mark = new URL("../public/brand/raviion-v7.svg", import.meta.url);
const publicPath = new URL("../public/", import.meta.url);
const {fileURLToPath} = await import("node:url");
const raster = size => sharp(fileURLToPath(mark), {density: 1536})
  .resize(size, size).flatten({background:"#ffffff"}).png().toBuffer();
for (const [file,size] of [["apple-touch-icon.png",180],["icon-192.png",192],["icon-512.png",512],["favicon.png",32]]) {
  await writeFile(new URL(file,publicPath), await raster(size));
}
// ICO directory with PNG entries for standard and high-density browser tabs.
const sizes = [16,32,48,64];
const images = await Promise.all(sizes.map(raster));
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1,2);
directory.writeUInt16LE(images.length,4);
let offset = directory.length;
images.forEach((png,i) => {
  const entry = 6 + i * 16;
  directory[entry] = directory[entry + 1] = sizes[i];
  directory.writeUInt16LE(1,entry + 4);
  directory.writeUInt16LE(32,entry + 6);
  directory.writeUInt32LE(png.length,entry + 8);
  directory.writeUInt32LE(offset,entry + 12);
  offset += png.length;
});
await writeFile(new URL("../src/app/favicon.ico",import.meta.url), Buffer.concat([directory,...images]));
