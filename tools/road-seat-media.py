#!/usr/bin/env python3
"""Curate named road-seat gameplay videos into compact review media.

Only the supplied WebM recordings are decoded. ffmpeg samples the recordings
and Pillow assembles the compact GIF review copies; no synthetic frames or
rendered replacements are introduced.
"""
from __future__ import annotations
import argparse, json, re, shutil, subprocess, tempfile
from pathlib import Path
from PIL import Image

CLIPS = ('jeep-uphill', 'jeep-downhill', 'jeep-cross-road', 'tank-road',
         'infantry-road', 'jeep-occupant', 'jeep-npc-transitions')

def run(ffmpeg: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run([str(ffmpeg), '-hide_banner', '-loglevel', 'error', *args], check=True, text=True, capture_output=True)

def duration(ffmpeg: Path, video: Path) -> float:
    p = subprocess.run([str(ffmpeg), '-hide_banner', '-i', str(video)], text=True, capture_output=True)
    m = re.search(r'Duration: (\d+):(\d+):(\d+(?:\.\d+)?)', p.stderr)
    if not m: raise RuntimeError(f'could not read duration: {video}')
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])

def curate_set(ffmpeg: Path, source: Path, output: Path, trim: float, seconds: float) -> dict:
    report = {'source': str(source), 'output': str(output), 'ffmpeg': str(ffmpeg), 'trimSeconds': trim, 'clips': {}}
    for label in CLIPS:
        video = source / f'{label}.webm'
        if not video.exists():
            report['clips'][label] = {'missing': True}
            continue
        total = duration(ffmpeg, video)
        start = min(trim, max(0.0, total - .1))
        length = min(seconds, max(.1, total - start))
        target = output / label
        target.mkdir(parents=True, exist_ok=True)
        out_video = output / f'{label}.webm'
        shutil.copy2(video, out_video)
        # The first half-second removes browser/loader settling while keeping
        # the real RAF gameplay and transition motion that follows.
        gif = output / f'{label}.gif'
        # Decode through ffmpeg to PNG frames, then let Pillow assemble the
        # GIF. The bundled ffmpeg has no GIF muxer or palettegen filter.
        with tempfile.TemporaryDirectory(prefix='road-seat-') as frames_dir:
            frames_path = Path(frames_dir)
            run(ffmpeg, '-ss', f'{start:.3f}', '-t', f'{length:.3f}', '-i', str(video), '-vf', 'scale=w=640:h=360:flags=lanczos', '-r', '8', '-y', str(frames_path / '%05d.png'))
            frames = [Image.open(p).convert('P', palette=Image.Palette.ADAPTIVE, colors=128) for p in sorted(frames_path.glob('*.png'))]
            if not frames: raise RuntimeError(f'no decoded frames: {video}')
            frames[0].save(gif, save_all=True, append_images=frames[1:], duration=125, loop=0, optimize=True)
        stills = []
        for name, offset in (('start', 0), ('middle', length / 2), ('end', max(0, length - .05))):
            png = output / f'{label}-{name}.png'
            run(ffmpeg, '-ss', f'{start + offset:.3f}', '-i', str(video), '-frames:v', '1', '-vf', 'scale=w=640:h=360:flags=lanczos', '-y', str(png))
            stills.append(str(png))
        report['clips'][label] = {'durationSeconds': total, 'startSeconds': start, 'sampleSeconds': length, 'webm': str(out_video), 'gif': str(gif), 'stills': stills}
    return report

def curate(ffmpeg: Path, source: Path, output: Path, trim: float, seconds: float) -> dict:
    sets = [name for name in ('before', 'after') if (source / name).is_dir()]
    if not sets: sets = ['.']
    reports = {name: curate_set(ffmpeg, source / name, output / name if name != '.' else output, trim, seconds) for name in sets}
    report = {'source': str(source), 'output': str(output), 'sets': reports}
    (output / 'manifest.json').write_text(json.dumps(report, indent=2) + '\n')
    return report

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', type=Path, default=Path('/home/service/repos/autumn-front/preservation/overnight/integration/artifacts/road-seat'))
    ap.add_argument('--output', type=Path, default=Path('dist/evidence/road-seat'))
    ap.add_argument('--ffmpeg', type=Path, default=Path('/home/service/repos/autumn-front/.cache/playwright/ffmpeg-1011/ffmpeg-linux'))
    ap.add_argument('--trim', type=float, default=.5)
    ap.add_argument('--seconds', type=float, default=6.)
    args = ap.parse_args(); args.output.mkdir(parents=True, exist_ok=True)
    print(json.dumps(curate(args.ffmpeg, args.source, args.output, args.trim, args.seconds), indent=2))

if __name__ == '__main__': main()
