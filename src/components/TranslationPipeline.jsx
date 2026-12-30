import { useEffect, useRef, useState } from "react"

// project context
import { useProjectContext } from "../App";

function Translation({ Input_file, project_id, setRefTrigger, isComplete, isProcessing }) {
    const [sourceLang, setSourceLang] = useState("hindi");
    const [targetedLang, setTargetedLang] = useState("english");
    const [isStarting, setIsStarting] = useState(false);
    const { portNumber, setDisplayMessage } = useProjectContext();

    if (!Input_file) return null;

    const startTranslation = async () => {
        setIsStarting(true);
        try {
            await handleStartTranslation({
                portNumber,
                project_id,
                Input_file,
                sourceLang,
                targetedLang,
                setDisplayMessage,
                setRefTrigger,
            });
        } finally {
            setIsStarting(false);
        }
    };

    return (
        <section className="pipeline-card">
            <h2>Translation pipeline</h2>
            <ol className="pipeline-stages" aria-label="Translation stages">
                {["Audio extraction", "Transcription", "Translation", "Voice synthesis", "Lip sync", "Final output"].map((stage) => (
                    <li className={`pipeline-stage${isComplete ? " is-complete" : ""}`} key={stage}>{stage}</li>
                ))}
            </ol>
            <div className="pipeline-form">
                <label className="pipeline-field">
                    Source language
                    <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}>
                        <option value={"hindi"}>Hindi</option>
                        <option value={"english"}>English</option>
                        <option value={"chinese"}>Chinese</option>
                        <option value={"german"}>German</option>
                        <option value={"spanish"}>Spanish</option>
                        <option value={"russian"}>Russian</option>
                        <option value={"korean"}>Korean</option>
                        <option value={"french"}>French</option>
                        <option value={"japanese"}>Japanese</option>
                    </select>
                </label>
                <label className="pipeline-field">
                    Target language
                    <select value={targetedLang} onChange={(e) => setTargetedLang(e.target.value)}>
                        <option value={"english"}>English</option>
                        <option value={"chinese"}>Chinese</option>
                        <option value={"japanese"}>Japanese</option>
                        <option value={"korean"}>Korean</option>
                    </select>
                </label>
                <p className="pipeline-guidance">Verify the selected languages before starting to avoid unexpected translation output.</p>
                <div className="pipeline-actions">
                    <button
                        className="start-button"
                        type="button"
                        onClick={startTranslation}
                        disabled={isStarting || isProcessing}
                    >
                        {isStarting ? "Starting..." : isProcessing ? "Translation running" : "Start translation"}
                    </button>
                </div>
            </div>
        </section>
    );
}


async function handleStartTranslation({
    portNumber,
    project_id,
    Input_file,
    sourceLang,
    targetedLang,
    setDisplayMessage,
    setRefTrigger,
}) {
    try {
        const response = await fetch(`http://localhost:${portNumber}/translate/project`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                project_id,
                input_audio_path: Input_file,
                source_language: sourceLang,
                target_language: targetedLang,
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.UM || "Unable to start translation.");
        }

        setDisplayMessage(data.UM || "Translation started.");
        setRefTrigger((count) => count + 1);
    } catch (error) {
        console.error("Unable to start translation:", error);
        setDisplayMessage(error instanceof Error ? error.message : "Unable to start translation.");
    }
}


function TrackTranslationProcess({ processing_id, portNumber, setDisplayMessage, setRefTrigger }) {

    const [processData, setProcessData] = useState({});
    const hasRefreshedProject = useRef(false);

    useEffect(() => {
        let shouldClose = false;

        const ws = new WebSocket(
            `ws://localhost:${portNumber}/translate/task/get/${processing_id}`
        );

        ws.onopen = () => {
            if (shouldClose) {
                ws.close();
            }
        };

        ws.onmessage = (event) => {
            if (!shouldClose) {
                const data = JSON.parse(event.data);
                setProcessData(data);

                if (["Completed", "failed", "cancelled"].includes(data.status) && !hasRefreshedProject.current) {
                    hasRefreshedProject.current = true;
                    setDisplayMessage(data.error || (data.status === "Completed"
                        ? "Translation completed successfully."
                        : `Translation ${data.status}.`));
                    setRefTrigger((count) => count + 1);
                }
            }
        };

        ws.onerror = (error) => {
            console.error("WebSocket error:", error);
        };

        return () => {
            shouldClose = true;

            if (ws.readyState === WebSocket.OPEN) {
                ws.close();
            }
        };
    }, [processing_id, portNumber]);

    return (
        <section className="translation-status" aria-live="polite">
            <strong>Translation status</strong>
            <p>Hardware: {processData.hardware || "Waiting for status"}</p>
            <p>Inference: {processData.inference_type || "—"}</p>
            <p>Current stage: {processData.current_working_task || "Connecting to pipeline"}</p>
            <p>Status: {processData.status || "Connecting"}</p>
            {processData.error ? <p className="translation-error">Error: {processData.error}</p> : null}
        </section>
    )

}


export { Translation, TrackTranslationProcess }