# Prebuilt libraries
import os
import subprocess


class PrepProcessor:
    """Contains methods required to preprocess input files."""

    def __init__(self, output_file_name: str = "input.mp3"):
        self.output_file_name = output_file_name

    def audio_seprator(self, input_video_path: str, output_dir: str):
        """
        Extract the audio track from an input video.

        Parameters
        ----------
        input_video_path : str
            Path to the input video file.

        output_dir : str
            Directory where the extracted audio will be saved.
        """

        output_path = os.path.join(output_dir, self.output_file_name)

        cmd = [
            "ffmpeg",
            "-y",  # overwrite if exists
            "-i",
            input_video_path,
            "-vn",  # drop video
            "-acodec",
            "mp3",
            output_path,
        ]

        subprocess.run(cmd, check=True)


if __name__ == "__main__":

    pp = PrepProcessor()

    pp.audio_seprator(
        input_video_path="/home/vishwjeet/Desktop/Projects/LinguSync/inference_engine/pipeline 2/Input_clip.mp4",
        output_dir="/home/vishwjeet/Desktop/Projects/LinguSync/inference_engine/pipeline 2/",
    )
