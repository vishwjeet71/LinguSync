import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";

export default function Layout() {
    return (
        <div className="app-frame">
            <Sidebar />
            <main className="app-main">
                <Outlet />
            </main>
        </div>
    );
}