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


const FILE_METADATA = {
  "extracted_audio.mp3": {
    type: "Input",
    label: "Input File",
    description: "Original extracted audio track (MP3)",
    kind: "audio",
  },
  "extracted_audio.wav": {
    type: "Input",
    label: "Input File",
    description: "Original extracted audio track (WAV)",
    kind: "audio",
  },
  "transcript.txt": {
    type: "Generated",
    label: "Generated",
    description: "Transcript file / subtitles",
    kind: "text",
  },
  "translation.txt": {
    type: "Generated",
    label: "Generated",
    description: "Translated file",
    kind: "text",
  },
  "generated_audio.wav": {
    type: "Generated",
    label: "Generated",
    description: "Synthesized / dubbed audio output",
    kind: "waveform",
  },
  "output_video.mp4": {
    type: "Generated",
    label: "Generated",
    description: "Translated video output",
    kind: "video",
  },
};

function FileKindIcon({ kind }) {
  if (kind === "audio") {
    return (
      <svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  if (kind === "waveform") {
    return (
      <svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 12h2M9 7v10M14 4v16M19 9v6" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "video") {
    return (
      <svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M10 9l5 3-5 3V9z" />
      </svg>
    );
  }
  return (
    <svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </svg>
  );
}

function ProjectFilesPreviewSection({ filesList = [] }) {
  return (
    <section className="rounded-xl bg-[#0d131a] p-5 text-slate-100">
      <h2 className="mb-4 text-lg font-semibold tracking-tight text-slate-100">
        Project Files &amp; Generated Outputs
      </h2>

      <ul className="space-y-3">
        {filesList.map((fileName) => {
          const meta = FILE_METADATA[fileName] ?? {
            type: "Generated",
            label: "Generated",
            description: "Project file",
            kind: "text",
          };

          const isInput = meta.type === "Input";

          return (
            <li
              key={fileName}
              className="flex items-start gap-3.5 rounded-xl border border-slate-800 bg-[#131b24] px-4 py-3.5"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#0d131a]">
                <FileKindIcon kind={meta.kind} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="truncate text-sm font-medium text-slate-100">
                    {fileName}
                  </span>

                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                      isInput
                        ? "border border-sky-500/30 bg-sky-500/15 text-sky-300"
                        : "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {meta.label}
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-slate-400">
                  {meta.description}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}


export { InputOutputPreviewSection, ProjectFilesPreviewSection };