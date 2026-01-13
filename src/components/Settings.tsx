import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./Settings.css";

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

      // Save each API key
      if (apiKeys.anthropic) {
        await invoke("set_api_key", { provider: "anthropic", key: apiKeys.anthropic });
      }
      if (apiKeys.openai) {
        await invoke("set_api_key", { provider: "openai", key: apiKeys.openai });
      }
      if (apiKeys.google) {
        await invoke("set_api_key", { provider: "google", key: apiKeys.google });
      }

      setSaveStatus("Saved successfully!");
      setTimeout(() => setSaveStatus(""), 2000);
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
    if (!key) return true; // Empty is valid (user might not have all keys)

    switch (provider) {
      case "anthropic":
        return key.startsWith("sk-ant-");
      case "openai":
        return key.startsWith("sk-");
      case "google":
        return key.length > 20; // Google keys don't have a standard prefix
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

  if (!isOpen) return null;

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>Settings</h2>
          <button className="close-button" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="settings-content">
          <h3>API Key Management</h3>
          <p className="settings-description">
            Enter your API keys to enable AI model integrations. Keys are stored securely on your local machine.
          </p>

          {loading && <div className="loading-spinner">Loading...</div>}

          <div className="api-key-section">
            <label htmlFor="anthropic-key">
              <strong>Anthropic Claude</strong>
              <span className="key-hint">Get your key at console.anthropic.com</span>
            </label>
            <div className="input-group">
              <input
                id="anthropic-key"
                type="password"
                value={apiKeys.anthropic}
                onChange={(e) => setApiKeys({ ...apiKeys, anthropic: e.target.value })}
                placeholder="sk-ant-..."
                className={getKeyValidationMessage("anthropic", apiKeys.anthropic) ? "invalid" : ""}
              />
              {apiKeys.anthropic && (
                <button
                  className="clear-button"
                  onClick={() => handleClear("anthropic")}
                  title="Clear key"
                >
                  Clear
                </button>
              )}
            </div>
            {getKeyValidationMessage("anthropic", apiKeys.anthropic) && (
              <span className="validation-error">
                {getKeyValidationMessage("anthropic", apiKeys.anthropic)}
              </span>
            )}
          </div>

          <div className="api-key-section">
            <label htmlFor="openai-key">
              <strong>OpenAI</strong>
              <span className="key-hint">Get your key at platform.openai.com</span>
            </label>
            <div className="input-group">
              <input
                id="openai-key"
                type="password"
                value={apiKeys.openai}
                onChange={(e) => setApiKeys({ ...apiKeys, openai: e.target.value })}
                placeholder="sk-..."
                className={getKeyValidationMessage("openai", apiKeys.openai) ? "invalid" : ""}
              />
              {apiKeys.openai && (
                <button
                  className="clear-button"
                  onClick={() => handleClear("openai")}
                  title="Clear key"
                >
                  Clear
                </button>
              )}
            </div>
            {getKeyValidationMessage("openai", apiKeys.openai) && (
              <span className="validation-error">
                {getKeyValidationMessage("openai", apiKeys.openai)}
              </span>
            )}
          </div>

          <div className="api-key-section">
            <label htmlFor="google-key">
              <strong>Google Gemini</strong>
              <span className="key-hint">Get your key at makersuite.google.com</span>
            </label>
            <div className="input-group">
              <input
                id="google-key"
                type="password"
                value={apiKeys.google}
                onChange={(e) => setApiKeys({ ...apiKeys, google: e.target.value })}
                placeholder="Your Google API key"
                className={getKeyValidationMessage("google", apiKeys.google) ? "invalid" : ""}
              />
              {apiKeys.google && (
                <button
                  className="clear-button"
                  onClick={() => handleClear("google")}
                  title="Clear key"
                >
                  Clear
                </button>
              )}
            </div>
            {getKeyValidationMessage("google", apiKeys.google) && (
              <span className="validation-error">
                {getKeyValidationMessage("google", apiKeys.google)}
              </span>
            )}
          </div>

          {saveStatus && (
            <div className={`save-status ${saveStatus.includes("success") ? "success" : "error"}`}>
              {saveStatus}
            </div>
          )}
        </div>

        <div className="settings-footer">
          <button className="button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button-primary" onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Save Keys"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Settings;
