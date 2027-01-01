"""Compare matching 844x390 web and Unity replays. Requires Pillow.
Usage: python3 visual_check.py WEB BEFORE AFTER > measurements.csv
Pass the unchanged original web PNGs and the two Metal capture directories.
"""
import csv
from pathlib import Path
import sys
from PIL import Image, ImageChops, ImageStat

# Coordinates are exclusive at right and bottom. Keep these fixed between runs.
CASES = {
    'crown-clash': {
        'c00-lobby': None, 'c01-arrange': (280, 2, 640, 52),
        'c02-placed': None, 'c03-ready': None, 'c04-calls': None,
        'c05-locked': None, 'c06-first': (44, 88, 200, 270),
        'c07-second': (44, 88, 200, 270), 'c08-third': (44, 88, 200, 270),
        'c09-final': (55, 140, 175, 300), 'c10-redeal': None,
    },
    'last-train': {
        't00-lobby': None, 't04-night1': (317, 60, 481, 136),
        't04b-patrol': None, 't05-night2': (317, 60, 481, 136),
        't08-discussion': None, 't09-voting': None, 't12-finished': None,
    },
}


def load(path):
    with Image.open(path) as source:
        if source.size != (844, 390):
            raise ValueError(f'{path} must be 844x390')
        image = source.convert('RGB')
        if max(ImageStat.Stat(image).stddev) < 1:
            raise ValueError(f'Blank frame in {path}')
        return image


def error(reference, frame, box):
    delta = ImageChops.difference(reference, frame)
    return sum(ImageStat.Stat(delta.crop(box) if box else delta).mean) / 3


def check(game, web, old, new):
    rows = []
    for name, box in CASES[game].items():
        ref, before, after = [load(root / (name + '.png')) for root in (web, old, new)]
        for label, region in [('frame', None), ('region', box)]:
            if label == 'region' and region is None:
                continue
            a, b = error(ref, before, region), error(ref, after, region)
            # A review threshold in 8-bit channel levels, not a parity percentage.
            limit = 1.0 if region else 0.5
            status = 'review' if b > a + limit else 'closer' if b < a - limit else 'stable'
            rows.append([name, label, round(a, 3), round(b, 3), status])
    return rows


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    game = Path(__file__).resolve().parent.parent.name
    rows = check(game, *map(Path, sys.argv[1:]))
    out = csv.writer(sys.stdout, lineterminator=chr(10))
    out.writerow(['checkpoint', 'area', 'before_mae', 'after_mae', 'status'])
    out.writerows(rows)
    sys.exit(1 if any(row[-1] == 'review' for row in rows) else 0)
