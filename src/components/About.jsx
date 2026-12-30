import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";

import logo from "../assets/logo.png";

export default function About() {
    const [version, setVersion] = useState("Loading...");
    const [updateError, setUpdateError] = useState("");

    useEffect(() => {
        getVersion()
            .then(setVersion)
            .catch((error) => {
                console.error("Unable to read application version:", error);
                setVersion("Unavailable");
            });
    }, []);

    const openUpdatesPage = async () => {
        try {
            await openUrl("https://github.com/vishwjeet71/LinguSync");
            setUpdateError("");
        } catch (error) {
            console.error("Unable to open the LinguSync updates page:", error);
            setUpdateError("Unable to open the updates page.");
        }
    };

    return (
        <section id="about" className="settings-about">
            <div className="settings-about-identity">
                <img src={logo} alt="LinguSync Logo" className="settings-about-logo" />
                <div>
                    <h2>LinguSync</h2>
                    <p>Your Local Translation Pipeline</p>
                    <span className="settings-local-status">Running locally</span>
                </div>
            </div>

            <div className="settings-about-details">
                <div>
                    <p className="settings-muted">Application version</p>
                    <p className="settings-version">LinguSync v{version}</p>
                </div>
                <div>
                    <p className="settings-about-description">
                        LinguSync is a desktop application that generates multilingual
                        translated videos offline using local AI models.
                    </p>
                    <button
                        type="button"
                        className="settings-update-button"
                        onClick={openUpdatesPage}
                    >
                        Check for updates
                    </button>
                    {updateError && (
                        <p className="settings-error" role="alert">{updateError}</p>
                    )}
                </div>
            </div>
        </section>
    );
}
