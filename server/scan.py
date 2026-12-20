"""Single-use converter for fictional health scans. stdin/stdout are binary pipes."""

import math
import sys
from io import BytesIO

from PIL import Image, ImageOps

MAX_EDGE = 2400
Image.MAX_IMAGE_PIXELS = 16_000_000


def photo(data):
    with Image.open(BytesIO(data), formats=("JPEG", "PNG")) as original:
        if (
            original.width * original.height > Image.MAX_IMAGE_PIXELS
            or original.n_frames != 1
        ):
            raise ValueError
        original.thumbnail((MAX_EDGE, MAX_EDGE))
        image = ImageOps.exif_transpose(original).convert("RGBA")
        # Composite onto a fresh canvas so source tags and transparent text aren't retained.
        result = Image.new("RGB", image.size, "white")
        result.paste(image, mask=image.getchannel("A"))
        out = BytesIO()
        result.save(out, "JPEG", quality=92, subsampling=0)
        return out.getvalue()


def pages(data):
    import pypdfium2 as pdfium

    images = []
    with pdfium.PdfDocument(data) as doc:
        if not 1 <= len(doc) <= 6:
            raise ValueError
        for page in doc:
            width, height = page.get_size()
            if not all(math.isfinite(v) and 1 <= v <= 14400 for v in (width, height)):
                raise ValueError
            bitmap = page.render(
                scale=min(2.5, 2000 / max(width, height)), draw_annots=True
            )
            images.append(bitmap.to_pil().convert("RGB"))
            bitmap.close()
            page.close()
    out = BytesIO()
    images[0].save(
        out, "PDF", resolution=180, quality=92, save_all=True, append_images=images[1:]
    )
    return out.getvalue()


if __name__ == "__main__":
    # Parent discards stderr and maps conversion failure to a generic validation error.
    raw = sys.stdin.buffer.read()
    scan = pages(raw) if raw.startswith(b"%PDF-") else photo(raw)
    if len(scan) > 5 * 1024 * 1024:
        sys.exit(2)
    sys.stdout.buffer.write(scan)
