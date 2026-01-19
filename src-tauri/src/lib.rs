use tauri::Manager;
use std::fs;
use std::path::PathBuf;
use serde_json::json;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone)]
struct User {
    username: String,
    email: String,
    password_hash: String,
}

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

fn get_app_data_dir(app_handle: &tauri::AppHandle) -> PathBuf {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .expect("Failed to get app data directory");
    fs::create_dir_all(&app_data_dir).expect("Failed to create app data directory");
    app_data_dir
}

fn get_api_keys_path(app_handle: tauri::AppHandle) -> PathBuf {
    get_app_data_dir(&app_handle).join("api_keys.json")
}

fn get_users_path(app_handle: &tauri::AppHandle) -> PathBuf {
    get_app_data_dir(app_handle).join("users.json")
}

fn get_session_path(app_handle: &tauri::AppHandle) -> PathBuf {
    get_app_data_dir(app_handle).join("session.json")
}

fn get_conversations_path(app_handle: &tauri::AppHandle) -> PathBuf {
    get_app_data_dir(app_handle).join("conversations.json")
}

// Simple password hashing (in production, use bcrypt or argon2)
fn hash_password(password: &str) -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    password.hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

#[tauri::command]
fn set_api_key(app_handle: tauri::AppHandle, provider: String, key: String) -> Result<(), String> {
    let keys_path = get_api_keys_path(app_handle);

    // Load existing keys or create new object
    let mut keys: serde_json::Value = if keys_path.exists() {
        let content = fs::read_to_string(&keys_path)
            .map_err(|e| format!("Failed to read keys file: {}", e))?;
        serde_json::from_str(&content)
            .unwrap_or(json!({}))
    } else {
        json!({})
    };

    // Update the key for the provider
    keys[&provider] = json!(key);

    // Save back to file
    let content = serde_json::to_string_pretty(&keys)
        .map_err(|e| format!("Failed to serialize keys: {}", e))?;
    fs::write(&keys_path, content)
        .map_err(|e| format!("Failed to write keys file: {}", e))?;

    Ok(())
}

#[tauri::command]
fn get_api_key(app_handle: tauri::AppHandle, provider: String) -> Result<String, String> {
    let keys_path = get_api_keys_path(app_handle);

    if !keys_path.exists() {
        return Ok(String::new());
    }

    let content = fs::read_to_string(&keys_path)
        .map_err(|e| format!("Failed to read keys file: {}", e))?;

    let keys: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse keys file: {}", e))?;

    Ok(keys[&provider].as_str().unwrap_or("").to_string())
}

#[tauri::command]
fn delete_api_key(app_handle: tauri::AppHandle, provider: String) -> Result<(), String> {
    let keys_path = get_api_keys_path(app_handle);

    if !keys_path.exists() {
        return Ok(());
    }

    let content = fs::read_to_string(&keys_path)
        .map_err(|e| format!("Failed to read keys file: {}", e))?;

    let mut keys: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse keys file: {}", e))?;

    // Remove the key
    if let Some(obj) = keys.as_object_mut() {
        obj.remove(&provider);
    }

    // Save back to file
    let content = serde_json::to_string_pretty(&keys)
        .map_err(|e| format!("Failed to serialize keys: {}", e))?;
    fs::write(&keys_path, content)
        .map_err(|e| format!("Failed to write keys file: {}", e))?;

    Ok(())
}

#[tauri::command]
fn create_user(app_handle: tauri::AppHandle, username: String, email: String, password: String) -> Result<(), String> {
    let users_path = get_users_path(&app_handle);

    // Load existing users
    let mut users: Vec<User> = if users_path.exists() {
        let content = fs::read_to_string(&users_path)
            .map_err(|e| format!("Failed to read users file: {}", e))?;
        serde_json::from_str(&content).unwrap_or_else(|_| Vec::new())
    } else {
        Vec::new()
    };

    // Check if user already exists
    if users.iter().any(|u| u.email == email) {
        return Err("User with this email already exists".to_string());
    }

    if users.iter().any(|u| u.username == username) {
        return Err("Username already taken".to_string());
    }

    // Create new user
    let new_user = User {
        username,
        email,
        password_hash: hash_password(&password),
    };

    users.push(new_user);

    // Save users
    let content = serde_json::to_string_pretty(&users)
        .map_err(|e| format!("Failed to serialize users: {}", e))?;
    fs::write(&users_path, content)
        .map_err(|e| format!("Failed to write users file: {}", e))?;

    Ok(())
}

