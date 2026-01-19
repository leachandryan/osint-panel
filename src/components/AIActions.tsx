import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Box,
  Typography,
  Button,
  Paper,
  IconButton,
  Collapse,
  Chip,
  CircularProgress,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Description as FileIcon,
  Terminal as TerminalIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";

// Types for AI-requested actions
export interface AIAction {
  id: string;
  type: "read_file" | "write_file" | "edit_file" | "run_command";
  status: "pending" | "approved" | "rejected" | "executing" | "completed" | "failed";
  // For file operations
  filePath?: string;
  content?: string;
  // For edit operations
  oldContent?: string;
  newContent?: string;
  // For command execution
  command?: string;
  workingDirectory?: string;
  // Results
  result?: string;
  error?: string;
}

interface AIActionsProps {
  actions: AIAction[];
  onApprove: (actionId: string) => void;
  onReject: (actionId: string) => void;
  onApproveAll: () => void;
  onRejectAll: () => void;
}

// Component to display a single action for approval
function ActionCard({ action, onApprove, onReject }: {
  action: AIAction;
  onApprove: () => void;
  onReject: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const getActionIcon = () => {
    switch (action.type) {
      case "read_file":
        return <ViewIcon fontSize="small" />;
      case "write_file":
        return <FileIcon fontSize="small" />;
      case "edit_file":
        return <EditIcon fontSize="small" />;
      case "run_command":
        return <TerminalIcon fontSize="small" />;
    }
  };

  const getActionLabel = () => {
    switch (action.type) {
      case "read_file":
        return "Read File";
      case "write_file":
        return "Write File";
      case "edit_file":
        return "Edit File";
      case "run_command":
        return "Run Command";
    }
  };

  const getStatusColor = () => {
    switch (action.status) {
      case "pending":
        return "#ffa726";
      case "approved":
      case "completed":
        return "#66bb6a";
      case "rejected":
      case "failed":
        return "#ef5350";
      case "executing":
        return "#42a5f5";
      default:
        return "#888";
    }
  };

  const isPending = action.status === "pending";
  const isExecuting = action.status === "executing";

  return (
    <Paper
      sx={{
        p: 1.5,
        mb: 1,
        backgroundColor: "#2d2d2d",
        border: `1px solid ${getStatusColor()}`,
        borderRadius: 1,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {getActionIcon()}
          <Chip
            label={getActionLabel()}
            size="small"
            sx={{ backgroundColor: "#3d3d3d", color: "#fff", height: 24 }}
          />
          <Typography variant="body2" sx={{ color: "#aaa", fontSize: "0.8rem" }}>
            {action.filePath || action.command}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          {isExecuting && <CircularProgress size={16} sx={{ color: "#42a5f5" }} />}
          {!isPending && !isExecuting && (
            <Chip
              label={action.status}
              size="small"
              sx={{
                backgroundColor: getStatusColor(),
                color: "#fff",
                height: 20,
                fontSize: "0.7rem",
              }}
            />
          )}
          <IconButton size="small" onClick={() => setExpanded(!expanded)}>
            {expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </IconButton>
        </Box>
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid #3d3d3d" }}>
          {/* Show content preview for file operations */}
          {(action.type === "write_file" || action.type === "edit_file") && action.content && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" sx={{ color: "#888" }}>
                New Content:
              </Typography>
              <Box
                component="pre"
                sx={{
                  mt: 0.5,
                  p: 1,
                  backgroundColor: "#1a1a1a",
                  borderRadius: 1,
                  fontSize: "0.75rem",
                  overflow: "auto",
                  maxHeight: 150,
                  color: "#66bb6a",
                }}
              >
                {action.content?.substring(0, 500)}
                {(action.content?.length || 0) > 500 && "..."}
              </Box>
            </Box>
          )}

          {/* Show diff for edit operations */}
          {action.type === "edit_file" && action.oldContent && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" sx={{ color: "#888" }}>
                Original Content:
              </Typography>
              <Box
                component="pre"
                sx={{
                  mt: 0.5,
                  p: 1,
                  backgroundColor: "#1a1a1a",
                  borderRadius: 1,
                  fontSize: "0.75rem",
                  overflow: "auto",
                  maxHeight: 100,
                  color: "#ef5350",
                }}
              >
                {action.oldContent?.substring(0, 300)}
                {(action.oldContent?.length || 0) > 300 && "..."}
              </Box>
            </Box>
          )}

          {/* Show command for terminal operations */}
          {action.type === "run_command" && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" sx={{ color: "#888" }}>
                Command:
              </Typography>
              <Box
                component="pre"
                sx={{
                  mt: 0.5,
                  p: 1,
                  backgroundColor: "#1a1a1a",
                  borderRadius: 1,
                  fontSize: "0.8rem",
                  color: "#42a5f5",
                }}
              >
                $ {action.command}
              </Box>
              {action.workingDirectory && (
                <Typography variant="caption" sx={{ color: "#666" }}>
                  Working directory: {action.workingDirectory}
                </Typography>
              )}
            </Box>
          )}

          {/* Show result if completed */}
          {action.result && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" sx={{ color: "#888" }}>
                Result:
              </Typography>
              <Box
                component="pre"
                sx={{
                  mt: 0.5,
                  p: 1,
                  backgroundColor: "#1a1a1a",
                  borderRadius: 1,
                  fontSize: "0.75rem",
                  overflow: "auto",
                  maxHeight: 150,
                  color: "#aaa",
                }}
              >
                {action.result}
              </Box>
            </Box>
          )}

          {/* Show error if failed */}
          {action.error && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" sx={{ color: "#ef5350" }}>
                Error:
              </Typography>
              <Box
                component="pre"
                sx={{
                  mt: 0.5,
                  p: 1,
                  backgroundColor: "#1a1a1a",
                  borderRadius: 1,
                  fontSize: "0.75rem",
                  color: "#ef5350",
                }}
              >
                {action.error}
              </Box>
            </Box>
          )}
        </Box>
      </Collapse>

      {/* Approval buttons */}
      {isPending && (
        <Box sx={{ display: "flex", gap: 1, mt: 1.5, pt: 1.5, borderTop: "1px solid #3d3d3d" }}>
          <Button
            size="small"
            variant="contained"
            color="success"
            startIcon={<CheckCircleIcon />}
            onClick={onApprove}
            sx={{ flex: 1 }}
          >
            Approve (Y)
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<CancelIcon />}
            onClick={onReject}
            sx={{ flex: 1 }}
          >
            Reject (N)
          </Button>
        </Box>
      )}
    </Paper>
  );
}

