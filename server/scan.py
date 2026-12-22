"""Single-use converter for fictional health scans. stdin/stdout are binary pipes."""

import math
import os
import struct
import sys
from io import BytesIO

# OpenCV checks dimensions before allocating decoded pixels.
os.environ["OPENCV_IO_MAX_IMAGE_PIXELS"] = "16000000"
import cv2
import numpy as np
import pypdfium2 as pdfium

MAX_EDGE = 2400
MAX_PIXELS = 16_000_000
PNG = b"\x89PNG\r\n\x1a\n"


def png_orientation(data):
    """Validate PNG framing, reject animation, and read optional TIFF orientation."""
    pos = 8
    orientation = 1
    while pos + 12 <= len(data):
        size, kind = struct.unpack_from(">I4s", data, pos)
        end = pos + 12 + size
        if end > len(data) or kind == b"acTL":
            raise ValueError
        if kind == b"eXIf":
            exif = data[pos + 8 : end - 4]
            try:
                order = "<" if exif[:2] == b"II" else ">"
                if (
                    exif[:2] not in (b"II", b"MM")
                    or struct.unpack_from(order + "H", exif, 2)[0] != 42
                ):
                    raise ValueError
                offset = struct.unpack_from(order + "I", exif, 4)[0]
                count = struct.unpack_from(order + "H", exif, offset)[0]
                for index in range(count):
                    tag, typ, length = struct.unpack_from(
                        order + "HHI", exif, offset + 2 + 12 * index
                    )
                    if tag == 274 and typ == 3 and length == 1:
                        orientation = struct.unpack_from(
                            order + "H", exif, offset + 10 + 12 * index
                        )[0]
                        break
            except (struct.error, ValueError):
                raise ValueError from None
        if kind == b"IEND":
            return orientation
        pos = end
    raise ValueError


def encode_jpeg(image):
    ok, result = cv2.imencode(
        ".jpg",
        image,
        [
            cv2.IMWRITE_JPEG_QUALITY,
            92,
            cv2.IMWRITE_JPEG_SAMPLING_FACTOR,
            cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444,
        ],
    )
    if not ok:
        raise ValueError
    return result.tobytes()


def photo(data):
    if data.startswith(PNG):
        orientation = png_orientation(data)
        image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    elif data.startswith(b"\xff\xd8\xff"):
        orientation = 1  # IMREAD_COLOR applies JPEG EXIF orientation.
        image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    else:
        raise ValueError
    if image is None or image.shape[0] * image.shape[1] > MAX_PIXELS:
        raise ValueError
    if image.dtype == np.uint16:
        image = (image >> 8).astype(np.uint8)
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    elif image.shape[2] == 4:
        alpha = image[:, :, 3:4].astype(np.uint16)
        pixels = image[:, :, :3].astype(np.uint16)
        image = ((pixels * alpha + 255 * (255 - alpha) + 127) // 255).astype(np.uint8)
    if orientation in (2, 3, 4):
        image = cv2.flip(image, {2: 1, 3: -1, 4: 0}[orientation])
    elif orientation in (5, 6, 7, 8):
        image = cv2.transpose(image)
        if orientation != 5:
            image = cv2.flip(image, {6: 1, 7: -1, 8: 0}[orientation])
    height, width = image.shape[:2]
    scale = min(1, MAX_EDGE / max(height, width))
    if scale < 1:
        image = cv2.resize(
            image,
            (max(1, round(width * scale)), max(1, round(height * scale))),
            interpolation=cv2.INTER_AREA,
        )
    return encode_jpeg(image)


def append_page(doc, image):
    height, width = image.shape[:2]
    page = doc.new_page(width * 72 / 180, height * 72 / 180)
    obj = pdfium.PdfImage.new(doc)
    obj.load_jpeg(BytesIO(encode_jpeg(image)), inline=True)
    obj.set_matrix(pdfium.PdfMatrix().scale(width * 72 / 180, height * 72 / 180))
    page.insert_obj(obj)
    page.gen_content()
    page.close()


def pages(data):
    out = BytesIO()
    with pdfium.PdfDocument(data) as doc, pdfium.PdfDocument.new() as flattened:
        if not 1 <= len(doc) <= 6:
            raise ValueError
        for page in doc:
            width, height = page.get_size()
            if not all(math.isfinite(v) and 1 <= v <= 14400 for v in (width, height)):
                raise ValueError
            bitmap = page.render(
                scale=min(2.5, 2000 / max(width, height)), draw_annots=True
            )
            append_page(flattened, bitmap.to_numpy())
            bitmap.close()
            page.close()
        flattened.save(out)
    return out.getvalue()


if __name__ == "__main__":
    raw = sys.stdin.buffer.read()
    scan = pages(raw) if raw.startswith(b"%PDF-") else photo(raw)
    if len(scan) > 5 * 1024 * 1024:
        sys.exit(2)
    sys.stdout.buffer.write(scan)