#[tauri::command]
fn login_user(app_handle: tauri::AppHandle, email: String, password: String) -> Result<String, String> {
    let users_path = get_users_path(&app_handle);

    if !users_path.exists() {
        return Err("No users found. Please create an account.".to_string());
    }

    let content = fs::read_to_string(&users_path)
        .map_err(|e| format!("Failed to read users file: {}", e))?;

    let users: Vec<User> = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse users file: {}", e))?;

    // Find user
    let user = users
        .iter()
        .find(|u| u.email == email)
        .ok_or_else(|| "Invalid email or password".to_string())?;

    // Verify password
    if user.password_hash != hash_password(&password) {
        return Err("Invalid email or password".to_string());
    }

    // Save session
    let session_path = get_session_path(&app_handle);
    let session = json!({
        "username": user.username,
        "email": user.email,
    });

    let session_content = serde_json::to_string_pretty(&session)
        .map_err(|e| format!("Failed to serialize session: {}", e))?;
    fs::write(&session_path, session_content)
        .map_err(|e| format!("Failed to write session file: {}", e))?;

    Ok(user.username.clone())
}

#[tauri::command]
fn get_current_user(app_handle: tauri::AppHandle) -> Result<String, String> {
    let session_path = get_session_path(&app_handle);

    if !session_path.exists() {
        return Err("No active session".to_string());
    }

    let content = fs::read_to_string(&session_path)
        .map_err(|e| format!("Failed to read session file: {}", e))?;

    let session: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse session file: {}", e))?;

    Ok(session["username"].as_str().unwrap_or("").to_string())
}

