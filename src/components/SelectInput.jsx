import { open } from "@tauri-apps/plugin-dialog";
import { useEffect, useState } from "react";

// navigation
import { useNavigate } from "react-router-dom";

// component
import { TrackTranslationProcess, Translation } from "./TranslationPipeline";
import { InputOutputPreviewSection, ProjectFilesPreviewSection } from "./PreviewSections";
import ExportOutput from "./ExportDownload";

export default function SelectInput({ portNumber, project_id, Input_file, setDisplayMessage, setRefTrigger, filesList, outputFile, processingId }) {

    const [updateProcessMenager, setUpdateProcessMenager] = useState("default");
    const [warrMessage, setWarrMessage] = useState(false);
    const [projectRemovingWarr, setProjectRemovingWarr] = useState(false);

    // navigation
    const navigate = useNavigate();

    const handleSelectFile = async () => {

        try {

            const filePath = await open({
                multiple: false,
                directory: false,
                filters: [
                    {
                        name: "Media Files",
                        extensions: ["mp4", "mkv", "mp3", "wav", "flac"],
                    }
                ],
            });

            if (filePath === null) {
                console.log("User cancelled the file selection");
            } else {

                await makeUpdateRequest({ portNumber, project_id, filePath, setDisplayMessage, setRefTrigger });
            }

        } catch (err) {
            console.error("Error selecting file:", err);
            setDisplayMessage("Unable to open the file picker. Please try again.");
        }
    }

    useEffect(() => {

        if (updateProcessMenager === "default") {
            return;
        }

        if (updateProcessMenager === "wantUpdate" && Input_file) {

            setWarrMessage(true);

        } else {

            handleSelectFile();
            setUpdateProcessMenager("default");
        }

    }, [updateProcessMenager])

    return (
        <div className="select-input-page">
            {warrMessage && (
                <div className="project-confirmation">
                    <div className="project-confirmation-card" role="dialog" aria-modal="true">
                        <h2>Update the input file?</h2>
                        <p>Changing the input file will restart the project. Create a new project if you want to keep this project unchanged.</p>
                        <div className="project-confirmation-actions">
                        <button onClick={() => {
                            setWarrMessage(false);
                            setUpdateProcessMenager("default");
                        }}>Cancel</button>

                        <button onClick={() => {
                            setWarrMessage(false);
                            handleSelectFile();
                            setUpdateProcessMenager("default");
                        }}>Update</button>
                        </div>
                    </div>
                </div>
            )}

            {projectRemovingWarr && (
                <div className="project-confirmation">
                    <div className="project-confirmation-card" role="dialog" aria-modal="true">
                        <h2>Delete this project?</h2>
                        <p>This removes the project and its local project record.</p>
                        <div className="project-confirmation-actions">
                            <button onClick={() => setProjectRemovingWarr(false)}>Cancel</button>
                            <button className="danger-button" onClick={() => {
                                setProjectRemovingWarr(false);
                                handleProjectDeletion({ portNumber, navigate, project_id, setDisplayMessage })
                            }}>Delete project</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="input-file-bar">
                <svg className="model-file-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                    <path d="M14 3v6h6" />
                </svg>
                <span className="input-file-path" title={Input_file || "No input file selected"}>
                    Input: {Input_file || "No file selected"}
                </span>
                <button type="button" onClick={() => setUpdateProcessMenager("wantUpdate")}>
                    {Input_file ? "Update file" : "Select file"}
                </button>
                <button className="danger-button" type="button" onClick={() => setProjectRemovingWarr(true)}>
                    Delete project
                </button>
            </div>

            <div className="project-workspace">
                <div className="project-main-column">
                    <InputOutputPreviewSection
                        InputFilePath={Input_file}
                        OutputFilePath={outputFile}
                        projectId={project_id}
                        portNumber={portNumber}
                    />
                    <Translation
                        Input_file={Input_file}
                        project_id={project_id}
                        setRefTrigger={setRefTrigger}
                        isComplete={Boolean(outputFile)}
                        isProcessing={Boolean(processingId)}
                    />
                    {processingId && (
                        <TrackTranslationProcess
                            processing_id={processingId}
                            portNumber={portNumber}
                            setDisplayMessage={setDisplayMessage}
                            setRefTrigger={setRefTrigger}
                        />
                    )}
                    <ExportOutput
                        outputFile={outputFile}
                        project_id={project_id}
                        portNumber={portNumber}
                        setDisplayMessage={setDisplayMessage}
                    />
                </div>
                <ProjectFilesPreviewSection filesList={filesList} />
            </div>
        </div>
    );
}

const makeUpdateRequest = async ({ portNumber, project_id, filePath, setDisplayMessage, setRefTrigger }) => {

    try {

        const response = await fetch(`http://localhost:${portNumber}/project/update`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                "project_id": project_id,
                "input_video": filePath
            })
        });

        const response_data = await response.json();

        if (response.ok) {

            console.log(response_data.CM);
            setDisplayMessage(response_data.UM);
            setRefTrigger(p => p + 1);

        } else {

            console.warn(response_data.CM);
            setDisplayMessage(response_data.UM);
        }

    } catch (err) {

        console.error(`Failed to update: ${err}`);
        setDisplayMessage("Something went wrong while updating. Please try again later.")

    }

}

const handleProjectDeletion = async ({
    portNumber,
    navigate,
    project_id,
    setDisplayMessage
}) => {
    try {
        const response = await fetch(
            `http://localhost:${portNumber}/remove/${project_id}`,
            {
                method: "DELETE",
                headers: {
                    "accept": "*/*"
                }
            }
        );

        const response_data = await response.json();

        const consoleMessage = response_data.CM;
        const userMessage = response_data.UM;

        if (!response.ok) {
            console.error(consoleMessage);
            setDisplayMessage(userMessage);
            return;
        }

        console.log(consoleMessage);
        navigate("/");

    } catch (error) {
        console.error("Project deletion failed:", error);
        setDisplayMessage("Something went wrong. Please try again.");
    }
};