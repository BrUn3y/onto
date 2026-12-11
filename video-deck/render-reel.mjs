// Render the 9:16 Onto reel with open captions and a separate, locally bundled voice track.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('.', import.meta.url));
const origin = new URL(process.argv[2] || 'http://127.0.0.1:4178/video-deck/');
const output = resolve(process.argv[3] || join(root, 'export', 'onto-reel.mp4'));
const scenes = JSON.parse(await readFile(join(root, 'reel-script.json'), 'utf8'));
const fps = 30;
const scratch = await mkdtemp(join(tmpdir(), 'onto-reel-'));
let browser;

function ffmpeg(args, input) {
  const proc = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], {
    stdio: [input ? 'pipe' : 'ignore', 'ignore', 'inherit'],
  });
  return Promise.all([
    once(proc, 'close').then(([code]) => { if (code !== 0) throw Error(`FFmpeg exited with code ${code}`); }),
    input ? pipeline(input, proc.stdin) : Promise.resolve(),
  ]);
}

try {
  browser = await chromium.launch(process.env.ONTO_RENDER_CHROME_CHANNEL ? { channel: process.env.ONTO_RENDER_CHROME_CHANNEL } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const response = await page.goto(new URL('reel.html', origin).href);
  if (!response?.ok()) throw Error(`Cannot load reel at ${origin}`);
  await page.evaluate(async () => {
    // The QR is initially hidden, so wait for its decode independently of layout.
    await Promise.all([...document.images].map(image => image.decode()));
    await document.fonts.ready;
  });

  const segments = [];
  let totalFrames = 0;
  for (const { id, cue } of scenes) {
    for (const [index, { seconds, text }] of cue.entries()) {
      const frameCount = Math.round(seconds * fps);
      if (frameCount < fps || Math.abs(frameCount - seconds * fps) > 1e-6) throw Error(`Invalid cue duration: ${seconds}`);
      totalFrames += frameCount;
      const animationFrames = 21;
      await page.evaluate(async ({ id, index, text }) => {
        const reel = document.querySelector('.reel');
        const caption = document.querySelector('#caption');
        reel.dataset.scene = id;
        for (const el of reel.querySelectorAll('.scene')) el.hidden = el.id !== id;
        const active = document.getElementById(id);
        for (const el of active.querySelectorAll('[data-from]')) el.style.visibility = Number(el.dataset.from) > index ? 'hidden' : '';
        caption.hidden = false;
        caption.textContent = text;
        await document.fonts.ready;
        const activeBox = active.getBoundingClientRect();
        const captionBox = caption.getBoundingClientRect();
        if (activeBox.bottom > captionBox.top - 10 || captionBox.bottom > innerHeight - 290) {
          throw Error(`${id}: content overlaps captions or falls outside the safe area`);
        }

        for (const animation of document.getAnimations()) animation.cancel();
        const targets = index === 0 ? [...active.querySelectorAll('.enter')].filter(el => getComputedStyle(el).visibility !== 'hidden') : [...active.querySelectorAll(`[data-from="${index}"]`)];
        const animations = targets.map((el, i) => {
          const animation = el.animate([{ opacity: .22, transform: 'translateY(16px)' }, { opacity: 1, transform: 'translateY(0)' }], {
            duration: 410, delay: i * 54, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both',
          });
          animation.pause();
          return animation;
        });
        window.ontoReelFrame = time => { for (const animation of animations) animation.currentTime = time; };
      }, { id, index, text });
      const segment = join(scratch, `${id}-${index}.mp4`);
      const samples = index === 0 || id === 'agent' ? animationFrames : 1;
      async function* images() {
        for (let i = 0; i < samples; i++) {
          await page.evaluate(time => window.ontoReelFrame(time), i * 1000 / fps);
          yield await page.screenshot({ type: 'jpeg', quality: 96 });
        }
      }
      await ffmpeg([
        '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
        '-vf', `scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,tpad=stop_mode=clone:stop_duration=${seconds}`,
        '-frames:v', String(frameCount), '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', segment,
      ], images());
      segments.push(segment);
      console.log(`${id} ${index + 1}/${cue.length} · ${seconds} s`);
    }
  }
  const index = join(scratch, 'segments.txt');
  await writeFile(index, segments.map(segment => `file '${segment}'\n`).join(''));
  await mkdir(dirname(output), { recursive: true });
  await ffmpeg([
    '-f', 'concat', '-safe', '0', '-i', index, '-i', join(root, 'assets', 'onto-reel-voz-es-mx.mp3'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-af', 'apad',
    '-t', String(totalFrames / fps), '-metadata', 'title=Onto · Tú lo pides. Tú eliges.', '-metadata:s:a:0', 'language=spa',
    '-movflags', '+faststart', '-y', output,
  ]);
  console.log(output);
} finally {
  await browser?.close();
  await rm(scratch, { recursive: true, force: true });
}
