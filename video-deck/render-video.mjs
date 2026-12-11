// Export the animated slides and the narration as a standalone MP4.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('.', import.meta.url));
const origin = new URL(process.argv[2] || 'http://127.0.0.1:4178/video-deck/');
const output = resolve(process.argv[3] || join(root, 'export', 'onto-presentacion.mp4'));
const fps = 30;
const scratch = await mkdtemp(join(tmpdir(), 'onto-render-'));
let browser;

function ffmpeg(args, input) {
  const proc = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], {
    stdio: [input ? 'pipe' : 'ignore', 'ignore', 'inherit'],
  });
  return Promise.all([
    once(proc, 'close').then(([code]) => { if (code !== 0) throw new Error(`FFmpeg exited with code ${code}`); }),
    input ? pipeline(input, proc.stdin) : Promise.resolve(),
  ]);
}

try {
  browser = await chromium.launch(process.env.ONTO_RENDER_CHROME_CHANNEL ? { channel: process.env.ONTO_RENDER_CHROME_CHANNEL } : {});
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const loaded = await page.goto(new URL('index.html', origin).href);
  if (!loaded?.ok()) throw new Error(`Cannot load the storyboard at ${origin}`);
  const scenes = await page.evaluate(() => slides.map(({ title, file, duration }) => ({ title, file, duration })));
  const duration = scenes.reduce((sum, scene) => sum + scene.duration, 0);
  const segments = [];
  for (const [index, scene] of scenes.entries()) {
    const response = await page.goto(new URL(`${scene.file}?motion=1`, origin).href);
    if (!response?.ok()) throw new Error(`Cannot load ${scene.file}`);
    const end = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode()));
      document.documentElement.dataset.motion = 'paused';
      const animations = document.getAnimations();
      if (!animations.length) throw new Error('Slide animations did not load');
      window.ontoRenderFrame = (seconds) => {
        for (const animation of animations) animation.currentTime = seconds * 1000;
      };
      return Math.max(...animations.map(animation => animation.effect.getComputedTiming().endTime)) / 1000;
    });
    const segment = join(scratch, `slide-${index + 1}.mp4`);
    const frames = Math.min(Math.ceil(end * fps) + 1, scene.duration * fps);
    async function* images() {
      for (let frame = 0; frame < frames; frame++) {
        await page.evaluate(seconds => window.ontoRenderFrame(seconds), frame / fps);
        yield await page.screenshot({ type: 'jpeg', quality: 96, timeout: 10000 });
      }
    }
    await ffmpeg([
      '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
      '-vf', `scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,tpad=stop_mode=clone:stop_duration=${scene.duration}`,
      '-frames:v', String(scene.duration * fps), '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', segment,
    ], images());
    segments.push(segment);
    console.log(`${index + 1}/${scenes.length} ${scene.title} · ${scene.duration} s`);
  }
  const index = join(scratch, 'slides.txt');
  await writeFile(index, segments.map(segment => `file '${segment}'\n`).join(''));
  await mkdir(resolve(output, '..'), { recursive: true });
  await ffmpeg([
    '-f', 'concat', '-safe', '0', '-i', index, '-i', join(root, 'assets', 'onto-narracion-es-mx.mp3'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-af', 'apad',
    '-t', String(duration), '-metadata', 'title=Onto · Presentación de producto', '-metadata:s:a:0', 'language=spa',
    '-movflags', '+faststart', '-y', output,
  ]);
  console.log(output);
} finally {
  await browser?.close();
  await rm(scratch, { recursive: true, force: true });
}
