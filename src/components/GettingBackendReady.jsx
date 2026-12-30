import { useEffect, useState, useRef } from "react";
import { useProjectContext } from "../App";

export default function GettingBackendReady({
    setBackendStatus,
    setUsername,
}) {

    const [isFailed, setIsFailed] = useState(false);
    const [retryCount, setRetryCount] = useState(0);
    const attempt = useRef(1);
    const { portNumber } = useProjectContext();

    useEffect(() => {

        setIsFailed(false);
        attempt.current = 1;
        console.log(
            `Starting backend on port ${portNumber}`
        );

        async function startBackend() {

            try {

                // Start Side Cart.
                const response = await waitForBackend(attempt, portNumber);
                if (response) {
                    setUsername(response.username || "User");
                    setBackendStatus(true);
                }
                console.log("Backend is ready!");

            } catch (err) {

                console.error(err)
                setIsFailed(true);
            }
        }

        startBackend();

    }, [portNumber, retryCount]);

    if (isFailed) {
        return (
            <div>
                <h3>Unable to connect to LinguSync</h3>
                <p>Could not connect to the local service on port {portNumber}.</p>
                <button className="primary-button" onClick={() => setRetryCount((count) => count + 1)}>
                    Retry connection
                </button>
            </div>
        );
    }

    return (
        <div aria-live="polite">
            <h3>Connecting to LinguSync</h3>
            <p>Starting the local translation service...</p>
            <span className="backend-state-progress" aria-hidden="true" />
        </div>
    );
}

async function waitForBackend(attempt, portNumber, timeout = 30000) {
    const start = Date.now();

    while (Date.now() - start < timeout) {

        try {
            const response = await fetch(`http://localhost:${portNumber}/lingusync`);

            if (response.ok) {
                console.log(
                    `Backend connected on port ${portNumber}`
                );
                return await response.json();
            }
        } catch {
            console.warn(
                `Backend not ready. Attempt ${attempt.current} failed.`
            );
        }
        attempt.current += 1;
        await new Promise(resolve => setTimeout(resolve, 5000));
    }
    throw new Error("Backend did not become ready in time");
}