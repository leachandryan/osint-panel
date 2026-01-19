import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Editor } from "@monaco-editor/react";
import { Box, Tabs, Tab, IconButton, Typography, Snackbar, Alert } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import SaveIcon from "@mui/icons-material/Save";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";

interface OpenFile {
  path: string;
  name: string;
  content: string;
  language?: string;
  isDirty?: boolean;
  savedContent?: string;
}

interface CodeEditorProps {
  openFiles: OpenFile[];
  activeFile: OpenFile | undefined;
  onFileSelect: (path: string) => void;
  onFileClose: (path: string) => void;
  onContentChange: (path: string, content: string) => void;
}

function CodeEditor({
  openFiles,
  activeFile,
  onFileSelect,
  onFileClose,
  onContentChange,
}: CodeEditorProps) {
  const [saveSnackbarOpen, setSaveSnackbarOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Keyboard shortcut for save
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        if (activeFile && activeFile.isDirty) {
          await handleSave();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeFile]);

  const handleEditorChange = (value: string | undefined) => {
    if (activeFile && value !== undefined) {
      onContentChange(activeFile.path, value);
    }
  };

  const handleSave = async () => {
    if (!activeFile) return;

    try {
      await invoke("save_file_content", {
        path: activeFile.path,
        content: activeFile.content,
      });

      // Update saved content to current content
      onContentChange(activeFile.path, activeFile.content);
      setSaveSnackbarOpen(true);
      setSaveError(null);
    } catch (error) {
      console.error("Failed to save file:", error);
      setSaveError(error instanceof Error ? error.message : String(error));
    }
  };

  const handleTabClose = (event: React.MouseEvent, path: string) => {
    event.stopPropagation();
    onFileClose(path);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: '#1e1e1e' }}>
      {/* File Tabs */}
      {openFiles.length > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: 1, borderColor: 'divider', bgcolor: '#252526' }}>
          <Tabs
            value={activeFile?.path || false}
            onChange={(_, value) => onFileSelect(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 36, flex: 1 }}
          >
            {openFiles.map((file) => (
              <Tab
                key={file.path}
                value={file.path}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <InsertDriveFileIcon sx={{ fontSize: 16 }} />
                    <Typography variant="body2">{file.name}</Typography>
                    {file.isDirty && (
                      <FiberManualRecordIcon sx={{ fontSize: 10, color: '#4a90e2' }} />
                    )}
                    <IconButton
                      size="small"
                      onClick={(e) => handleTabClose(e, file.path)}
                      sx={{ ml: 0.5, p: 0.25 }}
                    >
                      <CloseIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Box>
                }
                sx={{ textTransform: 'none', minHeight: 36, px: 1 }}
              />
            ))}
          </Tabs>
          {activeFile && activeFile.isDirty && (
            <IconButton
              onClick={handleSave}
              size="small"
              sx={{ color: '#4a90e2', mr: 1 }}
              title="Save file (Ctrl+S)"
            >
              <SaveIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      )}

      {/* Monaco Editor */}
      <Box sx={{ flex: 1, position: 'relative' }}>
        {activeFile ? (
          <Editor
            height="100%"
            language={activeFile.language || 'plaintext'}
            value={activeFile.content}
            onChange={handleEditorChange}
            theme="vs-dark"
            options={{
              minimap: { enabled: true },
              fontSize: 14,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: 'on',
            }}
          />
        ) : (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              bgcolor: '#1e1e1e',
              color: '#cccccc',
            }}
          >
            <Typography variant="body1" color="text.secondary">
              No file open. Select a file from the file browser to start editing.
            </Typography>
          </Box>
        )}
      </Box>

      {/* Save success snackbar */}
      <Snackbar
        open={saveSnackbarOpen}
        autoHideDuration={2000}
        onClose={() => setSaveSnackbarOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setSaveSnackbarOpen(false)} severity="success" sx={{ width: "100%" }}>
          File saved successfully!
        </Alert>
      </Snackbar>

      {/* Save error snackbar */}
      <Snackbar
        open={saveError !== null}
        autoHideDuration={4000}
        onClose={() => setSaveError(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setSaveError(null)} severity="error" sx={{ width: "100%" }}>
          Failed to save file: {saveError}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default CodeEditor;
