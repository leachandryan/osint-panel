import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  Box,
  Typography,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Chip,
  CircularProgress,
  IconButton,
  Divider,
} from "@mui/material";
import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ClearIcon from "@mui/icons-material/Clear";
import CreateNewFolderIcon from "@mui/icons-material/CreateNewFolder";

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
      const newExpanded = new Set(expandedDirs);
      newExpanded.delete(entry.path);
      setExpandedDirs(newExpanded);
    } else {
      const newExpanded = new Set(expandedDirs);
      newExpanded.add(entry.path);
      setExpandedDirs(newExpanded);
      await loadDirectory(entry.path);
    }
  };

  const handleFileClick = async (entry: FileEntry) => {
    try {
      const isSelected = selectedFiles.some((f) => f.path === entry.path);

      if (isSelected) {
        onFilesSelected(selectedFiles.filter((f) => f.path !== entry.path));
      } else {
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
    return selectedFiles.some((f) => f.path === path);
  };

  return (
    <Paper
      elevation={3}
      sx={{
        width: 350,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
      }}
    >
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6" fontWeight="600">
            File Browser
          </Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<CreateNewFolderIcon />}
            onClick={handleSelectDirectory}
          >
            Open Folder
          </Button>
        </Box>

        {currentPath && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
              Current folder:
            </Typography>
            <Chip
              label={currentPath.split('/').pop() || currentPath}
              size="small"
              sx={{ maxWidth: '100%' }}
              title={currentPath}
            />
            <Button
              variant="outlined"
              size="small"
              fullWidth
              sx={{ mt: 1 }}
              onClick={handleAddWholeDirectory}
              disabled={loading}
            >
              Add All Files
            </Button>
          </Box>
        )}
      </Box>

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 4 }}>
            <CircularProgress size={30} />
          </Box>
        )}

        {!currentPath && !loading && (
          <Box sx={{ textAlign: 'center', py: 6, px: 3 }}>
            <FolderIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="body1" color="text.secondary" gutterBottom>
              No folder selected
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Click "Open Folder" to browse files
            </Typography>
          </Box>
        )}

        {currentPath && entries.length > 0 && !loading && (
          <List dense>
            {entries.map((entry) => (
              <ListItem
                key={entry.path}
                disablePadding
                secondaryAction={
                  isFileSelected(entry.path) && (
                    <CheckCircleIcon color="primary" fontSize="small" />
                  )
                }
              >
                <ListItemButton
                  onClick={() =>
                    entry.is_dir ? handleDirectoryClick(entry) : handleFileClick(entry)
                  }
                  selected={isFileSelected(entry.path)}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    {entry.is_dir ? (
                      expandedDirs.has(entry.path) ? (
                        <FolderOpenIcon />
                      ) : (
                        <FolderIcon />
                      )
                    ) : (
                      <InsertDriveFileIcon fontSize="small" />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={entry.name}
                    secondary={!entry.is_dir && entry.size ? formatFileSize(entry.size) : null}
                    primaryTypographyProps={{ variant: 'body2' }}
                    secondaryTypographyProps={{ variant: 'caption' }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Box>

      {selectedFiles.length > 0 && (
        <>
          <Divider />
          <Box sx={{ p: 2, bgcolor: 'background.default' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                {selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''} selected
              </Typography>
              <IconButton size="small" onClick={() => onFilesSelected([])} title="Clear all">
                <ClearIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>
        </>
      )}
    </Paper>
  );
}

export default FileBrowser;
