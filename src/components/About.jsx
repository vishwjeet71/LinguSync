import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import logo from "../assets/logo.png";

export default function About() {
    const [version, setVersion] = useState("Loading...");

    useEffect(() => {
        getVersion()
            .then(setVersion)
            .catch((error) => {
                console.error("Unable to read application version:", error);
                setVersion("Unavailable");
            });
    }, []);

    return (
        <section id="about" className="settings-about">
            <div className="settings-about-identity">
                <img className="settings-about-logo" src={logo} alt="LinguSync logo" />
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
                </div>
            </div>
        </section>
    );
}
