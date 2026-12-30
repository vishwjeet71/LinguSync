import { useEffect, useState } from "react";
import { useProjectContext } from "../App";
import ProjectCart from "./ProjectCart";

const projectFilters = [
    { id: "all", label: "All projects" },
    { id: "ready", label: "Ready to export" },
    { id: "progress", label: "In progress" },
    { id: "draft", label: "Drafts" },
];

function getProjectFilter(project) {
    if (project.final_output) return "ready";
    if (project.processing_id) return "progress";
    return "draft";
}

function StatCard({ label, value, icon }) {
    return (
        <div className="stat-card">
            <span className="stat-icon" aria-hidden="true">{icon}</span>
            <span>
                <span className="stat-label">{label}</span>
                <span className="stat-value">{value}</span>
            </span>
        </div>
    );
}

export default function Projects() {
    const { portNumber, setDisplayMessage } = useProjectContext();
    const [projectsData, setProjectsData] = useState("");
    const [projectName, setProjectName] = useState("");
    const [isFailed, setIsFailed] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [newProjectCount, setNewProjectCount] = useState(0);
    const [selectedFilter, setSelectedFilter] = useState("all");

    useEffect(() => {
        const controller = new AbortController();

        async function fetchProjects() {
            setIsFailed(false);
            try {
                const response = await fetch(`http://localhost:${portNumber}/load_data`, {
                    signal: controller.signal,
                });
                const responseData = await response.json();
                if (!response.ok) {
                    throw new Error(responseData.UM || "Unable to load projects.");
                }
                if (!controller.signal.aborted) setProjectsData(responseData.UM.projects);
            } catch (error) {
                if (controller.signal.aborted) return;
                console.error("Unable to load projects:", error);
                setIsFailed(true);
                setDisplayMessage("Unable to load your projects.");
            }
        }

        fetchProjects();
        return () => controller.abort();
    }, [newProjectCount, portNumber, setDisplayMessage]);

    const createProject = async (name) => {
        try {
            const response = await fetch(`http://localhost:${portNumber}/save_project`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ project_name: name }),
            });
            const responseData = await response.json();
            if (!response.ok) {
                throw new Error(responseData.UM || "Unable to create project.");
            }
            setDisplayMessage(responseData.UM);
            setIsOpen(false);
            setProjectName("");
            setNewProjectCount((count) => count + 1);
        } catch (error) {
            console.error("Unable to create project:", error);
            setDisplayMessage(error instanceof Error ? error.message : "Unable to create project.");
        }
    };

    if (isFailed) {
        return (
            <div className="page-state" role="alert">
                <h2>Unable to load your projects</h2>
                <p>Check that LinguSync is running, then refresh the page.</p>
            </div>
        );
    }

    if (projectsData === "") {
        return <p className="page-state">Loading your projects...</p>;
    }

    const total = projectsData.length;
    const completed = projectsData.filter((project) => project.final_output).length;
    const inProgress = projectsData.filter((project) => project.processing_id && !project.final_output).length;
    const readyToStart = projectsData.filter((project) => project.input_video && !project.processing_id && !project.final_output).length;
    const visibleProjects = projectsData.filter((project) =>
        selectedFilter === "all" || getProjectFilter(project) === selectedFilter
    );

    return (
        <section className="home-dashboard">
            <div className="home-actions">
                <button className="primary-button" type="button" onClick={() => setIsOpen(true)}>
                    <span aria-hidden="true">＋</span> Add Project
                </button>

                <div className="home-stats">
                    <StatCard label="Total projects" value={total} icon="▱" />
                    <StatCard label="Completed" value={completed} icon="✓" />
                    <StatCard label="In progress" value={inProgress} icon="◷" />
                    <StatCard label="Ready to start" value={readyToStart} icon="▶" />
                </div>
            </div>

            <div className="home-projects" id="projects">
                <div className="section-toolbar">
                    <div>
                        <h2 className="section-title">Projects &amp; Test Center</h2>
                        <p className="section-subtitle">Your local translation projects</p>
                    </div>
                    <div className="filter-chips" role="group" aria-label="Filter projects">
                        {projectFilters.map((filter) => (
                            <button
                                key={filter.id}
                                type="button"
                                className="filter-chip"
                                aria-pressed={selectedFilter === filter.id}
                                onClick={() => setSelectedFilter(filter.id)}
                            >
                                {filter.label}
                            </button>
                        ))}
                    </div>
                </div>

                {visibleProjects.length > 0 ? (
                    <div className="project-grid">
                        {visibleProjects.map((project) => (
                            <ProjectCart
                                key={project.project_id}
                                id={project.project_id}
                                projectName={project.project_name}
                                created_at={project.created_at}
                                hasInput={Boolean(project.input_video)}
                                isProcessing={Boolean(project.processing_id && !project.final_output)}
                                isComplete={Boolean(project.final_output)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="project-empty-state">
                        <h2>{total === 0 ? "You have no projects yet" : "No projects in this filter"}</h2>
                        <p>{total === 0 ? "Create a project to start translating your media." : "Choose another filter to see your projects."}</p>
                    </div>
                )}
            </div>

            <ProjectAddingWindow
                isOpen={isOpen}
                setIsOpen={setIsOpen}
                projectName={projectName}
                setProjectName={setProjectName}
                onSave={createProject}
            />
        </section>
    );
}

function ProjectAddingWindow({ isOpen, setIsOpen, projectName, setProjectName, onSave }) {
    if (!isOpen) return null;

    return (
        <div className="popup-overlay" onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
        }}>
            <div className="popup-box" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
                <h3 id="new-project-title">Create new project</h3>
                <form onSubmit={(event) => {
                    event.preventDefault();
                    onSave(projectName);
                }}>
                    <input
                        type="text"
                        placeholder="Enter project name"
                        value={projectName}
                        onChange={(event) => setProjectName(event.target.value)}
                        autoFocus
                        required
                    />
                    <div>
                        <button type="button" onClick={() => setIsOpen(false)}>Cancel</button>
                        <button className="primary-button" type="submit">Create project</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
