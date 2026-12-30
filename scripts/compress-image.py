#!/usr/bin/env python3
"""把插画 / 截图压成适合网页的体积（WebP 优先，保留原图）。

用法（本机 `python` 是 3.13 没装 Pillow，用 `py -3.9`）：
  py -3.9 scripts/compress-image.py assets/images/dream.png
  py -3.9 scripts/compress-image.py a.png b.png --quality 85 --force
  py -3.9 scripts/compress-image.py "assets/images/*.png" --format jpeg
  py -3.9 scripts/compress-image.py dream.png --max-width 1600 --out-dir out

规则：
- 默认输出同名 .webp（q88），写在源文件旁边，不覆盖源文件、不删源文件。
- 不动分辨率；--max-width 只在原图更宽时才等比缩小（一般不推荐，颗粒会糊）。
- 编码结果不比源文件小就跳过并提示（除非 --force）。
- 打印 前/后 体积、压缩比、PSNR；PSNR > 40 dB 基本看不出差别。

依赖：Pillow（`pip install pillow`）。
"""
from __future__ import annotations

import argparse
import glob
import io
import math
import os
import sys

try:
    from PIL import Image, ImageChops, ImageStat
except ImportError:  # pragma: no cover - 仅作使用提示
    sys.exit("缺少 Pillow。试试：py -3.9 scripts/compress-image.py ...（或 pip install pillow）")

FORMATS = {
    "webp": (".webp", {}),
    "jpeg": (".jpg", {}),
    "png": (".png", {}),
}


def human(n: int) -> str:
    if n >= 1024 * 1024:
        return f"{n / 1024 / 1024:.2f} MB"
    return f"{n / 1024:.0f} KB"


def prepare(im: Image.Image, fmt: str) -> Image.Image:
    """按输出格式整理通道：WebP/PNG 保留透明，JPEG 没有透明通道就垫在游戏底色 #05070a 上。"""
    alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    if fmt == "jpeg":
        if alpha:
            rgba = im.convert("RGBA")
            bg = Image.new("RGB", rgba.size, (5, 7, 10))
            bg.paste(rgba, mask=rgba.getchannel("A"))
            return bg
        return im.convert("RGB")
    return im.convert("RGBA") if alpha else im.convert("RGB")


def psnr(a: Image.Image, b: Image.Image) -> float:
    """两图逐像素 MSE 换算成 PSNR（dB）。用 rms 算，不依赖 numpy。"""
    if a.size != b.size:
        b = b.resize(a.size, Image.LANCZOS)
    # 有透明通道的图先垫到游戏底色上再比，否则透明区的 RGB 漂移会把 PSNR 拉得很低、没有参考意义。
    diff = ImageChops.difference(prepare(a, "jpeg"), prepare(b, "jpeg"))
    rms = ImageStat.Stat(diff).rms  # 每通道 sqrt(mean(diff^2))
    mse = sum(v * v for v in rms) / len(rms)
    if mse == 0:
        return float("inf")
    return 10 * math.log10(255 * 255 / mse)


def encode(im: Image.Image, fmt: str, quality: int) -> bytes:
    buf = io.BytesIO()
    if fmt == "webp":
        im.save(buf, "WEBP", quality=quality, method=6)
    elif fmt == "jpeg":
        im.save(buf, "JPEG", quality=quality, optimize=True, progressive=True)
    elif fmt == "png":
        im.save(buf, "PNG", optimize=True)
    else:
        raise ValueError(f"不支持的格式: {fmt}")
    return buf.getvalue()


def expand(paths: list[str]) -> list[str]:
    out: list[str] = []
    for p in paths:
        if any(ch in p for ch in "*?["):
            hits = sorted(glob.glob(p))
            if not hits:
                print(f"[skip] 没有匹配: {p}", file=sys.stderr)
            out.extend(hits)
        else:
            out.append(p)
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description="把图片压成适合网页的体积（默认 WebP q88，保留原图）")
    ap.add_argument("inputs", nargs="+", help="图片路径，支持通配符（记得加引号）")
    ap.add_argument("--format", choices=sorted(FORMATS), default="webp", help="输出格式（默认 webp）")
    ap.add_argument("-q", "--quality", type=int, default=88, help="质量 1-100（默认 88；PNG 忽略）")
    ap.add_argument("--max-width", type=int, default=0, help="仅当原图更宽时等比缩到该宽度（默认不缩）")
    ap.add_argument("--out-dir", default="", help="输出目录（默认与源文件同目录）")
    ap.add_argument("--force", action="store_true", help="覆盖已存在的输出；结果更大也照写")
    args = ap.parse_args()

    ext, _ = FORMATS[args.format]
    files = expand(args.inputs)
    if not files:
        return 1
    if args.out_dir:
        os.makedirs(args.out_dir, exist_ok=True)

    done = 0
    for src in files:
        if not os.path.isfile(src):
            print(f"[skip] 不存在: {src}", file=sys.stderr)
            continue
        base = os.path.splitext(os.path.basename(src))[0]
        dst = os.path.join(args.out_dir or os.path.dirname(src), base + ext)
        if os.path.abspath(dst) == os.path.abspath(src):
            print(f"[skip] 输出会覆盖源文件（换 --format 或 --out-dir）: {src}", file=sys.stderr)
            continue
        if os.path.exists(dst) and not args.force:
            print(f"[skip] 已存在（加 --force 覆盖）: {dst}")
            continue

        with Image.open(src) as raw:
            raw.load()
            im = prepare(raw, args.format)
            im.load()
        if args.max_width and im.width > args.max_width:
            h = round(im.height * args.max_width / im.width)
            im = im.resize((args.max_width, h), Image.LANCZOS)
        data = encode(im, args.format, args.quality)
        src_size = os.path.getsize(src)
        if len(data) >= src_size and not args.force:
            print(f"[skip] 压完反而更大（{human(len(data))} >= {human(src_size)}），不写: {src}")
            continue

        with open(dst, "wb") as fh:
            fh.write(data)
        with Image.open(io.BytesIO(data)) as back:
            score = psnr(im, back)
        ratio = (1 - len(data) / src_size) * 100
        print(
            f"{src}  {human(src_size)} -> {dst}  {human(len(data))}  (-{ratio:.1f}%)  "
            f"{im.width}x{im.height}  PSNR {'inf' if math.isinf(score) else f'{score:.1f}'} dB"
        )
        done += 1

    print(f"完成 {done}/{len(files)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
