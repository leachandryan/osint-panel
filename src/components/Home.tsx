import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Box, AppBar, Toolbar, Typography, Button, Tabs, Tab } from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import ChatIcon from "@mui/icons-material/Chat";
import CodeIcon from "@mui/icons-material/Code";
import Settings from "./Settings";
import Chat from "./Chat";
import Editor from "./Editor";

interface HomeProps {
  username: string;
  onLogout: () => void;
}

type TabValue = "chat" | "editor";

function Home({ username, onLogout }: HomeProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabValue>("chat");

  const handleLogout = async () => {
    try {
      await invoke("logout_user");
      onLogout();
    } catch (error) {
      console.error("Failed to logout:", error);
    }
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: TabValue) => {
    setActiveTab(newValue);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <AppBar position="static" elevation={1}>
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 600 }}>
            LangChain Starter
          </Typography>
          <Button
            color="inherit"
            startIcon={<SettingsIcon />}
            onClick={() => setIsSettingsOpen(true)}
            sx={{ mr: 1 }}
          >
            Settings
          </Button>
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={handleLogout}
          >
            Logout
          </Button>
        </Toolbar>
      </AppBar>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Tabs value={activeTab} onChange={handleTabChange} aria-label="navigation tabs">
          <Tab
            icon={<ChatIcon />}
            iconPosition="start"
            label="Chat"
            value="chat"
            sx={{ textTransform: 'none', minHeight: 48 }}
          />
          <Tab
            icon={<CodeIcon />}
            iconPosition="start"
            label="Editor"
            value="editor"
            sx={{ textTransform: 'none', minHeight: 48 }}
          />
        </Tabs>
      </Box>

      <Box sx={{ flex: 1, overflow: 'hidden' }}>
        {activeTab === "chat" && <Chat username={username} />}
        {activeTab === "editor" && <Editor username={username} />}
      </Box>

      <Settings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </Box>
  );
}

export default Home;
