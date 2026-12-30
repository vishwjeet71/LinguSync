import { useParams, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

// Project Context
import { useProjectContext } from "../App";

// Component
import SelectInput from "../components/SelectInput";

export default function Project() {

    const { id } = useParams();
    const { portNumber, setDisplayMessage } = useProjectContext();
    const [projectData, setProjectData] = useState("");
    const [filesList, setFilesList] = useState([]);
    const [outputFile, setOutputFile] = useState("");
    const navigate = useNavigate();
    const [refTrigger, setRefTrigger] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        const make_project_request = async () => {

            try {
                const response = await fetch(`http://localhost:${portNumber}/get/project`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ "project_id": id }),
                    signal: controller.signal,
                });

                const response_data = await response.json();

                if (response.ok) {

                    console.log(response_data.CM);
                    setProjectData(response_data.UM);
                    setFilesList(response_data.files_list);
                    setOutputFile(response_data.output_file);
                    setDisplayMessage("Project Load successfully!");

                } else {

                    console.warn(response_data.CM);
                    setDisplayMessage(response_data.UM);
                    setProjectData(false);

                }
            } catch (err) {
                if (controller.signal.aborted) return;
                setProjectData(false);
                console.error(`Failed to Load data: ${err}`);
                setDisplayMessage("Unable to load Project Details!");

            }
        }

        make_project_request();
        return () => controller.abort();
    }, [id, portNumber, refTrigger, setDisplayMessage]);

    if (projectData === "") {
        return (
            <div>
                <h3>Loading your project details...</h3>
            </div>
        );
    }

    if (projectData === false) {
        return (
            <div>
                <h3>Something went wrong</h3>
                <p>We couldn't load your data. Please try again.</p>

            </div>
        );
    }

    return (
        <div className="project-page">
            <nav className="project-breadcrumb" aria-label="Breadcrumb">
                <button type="button" onClick={() => navigate("/")}>Projects</button>
                <span aria-hidden="true">/</span>
                <span>{projectData.project_name || "Unnamed project"}</span>
            </nav>
            <header className="project-page-heading">
                <div>
                    <h1>{projectData.project_name || "Unnamed project"}</h1>
                    <p className="project-created">Created {projectData.created_at || "date unavailable"}</p>
                </div>
                <span className={`status-badge ${projectData.final_output ? "" : "is-neutral"}`}>
                    {projectData.final_output
                        ? "Ready to export"
                        : projectData.processing_id
                            ? "Processing"
                            : projectData.input_video
                                ? "Ready to start"
                                : "Draft"}
                </span>
            </header>
            <div>
                <SelectInput
                    portNumber={portNumber}
                    project_id={id}
                    Input_file={projectData.input_video}
                    setDisplayMessage={setDisplayMessage}
                    setRefTrigger={setRefTrigger}
                    filesList={filesList}
                    outputFile={outputFile}
                    processingId={projectData.processing_id}
                />
            </div>
        </div>
    );
}