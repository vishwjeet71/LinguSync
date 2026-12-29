"""
This file was entirely AI-generated.
"""

import hashlib
import os
import tempfile
import threading
from fractions import Fraction
from pathlib import Path

import av

from backend.appDataBase.ApplicationSql import app_data_path

_preview_lock = threading.Lock()


def create_browser_preview(source_path: str | Path) -> tuple[Path, str]:
    source = Path(source_path).resolve(strict=True)
    source_stat = source.stat()
    cache_key = hashlib.sha256(
        f"v2:{source}:{source_stat.st_size}:{source_stat.st_mtime_ns}".encode()
    ).hexdigest()
    cache_dir = app_data_path / "media_previews"
    cache_dir.mkdir(parents=True, exist_ok=True)

    with _preview_lock, av.open(str(source)) as input_container:
        video_input = next(iter(input_container.streams.video), None)
        audio_input = next(iter(input_container.streams.audio), None)
        if video_input is None and audio_input is None:
            raise ValueError("The selected file contains no playable audio or video.")

        is_video = video_input is not None
        extension = "webm" if is_video else "mp3"
        media_type = "video/webm" if is_video else "audio/mpeg"
        preview_path = cache_dir / f"{cache_key}.{extension}"
        if preview_path.is_file() and preview_path.stat().st_size > 0:
            return preview_path, media_type

        file_descriptor, temporary_name = tempfile.mkstemp(
            prefix=f".{cache_key}.",
            suffix=f".{extension}",
            dir=cache_dir,
        )
        os.close(file_descriptor)
        temporary_path = Path(temporary_name)

        try:
            with av.open(
                str(temporary_path),
                mode="w",
                format="webm" if is_video else "mp3",
            ) as output_container:
                output_streams = []
                video_output = None
                audio_output = None
                audio_resampler = None

                if video_input is not None:
                    rate = (
                        video_input.average_rate
                        or video_input.guessed_rate
                        or Fraction(30, 1)
                    )
                    video_output = output_container.add_stream("libvpx", rate=rate)
                    source_width = video_input.codec_context.width
                    source_height = video_input.codec_context.height
                    scale = min(1, 1280 / max(source_width, source_height))
                    video_output.width = max(2, int(source_width * scale) & ~1)
                    video_output.height = max(2, int(source_height * scale) & ~1)
                    video_output.pix_fmt = "yuv420p"
                    video_output.options = {
                        "deadline": "good",
                        "cpu-used": "2",
                        "crf": "22",
                        "b": "0",
                    }
                    output_streams.append(video_output)

                if audio_input is not None:
                    channel_count = (
                        len(audio_input.layout.channels) if audio_input.layout else 1
                    )
                    layout = "stereo" if channel_count > 1 else "mono"
                    if is_video:
                        audio_output = output_container.add_stream(
                            "libopus", rate=48000
                        )
                        audio_output.layout = layout
                        audio_resampler = av.AudioResampler(
                            format=audio_output.format.name,
                            layout=audio_output.layout.name,
                            rate=48000,
                        )
                    else:
                        rate = audio_input.rate or 44100
                        audio_output = output_container.add_stream(
                            "libmp3lame", rate=rate
                        )
                        audio_output.bit_rate = 192000
                        audio_output.layout = layout
                        audio_resampler = av.AudioResampler(
                            format=audio_output.format.name,
                            layout=audio_output.layout.name,
                            rate=rate,
                        )
                    output_streams.append(audio_output)

                input_streams = [
                    stream for stream in (video_input, audio_input) if stream
                ]
                for frame in input_container.decode(*input_streams):
                    if isinstance(frame, av.VideoFrame):
                        frame = frame.reformat(
                            width=video_output.width,
                            height=video_output.height,
                            format="yuv420p",
                        )
                        packets = video_output.encode(frame)
                    else:
                        packets = []
                        for resampled_frame in audio_resampler.resample(frame):
                            packets.extend(audio_output.encode(resampled_frame))
                    for packet in packets:
                        output_container.mux(packet)

                if audio_resampler is not None:
                    for resampled_frame in audio_resampler.resample(None):
                        for packet in audio_output.encode(resampled_frame):
                            output_container.mux(packet)

                for stream in output_streams:
                    for packet in stream.encode():
                        output_container.mux(packet)

            if temporary_path.stat().st_size == 0:
                raise ValueError("The selected file did not produce playable media.")
            os.replace(temporary_path, preview_path)
        finally:
            temporary_path.unlink(missing_ok=True)

        return preview_path, media_type
