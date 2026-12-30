import ctypes
import importlib.util
import json
import os
import platform
import shutil
import subprocess
from pathlib import Path

import av
import torch

from backend.appDataBase.ApplicationSql import app_data_path


def get_memory_details():
    if os.name == "nt":
        class MemoryStatus(ctypes.Structure):
            _fields_ = [
                ("length", ctypes.c_ulong),
                ("memory_load", ctypes.c_ulong),
                ("total_physical", ctypes.c_ulonglong),
                ("available_physical", ctypes.c_ulonglong),
                ("total_page_file", ctypes.c_ulonglong),
                ("available_page_file", ctypes.c_ulonglong),
                ("total_virtual", ctypes.c_ulonglong),
                ("available_virtual", ctypes.c_ulonglong),
                ("available_extended_virtual", ctypes.c_ulonglong),
            ]

        memory = MemoryStatus()
        memory.length = ctypes.sizeof(MemoryStatus)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(memory)):
            return memory.total_physical, memory.available_physical
        return None, None

    try:
        page_size = os.sysconf("SC_PAGE_SIZE")
        total_pages = os.sysconf("SC_PHYS_PAGES")
        available_pages = os.sysconf("SC_AVPHYS_PAGES")
        return page_size * total_pages, page_size * available_pages
    except (KeyError, OSError, ValueError):
        return None, None


def get_cpu_name():
    cpu_name = platform.processor()
    if cpu_name:
        return cpu_name

    cpu_info_path = Path("/proc/cpuinfo")
    if cpu_info_path.is_file():
        for line in cpu_info_path.read_text(encoding="utf-8").splitlines():
            if line.lower().startswith(("model name", "hardware")):
                return line.split(":", 1)[-1].strip()

    return platform.machine() or "Unknown"


def get_ffmpeg_version():
    ffmpeg_path = shutil.which("ffmpeg")
    if not ffmpeg_path:
        return None

    try:
        result = subprocess.run(
            [ffmpeg_path, "-version"],
            capture_output=True,
            text=True,
            check=True,
            timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return "Installed (version unavailable)"

    return result.stdout.splitlines()[0].removeprefix("ffmpeg version ").split(" ")[0]


def get_model_manifest():
    manifest_path = Path(app_data_path) / "models_manifest.json"
    with manifest_path.open("r", encoding="utf-8") as manifest_file:
        return json.load(manifest_file)


def get_system_details():
    total_memory, available_memory = get_memory_details()
    memory_used = (
        total_memory - available_memory
        if total_memory is not None and available_memory is not None
        else None
    )
    memory_percent = (
        round(memory_used / total_memory * 100, 1) if total_memory else None
    )

    cuda_supported = torch.cuda.is_available()
    gpu_name = torch.cuda.get_device_name(0) if cuda_supported else None
    gpu_memory = torch.cuda.get_device_properties(0).total_memory if cuda_supported else None
    disk = shutil.disk_usage(app_data_path)
    model_manifest = get_model_manifest()
    ffmpeg_version = get_ffmpeg_version()
    whisper_available = importlib.util.find_spec("whisper") is not None

    return {
        "system": {
            "operating_system": platform.platform(),
            "architecture": platform.machine(),
            "cpu": get_cpu_name(),
            "logical_processors": os.cpu_count(),
            "memory_total_bytes": total_memory,
            "memory_used_bytes": memory_used,
            "memory_percent_used": memory_percent,
        },
        "gpu": {
            "detected": cuda_supported,
            "name": gpu_name,
            "cuda_supported": cuda_supported,
            "cuda_version": torch.version.cuda,
            "vram_total_bytes": gpu_memory,
            "active_compute_device": "cuda:0" if cuda_supported else "cpu",
        },
        "storage": {
            "app_data_path": str(app_data_path),
            "model_cache_path": str(Path(app_data_path) / "models"),
            "default_export_directory": str(
                Path.home() / "Videos" / "LinguSync_Outputs"
            ),
            "total_bytes": disk.total,
            "used_bytes": disk.used,
            "free_bytes": disk.free,
            "percent_used": round(disk.used / disk.total * 100, 1)
            if disk.total
            else None,
        },
        "dependencies": [
            {
                "name": "Python",
                "available": True,
                "version": platform.python_version(),
            },
            {
                "name": "PyTorch",
                "available": True,
                "version": torch.__version__,
            },
            {
                "name": "CUDA Runtime",
                "available": torch.version.cuda is not None,
                "version": torch.version.cuda or "Not included in this PyTorch build",
            },
            {
                "name": "FFmpeg",
                "available": ffmpeg_version is not None,
                "version": ffmpeg_version,
            },
            {
                "name": "PyAV",
                "available": True,
                "version": av.__version__,
            },
            {
                "name": "Whisper STT",
                "available": whisper_available,
                "version": "Installed" if whisper_available else None,
            },
        ],
        "model_manifest": model_manifest,
        "pipeline": {
            "speech_to_text": "Whisper Small",
            "translation": "NLLB-200 1.3B",
            "text_to_speech": "OuteTTS 0.2 500M",
            "compute_device": "CUDA" if cuda_supported else "CPU",
        },
    }
