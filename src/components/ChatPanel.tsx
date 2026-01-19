import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Box,
  Typography,
  IconButton,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Paper,
  Avatar,
  CircularProgress,
  Chip,
  Tooltip,
  Button,
} from "@mui/material";
import {
  Send as SendIcon,
  AttachFile as AttachFileIcon,
  Add as AddIcon,
  SmartToy as AgentIcon,
} from "@mui/icons-material";
import { SelectedFile } from "./FileBrowser";
import { config } from "../config";
import { AIAction, AIActionsPanel, parseAIActions, executeAction } from "./AIActions";
import { useTerminal } from "../contexts/TerminalContext";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  files?: SelectedFile[];
  actions?: AIAction[];
}

interface Conversation {
  id: string;
  title: string;
  model: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

interface ChatPanelProps {
  username: string;
  selectedFiles?: SelectedFile[];
  onClearSelectedFiles?: () => void;
  workspaceRoot?: string;
  onFileChanged?: (path: string) => void;
}

function ChatPanel({ username, selectedFiles = [], onClearSelectedFiles, workspaceRoot, onFileChanged }: ChatPanelProps) {
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<"claude" | "gpt" | "gemini">("claude");
  const [agentMode, setAgentMode] = useState(true); // Agent mode on by default
  const [pendingActions, setPendingActions] = useState<AIAction[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const actionsContainerRef = useRef<HTMLDivElement>(null);
  const { executeCommand: terminalExecuteCommand } = useTerminal();

  // Keyboard shortcuts for approving/rejecting actions (Y/N)
  useEffect(() => {
    const hasPendingActions = pendingActions.some(a => a.status === "pending");
    if (!hasPendingActions) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const firstPendingAction = pendingActions.find(a => a.status === "pending");
      if (!firstPendingAction) return;

      if (e.key === "y" || e.key === "Y") {
        e.preventDefault();
        handleApproveAction(firstPendingAction.id);
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        handleRejectAction(firstPendingAction.id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingActions]);

  useEffect(() => {
    scrollToBottom();
  }, [currentConversation?.messages]);

  useEffect(() => {
    // Auto-save conversation when messages change
    if (currentConversation && currentConversation.messages.length > 0) {
      saveCurrentConversation();
    }
  }, [currentConversation?.messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const saveCurrentConversation = async () => {
    if (!currentConversation) return;

    try {
      const conv = {
        ...currentConversation,
        updatedAt: new Date(),
      };
      await invoke("save_conversation", { conversation: JSON.stringify(conv) });
    } catch (error) {
      console.error("Failed to save conversation:", error);
    }
  };

  const getApiKey = async (model: string): Promise<string> => {
    try {
      const key = await invoke<string>("get_api_key", {
        provider: model === "claude" ? "anthropic" : model === "gpt" ? "openai" : "google"
      });
      return key;
    } catch (error) {
      console.error("Failed to get API key:", error);
      return "";
    }
  };

  const callBackendAPIStream = async (
    userMessage: string,
    files: SelectedFile[],
    onToken: (token: string) => void,
    onComplete: () => void,
    onError: (error: Error) => void
  ) => {
    const apiKey = await getApiKey(selectedModel);

    if (!apiKey) {
      onError(new Error(`No API key found for ${selectedModel}. Please add your API key in Settings.`));
      return;
    }

    // Convert conversation history to backend format
    const history: { role: string; content: string }[] = currentConversation?.messages.map(msg => ({
      role: msg.role,
      content: msg.content,
    })) || [];

    // Add system prompt for agent mode
    const agentSystemPrompt = getAgentSystemPrompt();
    if (agentSystemPrompt) {
      history.unshift({
        role: "system",
        content: agentSystemPrompt,
      });
    }

    // Prepare file context
    const fileContext = files.map(file => ({
      name: file.name,
      path: file.path,
      content: file.content || "",
    }));

    const requestBody = {
      message: userMessage,
      model: selectedModel,
      api_key: apiKey,
      conversation_history: history,
      config: {
        temperature: 0.7,
        max_tokens: 2048,
      },
      files: fileContext,
    };

    try {
      const response = await fetch(`${config.BACKEND_URL}${config.API_ENDPOINTS.CHAT_STREAM}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        let errorMessage = `API request failed with status ${response.status}`;
        try {
          const errorData = await response.json();
          if (errorData.detail) {
            if (typeof errorData.detail === "string") {
              errorMessage = errorData.detail;
            } else if (Array.isArray(errorData.detail)) {
              errorMessage = errorData.detail.map((e: any) => e.msg || JSON.stringify(e)).join(", ");
            }
          }
        } catch {
          if (response.status === 422) {
            errorMessage = "Invalid request format. Please check your input.";
          } else if (response.status === 500) {
            errorMessage = "Internal server error. The AI provider may be experiencing issues.";
          } else if (response.status === 401 || response.status === 403) {
            errorMessage = "Authentication failed. Please check your API key in Settings.";
          }
        }
        throw new Error(errorMessage);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("Response body is not readable");
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") {
              onComplete();
              return;
            }

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === "token" && parsed.content) {
                onToken(parsed.content);
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }

      onComplete();
    } catch (error: any) {
      // Provide more specific error messages
      if (error.message.includes("Failed to fetch") || error.name === "TypeError") {
        onError(new Error("Cannot connect to backend server. Please ensure the Python backend is running on http://localhost:8000"));
      } else if (error.message.includes("API key")) {
        onError(error);
      } else if (error.message.includes("timeout")) {
        onError(new Error("Request timed out. The AI model may be taking too long to respond."));
      } else {
        onError(error);
      }
    }
  };

  const generateConversationTitle = (firstMessage: string): string => {
    const maxLength = 40;
    if (firstMessage.length <= maxLength) return firstMessage;
    return firstMessage.substring(0, maxLength) + "...";
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
      files: selectedFiles.length > 0 ? [...selectedFiles] : undefined,
    };

    const messagesToSend = selectedFiles.length > 0 ? [...selectedFiles] : [];

    // Create new conversation if needed
    if (!currentConversation) {
      const newConv: Conversation = {
        id: Date.now().toString(),
        title: generateConversationTitle(input.trim()),
        model: selectedModel,
        messages: [userMessage],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setCurrentConversation(newConv);
    } else {
      setCurrentConversation({
        ...currentConversation,
        messages: [...currentConversation.messages, userMessage],
      });
    }

    setInput("");
    if (onClearSelectedFiles) {
      onClearSelectedFiles();
    }
    setIsLoading(true);

    // Create placeholder AI message for streaming
    const aiMessageId = (Date.now() + 1).toString();
    const aiMessage: Message = {
      id: aiMessageId,
      role: "assistant",
      content: "",
      timestamp: new Date(),
    };

    setCurrentConversation((prev) =>
      prev ? { ...prev, messages: [...prev.messages, aiMessage] } : null
    );

    let accumulatedContent = "";

    await callBackendAPIStream(
      userMessage.content,
      messagesToSend,
      // onToken
      (token: string) => {
        accumulatedContent += token;
        setCurrentConversation((prev) => {
          if (!prev) return null;
          const updatedMessages = prev.messages.map((msg) =>
            msg.id === aiMessageId ? { ...msg, content: accumulatedContent } : msg
          );
          return { ...prev, messages: updatedMessages };
        });
      },
      // onComplete
      () => {
        setIsLoading(false);

        // Parse AI response for actions if in agent mode
        if (agentMode && accumulatedContent) {
          const { cleanedResponse, actions } = parseAIActions(accumulatedContent);

          if (actions.length > 0) {
            // Update the message with cleaned response
            setCurrentConversation((prev) => {
              if (!prev) return null;
              const updatedMessages = prev.messages.map((msg) =>
                msg.id === aiMessageId ? { ...msg, content: cleanedResponse, actions } : msg
              );
              return { ...prev, messages: updatedMessages };
            });

            // Add actions to pending list
            setPendingActions(prev => [...prev, ...actions]);
          }
        }
      },
      // onError
      (error: Error) => {
        console.error("Failed to get AI response:", error);
        setCurrentConversation((prev) => {
          if (!prev) return null;
          const updatedMessages = prev.messages.map((msg) =>
            msg.id === aiMessageId
              ? {
                  ...msg,
                  content: `Error: ${error.message || "Failed to get response from AI. Please check your API key and backend connection."}`,
                }
              : msg
          );
          return { ...prev, messages: updatedMessages };
        });
        setIsLoading(false);
      }
    );
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleNewChat = () => {
    setCurrentConversation(null);
  };

  const getModelDisplayName = (model: string) => {
    const names = {
      claude: "Claude",
      gpt: "GPT",
      gemini: "Gemini",
    };
    return names[model as keyof typeof names] || model;
  };

  // AI Action handlers
  const handleApproveAction = async (actionId: string) => {
    console.log("[AI Action] Approving action:", actionId);
    const action = pendingActions.find(a => a.id === actionId);
    if (!action) {
      console.error("[AI Action] Action not found:", actionId);
      return;
    }

    console.log("[AI Action] Found action:", action);

    // Update status to executing
    setPendingActions(prev => prev.map(a =>
      a.id === actionId ? { ...a, status: "executing" as const } : a
    ));

    // Execute the action - pass terminal execute function for commands
    console.log("[AI Action] Executing action...");
    const result = await executeAction(action, terminalExecuteCommand);
    console.log("[AI Action] Execution result:", result);

    // Update with result
    setPendingActions(prev => prev.map(a =>
      a.id === actionId ? result : a
    ));

    // If file was changed, notify parent
    if ((result.type === "write_file" || result.type === "edit_file") && result.status === "completed" && onFileChanged) {
      onFileChanged(result.filePath || "");
    }
  };

  const handleRejectAction = (actionId: string) => {
    setPendingActions(prev => prev.map(a =>
      a.id === actionId ? { ...a, status: "rejected" as const } : a
    ));
  };

  const handleApproveAllActions = async () => {
    const pending = pendingActions.filter(a => a.status === "pending");
    for (const action of pending) {
      await handleApproveAction(action.id);
    }
  };

  const handleRejectAllActions = () => {
    setPendingActions(prev => prev.map(a =>
      a.status === "pending" ? { ...a, status: "rejected" as const } : a
    ));
  };

  // Get system prompt for agent mode
  const getAgentSystemPrompt = () => {
    if (!agentMode) return "";

    return `You are an AI coding assistant with the ability to read files, write files, edit files, and run terminal commands. When you need to perform these actions, use the following XML-like tags:

To read a file:
<read_file path="/absolute/path/to/file"/>

To write a new file or overwrite existing:
<write_file path="/absolute/path/to/file">
file content here
</write_file>

To edit part of an existing file (find and replace):
<edit_file path="/absolute/path/to/file"><old>exact text to find</old><new>replacement text</new></edit_file>

To run a terminal command:
<run_command cwd="/optional/working/directory">command here</run_command>

${workspaceRoot ? `The current workspace root is: ${workspaceRoot}` : ""}

Important:
- Always use absolute paths for file operations
- For edit_file, the <old> section must exactly match text in the file
- Commands will be executed with user approval
- Explain what you're doing before and after using these tools
- If you're unsure about a path, ask the user first`;
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "#1e1e1e",
        color: "#fff",
      }}
    >
      {/* Header */}
      <Box
        sx={{
          p: 2,
          borderBottom: "1px solid #3d3d3d",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            AI Assistant
          </Typography>
          {currentConversation && (
            <Chip
              label={`${currentConversation.messages.length} msgs`}
              size="small"
              sx={{ backgroundColor: "#2d2d2d", color: "#aaa" }}
            />
          )}
          {agentMode && (
            <Chip
              label="Agent Mode"
              size="small"
              sx={{ backgroundColor: "#4caf50", color: "#fff", fontWeight: 600 }}
            />
          )}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Tooltip title={agentMode ? "Disable Agent Mode" : "Enable Agent Mode (allows AI to read/write files and run commands)"}>
            <IconButton
              onClick={() => setAgentMode(!agentMode)}
              size="small"
              sx={{
                color: agentMode ? "#4caf50" : "#888",
                backgroundColor: agentMode ? "rgba(76, 175, 80, 0.1)" : "transparent",
                "&:hover": { backgroundColor: agentMode ? "rgba(76, 175, 80, 0.2)" : "#3d3d3d" },
              }}
            >
              <AgentIcon />
            </IconButton>
          </Tooltip>
          <IconButton
            onClick={handleNewChat}
            size="small"
            sx={{ color: "#fff", "&:hover": { backgroundColor: "#3d3d3d" } }}
            title="New Chat"
          >
            <AddIcon />
          </IconButton>
        </Box>
      </Box>

      {/* Model Selector */}
      <Box sx={{ p: 2, borderBottom: "1px solid #3d3d3d" }}>
        <FormControl fullWidth size="small">
          <InputLabel sx={{ color: "#aaa" }}>Model</InputLabel>
          <Select
            value={selectedModel}
            label="Model"
            onChange={(e) => setSelectedModel(e.target.value as any)}
            sx={{
              color: "#fff",
              ".MuiOutlinedInput-notchedOutline": { borderColor: "#3d3d3d" },
              "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#4d4d4d" },
              "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#5d5d5d" },
              ".MuiSvgIcon-root": { color: "#fff" },
            }}
          >
            <MenuItem value="claude">Claude</MenuItem>
            <MenuItem value="gpt">GPT</MenuItem>
            <MenuItem value="gemini">Gemini</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Messages Area */}
      <Box
        sx={{
          flex: 1,
          overflow: "auto",
          p: 2,
        }}
      >
        {!currentConversation || currentConversation.messages.length === 0 ? (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              color: "#888",
              textAlign: "center",
            }}
          >
            <Typography variant="body1" sx={{ mb: 2 }}>
              Start a conversation
            </Typography>
            <Typography variant="body2" sx={{ mb: 2, color: "#666" }}>
              Send a message to chat with AI about your code
            </Typography>
            <Chip label={getModelDisplayName(selectedModel)} sx={{ backgroundColor: "#2d2d2d", color: "#fff" }} />
          </Box>
        ) : (
          <>
            {currentConversation.messages.map((message) => (
              <Box
                key={message.id}
                sx={{
                  display: "flex",
                  gap: 1.5,
                  mb: 3,
                  alignItems: "flex-start",
                }}
              >
                <Avatar
                  sx={{
                    backgroundColor: message.role === "user" ? "#4a90e2" : "#666",
                    width: 32,
                    height: 32,
                    fontSize: "0.875rem",
                  }}
                >
                  {message.role === "user" ? username[0].toUpperCase() : "AI"}
                </Avatar>
                <Box sx={{ flexGrow: 1, maxWidth: "calc(100% - 44px)" }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: "#fff" }}>
                      {message.role === "user" ? username : getModelDisplayName(currentConversation.model)}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#666" }}>
                      {message.timestamp.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Typography>
                  </Box>
                  <Paper
                    sx={{
                      p: 1.5,
                      backgroundColor: message.role === "user" ? "#2d2d2d" : "#1a1a1a",
                      color: "#fff",
                      border: "1px solid #3d3d3d",
                      borderRadius: 1.5,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    <Typography variant="body2" sx={{ fontSize: "0.875rem" }}>
                      {message.content}
                    </Typography>
                    {message.files && message.files.length > 0 && (
                      <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid #3d3d3d" }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                          <AttachFileIcon fontSize="small" sx={{ color: "#888", fontSize: "1rem" }} />
                          <Typography variant="caption" sx={{ color: "#888" }}>
                            Attached ({message.files.length}):
                          </Typography>
                        </Box>
                        {message.files.map((file, idx) => (
                          <Chip
                            key={idx}
                            label={file.name}
                            size="small"
                            sx={{
                              mr: 0.5,
                              mb: 0.5,
                              height: 24,
                              fontSize: "0.75rem",
                              backgroundColor: "#3d3d3d",
                              color: "#fff",
                            }}
                          />
                        ))}
                      </Box>
                    )}
                  </Paper>
                </Box>
              </Box>
            ))}
            {isLoading && (
              <Box
                sx={{
                  display: "flex",
                  gap: 1.5,
                  mb: 3,
                  alignItems: "flex-start",
                }}
              >
                <Avatar sx={{ backgroundColor: "#666", width: 32, height: 32, fontSize: "0.875rem" }}>
                  AI
                </Avatar>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: "#fff", mb: 0.5 }}>
                    {getModelDisplayName(selectedModel)}
                  </Typography>
                  <Paper
                    sx={{
                      p: 1.5,
                      backgroundColor: "#1a1a1a",
                      border: "1px solid #3d3d3d",
                      borderRadius: 1.5,
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <CircularProgress size={14} sx={{ color: "#888" }} />
                    <Typography variant="body2" sx={{ color: "#888", fontSize: "0.875rem" }}>
                      Thinking...
                    </Typography>
                  </Paper>
                </Box>
              </Box>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </Box>

      {/* Actions Panel - Above Input */}
      {pendingActions.length > 0 && (
        <Box
          ref={actionsContainerRef}
          sx={{
            p: 2,
            backgroundColor: "#1a1a1a",
            borderTop: pendingActions.some(a => a.status === "pending") ? "2px solid #ffa726" : "1px solid #3d3d3d",
            maxHeight: "300px",
            overflow: "auto",
          }}
        >
          {pendingActions.some(a => a.status === "pending") && (
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
              <Typography variant="subtitle2" sx={{ color: "#ffa726", fontWeight: 600 }}>
                AI Requests Your Approval (Press Y to approve, N to reject)
              </Typography>
              <Button
                size="small"
                variant="text"
                onClick={() => setPendingActions([])}
                sx={{ color: "#888", fontSize: "0.7rem" }}
              >
                Clear All
              </Button>
            </Box>
          )}
          {!pendingActions.some(a => a.status === "pending") && (
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
              <Typography variant="subtitle2" sx={{ color: "#888", fontWeight: 600 }}>
                Completed Actions
              </Typography>
              <Button
                size="small"
                variant="text"
                onClick={() => setPendingActions([])}
                sx={{ color: "#888", fontSize: "0.7rem" }}
              >
                Clear
              </Button>
            </Box>
          )}
          <AIActionsPanel
            actions={pendingActions}
            onApprove={handleApproveAction}
            onReject={handleRejectAction}
            onApproveAll={handleApproveAllActions}
            onRejectAll={handleRejectAllActions}
          />
        </Box>
      )}

      {/* Input Area */}
      <Box
        sx={{
          p: 2,
          backgroundColor: "#252525",
          borderTop: "1px solid #3d3d3d",
        }}
      >
        {/* Show selected files */}
        {selectedFiles.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
              <AttachFileIcon fontSize="small" sx={{ color: "#888" }} />
              <Typography variant="caption" sx={{ color: "#888" }}>
                Selected files ({selectedFiles.length}):
              </Typography>
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
              {selectedFiles.map((file, idx) => (
                <Chip
                  key={idx}
                  label={file.name}
                  size="small"
                  sx={{
                    height: 24,
                    fontSize: "0.75rem",
                    backgroundColor: "#3d3d3d",
                    color: "#fff",
                  }}
                />
              ))}
            </Box>
          </Box>
        )}

        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
          <TextField
            fullWidth
            multiline
            maxRows={4}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Ask about your code..."
            variant="outlined"
            size="small"
            sx={{
              "& .MuiOutlinedInput-root": {
                color: "#fff",
                backgroundColor: "#1e1e1e",
                fontSize: "0.875rem",
                "& fieldset": { borderColor: "#3d3d3d" },
                "&:hover fieldset": { borderColor: "#4d4d4d" },
                "&.Mui-focused fieldset": { borderColor: "#5d5d5d" },
              },
              "& .MuiInputBase-input::placeholder": {
                color: "#666",
                opacity: 1,
              },
            }}
          />
          <IconButton
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            size="small"
            sx={{
              backgroundColor: "#4a90e2",
              color: "#fff",
              "&:hover": { backgroundColor: "#357abd" },
              "&:disabled": { backgroundColor: "#3d3d3d", color: "#666" },
            }}
          >
            <SendIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>
    </Box>
  );
}

export default ChatPanel;
