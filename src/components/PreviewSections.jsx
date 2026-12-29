import { useEffect, useRef, useState } from "react";

const VIDEO_EXTS = new Set(["mp4", "mkv"]);
const AUDIO_EXTS = new Set(["mp3", "wav", "flac"]);

function getExt(filePath = "") {
  const clean = filePath.split(/[?#]/)[0];
  const idx = clean.lastIndexOf(".");
  return idx === -1 ? "" : clean.slice(idx + 1).toLowerCase();
}

function MediaBox({ label, filePath, kind, mediaRef, previewUrl, step = 10 }) {
  const boxRef = useRef(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [src, setSrc] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setSrc("");
    setErrorMsg("");

    fetch(`${previewUrl}/prepare`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.detail || `Media preparation failed (${response.status}).`);
        }
        if (controller.signal.aborted) return;
        setSrc(`${previewUrl}?v=${Date.now()}`);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Unable to prepare media preview:", error);
        setErrorMsg(`Unable to prepare media preview: ${String(error)}`);
      });

    return () => {
      controller.abort();
    };
  }, [filePath, previewUrl]);

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el) return;
    el.paused ? el.play() : el.pause();
  };

  const seek = (delta) => {
    const el = mediaRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || Infinity, el.currentTime + delta));
  };

  const toggleFullscreen = async () => {
    const target = kind === "video" ? mediaRef.current : boxRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await target.requestFullscreen?.();
    }
  };

  const handleError = (e) => {
    const code = e.currentTarget?.error?.code;
    setErrorMsg(`Media playback failed (error code: ${code ?? "unknown"}).`);
  };

  return (
    <div ref={boxRef}>
      <p>{label}</p>

      {!src ? (
        !errorMsg && <p>Preparing media for playback...</p>
      ) : kind === "video" ? (
        <div style={{ aspectRatio: "16 / 9", width: "100%", background: "#000", overflow: "hidden" }}>
          <video
            key={src}
            ref={mediaRef}
            src={src}
            controls
            preload="metadata"
            onLoadedMetadata={() => setErrorMsg("")}
            onError={handleError}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </div>
      ) : (
        <audio
          key={src}
          ref={mediaRef}
          src={src}
          controls
          preload="metadata"
          onLoadedMetadata={() => setErrorMsg("")}
          onError={handleError}
          style={{ width: "100%" }}
        />
      )}

      {errorMsg && <p style={{ color: "#d9534f" }}>{errorMsg}</p>}

      <div>
        <button type="button" onClick={() => seek(-step)}>-{step}s</button>
        <button type="button" onClick={togglePlay}>Play / Pause</button>
        <button type="button" onClick={() => seek(step)}>+{step}s</button>
        <button type="button" onClick={toggleFullscreen}>Fullscreen</button>
      </div>
    </div>
  );
}

function InputOutputPreviewSection({
  InputFilePath,
  OutputFilePath,
  projectId,
  portNumber,
}) {
  const inputRef = useRef(null);
  const outputRef = useRef(null);

  if (!InputFilePath) return null;

  const inputExt = getExt(InputFilePath);
  const outputExt = OutputFilePath ? getExt(OutputFilePath) : "";

  const isVideo = VIDEO_EXTS.has(inputExt);
  const isAudio = AUDIO_EXTS.has(inputExt);
  if (!isVideo && !isAudio) return <div>Unsupported media format: .{inputExt}</div>;

  const kind = isVideo ? "video" : "audio";
  const outputKind = VIDEO_EXTS.has(outputExt)
    ? "video"
    : AUDIO_EXTS.has(outputExt)
      ? "audio"
      : kind;
  const previewUrl = `http://localhost:${portNumber}/project/${projectId}/media-preview`;

  return (
    <div>
      <MediaBox
        label="Original Input"
        filePath={InputFilePath}
        kind={kind}
        mediaRef={inputRef}
        previewUrl={previewUrl}
      />
      {OutputFilePath && (
        <MediaBox
          label={outputKind === "video" ? "Translated Output" : "Translated Audio"}
          filePath={OutputFilePath}
          kind={outputKind}
          mediaRef={outputRef}
        />
      )}
    </div>
  );
}


function ProjectFilesPreviewSection() {

    return (
        <div>
            Section For listing All the project files!
        </div>
    )
}


export { InputOutputPreviewSection, ProjectFilesPreviewSection };