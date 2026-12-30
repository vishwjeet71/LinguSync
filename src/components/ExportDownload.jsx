import { useState } from "react";

export default function ExportOutput({ outputFile, project_id, portNumber, setDisplayMessage }) {
    const [isExporting, setIsExporting] = useState(false);
    const hasOutputFile = Boolean(outputFile);

    const handleExport = async () => {
        if (!hasOutputFile || isExporting) return;

        setIsExporting(true);

        try {
            const response = await fetch(
                `http://localhost:${portNumber}/project/${project_id}/export/file`,
                { method: "POST" }
            );
            const result = await response.json();

            if (!response.ok || result.CM !== "File exported successfully!") {
                throw new Error(result.UM || "Unable to export the video.");
            }

            setDisplayMessage(result.UM);
        } catch (error) {
            console.error("Video export failed:", error);
            setDisplayMessage(
                error instanceof Error
                    ? `Video export failed: ${error.message}`
                    : "Video export failed. Please try again."
            );
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <section className="export-card">
            <div>
                <h2>Export &amp; download</h2>
            {!hasOutputFile && (
                <p>Output file has not been generated yet. Start the pipeline or wait for it to finish.</p>
            )}
            </div>
            <button
                className="primary-button"
                type="button"
                onClick={handleExport}
                disabled={!hasOutputFile || isExporting}
            >
                {isExporting ? "Exporting..." : "Export video"}
            </button>
        </section>
    );
}
