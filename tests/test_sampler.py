import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from monitoring.collector import collector
from monitoring.samplers.unix import sample


class SamplerTest(unittest.TestCase):
    @patch.object(sample.shutil, "which", return_value=None)
    def test_host_without_nvidia(self, _which):
        data = sample.sample()
        self.assertNotIn("gpu_pct", data)
        self.assertTrue(0 <= data["cpu_pct"] <= 100)
        self.assertTrue(0 <= data["ram_free_bytes"] <= data["ram_total_bytes"])
        self.assertGreater(data["disk_root_total_bytes"], 0)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "current.json"
            path.write_text(json.dumps(data))
            with patch.object(collector.urllib.request, "urlopen", side_effect=OSError):
                metrics = collector.metrics(path, "http://unused")
                self.assertIn(b"monitor_sampler_up 1", metrics)
                self.assertIn(b"monitor_disk_root_total_bytes", metrics)
                self.assertIn(b"monitor_ollama_up 0", metrics)
                data["ts"] = 0
                path.write_text(json.dumps(data))
                self.assertIn(b"monitor_sampler_up 0", collector.metrics(path, "http://unused"))

    @patch.object(sample.shutil, "which", return_value="/usr/bin/nvidia-smi")
    @patch.object(sample.subprocess, "check_output", return_value="12, 50, 256, 65, [N/A]")
    def test_partial_gpu_readings(self, _output, _which):
        self.assertEqual(sample.gpu_stats(), {
            "gpu_pct": 12, "used_mib": 50, "total_mib": 256, "temp": 65,
        })
