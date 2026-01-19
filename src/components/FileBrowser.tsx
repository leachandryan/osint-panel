import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  Box,
  Typography,
  Button,
  Paper,
  Chip,
  CircularProgress,
  IconButton,
  Divider,
  TextField,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import { SimpleTreeView } from "@mui/x-tree-view/SimpleTreeView";
import { TreeItem } from "@mui/x-tree-view/TreeItem";
import FolderIcon from "@mui/icons-material/Folder";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ClearIcon from "@mui/icons-material/Clear";
import CreateNewFolderIcon from "@mui/icons-material/CreateNewFolder";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import NoteAddIcon from "@mui/icons-material/NoteAdd";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";

interface TreeNode {
  name: string;
  path: string;
  is_dir: boolean;
  size?: number;
  children?: TreeNode[];
}

interface FileBrowserProps {
  onFilesSelected: (files: SelectedFile[]) => void;
  selectedFiles: SelectedFile[];
  onRootPathChange?: (path: string) => void;
}

export interface SelectedFile {
  path: string;
  name: string;
  content?: string;
}

function FileBrowser({ onFilesSelected, selectedFiles, onRootPathChange }: FileBrowserProps) {
  const [rootPath, setRootPath] = useState<string>("");
  const [treeData, setTreeData] = useState<TreeNode | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [newFileDialogOpen, setNewFileDialogOpen] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; node: TreeNode } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<TreeNode | null>(null);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [fileToRename, setFileToRename] = useState<TreeNode | null>(null);
  const [newRenameValue, setNewRenameValue] = useState("");

  const handleSelectDirectory = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });

      if (selected && typeof selected === "string") {
        setRootPath(selected);
        if (onRootPathChange) {
          onRootPathChange(selected);
        }
        await loadDirectoryTree(selected);
      }
    } catch (error) {
      console.error("Failed to select directory:", error);
    }
  };

  const loadDirectoryTree = async (path: string) => {
    setLoading(true);
    try {
      const tree = await invoke<TreeNode>("read_directory_tree", {
        path,
        maxDepth: 5,
      });
      setTreeData(tree);
    } catch (error) {
      console.error("Failed to load directory tree:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileClick = async (node: TreeNode) => {
    if (node.is_dir) return; // Don't select folders

    try {
      const isSelected = selectedFiles.some((f) => f.path === node.path);

      if (isSelected) {
        onFilesSelected(selectedFiles.filter((f) => f.path !== node.path));
      } else {
        const content = await invoke<string>("read_file_content", { path: node.path });
        const newFile: SelectedFile = {
          path: node.path,
          name: node.name,
          content,
        };
        onFilesSelected([...selectedFiles, newFile]);
      }
    } catch (error) {
      console.error("Failed to read file:", error);
      alert(`Failed to read file: ${error}`);
    }
  };

  const isFileSelected = (path: string) => {
    return selectedFiles.some((f) => f.path === path);
  };

  const handleNewFile = async () => {
    if (!rootPath || !newFileName.trim()) return;

    try {
      const filePath = `${rootPath}/${newFileName.trim()}`;
      await invoke("create_file", { path: filePath, content: "" });

      // Reload the directory tree
      await loadDirectoryTree(rootPath);

      // Close dialog and reset
      setNewFileDialogOpen(false);
      setNewFileName("");
    } catch (error) {
      console.error("Failed to create file:", error);
      alert(`Failed to create file: ${error}`);
    }
  };

  const handleDeleteFile = async () => {
    if (!fileToDelete) return;

    try {
      await invoke("delete_file", { path: fileToDelete.path });

      // Reload the directory tree
      await loadDirectoryTree(rootPath);

      // Close dialog
      setDeleteDialogOpen(false);
      setFileToDelete(null);
    } catch (error) {
      console.error("Failed to delete file:", error);
      alert(`Failed to delete file: ${error}`);
    }
  };

  const handleRenameFile = async () => {
    if (!fileToRename || !newRenameValue.trim()) return;

    try {
      const dirPath = fileToRename.path.substring(0, fileToRename.path.lastIndexOf('/'));
      const newPath = `${dirPath}/${newRenameValue.trim()}`;

      await invoke("rename_file", { oldPath: fileToRename.path, newPath });

      // Reload the directory tree
      await loadDirectoryTree(rootPath);

      // Close dialog and reset
      setRenameDialogOpen(false);
      setFileToRename(null);
      setNewRenameValue("");
    } catch (error) {
      console.error("Failed to rename file:", error);
      alert(`Failed to rename file: ${error}`);
    }
  };

  const handleContextMenu = (event: React.MouseEvent, node: TreeNode) => {
    event.preventDefault();
    event.stopPropagation();

    if (node.is_dir) return; // Only show context menu for files

    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      node,
    });
  };

  const closeContextMenu = () => {
    setContextMenu(null);
  };

  const filterTree = (node: TreeNode, query: string): TreeNode | null => {
    if (!query) return node;

    const lowerQuery = query.toLowerCase();
    const matchesSearch = node.name.toLowerCase().includes(lowerQuery);

    if (node.is_dir && node.children) {
      const filteredChildren = node.children
        .map((child) => filterTree(child, query))
        .filter((child): child is TreeNode => child !== null);

      if (filteredChildren.length > 0 || matchesSearch) {
        return { ...node, children: filteredChildren };
      }
      return null;
    }

    return matchesSearch ? node : null;
  };

  const renderTree = (node: TreeNode): React.ReactElement => {
    const isSelected = !node.is_dir && isFileSelected(node.path);
    const hasChildren = node.is_dir && node.children && node.children.length > 0;

    return (
      <TreeItem
        key={node.path}
        itemId={node.path}
        label={
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              py: 0.5,
            }}
            onClick={() => !node.is_dir && handleFileClick(node)}
            onContextMenu={(e) => handleContextMenu(e, node)}
          >
            {node.is_dir ? (
              <FolderIcon fontSize="small" color="primary" />
            ) : (
              <InsertDriveFileIcon fontSize="small" />
            )}
            <Typography
              variant="body2"
              sx={{
                flexGrow: 1,
                fontWeight: isSelected ? 600 : 400,
              }}
            >
              {node.name}
            </Typography>
            {isSelected && <CheckCircleIcon fontSize="small" color="primary" />}
          </Box>
        }
      >
        {hasChildren && node.children!.map((child) => renderTree(child))}
      </TreeItem>
    );
  };

  const displayTree = treeData && searchQuery ? filterTree(treeData, searchQuery) : treeData;

  return (
    <Paper
      elevation={3}
      sx={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
      }}
    >
      <Box sx={{ p: 2, borderBottom: 1, borderColor: "divider" }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Typography variant="h6" fontWeight="600">
            File Browser
          </Typography>
          <Box sx={{ display: "flex", gap: 1 }}>
            {rootPath && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<AddIcon />}
                onClick={() => setNewFileDialogOpen(true)}
              >
                New File
              </Button>
            )}
            <Button
              variant="contained"
              size="small"
              startIcon={<CreateNewFolderIcon />}
              onClick={handleSelectDirectory}
            >
              Open
            </Button>
          </Box>
        </Box>

        {rootPath && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
              Workspace:
            </Typography>
            <Chip
              label={rootPath.split("/").pop() || rootPath}
              size="small"
              sx={{ maxWidth: "100%" }}
              title={rootPath}
            />
          </Box>
        )}

        {rootPath && (
          <TextField
            fullWidth
            size="small"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: searchQuery && (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchQuery("")}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        )}
      </Box>

      <Box sx={{ flex: 1, overflow: "auto", p: 1 }}>
        {loading && (
          <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", py: 4 }}>
            <CircularProgress size={30} />
          </Box>
        )}

        {!rootPath && !loading && (
          <Box sx={{ textAlign: "center", py: 6, px: 3 }}>
            <FolderIcon sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
            <Typography variant="body1" color="text.secondary" gutterBottom>
              No workspace selected
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Click "Open" to browse files
            </Typography>
          </Box>
        )}

        {displayTree && !loading && (
          <SimpleTreeView>
            {renderTree(displayTree)}
          </SimpleTreeView>
        )}

        {rootPath && !loading && !displayTree && searchQuery && (
          <Box sx={{ textAlign: "center", py: 4, px: 3 }}>
            <Typography variant="body2" color="text.secondary">
              No files match "{searchQuery}"
            </Typography>
          </Box>
        )}
      </Box>

      {selectedFiles.length > 0 && (
        <>
          <Divider />
          <Box sx={{ p: 2, bgcolor: "background.default" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2" color="text.secondary">
                {selectedFiles.length} file{selectedFiles.length !== 1 ? "s" : ""} selected
              </Typography>
              <IconButton size="small" onClick={() => onFilesSelected([])} title="Clear all">
                <ClearIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>
        </>
      )}

      {/* Context Menu */}
      <Menu
        open={contextMenu !== null}
        onClose={closeContextMenu}
        anchorReference="anchorPosition"
        anchorPosition={
          contextMenu !== null
            ? { top: contextMenu.y, left: contextMenu.x }
            : undefined
        }
      >
        <MenuItem
          onClick={() => {
            if (contextMenu) {
              setFileToRename(contextMenu.node);
              setNewRenameValue(contextMenu.node.name);
              setRenameDialogOpen(true);
            }
            closeContextMenu();
          }}
        >
          <ListItemIcon>
            <EditIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Rename</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (contextMenu) {
              setFileToDelete(contextMenu.node);
              setDeleteDialogOpen(true);
            }
            closeContextMenu();
          }}
        >
          <ListItemIcon>
            <DeleteIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Delete</ListItemText>
        </MenuItem>
      </Menu>

      {/* New File Dialog */}
      <Dialog open={newFileDialogOpen} onClose={() => setNewFileDialogOpen(false)}>
        <DialogTitle>Create New File</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="File Name"
            fullWidth
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter") {
                handleNewFile();
              }
            }}
            placeholder="example.txt"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewFileDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleNewFile} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete File Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete File</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete <strong>{fileToDelete?.name}</strong>?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleDeleteFile} variant="contained" color="error">
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Rename File Dialog */}
      <Dialog open={renameDialogOpen} onClose={() => setRenameDialogOpen(false)}>
        <DialogTitle>Rename File</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="New File Name"
            fullWidth
            value={newRenameValue}
            onChange={(e) => setNewRenameValue(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter") {
                handleRenameFile();
              }
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenameDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleRenameFile} variant="contained">
            Rename
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

export default FileBrowser;