#[tauri::command]
fn logout_user(app_handle: tauri::AppHandle) -> Result<(), String> {
    let session_path = get_session_path(&app_handle);

    if session_path.exists() {
        fs::remove_file(&session_path)
            .map_err(|e| format!("Failed to remove session file: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
fn save_conversation(app_handle: tauri::AppHandle, conversation: String) -> Result<String, String> {
    let conversations_path = get_conversations_path(&app_handle);

    // Parse the incoming conversation
    let conv: serde_json::Value = serde_json::from_str(&conversation)
        .map_err(|e| format!("Failed to parse conversation: {}", e))?;

    // Load existing conversations
    let mut conversations: Vec<serde_json::Value> = if conversations_path.exists() {
        let content = fs::read_to_string(&conversations_path)
            .map_err(|e| format!("Failed to read conversations file: {}", e))?;
        serde_json::from_str(&content).unwrap_or_else(|_| Vec::new())
    } else {
        Vec::new()
    };

    // Check if conversation already exists (by id)
    if let Some(id) = conv.get("id").and_then(|v| v.as_str()) {
        if let Some(pos) = conversations.iter().position(|c| {
            c.get("id").and_then(|v| v.as_str()) == Some(id)
        }) {
            // Update existing conversation
            conversations[pos] = conv;
        } else {
            // Add new conversation
            conversations.push(conv);
        }
    } else {
        return Err("Conversation must have an id".to_string());
    }

    // Save conversations
    let content = serde_json::to_string_pretty(&conversations)
        .map_err(|e| format!("Failed to serialize conversations: {}", e))?;
    fs::write(&conversations_path, content)
        .map_err(|e| format!("Failed to write conversations file: {}", e))?;

    Ok("Conversation saved successfully".to_string())
}

#[tauri::command]
fn get_conversations(app_handle: tauri::AppHandle) -> Result<String, String> {
    let conversations_path = get_conversations_path(&app_handle);

    if !conversations_path.exists() {
        return Ok("[]".to_string());
    }

    let content = fs::read_to_string(&conversations_path)
        .map_err(|e| format!("Failed to read conversations file: {}", e))?;

    Ok(content)
}

#[tauri::command]
fn delete_conversation(app_handle: tauri::AppHandle, conversation_id: String) -> Result<(), String> {
    let conversations_path = get_conversations_path(&app_handle);

    if !conversations_path.exists() {
        return Ok(());
    }

    let content = fs::read_to_string(&conversations_path)
        .map_err(|e| format!("Failed to read conversations file: {}", e))?;

    let mut conversations: Vec<serde_json::Value> = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse conversations file: {}", e))?;

    // Remove the conversation
    conversations.retain(|c| {
        c.get("id").and_then(|v| v.as_str()) != Some(&conversation_id)
    });

    // Save conversations
    let content = serde_json::to_string_pretty(&conversations)
        .map_err(|e| format!("Failed to serialize conversations: {}", e))?;
    fs::write(&conversations_path, content)
        .map_err(|e| format!("Failed to write conversations file: {}", e))?;

    Ok(())
}

#[derive(Serialize)]
struct FileEntry {
    name: String,
    path: String,
    is_dir: bool,
    size: Option<u64>,
}

#[derive(Serialize)]
struct TreeNode {
    name: String,
    path: String,
    is_dir: bool,
    size: Option<u64>,
    children: Option<Vec<TreeNode>>,
}

#[tauri::command]
fn read_directory(path: String) -> Result<Vec<FileEntry>, String> {
    let dir_path = PathBuf::from(&path);

    if !dir_path.exists() {
        return Err(format!("Path does not exist: {}", path));
    }

    if !dir_path.is_dir() {
        return Err(format!("Path is not a directory: {}", path));
    }

    let entries = fs::read_dir(&dir_path)
        .map_err(|e| format!("Failed to read directory: {}", e))?;

    let mut files = Vec::new();

    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
        let metadata = entry.metadata().map_err(|e| format!("Failed to read metadata: {}", e))?;
        let path_str = entry.path().to_string_lossy().to_string();
        let name = entry.file_name().to_string_lossy().to_string();

        // Skip hidden files and common ignore patterns
        if name.starts_with('.') || name == "node_modules" || name == "target" || name == "__pycache__" {
            continue;
        }

        files.push(FileEntry {
            name,
            path: path_str,
            is_dir: metadata.is_dir(),
            size: if metadata.is_file() { Some(metadata.len()) } else { None },
        });
    }

    // Sort: directories first, then files, alphabetically
    files.sort_by(|a, b| {
        match (a.is_dir, b.is_dir) {
            (true, false) => std::cmp::Ordering::Less,
            (false, true) => std::cmp::Ordering::Greater,
            _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        }
    });

    Ok(files)
}

#[tauri::command]
fn read_directory_tree(path: String, max_depth: Option<usize>) -> Result<TreeNode, String> {
    let dir_path = PathBuf::from(&path);

    if !dir_path.exists() {
        return Err(format!("Path does not exist: {}", path));
    }

    if !dir_path.is_dir() {
        return Err(format!("Path is not a directory: {}", path));
    }

    let depth_limit = max_depth.unwrap_or(5); // Default to 5 levels deep
    read_tree_recursive(&dir_path, 0, depth_limit)
}

fn read_tree_recursive(path: &PathBuf, current_depth: usize, max_depth: usize) -> Result<TreeNode, String> {
    let name = path
        .file_name()
        .unwrap_or_else(|| path.as_os_str())
        .to_string_lossy()
        .to_string();

    let path_str = path.to_string_lossy().to_string();
    let metadata = fs::metadata(path)
        .map_err(|e| format!("Failed to read metadata: {}", e))?;

    if !metadata.is_dir() {
        return Ok(TreeNode {
            name,
            path: path_str,
            is_dir: false,
            size: Some(metadata.len()),
            children: None,
        });
    }

    // If we've reached max depth, return folder without children
    if current_depth >= max_depth {
        return Ok(TreeNode {
            name,
            path: path_str,
            is_dir: true,
            size: None,
            children: Some(Vec::new()),
        });
    }

    let entries = fs::read_dir(path)
        .map_err(|e| format!("Failed to read directory: {}", e))?;

    let mut children = Vec::new();

    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {}", e))?;
        let entry_name = entry.file_name().to_string_lossy().to_string();

        // Skip hidden files and common ignore patterns
        if entry_name.starts_with('.')
            || entry_name == "node_modules"
            || entry_name == "target"
            || entry_name == "__pycache__"
            || entry_name == "dist"
            || entry_name == "build" {
            continue;
        }

        match read_tree_recursive(&entry.path(), current_depth + 1, max_depth) {
            Ok(child) => children.push(child),
            Err(_) => continue, // Skip entries that can't be read
        }
    }

    // Sort: directories first, then files, alphabetically
    children.sort_by(|a, b| {
        match (a.is_dir, b.is_dir) {
            (true, false) => std::cmp::Ordering::Less,
            (false, true) => std::cmp::Ordering::Greater,
            _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        }
    });

    Ok(TreeNode {
        name,
        path: path_str,
        is_dir: true,
        size: None,
        children: Some(children),
    })
}

#[tauri::command]
fn read_file_content(path: String) -> Result<String, String> {
    let file_path = PathBuf::from(&path);

    if !file_path.exists() {
        return Err(format!("File does not exist: {}", path));
    }

    if !file_path.is_file() {
        return Err(format!("Path is not a file: {}", path));
    }

    // Check file size (limit to 10MB for safety)
    let metadata = fs::metadata(&file_path)
        .map_err(|e| format!("Failed to read metadata: {}", e))?;

    if metadata.len() > 10 * 1024 * 1024 {
        return Err("File is too large (max 10MB)".to_string());
    }

    fs::read_to_string(&file_path)
        .map_err(|e| format!("Failed to read file: {}", e))
}

// File operation commands
#[tauri::command]
fn save_file_content(path: String, content: String) -> Result<(), String> {
    let file_path = PathBuf::from(&path);

    // Create parent directories if they don't exist
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent directories: {}", e))?;
    }

    fs::write(&file_path, content)
        .map_err(|e| format!("Failed to write file: {}", e))
}

#[tauri::command]
fn create_file(path: String, content: Option<String>) -> Result<(), String> {
    let file_path = PathBuf::from(&path);

    if file_path.exists() {
        return Err(format!("File already exists: {}", path));
    }

    // Create parent directories if they don't exist
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent directories: {}", e))?;
    }

    fs::write(&file_path, content.unwrap_or_default())
        .map_err(|e| format!("Failed to create file: {}", e))
}

