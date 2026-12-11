// Render a film (or a fleet shard of a film) to out/<film>/<name>.mp4 (picture only; scripts/mix.py adds the sound).
//   node scripts/render.mjs --id Abilene --name final [--film abilene] [--quality 1] [--scale 1] [--from 0 --to 300] [--shard-index 0 --shard-count 20] [--nocaps]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const args = process.argv.slice(2);
const opt = (name, d) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : d;
};
const id = opt('--id', null);
if (!id) {
  console.error('Say which film: --id <composition id>, as in src/films/<name>/index.ts.');
  process.exit(2);
}

try {
  const inputProps = {
    film: id,
    quality: Number(opt('--quality', 1)),
    scale: Number(opt('--scale', 1)),
    captions: !args.includes('--nocaps'),
    audio: false,
  };
  const dir = path.resolve('out', opt('--film', id.toLowerCase()));
  fs.mkdirSync(dir, { recursive: true });
  const output = path.join(dir, `${opt('--name', 'draft')}.mp4`);
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
  const chromiumOptions = { gl: opt('--gl', 'swangle') };
  const composition = await selectComposition({ serveUrl, id, inputProps, chromiumOptions });

  const totalFrames = composition.durationInFrames;
  const fromArg = opt('--from', null);
  const toArg = opt('--to', null);
  const shardIdxArg = opt('--shard-index', null);
  const shardCntArg = opt('--shard-count', null);

  let frameRange = null;
  if (shardIdxArg !== null && shardCntArg !== null) {
    const shardIdx = Number(shardIdxArg);
    const shardCnt = Number(shardCntArg);
    if (!Number.isInteger(shardIdx) || !Number.isInteger(shardCnt) || shardCnt < 1 || shardIdx < 0 || shardIdx >= shardCnt) {
      throw new Error(`Invalid shard parameters: --shard-index ${shardIdxArg} --shard-count ${shardCntArg}`);
    }
    const start = Math.floor((shardIdx * totalFrames) / shardCnt);
    const end = Math.floor(((shardIdx + 1) * totalFrames) / shardCnt) - 1;
    if (start > end) {
      console.log(`Shard ${shardIdx}/${shardCnt} has 0 frames (total=${totalFrames}); skipping.`);
      process.exit(0);
    }
    frameRange = [start, end];
    console.log(`Fleet shard ${shardIdx + 1}/${shardCnt}: frames [${start}..${end}] of ${totalFrames} (${end - start + 1} frames)`);
  } else if (fromArg !== null) {
    frameRange = [Number(fromArg), Number(toArg ?? totalFrames - 1)];
  }

  const requestedConcurrency = Number(opt('--concurrency', 4));
  const safeConcurrency = Math.max(1, Math.min(requestedConcurrency, os.cpus().length));
  console.log(`Rendering ${id} -> ${output} (concurrency=${safeConcurrency}/${os.cpus().length} cores, quality=${inputProps.quality}, scale=${inputProps.scale})`);

  const t0 = Date.now();
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    codec: 'h264',
    crf: 16,
    pixelFormat: 'yuv420p',
    outputLocation: output,
    inputProps,
    chromiumOptions,
    concurrency: safeConcurrency,
    timeoutInMilliseconds: 180000,
    frameRange,
    onProgress: ({ progress }) => {
      const p = Math.floor(progress * 20);
      if (p !== last) {
        last = p;
        process.stdout.write(`${p * 5}% `);
      }
    },
  });
  console.log(`\n${output} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (err) {
  console.error(`\nRENDER FAILED: ${err?.stack || err}`);
  process.exit(1);
}
