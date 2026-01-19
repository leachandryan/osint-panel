import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Allotment } from "allotment";
import "allotment/dist/style.css";
import FileBrowser, { SelectedFile } from "./FileBrowser";
import CodeEditor from "./CodeEditor";
import ChatPanel from "./ChatPanel";
import Terminal from "./Terminal";
import { TerminalProvider } from "../contexts/TerminalContext";

interface EditorProps {
  username: string;
}

interface OpenFile {
  path: string;
  name: string;
  content: string;
  language?: string;
  isDirty?: boolean;
  savedContent?: string;
}

function Editor({ username }: EditorProps) {
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [openFiles, setOpenFiles] = useState<OpenFile[]>([]);
  const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
  const [workspaceRoot, setWorkspaceRoot] = useState<string>("");
  const [isTerminalCollapsed, setIsTerminalCollapsed] = useState(false);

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
        savedContent: file.content || "",
        language: getLanguageFromFilename(file.name),
        isDirty: false,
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
    setOpenFiles(openFiles.map(f => {
      if (f.path === path) {
        const isDirty = newContent !== (f.savedContent || "");
        return { ...f, content: newContent, isDirty };
      }
      return f;
    }));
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
    <TerminalProvider>
      <div style={{ width: '100%', height: '100%' }}>
        <Allotment>
          {/* File Browser - Left (Full Height) */}
          <Allotment.Pane minSize={150} preferredSize={250}>
            <FileBrowser
              onFilesSelected={handleFilesSelected}
              selectedFiles={selectedFiles}
              onRootPathChange={setWorkspaceRoot}
            />
          </Allotment.Pane>

          {/* Middle Section: Editor on top, Terminal on bottom */}
          <Allotment.Pane minSize={300}>
            <Allotment vertical>
              {/* Code Editor - Top */}
              <Allotment.Pane minSize={200}>
                <CodeEditor
                  openFiles={openFiles}
                  activeFile={activeFile}
                  onFileSelect={setActiveFilePath}
                  onFileClose={handleFileClose}
                  onContentChange={handleContentChange}
                />
              </Allotment.Pane>

              {/* Terminal - Bottom */}
              <Allotment.Pane minSize={100} preferredSize={200}>
                <Terminal
                  workingDirectory={workspaceRoot}
                  onToggleCollapse={() => setIsTerminalCollapsed(!isTerminalCollapsed)}
                  isCollapsed={false}
                />
              </Allotment.Pane>
            </Allotment>
          </Allotment.Pane>

          {/* Chat Panel - Right (Full Height) */}
          <Allotment.Pane minSize={250} preferredSize={350}>
            <ChatPanel
              username={username}
              selectedFiles={selectedFiles}
              onClearSelectedFiles={() => setSelectedFiles([])}
              workspaceRoot={workspaceRoot}
              onFileChanged={(path) => {
                // Refresh the file if it's open in the editor
                const openFile = openFiles.find(f => f.path === path);
                if (openFile) {
                  // Re-read the file content
                  invoke<string>("read_file_content", { path }).then((content) => {
                    setOpenFiles(openFiles.map(f =>
                      f.path === path ? { ...f, content, savedContent: content, isDirty: false } : f
                    ));
                  }).catch(console.error);
                }
              }}
            />
          </Allotment.Pane>
        </Allotment>
      </div>
    </TerminalProvider>
  );
}

export default Editor;
