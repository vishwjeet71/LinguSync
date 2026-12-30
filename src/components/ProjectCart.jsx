import { useNavigate } from "react-router-dom";

function formatDate(dateString) {
    if (!dateString) return "Date unavailable";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(date);
}

export default function ProjectCart({
    id,
    projectName,
    created_at,
    hasInput,
    isProcessing,
    isComplete,
}) {
    const navigate = useNavigate();
    const status = isComplete
        ? { label: "Completed · Ready to export", className: "" }
        : isProcessing
            ? { label: "Translation in progress", className: "is-running" }
            : hasInput
                ? { label: "Ready to start", className: "is-neutral" }
                : { label: "Add an input file", className: "is-neutral" };

    return (
        <article className="project-card">
            <div className="project-card-art">
                <span className="project-card-tag">{isComplete ? "Ready" : hasInput ? "Project" : "New project"}</span>
                <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <path d="M4 33h4m4-8v16m4-23v30m4-18v6m4-14v22m4-30v38m4-22v6m4-15v24m4-18v12m4-25v38m4-18v6m4-13v20m4-28v36m4-22v8m4-15v22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
            </div>
            <div className="project-card-content">
                <h3 className="project-card-title" title={projectName}>{projectName || "Unnamed project"}</h3>
                <p className="project-card-language">Local translation pipeline</p>
                <p className="project-card-date">Created {formatDate(created_at)}</p>
                <span className={`status-badge ${status.className}`}>{status.label}</span>
                <div className="project-card-actions">
                    <button type="button" onClick={() => navigate(`/projects/${id}`)}>Open project</button>
                </div>
            </div>
        </article>
    );
}