#[tauri::command]
fn delete_file(path: String) -> Result<(), String> {
    let file_path = PathBuf::from(&path);

    if !file_path.exists() {
        return Err(format!("File does not exist: {}", path));
    }

    if file_path.is_dir() {
        return Err(format!("Cannot delete directory with this command: {}", path));
    }

    fs::remove_file(&file_path)
        .map_err(|e| format!("Failed to delete file: {}", e))
}

#[tauri::command]
fn rename_file(old_path: String, new_path: String) -> Result<(), String> {
    let old_file_path = PathBuf::from(&old_path);
    let new_file_path = PathBuf::from(&new_path);

    if !old_file_path.exists() {
        return Err(format!("File does not exist: {}", old_path));
    }

    if new_file_path.exists() {
        return Err(format!("Target file already exists: {}", new_path));
    }

    // Create parent directories for new path if they don't exist
    if let Some(parent) = new_file_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent directories: {}", e))?;
    }

    fs::rename(&old_file_path, &new_file_path)
        .map_err(|e| format!("Failed to rename file: {}", e))
}

use std::process::{Command, Stdio};
use std::io::{BufRead, BufReader};

#[tauri::command]
fn execute_command(command: String, cwd: Option<String>) -> Result<String, String> {
    let shell = if cfg!(target_os = "windows") {
        "cmd"
    } else {
        "sh"
    };

    let shell_arg = if cfg!(target_os = "windows") {
        "/C"
    } else {
        "-c"
    };

    let mut cmd = Command::new(shell);
    cmd.arg(shell_arg).arg(&command);

    // Set working directory if provided
    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }

    cmd.stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let output = cmd.output()
        .map_err(|e| format!("Failed to execute command: {}", e))?;

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    if !stderr.is_empty() {
        Ok(format!("{}{}", stdout, stderr))
    } else {
        Ok(stdout)
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            set_api_key,
            get_api_key,
            delete_api_key,
            create_user,
            login_user,
            get_current_user,
            logout_user,
            save_conversation,
            get_conversations,
            delete_conversation,
            read_directory,
            read_directory_tree,
            read_file_content,
            save_file_content,
            create_file,
            delete_file,
            rename_file,
            execute_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
