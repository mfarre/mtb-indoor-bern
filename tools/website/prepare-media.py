"""Derive small landing-page assets from the already published renderer captures."""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--ffmpeg', default='ffmpeg')
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
images = root / 'docs/images'
out = root / 'docs/site'
out.mkdir(parents=True, exist_ok=True)
sources = {
    'gurten': images / 'trail-feel-reviewed-sections.mp4',
    'scenery': images / 'course-scenery-reviewed-sections.mp4',
}

def render(source, seconds, filters, extra, target):
    subprocess.run([args.ffmpeg, '-hide_banner', '-loglevel', 'error', '-y',
        '-ss', str(seconds), '-i', str(source), '-vf', filters,
        *extra, str(out / target)], check=True)

render(sources['gurten'], 26, 'crop=960:540:0:44',
    ['-t', '6', '-an', '-c:v', 'libx264', '-crf', '25', '-preset', 'medium',
     '-pix_fmt', 'yuv420p', '-movflags', '+faststart'], 'gurten-loop.mp4')
for name, source, seconds, crop in [
    ('gurten', sources['gurten'], 28, 'crop=960:540:0:44'),
    ('dentenberg', sources['gurten'], 11, 'crop=960:540:0:44'),
    ('uetliberg', sources['scenery'], 9, 'crop=960:540:0:56'),
    ('eiger', sources['scenery'], 15, 'crop=960:540:0:56'),
]:
    render(source, seconds, crop, ['-frames:v', '1', '-c:v', 'libwebp', '-quality', '85'], name+'.webp')

manifest = {
    'method': 'Unaltered simulator imagery excerpted from published offline renderer captures. Only the review caption bands are cropped; no generated scenery. Not a real-time frame-rate or hardware test.',
    'hero': {'start_seconds': 26, 'duration_seconds': 6, 'crop': [960, 540, 0, 44]},
    'posters': {'gurten': 28, 'dentenberg': 11, 'uetliberg': 9, 'eiger': 15},
    'sources': [{'path': p.relative_to(root).as_posix(), 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in sources.values()],
    'assets': [{'path': p.relative_to(root).as_posix(), 'bytes': p.stat().st_size, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(out.iterdir()) if p.suffix in {'.webp', '.mp4'}],
}
(out / 'media.json').write_text(json.dumps(manifest, indent=2)+'\n', encoding='utf-8')
print(json.dumps(manifest))
