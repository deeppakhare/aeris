import fs from "node:fs";
import path from "node:path";

const CHUNKS_DIR = ".next/static/chunks";

function readInitialChunks(htmlFile) {
  const fullPath = path.resolve(htmlFile);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing ${htmlFile}. Run "npm run build" before "npm run size".`);
  }

  const html = fs.readFileSync(fullPath, "utf8");
  const sources = [...html.matchAll(/src="(\/_next\/static\/chunks\/[^"]+\.js)"/g)].map((match) =>
    path.posix.join(CHUNKS_DIR, path.basename(match[1])),
  );

  return [...new Set(sources)];
}

const landingInitial = readInitialChunks(".next/server/app/index.html");
const labInitial = readInitialChunks(".next/server/app/lab.html");
const allChunks = fs
  .readdirSync(CHUNKS_DIR)
  .filter((file) => file.endsWith(".js"))
  .map((file) => path.posix.join(CHUNKS_DIR, file));

const initialSet = new Set([...landingInitial, ...labInitial]);
const deferredChunks = allChunks.filter((file) => !initialSet.has(file));

const config = [
  {
    name: "landing initial JS",
    path: landingInitial,
    limit: "180 kB",
    gzip: true,
  },
  {
    name: "lab initial JS",
    path: labInitial,
    limit: "180 kB",
    gzip: true,
  },
  {
    name: "deferred WebGL bundle (lab)",
    path: deferredChunks,
    limit: "320 kB",
    gzip: true,
  },
];

export default config;
