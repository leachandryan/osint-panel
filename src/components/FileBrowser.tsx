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
} from "@mui/material";
import { SimpleTreeView } from "@mui/x-tree-view/SimpleTreeView";
import { TreeItem } from "@mui/x-tree-view/TreeItem";
import FolderIcon from "@mui/icons-material/Folder";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ClearIcon from "@mui/icons-material/Clear";
import CreateNewFolderIcon from "@mui/icons-material/CreateNewFolder";
import SearchIcon from "@mui/icons-material/Search";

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
}

export interface SelectedFile {
  path: string;
  name: string;
  content?: string;
}

function FileBrowser({ onFilesSelected, selectedFiles }: FileBrowserProps) {
  const [rootPath, setRootPath] = useState<string>("");
  const [treeData, setTreeData] = useState<TreeNode | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const handleSelectDirectory = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });

      if (selected && typeof selected === "string") {
        setRootPath(selected);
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
        width: 350,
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
          <Button
            variant="contained"
            size="small"
            startIcon={<CreateNewFolderIcon />}
            onClick={handleSelectDirectory}
          >
            Open
          </Button>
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
    </Paper>
  );
}

export default FileBrowser;
