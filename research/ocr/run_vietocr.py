"""Recognition-only pilot on manually cropped Vietnamese text lines.

Not a full-page OCR engine and not connected to the production mobile app.
VietOCR/PyTorch/Pillow and model weights are required separately.
"""
import argparse
import hashlib
import importlib.metadata
import json
import time
from pathlib import Path

from evaluate import read_records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="JSONL: id, image (cropped line), reference")
    parser.add_argument("output", type=Path, help="New prediction JSONL file; never overwrites")
    parser.add_argument("--config", type=Path, required=True, help="Complete local VietOCR YAML config")
    parser.add_argument("--weights", type=Path, required=True, help="Trusted local model weights")
    parser.add_argument("--device", default="cpu")
    args = parser.parse_args()
    samples = read_records(args.manifest)
    if args.output.exists():
        parser.error("Output already exists; choose a new filename")
    if not args.config.is_file() or not args.weights.is_file():
        parser.error("Provide local config and weights from the VietOCR project")
    images = {}
    for identifier, item in samples.items():
        if not isinstance(item.get("image"), str) or not item["image"]:
            parser.error(f"{identifier}: missing image path")
        image = args.manifest.parent / item["image"]
        if not image.is_file():
            parser.error(f"{identifier}: image not found: {image}")
        images[identifier] = image

    try:
        from PIL import Image, ImageOps
        from vietocr.tool.config import Cfg
        from vietocr.tool.predictor import Predictor
        import torch
    except ImportError as error:
        parser.error(f"Install the research dependencies described in README.md: {error}")

    config = Cfg.load_config_from_file(str(args.config))
    config["weights"] = str(args.weights.resolve())
    config["device"] = args.device
    config.setdefault("cnn", {})["pretrained"] = False
    model = Predictor(config)
    with args.weights.open("rb") as weights_stream:
        fingerprint = hashlib.file_digest(weights_stream, "sha256").hexdigest()
    config_hash = hashlib.sha256(args.config.read_bytes()).hexdigest()
    with torch.inference_mode(), args.output.open("x", encoding="utf-8") as stream:
        for identifier, image_path in images.items():
            with Image.open(image_path) as original:
                image = ImageOps.exif_transpose(original).convert("RGB")
                if args.device.startswith("cuda"):
                    torch.cuda.synchronize()
                start = time.perf_counter()
                text = model.predict(image)
                if args.device.startswith("cuda"):
                    torch.cuda.synchronize()
                elapsed = (time.perf_counter() - start) * 1000
            row = {"id": identifier, "text": text, "elapsedMs": elapsed,
                   "engine": "vietocr", "packageVersion": importlib.metadata.version("vietocr"),
                   "weightsSha256": fingerprint, "configSha256": config_hash,
                   "device": args.device, "scope": "cropped-line-recognition"}
            stream.write(json.dumps(row, ensure_ascii=False) + "\n")
            stream.flush()
    print(f"Wrote {len(samples)} predictions to {args.output}")


if __name__ == "__main__":
    main()
