"""Bake Vault Rush opaque sRGB mip chains. Requires Pillow and ispc_texcomp==1.0.1."""
from pathlib import Path
from PIL import Image
import ispc_texcomp as codec

root = Path(__file__).resolve().parents[2] / 'public/vault/tex'
encoders = {
    'astc': (codec.compress_blocks_astc, codec.ASTCEncSettings.from_profile('fast', 4, 4)),
    'bc7': (codec.compress_blocks_bc7, codec.BC7EncSettings.from_profile('basic')),
}

for name in ('rock', 'grass', 'wood', 'paver', 'panel'):
    image = Image.open(root / (name + '.webp')).convert('RGBA').transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    assert image.size == (512, 512)
    for fmt, (encode, settings) in encoders.items():
        with (root / f'{name}.{fmt}.bin').open('wb') as out:
            for i in range(10):
                size = 512 >> i
                tile = image.resize((size, size), Image.Resampling.LANCZOS)
                if size < 4:
                    # Even the smallest mip occupies one complete block.
                    padded = Image.new('RGBA', (4, 4))
                    padded.paste(tile)
                    tile = padded
                data = encode(codec.RGBASurface(tile.tobytes(), *tile.size), settings)
                assert len(data) == max(4, size) ** 2
                out.write(data)
