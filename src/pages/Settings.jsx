import { useEffect, useState } from "react";
import { useProjectContext } from "../App";
import About from "../components/About";

function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return "Not available";
    if (bytes === 0) return "0 B";

    const units = ["B", "KB", "MB", "GB", "TB"];
    const unitIndex = Math.min(
        Math.floor(Math.log(bytes) / Math.log(1024)),
        units.length - 1
    );
    const size = bytes / (1024 ** unitIndex);
    return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function InfoRow({ label, value }) {
    return (
        <div className="settings-info-row">
            <span className="settings-muted">{label}</span>
            <span className="settings-info-value">{value ?? "Not available"}</span>
        </div>
    );
}

function StatusRow({ name, available, version }) {
    return (
        <div className="settings-status-row">
            <span className={`settings-status-icon ${available ? "is-ready" : "is-missing"}`}>
                {available ? "✓" : "!"}
            </span>
            <span className="settings-status-name">{name}</span>
            <span className={`settings-status-badge ${available ? "is-ready" : "is-missing"}`}>
                {available ? version || "Available" : "Not detected"}
            </span>
        </div>
    );
}

function SettingsCard({ title, children, className = "" }) {
    return (
        <section className={`settings-card ${className}`}>
            <h2 className="settings-card-title">{title}</h2>
            {children}
        </section>
    );
}

export default function Settings() {
    const { portNumber } = useProjectContext();
    const [details, setDetails] = useState(null);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadSettings() {
            setError("");

            try {
                const response = await fetch(
                    `http://localhost:${portNumber}/about/system`,
                    { signal: controller.signal }
                );
                const result = await response.json();
                if (!response.ok) {
                    throw new Error(result.detail || result.CM || "Unable to load system details.");
                }
                setDetails(result.UM);
            } catch (loadError) {
                if (controller.signal.aborted) return;
                console.error("Unable to load settings:", loadError);
                setError(String(loadError));
            }
        }

        loadSettings();
        return () => controller.abort();
    }, [portNumber, retry]);

    return (
        <main className="settings-page">
            <About />
            <header className="settings-heading">
                <h1>System settings</h1>
                <p>System information and local pipeline status</p>
            </header>

            {error && (
                <div className="settings-load-error" role="alert">
                    <p>Unable to load system details: {error}</p>
                    <button type="button" onClick={() => setRetry((count) => count + 1)}>
                        Retry
                    </button>
                </div>
            )}

            {!details && !error && (
                <p className="settings-loading">Loading system details...</p>
            )}

            {details && (
                <div className="settings-grid">
                    <SettingsCard title="System & Hardware Overview">
                        <div className="settings-info-list">
                            <InfoRow label="Operating system" value={details.system.operating_system} />
                            <InfoRow label="Architecture" value={details.system.architecture} />
                            <InfoRow label="CPU" value={details.system.cpu} />
                            <InfoRow
                                label="Logical processors"
                                value={details.system.logical_processors}
                            />
                            <InfoRow
                                label="Memory"
                                value={`${formatBytes(details.system.memory_total_bytes)} total · ${formatBytes(details.system.memory_used_bytes)} used`}
                            />
                            {details.system.memory_percent_used !== null && (
                                <progress
                                    className="settings-progress"
                                    value={details.system.memory_percent_used}
                                    max="100"
                                    aria-label="System memory used"
                                />
                            )}
                        </div>

                        <h3 className="settings-subheading">GPU information</h3>
                        <div className="settings-info-list">
                            <InfoRow label="GPU" value={details.gpu.name || "No CUDA GPU detected"} />
                            <InfoRow
                                label="Status"
                                value={details.gpu.detected ? "Device detected and active" : "No CUDA device detected"}
                            />
                            <InfoRow
                                label="CUDA"
                                value={details.gpu.cuda_supported
                                    ? `Supported${details.gpu.cuda_version ? ` · ${details.gpu.cuda_version}` : ""}`
                                    : "Not available"}
                            />
                            <InfoRow label="VRAM" value={formatBytes(details.gpu.vram_total_bytes)} />
                            <InfoRow label="Active compute device" value={details.gpu.active_compute_device} />
                        </div>
                    </SettingsCard>

                    <SettingsCard title="Required Software & Dependencies">
                        <div className="settings-status-list">
                            {details.dependencies.map((dependency) => (
                                <StatusRow
                                    key={dependency.name}
                                    name={dependency.name}
                                    available={dependency.available}
                                    version={dependency.version}
                                />
                            ))}
                        </div>
                        <p className="settings-card-note">
                            Status is reported by the local backend and installed runtime.
                        </p>
                    </SettingsCard>

                    <SettingsCard title="Local Storage & Model Information">
                        <div className="settings-info-list">
                            <InfoRow label="Models cache path" value={details.storage.model_cache_path} />
                            <InfoRow label="App data path" value={details.storage.app_data_path} />
                            <InfoRow
                                label="Disk space"
                                value={`${formatBytes(details.storage.used_bytes)} used of ${formatBytes(details.storage.total_bytes)} · ${formatBytes(details.storage.free_bytes)} free`}
                            />
                            {details.storage.percent_used !== null && (
                                <progress
                                    className="settings-progress"
                                    value={details.storage.percent_used}
                                    max="100"
                                    aria-label="Disk space used"
                                />
                            )}
                            <InfoRow
                                label="Default export directory"
                                value={details.storage.default_export_directory}
                            />
                        </div>
                    </SettingsCard>

                    <SettingsCard title="Pipeline Status & System Details">
                        <div className="settings-info-list">
                            <InfoRow
                                label="Speech-to-text model"
                                value={details.pipeline.speech_to_text}
                            />
                            <InfoRow
                                label="Translation engine"
                                value={details.pipeline.translation}
                            />
                            <InfoRow
                                label="Text-to-speech model"
                                value={details.pipeline.text_to_speech}
                            />
                            <InfoRow label="Compute device" value={details.pipeline.compute_device} />
                        </div>
                        <h3 className="settings-subheading">Installed models</h3>
                        <div className="settings-status-list">
                            {Object.values(details.model_manifest)
                                .flatMap((models) => Object.values(models))
                                .map((model) => {
                                    const requiredFiles = Object.values(model.requiredFiles ?? {});
                                    const ready = requiredFiles.length > 0
                                        && requiredFiles.every(Boolean);

                                    return (
                                        <div key={model.name}>
                                            <span aria-label={ready ? "Ready" : "Not ready"}>
                                                {ready ? "✓" : "✗"}
                                            </span>{" "}
                                            {model.name}
                                        </div>
                                    );
                                })}
                        </div>
                    </SettingsCard>
                </div>
            )}
        </main>
    );
}
