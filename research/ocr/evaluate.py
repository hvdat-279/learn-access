"""Evaluate independently transcribed pages/lines against OCR JSONL predictions.

This measures recognition, not citation correctness or downstream learning.
Uses only the Python standard library; missing predictions count as deletions.
"""
import argparse
import json
import math
import statistics
import unicodedata
from pathlib import Path


def normalize(text):
    return " ".join(unicodedata.normalize("NFC", text).split())


def edit_distance(reference, prediction):
    previous = list(range(len(prediction) + 1))
    for i, left in enumerate(reference, 1):
        current = [i]
        for j, right in enumerate(prediction, 1):
            current.append(min(current[-1] + 1, previous[j] + 1,
                               previous[j - 1] + (left != right)))
        previous = current
    return previous[-1]


def read_records(path):
    records = {}
    with Path(path).open(encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            item = json.loads(line)
            if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not item["id"]:
                raise ValueError(f"{path}:{line_number}: missing string id")
            if item["id"] in records:
                raise ValueError(f"{path}:{line_number}: duplicate id {item['id']}")
            records[item["id"]] = item
    if not records:
        raise ValueError(f"{path}: empty dataset")
    return records


def evaluate(references, predictions):
    if not references:
        raise ValueError("Reference dataset is empty")
    extra = predictions.keys() - references.keys()
    if extra:
        raise ValueError(f"Predictions contain unknown IDs: {sorted(extra)}")
    rows, times = [], []
    total_chars = total_words = char_errors = word_errors = 0
    for identifier, sample in references.items():
        reference = sample.get("reference")
        prediction = predictions.get(identifier, {}).get("text", "")
        if not isinstance(reference, str) or not normalize(reference):
            raise ValueError(f"{identifier}: reference must be a non-empty string")
        if not isinstance(prediction, str):
            raise ValueError(f"{identifier}: prediction must be a string")
        reference, prediction = normalize(reference), normalize(prediction)
        ce = edit_distance(reference, prediction)
        we = edit_distance(reference.split(), prediction.split())
        total_chars += len(reference)
        total_words += len(reference.split())
        char_errors += ce
        word_errors += we
        latency = predictions.get(identifier, {}).get("elapsedMs")
        if latency is not None:
            if isinstance(latency, bool) or not isinstance(latency, (int, float)) or not math.isfinite(latency) or latency < 0:
                raise ValueError(f"{identifier}: invalid elapsedMs")
            times.append(latency)
        rows.append({"id": identifier, "cer": ce / len(reference),
                     "wer": we / len(reference.split()), "missing": identifier not in predictions})
    return {
        "samples": len(rows), "predictedSamples": len(predictions),
        "missingPredictions": len(references.keys() - predictions.keys()),
        "cer": char_errors / total_chars, "wer": word_errors / total_words,
        "characterErrors": char_errors, "referenceCharacters": total_chars,
        "timedSamples": len(times),
        "meanElapsedMs": statistics.mean(times) if times else None,
        "normalization": "Unicode NFC; collapse whitespace; preserve case and Vietnamese diacritics",
        "perSample": rows,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references", type=Path)
    parser.add_argument("predictions", type=Path)
    args = parser.parse_args()
    try:
        result = evaluate(read_records(args.references), read_records(args.predictions))
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
