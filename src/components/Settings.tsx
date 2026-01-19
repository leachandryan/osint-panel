import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Typography,
  Box,
  IconButton,
  Alert,
  CircularProgress,
  InputAdornment,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ClearIcon from "@mui/icons-material/Clear";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ApiKeys {
  anthropic: string;
  openai: string;
  google: string;
}

function Settings({ isOpen, onClose }: SettingsProps) {
  const [apiKeys, setApiKeys] = useState<ApiKeys>({
    anthropic: "",
    openai: "",
    google: "",
  });
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>("");
  const [showKeys, setShowKeys] = useState<{ anthropic: boolean; openai: boolean; google: boolean }>({
    anthropic: false,
    openai: false,
    google: false,
  });

  useEffect(() => {
    if (isOpen) {
      loadApiKeys();
    }
  }, [isOpen]);

  const loadApiKeys = async () => {
    try {
      setLoading(true);
      const anthropic = await invoke<string>("get_api_key", { provider: "anthropic" }).catch(() => "");
      const openai = await invoke<string>("get_api_key", { provider: "openai" }).catch(() => "");
      const google = await invoke<string>("get_api_key", { provider: "google" }).catch(() => "");

      setApiKeys({
        anthropic,
        openai,
        google,
      });
    } catch (error) {
      console.error("Failed to load API keys:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      setSaveStatus("Saving...");

      if (apiKeys.anthropic) {
        await invoke("set_api_key", { provider: "anthropic", key: apiKeys.anthropic });
      }
      if (apiKeys.openai) {
        await invoke("set_api_key", { provider: "openai", key: apiKeys.openai });
      }
      if (apiKeys.google) {
        await invoke("set_api_key", { provider: "google", key: apiKeys.google });
      }

      setSaveStatus("✓ Keys saved successfully!");

      setTimeout(() => {
        setSaveStatus("");
        onClose();
      }, 1000);
    } catch (error) {
      console.error("Failed to save API keys:", error);
      setSaveStatus("Failed to save");
      setTimeout(() => setSaveStatus(""), 3000);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async (provider: keyof ApiKeys) => {
    try {
      await invoke("delete_api_key", { provider });
      setApiKeys((prev) => ({ ...prev, [provider]: "" }));
    } catch (error) {
      console.error(`Failed to clear ${provider} API key:`, error);
    }
  };

  const validateKeyFormat = (provider: string, key: string): boolean => {
    if (!key) return true;

    switch (provider) {
      case "anthropic":
        return key.startsWith("sk-ant-");
      case "openai":
        return key.startsWith("sk-");
      case "google":
        return key.length > 20;
      default:
        return true;
    }
  };

  const getKeyValidationMessage = (provider: string, key: string): string => {
    if (!key) return "";
    if (!validateKeyFormat(provider, key)) {
      switch (provider) {
        case "anthropic":
          return "Anthropic keys should start with 'sk-ant-'";
        case "openai":
          return "OpenAI keys should start with 'sk-'";
        case "google":
          return "Invalid Google API key format";
        default:
          return "";
      }
    }
    return "";
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: { borderRadius: 2 }
      }}
    >
      <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" component="div" fontWeight="600">
          Settings
        </Typography>
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{ color: (theme) => theme.palette.grey[500] }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Typography variant="h6" gutterBottom fontWeight="600">
          API Key Management
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          Enter your API keys to enable AI model integrations. Keys are stored securely on your local machine.
        </Typography>

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 3 }}>
            <CircularProgress size={30} />
          </Box>
        )}

        <Box sx={{ mt: 3 }}>
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2" fontWeight="600" gutterBottom>
              Anthropic Claude
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Get your key at console.anthropic.com
            </Typography>
            <TextField
              fullWidth
              type={showKeys.anthropic ? "text" : "password"}
              value={apiKeys.anthropic}
              onChange={(e) => setApiKeys({ ...apiKeys, anthropic: e.target.value })}
              placeholder="sk-ant-..."
              error={!!getKeyValidationMessage("anthropic", apiKeys.anthropic)}
              helperText={getKeyValidationMessage("anthropic", apiKeys.anthropic)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowKeys({ ...showKeys, anthropic: !showKeys.anthropic })}
                      edge="end"
                      size="small"
                    >
                      {showKeys.anthropic ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                    {apiKeys.anthropic && (
                      <IconButton
                        onClick={() => handleClear("anthropic")}
                        edge="end"
                        size="small"
                      >
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    )}
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2" fontWeight="600" gutterBottom>
              OpenAI
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Get your key at platform.openai.com
            </Typography>
            <TextField
              fullWidth
              type={showKeys.openai ? "text" : "password"}
              value={apiKeys.openai}
              onChange={(e) => setApiKeys({ ...apiKeys, openai: e.target.value })}
              placeholder="sk-..."
              error={!!getKeyValidationMessage("openai", apiKeys.openai)}
              helperText={getKeyValidationMessage("openai", apiKeys.openai)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowKeys({ ...showKeys, openai: !showKeys.openai })}
                      edge="end"
                      size="small"
                    >
                      {showKeys.openai ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                    {apiKeys.openai && (
                      <IconButton
                        onClick={() => handleClear("openai")}
                        edge="end"
                        size="small"
                      >
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    )}
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" fontWeight="600" gutterBottom>
              Google Gemini
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Get your key at makersuite.google.com
            </Typography>
            <TextField
              fullWidth
              type={showKeys.google ? "text" : "password"}
              value={apiKeys.google}
              onChange={(e) => setApiKeys({ ...apiKeys, google: e.target.value })}
              placeholder="Your Google API key"
              error={!!getKeyValidationMessage("google", apiKeys.google)}
              helperText={getKeyValidationMessage("google", apiKeys.google)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowKeys({ ...showKeys, google: !showKeys.google })}
                      edge="end"
                      size="small"
                    >
                      {showKeys.google ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                    {apiKeys.google && (
                      <IconButton
                        onClick={() => handleClear("google")}
                        edge="end"
                        size="small"
                      >
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    )}
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          {saveStatus && (
            <Alert
              severity={saveStatus.includes("success") ? "success" : "error"}
              sx={{ mt: 2 }}
            >
              {saveStatus}
            </Alert>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={loading}
        >
          {loading ? "Saving..." : "Save Keys"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default Settings;
