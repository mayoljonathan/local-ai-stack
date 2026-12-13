"""Run on the macOS or Linux host, outside the Docker VM."""
import fcntl
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

import psutil

DIRECTORY = Path(__file__).resolve().parents[3] / "data" / "monitoring"


def gpu_stats():
    if not shutil.which("nvidia-smi"):
        return {}
    try:
        row = subprocess.check_output(
            ["nvidia-smi", "-i", "0",
             "--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw",
             "--format=csv,noheader,nounits"],
            text=True, timeout=3, stderr=subprocess.DEVNULL,
        )
    except (OSError, subprocess.SubprocessError):
        return {}
    stats = {}
    for key, value in zip(("gpu_pct", "used_mib", "total_mib", "temp", "watts"), row.split(",")):
        try:
            stats[key] = float(value)
        except ValueError:
            continue
    return stats


def sample():
    ram = psutil.virtual_memory()
    disk = psutil.disk_usage("/")
    return {
        "ts": int(time.time()),
        "sampler_pid": os.getpid(),
        "cpu_pct": psutil.cpu_percent(interval=1),
        "ram_pct": ram.percent,
        "ram_total_bytes": ram.total,
        "ram_free_bytes": ram.available,
        "disk_root_total_bytes": disk.total,
        "disk_root_free_bytes": disk.free,
        "uptime_seconds": max(0, int(time.time() - psutil.boot_time())),
        **gpu_stats(),
    }


def main():
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    with (DIRECTORY / "sampler.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit("Another sampler is already running")
        pending = DIRECTORY / "pending.json"
        while True:
            start = time.monotonic()
            pending.write_text(json.dumps(sample()), encoding="utf-8")
            pending.replace(DIRECTORY / "current.json")
            time.sleep(max(0, 5 - (time.monotonic() - start)))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
