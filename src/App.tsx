import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import Login from "./components/Login";
import CreateAccount from "./components/CreateAccount";
import Home from "./components/Home";
import "./App.css";

type Page = "login" | "createAccount" | "home";

function App() {
  const [currentPage, setCurrentPage] = useState<Page>("login");
  const [username, setUsername] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const user = await invoke<string>("get_current_user");
      if (user) {
        setUsername(user);
        setCurrentPage("home");
      }
    } catch (error) {
      // No active session, stay on login page
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSuccess = (user: string) => {
    setUsername(user);
    setCurrentPage("home");
  };

  const handleAccountCreated = () => {
    setCurrentPage("login");
  };

  const handleLogout = () => {
    setUsername("");
    setCurrentPage("login");
  };

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner">Loading...</div>
      </div>
    );
  }

  return (
    <>
      {currentPage === "login" && (
        <Login
          onLoginSuccess={handleLoginSuccess}
          onNavigateToCreateAccount={() => setCurrentPage("createAccount")}
        />
      )}

      {currentPage === "createAccount" && (
        <CreateAccount
          onAccountCreated={handleAccountCreated}
          onNavigateToLogin={() => setCurrentPage("login")}
        />
      )}

      {currentPage === "home" && (
        <Home username={username} onLogout={handleLogout} />
      )}
    </>
  );
}

export default App;
