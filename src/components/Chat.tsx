import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { save } from "@tauri-apps/plugin-dialog";
import { Allotment } from "allotment";
import "allotment/dist/style.css";
import {
  Box,
  Typography,
  IconButton,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  Avatar,
  CircularProgress,
  Chip,
  Divider,
  Button,
  Tooltip,
  Snackbar,
  Alert,
} from "@mui/material";
import {
  Add as AddIcon,
  Send as SendIcon,
  Delete as DeleteIcon,
  AttachFile as AttachFileIcon,
  ContentCopy as ContentCopyIcon,
} from "@mui/icons-material";
import { SelectedFile } from "./FileBrowser";
import { config } from "../config";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  files?: SelectedFile[];
}

interface Conversation {
  id: string;
  title: string;
  model: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

interface ChatProps {
  username: string;
  onSwitchToFileEditor?: () => void;
}

const DRAWER_WIDTH = 280;

function Chat({ username, onSwitchToFileEditor }: ChatProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<"claude" | "gpt" | "gemini">("claude");
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [copySnackbarOpen, setCopySnackbarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [currentConversation?.messages]);

  useEffect(() => {
    // Auto-save conversation when messages change
    if (currentConversation && currentConversation.messages.length > 0) {
      saveCurrentConversation();
    }
  }, [currentConversation?.messages]);

  useEffect(() => {
    // Keyboard shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K: New chat
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        handleNewChat();
      }
      // Cmd/Ctrl + E: Export current conversation as JSON
      if ((e.metaKey || e.ctrlKey) && e.key === "e" && currentConversation) {
        e.preventDefault();
        exportAsJSON();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentConversation]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadConversations = async () => {
    try {
      const result = await invoke<string>("get_conversations");
      const convs: Conversation[] = JSON.parse(result).map((c: any) => ({
        ...c,
        messages: c.messages.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp),
        })),
        createdAt: new Date(c.createdAt),
        updatedAt: new Date(c.updatedAt),
      }));
      setConversations(convs.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
    } catch (error) {
      console.error("Failed to load conversations:", error);
    }
  };

  const saveCurrentConversation = async () => {
    if (!currentConversation) return;

    try {
      const conv = {
        ...currentConversation,
        updatedAt: new Date(),
      };
      await invoke("save_conversation", { conversation: JSON.stringify(conv) });
      await loadConversations();
    } catch (error) {
      console.error("Failed to save conversation:", error);
    }
  };

  const getApiKey = async (model: string): Promise<string> => {
    try {
      const key = await invoke<string>("get_api_key", { provider: model === "claude" ? "anthropic" : model === "gpt" ? "openai" : "google" });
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
    const history = currentConversation?.messages.map(msg => ({
      role: msg.role,
      content: msg.content,
    })) || [];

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
    setSelectedFiles([]); // Clear selected files after sending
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

  const handleLoadConversation = (conv: Conversation) => {
    setCurrentConversation(conv);
    setSelectedModel(conv.model as any);
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await invoke("delete_conversation", { conversationId: convId });
      if (currentConversation?.id === convId) {
        setCurrentConversation(null);
      }
      await loadConversations();
    } catch (error) {
      console.error("Failed to delete conversation:", error);
    }
  };

  const exportAsJSON = async () => {
    if (!currentConversation) return;

    try {
      const filePath = await save({
        defaultPath: `chat-${currentConversation.id}.json`,
        filters: [{
          name: "JSON",
          extensions: ["json"],
        }],
      });

      if (filePath) {
        const exportData = {
          title: currentConversation.title,
          model: currentConversation.model,
          messages: currentConversation.messages,
          createdAt: currentConversation.createdAt,
          updatedAt: currentConversation.updatedAt,
        };
        await writeTextFile(filePath, JSON.stringify(exportData, null, 2));
      }
    } catch (error) {
      console.error("Failed to export as JSON:", error);
    }
  };

  const exportAsMarkdown = async () => {
    if (!currentConversation) return;

    try {
      const filePath = await save({
        defaultPath: `chat-${currentConversation.id}.md`,
        filters: [{
          name: "Markdown",
          extensions: ["md"],
        }],
      });

      if (filePath) {
        let markdown = `# ${currentConversation.title}\n\n`;
        markdown += `**Model:** ${getModelDisplayName(currentConversation.model)}\n`;
        markdown += `**Created:** ${currentConversation.createdAt.toLocaleString()}\n\n`;
        markdown += `---\n\n`;

        currentConversation.messages.forEach((msg) => {
          const role = msg.role === "user" ? "User" : getModelDisplayName(currentConversation.model);
          const time = msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          markdown += `## ${role} (${time})\n\n`;
          markdown += `${msg.content}\n\n`;
        });

        await writeTextFile(filePath, markdown);
      }
    } catch (error) {
      console.error("Failed to export as Markdown:", error);
    }
  };

  const getModelDisplayName = (model: string) => {
    const names = {
      claude: "Claude (Anthropic)",
      gpt: "GPT (OpenAI)",
      gemini: "Gemini (Google)",
    };
    return names[model as keyof typeof names] || model;
  };

  const handleCopyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopySnackbarOpen(true);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
    }
  };

  return (
    <Box sx={{ display: "flex", height: "100%", width: "100%" }}>
      <Allotment>
        {/* Sidebar */}
        <Allotment.Pane minSize={200} preferredSize={280} maxSize={400}>
          <Box
            sx={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#1e1e1e",
              color: "#fff",
              borderRight: 1,
              borderColor: 'divider',
            }}
          >
        <Box sx={{ p: 2 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
            LangChain
          </Typography>

          <Button
            fullWidth
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleNewChat}
            sx={{
              mb: 2,
              backgroundColor: "#2d2d2d",
              "&:hover": { backgroundColor: "#3d3d3d" },
            }}
          >
            New Chat
          </Button>

          <FormControl fullWidth sx={{ mb: 2 }}>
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
              <MenuItem value="claude">Claude (Anthropic)</MenuItem>
              <MenuItem value="gpt">GPT (OpenAI)</MenuItem>
              <MenuItem value="gemini">Gemini (Google)</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Divider sx={{ borderColor: "#3d3d3d" }} />

        {/* Chat History */}
        <Box sx={{ flexGrow: 1, overflow: "auto", px: 1 }}>
          <Typography variant="caption" sx={{ px: 2, py: 1, display: "block", color: "#888" }}>
            Recent Chats
          </Typography>
          {conversations.length === 0 ? (
            <Typography variant="body2" sx={{ px: 2, py: 2, color: "#666" }}>
              No chat history yet
            </Typography>
          ) : (
            <List dense>
              {conversations.map((conv) => (
                <ListItem
                  key={conv.id}
                  disablePadding
                  secondaryAction={
                    <IconButton
                      edge="end"
                      size="small"
                      onClick={(e) => handleDeleteConversation(conv.id, e)}
                      sx={{ color: "#888", "&:hover": { color: "#f44336" } }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  }
                >
                  <ListItemButton
                    selected={currentConversation?.id === conv.id}
                    onClick={() => handleLoadConversation(conv)}
                    sx={{
                      borderRadius: 1,
                      "&.Mui-selected": {
                        backgroundColor: "#2d2d2d",
                        "&:hover": { backgroundColor: "#3d3d3d" },
                      },
                      "&:hover": { backgroundColor: "#252525" },
                    }}
                  >
                    <ListItemText
                      primary={conv.title}
                      secondary={`${conv.messages.length} messages`}
                      primaryTypographyProps={{
                        sx: { fontSize: "0.875rem", color: "#fff" },
                      }}
                      secondaryTypographyProps={{
                        sx: { fontSize: "0.75rem", color: "#888" },
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          )}
        </Box>

        <Divider sx={{ borderColor: "#3d3d3d" }} />

        {/* User Info Footer */}
        <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 1, borderTop: "1px solid #3d3d3d", mt: "auto" }}>
          <Avatar sx={{ width: 32, height: 32, backgroundColor: "#4a90e2" }}>
            {username[0].toUpperCase()}
          </Avatar>
          <Typography variant="body2" sx={{ color: "#fff" }}>
            {username}
          </Typography>
        </Box>
      </Box>
        </Allotment.Pane>

        {/* Main Chat Area */}
        <Allotment.Pane minSize={400}>
          <Box sx={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Messages Area */}
        <Box
          sx={{
            flex: 1,
            overflow: "auto",
            p: 3,
            backgroundColor: "#1a1a1a",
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
              }}
            >
              <Typography variant="h5" sx={{ mb: 2, color: "#fff" }}>
                Start a conversation
              </Typography>
              <Typography variant="body1" sx={{ mb: 2 }}>
                Select a model and send a message to begin chatting with AI.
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
                    gap: 2,
                    mb: 3,
                    alignItems: "flex-start",
                  }}
                >
                  <Avatar
                    sx={{
                      backgroundColor: message.role === "user" ? "#4a90e2" : "#666",
                      width: 36,
                      height: 36,
                    }}
                  >
                    {message.role === "user" ? username[0].toUpperCase() : "AI"}
                  </Avatar>
                  <Box sx={{ flexGrow: 1, maxWidth: "calc(100% - 52px)" }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: "#fff" }}>
                        {message.role === "user" ? username : getModelDisplayName(currentConversation.model)}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#888" }}>
                        {message.timestamp.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Typography>
                    </Box>
                    <Paper
                      sx={{
                        p: 2,
                        backgroundColor: message.role === "user" ? "#2d2d2d" : "#1e1e1e",
                        color: "#fff",
                        border: "1px solid #3d3d3d",
                        borderRadius: 2,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        position: "relative",
                        "&:hover .copy-button": {
                          opacity: 1,
                        },
                      }}
                    >
                      <Typography variant="body2">{message.content}</Typography>
                      <Tooltip title="Copy message">
                        <IconButton
                          className="copy-button"
                          size="small"
                          onClick={() => handleCopyMessage(message.content)}
                          sx={{
                            position: "absolute",
                            top: 8,
                            right: 8,
                            opacity: 0,
                            transition: "opacity 0.2s",
                            backgroundColor: "#3d3d3d",
                            "&:hover": {
                              backgroundColor: "#4d4d4d",
                            },
                          }}
                        >
                          <ContentCopyIcon sx={{ fontSize: 16, color: "#fff" }} />
                        </IconButton>
                      </Tooltip>
                      {message.files && message.files.length > 0 && (
                        <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid #3d3d3d" }}>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                            <AttachFileIcon fontSize="small" sx={{ color: "#888" }} />
                            <Typography variant="caption" sx={{ color: "#888" }}>
                              Attached Files ({message.files.length}):
                            </Typography>
                          </Box>
                          {message.files.map((file, idx) => (
                            <Chip
                              key={idx}
                              label={file.name}
                              size="small"
                              sx={{
                                mr: 1,
                                mb: 1,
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
                    gap: 2,
                    mb: 3,
                    alignItems: "flex-start",
                  }}
                >
                  <Avatar sx={{ backgroundColor: "#666", width: 36, height: 36 }}>
                    AI
                  </Avatar>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: "#fff", mb: 0.5 }}>
                      {getModelDisplayName(selectedModel)}
                    </Typography>
                    <Paper
                      sx={{
                        p: 2,
                        backgroundColor: "#1e1e1e",
                        border: "1px solid #3d3d3d",
                        borderRadius: 2,
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                      }}
                    >
                      <CircularProgress size={16} sx={{ color: "#888" }} />
                      <Typography variant="body2" sx={{ color: "#888" }}>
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

        {/* Input Area */}
        <Box
          sx={{
            p: 2,
            backgroundColor: "#2d2d2d",
            borderTop: "1px solid #3d3d3d",
          }}
        >
          <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
            <IconButton
              onClick={onSwitchToFileEditor}
              sx={{
                color: "#fff",
                backgroundColor: "#2d2d2d",
                "&:hover": { backgroundColor: "#3d3d3d" },
              }}
              title="Attach files or folders"
            >
              <AttachFileIcon />
            </IconButton>
            <TextField
              fullWidth
              multiline
              maxRows={4}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message..."
              variant="outlined"
              sx={{
                "& .MuiOutlinedInput-root": {
                  color: "#fff",
                  backgroundColor: "#1e1e1e",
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
              sx={{
                backgroundColor: "#4a90e2",
                color: "#fff",
                "&:hover": { backgroundColor: "#357abd" },
                "&:disabled": { backgroundColor: "#3d3d3d", color: "#666" },
              }}
            >
              <SendIcon />
            </IconButton>
          </Box>
        </Box>
          </Box>
        </Allotment.Pane>
      </Allotment>

      {/* Copy confirmation snackbar */}
      <Snackbar
        open={copySnackbarOpen}
        autoHideDuration={2000}
        onClose={() => setCopySnackbarOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setCopySnackbarOpen(false)} severity="success" sx={{ width: "100%" }}>
          Message copied to clipboard!
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Chat;