// Main component to display all pending actions
export function AIActionsPanel({ actions, onApprove, onReject, onApproveAll, onRejectAll }: AIActionsProps) {
  const pendingActions = actions.filter(a => a.status === "pending");
  const otherActions = actions.filter(a => a.status !== "pending");

  if (actions.length === 0) return null;

  return (
    <Box
      sx={{
        backgroundColor: "#252525",
        borderRadius: 1,
        p: 1.5,
        mb: 2,
        border: "1px solid #ffa726",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
        <Typography variant="subtitle2" sx={{ color: "#ffa726", fontWeight: 600 }}>
          AI Requested Actions ({pendingActions.length} pending)
        </Typography>
        {pendingActions.length > 1 && (
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button size="small" variant="contained" color="success" onClick={onApproveAll}>
              Approve All
            </Button>
            <Button size="small" variant="outlined" color="error" onClick={onRejectAll}>
              Reject All
            </Button>
          </Box>
        )}
      </Box>

      {pendingActions.map(action => (
        <ActionCard
          key={action.id}
          action={action}
          onApprove={() => onApprove(action.id)}
          onReject={() => onReject(action.id)}
        />
      ))}

      {otherActions.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" sx={{ color: "#666", mb: 1 }}>
            Completed Actions:
          </Typography>
          {otherActions.map(action => (
            <ActionCard
              key={action.id}
              action={action}
              onApprove={() => {}}
              onReject={() => {}}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}

// Utility function to parse AI response for action requests
export function parseAIActions(response: string): { cleanedResponse: string; actions: AIAction[] } {
  const actions: AIAction[] = [];
  let cleanedResponse = response;

  // Pattern for file read requests: <read_file path="..."/>
  const readFilePattern = /<read_file\s+path="([^"]+)"\s*\/>/g;
  let match;
  while ((match = readFilePattern.exec(response)) !== null) {
    actions.push({
      id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: "read_file",
      status: "pending",
      filePath: match[1],
    });
    cleanedResponse = cleanedResponse.replace(match[0], `[Requesting to read file: ${match[1]}]`);
  }

  // Pattern for file write requests: <write_file path="...">content</write_file>
  const writeFilePattern = /<write_file\s+path="([^"]+)">([\s\S]*?)<\/write_file>/g;
  while ((match = writeFilePattern.exec(response)) !== null) {
    actions.push({
      id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: "write_file",
      status: "pending",
      filePath: match[1],
      content: match[2].trim(),
    });
    cleanedResponse = cleanedResponse.replace(match[0], `[Requesting to write file: ${match[1]}]`);
  }

  // Pattern for file edit requests: <edit_file path="..."><old>...</old><new>...</new></edit_file>
  const editFilePattern = /<edit_file\s+path="([^"]+)"><old>([\s\S]*?)<\/old><new>([\s\S]*?)<\/new><\/edit_file>/g;
  while ((match = editFilePattern.exec(response)) !== null) {
    actions.push({
      id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: "edit_file",
      status: "pending",
      filePath: match[1],
      oldContent: match[2].trim(),
      newContent: match[3].trim(),
    });
    cleanedResponse = cleanedResponse.replace(match[0], `[Requesting to edit file: ${match[1]}]`);
  }

  // Pattern for command execution: <run_command cwd="...">command</run_command>
  const runCommandPattern = /<run_command(?:\s+cwd="([^"]*)")?\s*>([\s\S]*?)<\/run_command>/g;
  while ((match = runCommandPattern.exec(response)) !== null) {
    actions.push({
      id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: "run_command",
      status: "pending",
      workingDirectory: match[1] || undefined,
      command: match[2].trim(),
    });
    cleanedResponse = cleanedResponse.replace(match[0], `[Requesting to run command: ${match[2].trim()}]`);
  }

  return { cleanedResponse, actions };
}

