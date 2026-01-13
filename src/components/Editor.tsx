import { useState } from "react";
import { Box, Paper } from "@mui/material";
import FileBrowser, { SelectedFile } from "./FileBrowser";
import CodeEditor from "./CodeEditor";
import ChatPanel from "./ChatPanel";
import Terminal from "./Terminal";

interface EditorProps {
  username: string;
}

interface OpenFile {
  path: string;
  name: string;
  content: string;
  language?: string;
}

function Editor({ username }: EditorProps) {
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [openFiles, setOpenFiles] = useState<OpenFile[]>([]);
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
  const [showTerminal, setShowTerminal] = useState(true);

  const handleFilesSelected = (files: SelectedFile[]) => {
    setSelectedFiles(files);

    // Auto-open the last selected file
    if (files.length > 0) {
      const lastFile = files[files.length - 1];
      handleFileOpen(lastFile);
    }
  };

  const handleFileOpen = (file: SelectedFile) => {
    // Check if file is already open
    const existingFile = openFiles.find(f => f.path === file.path);

    if (existingFile) {
      // Just switch to it
      setActiveFilePath(file.path);
    } else {
      // Open new file
      const newFile: OpenFile = {
        path: file.path,
        name: file.name,
        content: file.content || "",
        language: getLanguageFromFilename(file.name),
      };
      setOpenFiles([...openFiles, newFile]);
      setActiveFilePath(file.path);
    }
  };

  const handleFileClose = (path: string) => {
    const newOpenFiles = openFiles.filter(f => f.path !== path);
    setOpenFiles(newOpenFiles);

    // If closing active file, switch to another
    if (activeFilePath === path) {
      setActiveFilePath(newOpenFiles.length > 0 ? newOpenFiles[newOpenFiles.length - 1].path : null);
    }
  };

  const handleContentChange = (path: string, newContent: string) => {
    setOpenFiles(openFiles.map(f =>
      f.path === path ? { ...f, content: newContent } : f
    ));
  };

  const getLanguageFromFilename = (filename: string): string => {
    const ext = filename.split('.').pop()?.toLowerCase();
    const languageMap: Record<string, string> = {
      'ts': 'typescript',
      'tsx': 'typescript',
      'js': 'javascript',
      'jsx': 'javascript',
      'py': 'python',
      'rs': 'rust',
      'go': 'go',
      'java': 'java',
      'c': 'c',
      'cpp': 'cpp',
      'h': 'c',
      'hpp': 'cpp',
      'cs': 'csharp',
      'rb': 'ruby',
      'php': 'php',
      'html': 'html',
      'css': 'css',
      'scss': 'scss',
      'json': 'json',
      'xml': 'xml',
      'yaml': 'yaml',
      'yml': 'yaml',
      'md': 'markdown',
      'sql': 'sql',
      'sh': 'shell',
      'bash': 'shell',
    };
    return languageMap[ext || ''] || 'plaintext';
  };

  const activeFile = openFiles.find(f => f.path === activeFilePath);

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* File Browser - Left Panel */}
      <Box sx={{ width: 300, borderRight: 1, borderColor: 'divider' }}>
        <FileBrowser
          onFilesSelected={handleFilesSelected}
          selectedFiles={selectedFiles}
        />
      </Box>

      {/* Main Content - Center and Right Panels */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Top: Editor and Chat side by side */}
        <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* Code Editor - Center Panel */}
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: 1, borderColor: 'divider' }}>
            <CodeEditor
              openFiles={openFiles}
              activeFile={activeFile}
              onFileSelect={setActiveFilePath}
              onFileClose={handleFileClose}
              onContentChange={handleContentChange}
            />
          </Box>

          {/* Chat Panel - Right Panel */}
          <Box sx={{ width: 400 }}>
            <ChatPanel username={username} />
          </Box>
        </Box>

        {/* Bottom: Terminal */}
        {showTerminal && (
          <Box sx={{ height: 250, borderTop: 1, borderColor: 'divider' }}>
            <Terminal onClose={() => setShowTerminal(false)} />
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default Editor;
