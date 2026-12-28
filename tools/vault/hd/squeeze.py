# python squeeze.py DIR     re-compresses DIR/*.bin with zopfli: same contents, smaller gzip
import glob, gzip, os, sys
from multiprocessing import Pool
import zopfli.gzip


def squeeze(path):
    old = open(path, 'rb').read(); raw = gzip.decompress(old)
    new = zopfli.gzip.compress(raw, numiterations=5)
    assert gzip.decompress(new) == raw
    if len(new) < len(old): open(path, 'wb').write(new)
    return f'{os.path.basename(path)} {len(old) >> 10} -> {min(len(new), len(old)) >> 10} KB'


if __name__ == '__main__':
    with Pool(3) as pool:
        for line in pool.imap(squeeze, sorted(glob.glob(sys.argv[1] + '/*.bin'), key=os.path.getsize, reverse=True)): print(line, flush=True)
