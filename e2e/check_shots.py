"""Second line against blank screens: checks the robot run's screenshots (App Pipeline/PLAYBOOK-qa.md).

    python3 check_shots.py <folder with the .png screenshots>

Sowplot's screens are text and coloured squares on a plain background, so what is measured is ink: the share of
pixels that differ clearly from the screen's own background colour. A screen that drew nothing (white, black or the
splash colour) has almost none; every real Sowplot screen has text. Prints every value; fails when an expected
screenshot is missing or a screen is below the floor.
"""
import sys
from collections import Counter
from pathlib import Path

from PIL import Image

# A blank or splash-only screen is below 0.005; the sparsest real screen (the empty garden) has a title, a card and tabs.
FLOOR = 0.01
EXPECTED = ['01-welcome', '02-frost', '03-garden', '04-bed-planted', '05-todo', '06-after-restart', '07-settings',
            '08-pro-locked', '09-after-delete', '10-new-bed', '11-ready-plan', '12-where-you-garden', '13-bed-with-dates',
            '14-every-date', '15-garden-next']


def ink(path):
    im = Image.open(path).convert('RGB')
    im.thumbnail((300, 650))
    px = list(im.getdata())
    bg = Counter(px).most_common(1)[0][0]
    far = sum(1 for p in px if abs(p[0] - bg[0]) + abs(p[1] - bg[1]) + abs(p[2] - bg[2]) > 60)
    return far / len(px)


def main():
    folder = Path(sys.argv[1])
    found = {p.stem: p for p in folder.rglob('*.png') if 'driver-died' not in str(p)}  # a robot-driver retry's first try is not this run's screen
    bad = []
    for name in EXPECTED:
        if name not in found:
            print(f'{name:26} MISSING')
            bad.append(f'{name}: no screenshot')
            continue
        share = ink(found[name])
        verdict = 'ok' if share >= FLOOR else f'BELOW {FLOOR:.2f}'
        print(f'{name:26} {share:.3f} {verdict}')
        if share < FLOOR:
            bad.append(f'{name}: ink {share:.3f}, needs {FLOOR:.2f} (blank screen?)')
    if bad:
        print('FAILED: ' + '; '.join(bad))
        sys.exit(1)
    print('Every expected screen was drawn.')


if __name__ == '__main__':
    main()
