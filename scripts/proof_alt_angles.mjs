import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const outDir = path.resolve('out/alt_angles_360');
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const chromiumOptions = { gl: 'swangle' };

const shots = [
  { name: '01_diner_alt_115deg.png', frame: 1050, thumbCam: { pos: [-43.4, 2.15, 3.8], tgt: [-39.0, 1.42, -1.8], fov: 56 } },
  { name: '02_porch_alt_105deg.png', frame: 260,  thumbCam: { pos: [43.4, 2.05, 4.1],   tgt: [38.2, 1.45, -1.2], fov: 54 } },
  { name: '03_highway_reverse.png',  frame: 30,   thumbCam: { pos: [-3.5, 2.05, -6.2],  tgt: [0.3, 1.05, 0.8],   fov: 50 } },
];

for (const sh of shots) {
  const inputProps = { film: 'Abilene', quality: 0, scale: 1, captions: false, audio: false, thumbCam: sh.thumbCam };
  const composition = await selectComposition({ serveUrl, id: 'Abilene', inputProps, chromiumOptions });
  await renderStill({ serveUrl, composition, frame: sh.frame, output: path.join(outDir, sh.name), overwrite: true, inputProps, chromiumOptions, timeoutInMilliseconds: 120000 });
  console.log('ALT_OK:', sh.name);
}
