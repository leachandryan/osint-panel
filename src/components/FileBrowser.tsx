import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import "./FileBrowser.css";

interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size?: number;
}

interface FileBrowserProps {
  onFilesSelected: (files: SelectedFile[]) => void;
  selectedFiles: SelectedFile[];
}

export interface SelectedFile {
  path: string;
  name: string;
  content?: string;
}

function FileBrowser({ onFilesSelected, selectedFiles }: FileBrowserProps) {
  const [currentPath, setCurrentPath] = useState<string>("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const handleSelectDirectory = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });

      if (selected && typeof selected === "string") {
        setCurrentPath(selected);
        await loadDirectory(selected);
      }
    } catch (error) {
      console.error("Failed to select directory:", error);
    }
  };

  const loadDirectory = async (path: string) => {
    setLoading(true);
    try {
      const files = await invoke<FileEntry[]>("read_directory", { path });
      setEntries(files);
    } catch (error) {
      console.error("Failed to load directory:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDirectoryClick = async (entry: FileEntry) => {
    if (expandedDirs.has(entry.path)) {
      // Collapse
      const newExpanded = new Set(expandedDirs);
      newExpanded.delete(entry.path);
      setExpandedDirs(newExpanded);
    } else {
      // Expand
      const newExpanded = new Set(expandedDirs);
      newExpanded.add(entry.path);
      setExpandedDirs(newExpanded);
      await loadDirectory(entry.path);
    }
  };

  const handleFileClick = async (entry: FileEntry) => {
    try {
      // Check if already selected
      const isSelected = selectedFiles.some(f => f.path === entry.path);

      if (isSelected) {
        // Deselect
        onFilesSelected(selectedFiles.filter(f => f.path !== entry.path));
      } else {
        // Load file content and add to selection
        const content = await invoke<string>("read_file_content", { path: entry.path });
        const newFile: SelectedFile = {
          path: entry.path,
          name: entry.name,
          content,
        };
        onFilesSelected([...selectedFiles, newFile]);
      }
    } catch (error) {
      console.error("Failed to read file:", error);
      alert(`Failed to read file: ${error}`);
    }
  };

  const handleAddWholeDirectory = async () => {
    if (!currentPath) return;

    try {
      setLoading(true);
      const allFiles = await collectAllFiles(currentPath);
      const filesWithContent = await Promise.all(
        allFiles.map(async (file) => {
          try {
            const content = await invoke<string>("read_file_content", { path: file.path });
            return {
              path: file.path,
              name: file.name,
              content,
            };
          } catch (error) {
            console.error(`Failed to read ${file.name}:`, error);
            return null;
          }
        })
      );

      const validFiles = filesWithContent.filter((f): f is SelectedFile => f !== null);
      onFilesSelected([...selectedFiles, ...validFiles]);
    } catch (error) {
      console.error("Failed to add directory:", error);
    } finally {
      setLoading(false);
    }
  };

  const collectAllFiles = async (path: string): Promise<FileEntry[]> => {
    const files: FileEntry[] = [];
    const entries = await invoke<FileEntry[]>("read_directory", { path });

    for (const entry of entries) {
      if (entry.is_dir) {
        const subFiles = await collectAllFiles(entry.path);
        files.push(...subFiles);
      } else {
        files.push(entry);
      }
    }

    return files;
  };

  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  const isFileSelected = (path: string) => {
    return selectedFiles.some(f => f.path === path);
  };

  return (
    <div className="file-browser">
      <div className="file-browser-header">
        <h3>File Browser</h3>
        <button className="select-dir-button" onClick={handleSelectDirectory}>
          Open Folder
        </button>
      </div>

      {currentPath && (
        <div className="current-path">
          <span className="path-label">Current:</span>
          <span className="path-value" title={currentPath}>
            {currentPath.split('/').pop() || currentPath}
          </span>
          <button className="add-all-button" onClick={handleAddWholeDirectory} disabled={loading}>
            Add All Files
          </button>
        </div>
      )}

      {loading && <div className="loading-message">Loading...</div>}

      {!currentPath && !loading && (
        <div className="empty-state">
          <p>No folder selected</p>
          <p className="empty-hint">Click "Open Folder" to browse files</p>
        </div>
      )}

      {currentPath && entries.length > 0 && (
        <div className="file-list">
          {entries.map((entry) => (
            <div
              key={entry.path}
              className={`file-entry ${isFileSelected(entry.path) ? "selected" : ""} ${
                entry.is_dir ? "directory" : "file"
              }`}
              onClick={() => entry.is_dir ? handleDirectoryClick(entry) : handleFileClick(entry)}
            >
              <span className="file-icon">
                {entry.is_dir ? (
                  expandedDirs.has(entry.path) ? "📂" : "📁"
                ) : (
                  "📄"
                )}
              </span>
              <span className="file-name">{entry.name}</span>
              {!entry.is_dir && entry.size !== undefined && (
                <span className="file-size">{formatFileSize(entry.size)}</span>
              )}
              {isFileSelected(entry.path) && (
                <span className="selected-indicator">✓</span>
              )}
            </div>
          ))}
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div className="selected-files-summary">
          <div className="summary-header">
            <span>{selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''} selected</span>
            <button className="clear-selection" onClick={() => onFilesSelected([])}>
              Clear All
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default FileBrowser;
