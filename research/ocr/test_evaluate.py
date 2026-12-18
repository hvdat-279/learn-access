import tempfile
import unittest
from pathlib import Path
from evaluate import edit_distance, evaluate, normalize, read_records


class EvaluationTests(unittest.TestCase):
    def test_unicode_normalization_keeps_vietnamese_diacritics(self):
        self.assertEqual(normalize("a\u0301  b"), "á b")
        self.assertEqual(edit_distance("á", "a"), 1)

    def test_corpus_cer_is_weighted_by_reference_length(self):
        result = evaluate({"a": {"reference": "a"}, "b": {"reference": "abcd"}},
                          {"a": {"text": "x"}, "b": {"text": "abcd"}})
        self.assertEqual(result["cer"], 1 / 5)

    def test_missing_predictions_are_not_silently_dropped(self):
        result = evaluate({"a": {"reference": "abc"}}, {})
        self.assertEqual(result["cer"], 1)
        self.assertEqual(result["missingPredictions"], 1)

    def test_insertions_can_make_cer_exceed_one(self):
        self.assertEqual(evaluate({"a": {"reference": "a"}}, {"a": {"text": "abcd"}})["cer"], 3)

    def test_empty_reference_unknown_id_and_bad_latency_are_rejected(self):
        for references, predictions in [({}, {}), ({"a": {"reference": " "}}, {}),
            ({"a": {"reference": "a"}}, {"b": {"text": "b"}}),
            ({"a": {"reference": "a"}}, {"a": {"text": "a", "elapsedMs": -1}})]:
            with self.assertRaises(ValueError):
                evaluate(references, predictions)

    def test_duplicate_ids_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "duplicates.jsonl"
            path.write_text('{"id":"a"}\n{"id":"a"}\n', encoding="utf-8")
            with self.assertRaises(ValueError):
                read_records(path)


if __name__ == "__main__":
    unittest.main()
