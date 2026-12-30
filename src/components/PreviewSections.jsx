import { useEffect, useState } from "react";

const VIDEO_EXTS = new Set(["mp4", "mkv"]);
const AUDIO_EXTS = new Set(["mp3", "wav", "flac"]);

function getExt(filePath = "") {
  const clean = filePath.split(/[?#]/)[0];
  const idx = clean.lastIndexOf(".");
  return idx === -1 ? "" : clean.slice(idx + 1).toLowerCase();
}

function MediaBox({ label, filePath, kind, previewUrl }) {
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
        setSrc(`${previewUrl}?v=${encodeURIComponent(filePath)}`);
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

  const handleError = (e) => {
    const code = e.currentTarget?.error?.code;
    setErrorMsg(`Media playback failed (error code: ${code ?? "unknown"}).`);
  };

  return (
    <section className="media-preview-card">
      <h3 className="media-preview-title">{label}</h3>

      {!src ? (
        !errorMsg && <p className="media-preview-status">Preparing media for playback...</p>
      ) : kind === "video" ? (
        <div className="media-preview-player" style={{ aspectRatio: "16 / 9" }}>
          <video
            key={src}
            src={src}
            controls
            preload="metadata"
            onLoadedMetadata={() => setErrorMsg("")}
            onError={handleError}
            playsInline
          />
        </div>
      ) : (
        <audio
          key={src}
          src={src}
          controls
          preload="metadata"
          onLoadedMetadata={() => setErrorMsg("")}
          onError={handleError}
        />
      )}

      {errorMsg && <p className="media-preview-error">{errorMsg}</p>}
    </section>
  );
}

function PendingMediaBox({ label }) {
  return (
    <section className="media-preview-card">
      <h3 className="media-preview-title">{label}</h3>
      <p className="media-preview-status">The translated preview will appear here when processing is complete.</p>
    </section>
  );
}

function InputOutputPreviewSection({
  InputFilePath,
  OutputFilePath,
  projectId,
  portNumber,
}) {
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
  const inputPreviewUrl = `http://localhost:${portNumber}/project/${projectId}/media-preview/input`;
  const outputPreviewUrl = `http://localhost:${portNumber}/project/${projectId}/media-preview/output`;

  return (
    <div className="media-preview-grid">
      <MediaBox
        label="Original Input"
        filePath={InputFilePath}
        kind={kind}
        previewUrl={inputPreviewUrl}
      />
      {OutputFilePath ? (
        <MediaBox
          label={outputKind === "video" ? "Translated Output" : "Translated Audio"}
          filePath={OutputFilePath}
          kind={outputKind}
          previewUrl={outputPreviewUrl}
        />
      ) : (
        <PendingMediaBox label="Translated Output" />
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
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  if (kind === "waveform") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 12h2M9 7v10M14 4v16M19 9v6" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "video") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M10 9l5 3-5 3V9z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </svg>
  );
}

function ProjectFilesPreviewSection({ filesList = [] }) {
  return (
    <section className="project-files-card">
      <h2>
        Project Files &amp; Generated Outputs
      </h2>

      {filesList.length > 0 ? (
      <ul className="project-files-list">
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
              className="project-file-row"
            >
              <FileKindIcon kind={meta.kind} />

              <div className="project-file-info">
                <div className="project-file-name" title={fileName}>{fileName}</div>
                <div className="project-file-meta">
                  {meta.description}
                  <span>{meta.label}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      ) : (
        <p className="project-file-empty">Files generated by your pipeline will appear here.</p>
      )}
    </section>
  );
}


export { InputOutputPreviewSection, ProjectFilesPreviewSection };