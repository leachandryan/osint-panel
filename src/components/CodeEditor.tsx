import { Editor } from "@monaco-editor/react";
import { Box, Tabs, Tab, IconButton, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";

interface OpenFile {
  path: string;
  name: string;
  content: string;
  language?: string;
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
  const handleEditorChange = (value: string | undefined) => {
    if (activeFile && value !== undefined) {
      onContentChange(activeFile.path, value);
    }
  };

  const handleTabClose = (event: React.MouseEvent, path: string) => {
    event.stopPropagation();
    onFileClose(path);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* File Tabs */}
      {openFiles.length > 0 && (
        <Box sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
          <Tabs
            value={activeFile?.path || false}
            onChange={(_, value) => onFileSelect(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 36 }}
          >
            {openFiles.map((file) => (
              <Tab
                key={file.path}
                value={file.path}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <InsertDriveFileIcon sx={{ fontSize: 16 }} />
                    <Typography variant="body2">{file.name}</Typography>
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
              bgcolor: 'background.default',
            }}
          >
            <Typography variant="body1" color="text.secondary">
              No file open. Select a file from the file browser to start editing.
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default CodeEditor;