// Type for terminal execute function
export type TerminalExecuteFn = (command: string, cwd?: string) => Promise<string>;

// Execute an approved action
// Optional terminalExecute function allows commands to run in the visible terminal
export async function executeAction(
  action: AIAction,
  terminalExecute?: TerminalExecuteFn
): Promise<AIAction> {
  console.log("[executeAction] Starting execution for:", action.type, action);

  try {
    switch (action.type) {
      case "read_file": {
        console.log("[executeAction] Reading file:", action.filePath);
        const content = await invoke<string>("read_file_content", { path: action.filePath });
        console.log("[executeAction] File read successfully, length:", content.length);
        return {
          ...action,
          status: "completed",
          result: content,
        };
      }

      case "write_file": {
        console.log("[executeAction] Writing file:", action.filePath);
        await invoke("save_file_content", { path: action.filePath, content: action.content });
        console.log("[executeAction] File written successfully");
        return {
          ...action,
          status: "completed",
          result: `File written successfully: ${action.filePath}`,
        };
      }

      case "edit_file": {
        console.log("[executeAction] Editing file:", action.filePath);
        // First read the current content
        const currentContent = await invoke<string>("read_file_content", { path: action.filePath });

        // Replace old content with new content
        if (action.oldContent && action.newContent) {
          const newFileContent = currentContent.replace(action.oldContent, action.newContent);
          await invoke("save_file_content", { path: action.filePath, content: newFileContent });
          console.log("[executeAction] File edited successfully");
          return {
            ...action,
            status: "completed",
            result: `File edited successfully: ${action.filePath}`,
          };
        }

        throw new Error("Missing old or new content for edit operation");
      }

      case "run_command": {
        console.log("[executeAction] Running command:", action.command);
        let result: string;

        // Use terminal if available, otherwise fall back to direct invoke
        if (terminalExecute) {
          console.log("[executeAction] Executing in visible terminal panel");
          result = await terminalExecute(
            action.command!,
            action.workingDirectory
          );
        } else {
          console.log("[executeAction] Executing via direct invoke (no terminal)");
          result = await invoke<string>("execute_command", {
            command: action.command,
            cwd: action.workingDirectory || null,
          });
        }

        console.log("[executeAction] Command completed:", result);
        return {
          ...action,
          status: "completed",
          result,
        };
      }

      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  } catch (error: any) {
    console.error("[executeAction] Error:", error);
    return {
      ...action,
      status: "failed",
      error: error.message || String(error),
    };
  }
}

export default AIActionsPanel;
