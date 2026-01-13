import { useState, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { save } from "@tauri-apps/plugin-dialog";
import "./Chat.css";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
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
}

function Chat({ username }: ChatProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<"claude" | "gpt" | "gemini">("claude");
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

  const mockAIResponse = (userMessage: string, model: string): string => {
    const responses = {
      claude: `Hello! I'm Claude (mocked). You said: "${userMessage}". This is a simulated response. Once the backend is connected, I'll provide real AI-powered responses!`,
      gpt: `Hi! I'm GPT (mocked). You asked: "${userMessage}". This is a test response. Real responses will come when the backend is integrated.`,
      gemini: `Hey! I'm Gemini (mocked). Your message was: "${userMessage}". This is a placeholder response until the backend is connected.`,
    };
    return responses[model as keyof typeof responses];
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
    };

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
    setIsLoading(true);

    // Simulate API delay
    setTimeout(() => {
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: mockAIResponse(userMessage.content, selectedModel),
        timestamp: new Date(),
      };

      setCurrentConversation((prev) =>
        prev ? { ...prev, messages: [...prev.messages, aiMessage] } : null
      );
      setIsLoading(false);
    }, 1000);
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

  return (
    <div className="chat-container">
      {/* Sidebar */}
      <div className="chat-sidebar">
        <div className="sidebar-header">
          <h2>LangChain</h2>
        </div>

        <button className="new-chat-button" onClick={handleNewChat}>
          <span className="plus-icon">+</span>
          New Chat
        </button>

        <div className="model-selector">
          <label>Model</label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value as any)}
          >
            <option value="claude">Claude (Anthropic)</option>
            <option value="gpt">GPT (OpenAI)</option>
            <option value="gemini">Gemini (Google)</option>
          </select>
        </div>

        {/* Chat History */}
        <div className="chat-history">
          <div className="history-label">Recent Chats</div>
          {conversations.length === 0 ? (
            <div className="history-empty">No chat history yet</div>
          ) : (
            <div className="history-list">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`history-item ${currentConversation?.id === conv.id ? "active" : ""}`}
                  onClick={() => handleLoadConversation(conv)}
                >
                  <div className="history-item-title">{conv.title}</div>
                  <div className="history-item-meta">
                    {conv.messages.length} messages
                  </div>
                  <button
                    className="history-item-delete"
                    onClick={(e) => handleDeleteConversation(conv.id, e)}
                    title="Delete conversation"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{username[0].toUpperCase()}</div>
            <span className="user-name">{username}</span>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="chat-main">
        {/* Export Buttons */}
        {currentConversation && currentConversation.messages.length > 0 && (
          <div className="chat-toolbar">
            <button className="toolbar-button" onClick={exportAsJSON} title="Export as JSON">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              JSON
            </button>
            <button className="toolbar-button" onClick={exportAsMarkdown} title="Export as Markdown">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              Markdown
            </button>
          </div>
        )}

        <div className="chat-messages">
          {!currentConversation || currentConversation.messages.length === 0 ? (
            <div className="empty-state">
              <h2>Start a conversation</h2>
              <p>Select a model and send a message to begin chatting with AI.</p>
              <div className="model-badge">{getModelDisplayName(selectedModel)}</div>
            </div>
          ) : (
            <>
              {currentConversation.messages.map((message) => (
                <div
                  key={message.id}
                  className={`message ${message.role === "user" ? "message-user" : "message-assistant"}`}
                >
                  <div className="message-avatar">
                    {message.role === "user" ? username[0].toUpperCase() : "AI"}
                  </div>
                  <div className="message-content">
                    <div className="message-header">
                      <span className="message-sender">
                        {message.role === "user" ? username : getModelDisplayName(currentConversation.model)}
                      </span>
                      <span className="message-time">
                        {message.timestamp.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="message-text">{message.content}</div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="message message-assistant">
                  <div className="message-avatar">AI</div>
                  <div className="message-content">
                    <div className="message-header">
                      <span className="message-sender">{getModelDisplayName(selectedModel)}</span>
                    </div>
                    <div className="message-text typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        <div className="chat-input-container">
          <div className="chat-input-wrapper">
            <textarea
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message..."
              rows={1}
            />
            <button
              className="send-button"
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Chat;
