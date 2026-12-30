import { useState, useEffect } from "react";
import { resolveResource } from "@tauri-apps/api/path";
import { exists, writeTextFile, readTextFile, BaseDirectory } from "@tauri-apps/plugin-fs";

// component
import ListModels from "../components/ListModels";

// project context
import { useProjectContext } from "../App";

export default function ModelsManagerPage() {
    const [modelData, setModelData] = useState(null);
    const [needToRefresh, setNeedToRefresh] = useState(0);
    const [loadError, setLoadError] = useState("");

    const { setDisplayMessage } = useProjectContext();

    useEffect(() => {
        const loadModelData = async () => {

            try {
                setLoadError("");

                const fileExists = await exists('models_manifest.json', {
                    baseDir: BaseDirectory.AppData
                });

                if (!fileExists) {
                    console.warn("models_manifest.json is missing from AppData! Moving asset...");
                    setDisplayMessage("Model manifest not found. This is normal during the first installation.");

                    const resourcePath = await resolveResource('models_manifest.json');
                    const manifestData = await readTextFile(resourcePath);

                    await writeTextFile('models_manifest.json', manifestData, {
                        baseDir: BaseDirectory.AppData
                    });

                    console.log("models_manifest.json successfully moved to AppData.");
                    setDisplayMessage("New model manifest created successfully!");
                    setNeedToRefresh((c) => c + 1);

                } else {
                    console.log("models_manifest.json found in AppData.");

                    const currentDataText = await readTextFile("models_manifest.json", { baseDir: BaseDirectory.AppData });
                    const currentJsonData = JSON.parse(currentDataText);

                    setModelData(currentJsonData);
                }

            } catch (error) {
                console.error("Failed to process model data:", error);
                setLoadError("Model data could not be loaded. Check the local model manifest and try again.");

            }
        }

        loadModelData();
    }, [needToRefresh, setDisplayMessage]);

    return (
        <section className="models-page">
            <header className="page-heading models-heading">
                <div className="page-heading-copy">
                    <h1>Manage models</h1>
                    <p>Manage and verify local AI models for the translation pipeline</p>
                </div>
                <div className="models-summary">
                    <strong>Local model storage</strong>
                    <span>Model files are stored on this device</span>
                    <button type="button" onClick={() => setNeedToRefresh((count) => count + 1)}>
                        Refresh model status
                    </button>
                </div>
            </header>

            {loadError ? (
                <div className="page-state" role="alert">
                    <h2>Unable to load models</h2>
                    <p>{loadError}</p>
                    <button type="button" onClick={() => setNeedToRefresh((count) => count + 1)}>Try again</button>
                </div>
            ) : modelData ? (
                <>
                    <ListModels modelsManifest={modelData} setNeedToRefresh={setNeedToRefresh} />
                </>
            ) : (
                <p className="page-state">Loading your model data...</p>
            )}
        </section>
    );
}