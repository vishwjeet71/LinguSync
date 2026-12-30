import { Link, useLocation } from "react-router-dom";
import { useProjectContext } from "../App";
import logo from "../assets/logo.png";

const navigation = [
    {
        label: "Home",
        to: "/",
        icon: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    },
    {
        label: "Projects",
        to: "/#projects",
        icon: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3 9h18" /></>,
    },
    {
        label: "Models",
        to: "/model",
        icon: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    },
    {
        label: "Settings",
        to: "/settings",
        icon: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2.9z" /></>,
    },
];

export default function Sidebar() {
    const { pathname, hash } = useLocation();
    const { username } = useProjectContext();

    const isActive = (label, to) => {
        if (label === "Home") return pathname === "/" && hash !== "#projects";
        if (label === "Projects") return pathname.startsWith("/projects/") || hash === "#projects";
        return pathname === to;
    };

    return (
        <aside className="app-sidebar">
            <Link className="sidebar-brand" to="/" aria-label="LinguSync home">
                <img className="brand-mark" src={logo} alt="" />
                <span>LinguSync</span>
            </Link>

            <nav className="sidebar-nav" aria-label="Main navigation">
                {navigation.map(({ label, to, icon }) => (
                    <Link
                        key={label}
                        className={`sidebar-link${isActive(label, to) ? " is-active" : ""}`}
                        to={to}
                        aria-current={isActive(label, to) ? "page" : undefined}
                    >
                        <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            {icon}
                        </svg>
                        <span>{label}</span>
                    </Link>
                ))}
            </nav>

            <div className="sidebar-user">
                <span className="user-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <circle cx="12" cy="8" r="3.5" />
                        <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
                    </svg>
                </span>
                <span>{username}</span>
            </div>
        </aside>
    );
}
