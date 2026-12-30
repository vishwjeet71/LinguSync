import GettingBackendReady from "../components/GettingBackendReady";

export default function BackendLandingPage({
    setBackendStatus,
    setUsername,
}) {

    return (
        <main className="backend-state">
            <div className="backend-state-card">
                <span className="backend-state-mark" aria-hidden="true">L</span>
                <GettingBackendReady
                    setBackendStatus={setBackendStatus}
                    setUsername={setUsername}
                />
            </div>
        </main>
    );
}