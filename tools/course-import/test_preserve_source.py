"""Offline original-preservation tests; no geodata or hardware access."""
import importlib.util
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import sys

sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location('fetch_gpx',Path(__file__).with_name('fetch_gpx.py'))
fetch=importlib.util.module_from_spec(spec);spec.loader.exec_module(fetch)

class OriginalSourceTests(unittest.TestCase):
    def test_bytes_and_hash_are_preserved_and_different_original_is_rejected(self):
        with tempfile.TemporaryDirectory(prefix='mtb-gpx-preserve-') as temporary:
            root=Path(temporary).resolve();work=root/'private';out=root/'course';work.mkdir();out.mkdir()
            source=root/'input.gpx';content=b'<?xml version="1.0"?>\r\n<gpx>exact original</gpx>\r\n';source.write_bytes(content)
            data,digest=fetch.preserve_source(source,work,out)
            self.assertEqual(data,content);self.assertEqual(digest,hashlib.sha256(content).hexdigest())
            self.assertEqual((work/'original.gpx').read_bytes(),content);self.assertFalse((out/'original.gpx').exists())
            self.assertEqual(fetch.preserve_source(source,work,out),(data,digest))
            source.write_bytes(b'changed GPX')
            with self.assertRaises(ValueError):fetch.preserve_source(source,work,out)
            self.assertEqual((work/'original.gpx').read_bytes(),content)

    def test_manifest_mismatch_and_public_work_folder_are_rejected(self):
        with tempfile.TemporaryDirectory(prefix='mtb-gpx-preserve-') as temporary:
            root=Path(temporary).resolve();work=root/'private';out=root/'course';work.mkdir();out.mkdir()
            source=root/'input.gpx';source.write_bytes(b'<gpx/>')
            (work/'manifest.json').write_text(json.dumps({'inputSha256':'different'}),encoding='utf-8')
            with self.assertRaises(ValueError):fetch.preserve_source(source,work,out)
            self.assertFalse((work/'original.gpx').exists())
            nested=out/'work';nested.mkdir()
            with self.assertRaises(ValueError):fetch.preserve_source(source,nested,out)
            with self.assertRaises(ValueError):fetch.preserve_source(source,out,out)

if __name__=='__main__':unittest.main()
