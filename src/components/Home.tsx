import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Settings from "./Settings";
import Chat from "./Chat";
import "./Home.css";

interface HomeProps {
  username: string;
  onLogout: () => void;
}

function Home({ username, onLogout }: HomeProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await invoke("logout_user");
      onLogout();
    } catch (error) {
      console.error("Failed to logout:", error);
    }
  };

  return (
    <div className="home-container">
      <div className="home-header">
        <h1>LangChain Starter</h1>
        <div className="home-header-actions">
          <button className="header-button" onClick={() => setIsSettingsOpen(true)}>
            Settings
          </button>
          <button className="header-button logout-button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>

      <div className="home-content">
        <Chat username={username} />
      </div>

      <Settings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
}

export default Home;
