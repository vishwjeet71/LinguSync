const modelTypes = {
    stt: { title: "Speech to text", icon: "◖" },
    mt: { title: "Machine translation", icon: "文" },
    tts: { title: "Text to speech", icon: "♫" },
};

export default function ModelCart({
    modelDetails,
    modelType,
    portNumber,
    startTracking,
    setNeedToRefresh,
    setRequestFile,
    setDisplayMessage,
}) {
    const type = modelTypes[modelType] ?? { title: "Translation model", icon: "◇" };
    const requiredFiles = Object.entries(modelDetails?.requiredFiles ?? {});
    const installedCount = requiredFiles.filter(([, installed]) => installed).length;
    const isReady = requiredFiles.length > 0 && installedCount === requiredFiles.length;

    return (
        <article className="model-card">
            <header className="model-card-header">
                <span className="model-icon-tile" aria-hidden="true">{type.icon}</span>
                <div className="model-card-heading">
                    <h3>{type.title}</h3>
                    <p>{modelDetails?.name ?? "Not specified"}</p>
                </div>
                <span className="model-status">{isReady ? "● Ready" : "○ Not installed"}</span>
            </header>

            <p className="model-description">
                {modelDetails?.repoId ? `Model source · ${modelDetails.repoId}` : "Local model files"}
            </p>
            <h4 className="model-files-title">Required files</h4>

            <div className="model-file-list">
                {requiredFiles.map(([fileName, isDownloaded]) => (
                    <div className="model-file-row" key={fileName}>
                        <svg className="model-file-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                            <path d="M14 3v6h6" />
                        </svg>
                        <span className="model-file-name">{fileName}</span>
                        <button
                            className={isDownloaded ? "danger-button" : ""}
                            type="button"
                            onClick={() => handleDownload(
                                modelDetails.name,
                                fileName,
                                isDownloaded,
                                portNumber,
                                startTracking,
                                setNeedToRefresh,
                                setRequestFile,
                                setDisplayMessage
                            )}
                        >
                            {isDownloaded ? "Remove" : "Download"}
                        </button>
                    </div>
                ))}
            </div>

            <footer className="model-card-footer">
                <span className="model-verified">
                    {isReady ? "✓ All files verified" : `${installedCount} of ${requiredFiles.length} files installed`}
                </span>
            </footer>
        </article>
    );
}

async function handleDownload(
    modelName,
    fileName,
    isDownloaded,
    portNumber,
    startTracking,
    setNeedToRefresh,
    setRequestFile,
    setDisplayMessage
) {
    if (isDownloaded) {
        const confirmed = await new Promise((resolve) => {
            setRequestFile({ fileName, resolve });
        });
        if (!confirmed) return;
    }

    setDisplayMessage(`${isDownloaded ? "Removing" : "Starting download:"} ${fileName}`);

    try {
        const response = await fetch(`http://localhost:${portNumber}/downloads`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model_name: modelName, file_name: fileName }),
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.UM || data.CM || "Request failed");
        }

        if (isDownloaded) {
            setDisplayMessage(data.UM || `${fileName} removed.`);
            setNeedToRefresh((count) => count + 1);
            return;
        }

        if (!data.CM) {
            throw new Error("Backend did not return a download ID.");
        }

        startTracking(data.CM, fileName, modelName);
        setDisplayMessage(`${fileName} download started.`);
    } catch (error) {
        console.error("Download request failed:", error);
        setDisplayMessage(error instanceof Error ? error.message : "Download request failed.");
    }
}
