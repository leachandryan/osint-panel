import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Box, AppBar, Toolbar, Typography, Button, Tabs, Tab, Dialog, DialogTitle, DialogContent, DialogActions, IconButton } from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import ChatIcon from "@mui/icons-material/Chat";
import CodeIcon from "@mui/icons-material/Code";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import CloseIcon from "@mui/icons-material/Close";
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
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;

      // Cmd/Ctrl + 1: Switch to Chat tab
      if (isMod && e.key === "1") {
        e.preventDefault();
        setActiveTab("chat");
      }

      // Cmd/Ctrl + 2: Switch to Editor tab
      if (isMod && e.key === "2") {
        e.preventDefault();
        setActiveTab("editor");
      }

      // Cmd/Ctrl + , (comma): Open Settings
      if (isMod && e.key === ",") {
        e.preventDefault();
        setIsSettingsOpen(true);
      }

      // Cmd/Ctrl + /: Show keyboard shortcuts help
      if (isMod && e.key === "/") {
        e.preventDefault();
        setShowKeyboardHelp(true);
      }

      // Escape: Close dialogs
      if (e.key === "Escape") {
        if (showKeyboardHelp) {
          e.preventDefault();
          setShowKeyboardHelp(false);
        } else if (isSettingsOpen) {
          e.preventDefault();
          setIsSettingsOpen(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showKeyboardHelp, isSettingsOpen]);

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
          <IconButton
            color="inherit"
            onClick={() => setShowKeyboardHelp(true)}
            sx={{ mr: 1 }}
            title="Keyboard shortcuts (Ctrl+/)"
          >
            <HelpOutlineIcon />
          </IconButton>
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

      {/* Keyboard Shortcuts Help Dialog */}
      <Dialog
        open={showKeyboardHelp}
        onClose={() => setShowKeyboardHelp(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Keyboard Shortcuts
          <IconButton onClick={() => setShowKeyboardHelp(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ '& > div': { mb: 2 } }}>
            <Typography variant="subtitle2" color="primary" sx={{ mb: 1, fontWeight: 600 }}>
              Navigation
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 1, mb: 2 }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + 1
              </Typography>
              <Typography variant="body2">Switch to Chat tab</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + 2
              </Typography>
              <Typography variant="body2">Switch to Editor tab</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + ,
              </Typography>
              <Typography variant="body2">Open Settings</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + /
              </Typography>
              <Typography variant="body2">Show keyboard shortcuts</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Escape
              </Typography>
              <Typography variant="body2">Close dialogs</Typography>
            </Box>

            <Typography variant="subtitle2" color="primary" sx={{ mb: 1, fontWeight: 600 }}>
              Chat
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 1, mb: 2 }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + K
              </Typography>
              <Typography variant="body2">New chat</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + E
              </Typography>
              <Typography variant="body2">Export conversation</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Enter
              </Typography>
              <Typography variant="body2">Send message</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Shift + Enter
              </Typography>
              <Typography variant="body2">New line in message</Typography>
            </Box>

            <Typography variant="subtitle2" color="primary" sx={{ mb: 1, fontWeight: 600 }}>
              Editor
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 1, mb: 2 }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + S
              </Typography>
              <Typography variant="body2">Save file</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + C
              </Typography>
              <Typography variant="body2">Copy selected text</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + V
              </Typography>
              <Typography variant="body2">Paste text</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl/Cmd + F
              </Typography>
              <Typography variant="body2">Find in file</Typography>
            </Box>

            <Typography variant="subtitle2" color="primary" sx={{ mb: 1, fontWeight: 600 }}>
              Terminal
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 1 }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl + Shift + C
              </Typography>
              <Typography variant="body2">Copy selected text</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl + Shift + V
              </Typography>
              <Typography variant="body2">Paste text</Typography>

              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                Ctrl + C
              </Typography>
              <Typography variant="body2">Interrupt command</Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowKeyboardHelp(false)} variant="contained">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Home;
