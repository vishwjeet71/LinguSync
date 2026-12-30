import "./App.css";
import { useMemo, useState } from "react";

// components
import useDisplayMessage from "./components/DisplayMessages";

// context
import ProjectContext from "./context/ProjectContext";
import { useContext } from "react";

// pages
import MainLandingPage from "./pages/MainLandingPage";
import BackendLandingPage from "./pages/BackendLandingPage";

function App() {

  const portNumber = 8000;
  const [backendStatus, setBackendStatus] = useState(false);
  const [username, setUsername] = useState("User");

  // messages
  const { currentMessage, setDisplayMessage } = useDisplayMessage();
  const projectContext = useMemo(
    () => ({ portNumber, setDisplayMessage, username }),
    [portNumber, setDisplayMessage, username]
  );

  return (
    <>
      <ProjectContext.Provider value={projectContext}>
        {backendStatus ? (<MainLandingPage />) : (
          <BackendLandingPage
            setBackendStatus={setBackendStatus}
            setUsername={setUsername}
          />
        )}
      </ProjectContext.Provider>
      {currentMessage && (
        <div className="toast-message" role="status" aria-live="polite">
          {currentMessage}
        </div>
      )}
    </>
  );
}

export default App;

export const useProjectContext = () => {
  return useContext(ProjectContext);
}