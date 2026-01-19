import { useEffect, useRef, useState, useCallback } from "react";
import { Box, IconButton, Typography, Tabs, Tab } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { ClipboardAddon } from "@xterm/addon-clipboard";
import { invoke } from "@tauri-apps/api/core";
import { homeDir } from "@tauri-apps/api/path";
import "@xterm/xterm/css/xterm.css";
import { useTerminal } from "../contexts/TerminalContext";

interface TerminalProps {
  workingDirectory?: string;
  onToggleCollapse?: () => void;
  isCollapsed?: boolean;
}

type TerminalState = 'idle' | 'running' | 'error';

interface TerminalInstance {
  id: string;
  title: string;
  xterm: XTerm;
  fitAddon: FitAddon;
  cwd: string;
  element: HTMLDivElement;
  state: TerminalState;
  baseTitle: string; // Original terminal number (e.g., "Terminal 1")
  detectedService: string | null; // Currently detected service
}

function Terminal({ workingDirectory, onToggleCollapse, isCollapsed }: TerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [terminals, setTerminals] = useState<TerminalInstance[]>([]);
  const [activeTerminalId, setActiveTerminalId] = useState<string | null>(null);
  const [initialCwd, setInitialCwd] = useState<string>("");
  const terminalCounter = useRef(1);
  const terminalsRef = useRef<TerminalInstance[]>([]);
  const { registerExecuteCommand } = useTerminal();

  // Keep terminalsRef in sync with terminals state
  useEffect(() => {
    terminalsRef.current = terminals;
  }, [terminals]);

  // Function to execute a command in the active terminal from external sources (like AI)
  const executeCommandInTerminal = useCallback(async (command: string, cwd?: string): Promise<string> => {
    const currentTerminals = terminalsRef.current;

    // Find the active terminal or the first one
    let targetTerminal = currentTerminals.find(t => t.id === activeTerminalId);
    if (!targetTerminal && currentTerminals.length > 0) {
      targetTerminal = currentTerminals[0];
    }

    if (!targetTerminal) {
      throw new Error("No terminal available");
    }

    const xterm = targetTerminal.xterm;
    const terminalId = targetTerminal.id;
    const effectiveCwd = cwd || targetTerminal.cwd;

    // Write the command to the terminal (shows what AI is running)
    xterm.write(`\r\n\x1b[36m[AI]\x1b[0m $ ${command}\r\n`);

    // Detect service and update title
    const detectedService = detectService(command);
    if (detectedService) {
      updateTerminalTitle(terminalId, detectedService);
    }

    setTerminalState(terminalId, 'running');

    try {
      // Enhance ls command with colors
      let commandToExecute = command;
      if (command.trim().match(/^ls(\s|$)/)) {
        const lsArgs = command.trim().substring(2).trim();
        commandToExecute = `ls --color=always -x ${lsArgs}`;
      }

      const output = await invoke<string>("execute_command", {
        command: commandToExecute,
        cwd: effectiveCwd,
      });

      if (output) {
        const formattedOutput = output.replace(/\n/g, '\r\n');
        xterm.write(formattedOutput);
        if (!output.endsWith('\n')) {
          xterm.write('\r\n');
        }
      }

      setTerminalState(terminalId, 'idle');
      xterm.write('$ ');

      return output;
    } catch (error: any) {
      const errorMsg = error.message || String(error);
      xterm.write(`\x1b[31mError: ${errorMsg}\x1b[0m\r\n`);
      setTerminalState(terminalId, 'error');
      setTimeout(() => setTerminalState(terminalId, 'idle'), 3000);
      xterm.write('$ ');
      throw error;
    }
  }, [activeTerminalId]);

  // Register the execute function with the context
  useEffect(() => {
    registerExecuteCommand(executeCommandInTerminal);
  }, [registerExecuteCommand, executeCommandInTerminal]);

  // Initialize with home directory or workspace directory
  useEffect(() => {
    const initCwd = async () => {
      const dir = workingDirectory || (await homeDir());
      setInitialCwd(dir);
    };
    initCwd();
  }, [workingDirectory]);

  // Create first terminal when initialCwd is ready
  useEffect(() => {
    if (initialCwd && terminals.length === 0) {
      createNewTerminal();
    }
  }, [initialCwd]);

  const setTerminalState = (id: string, state: TerminalState) => {
    setTerminals(prev => prev.map(t => t.id === id ? { ...t, state } : t));
  };

  const getStateColor = (state: TerminalState): string => {
    switch (state) {
      case 'idle':
        return '#2196f3'; // Blue
      case 'running':
        return '#4caf50'; // Green
      case 'error':
        return '#f44336'; // Red
      default:
        return '#2196f3';
    }
  };

  const detectService = (command: string): string | null => {
    const cmd = command.trim().toLowerCase();

    // Service detection patterns
    const servicePatterns: { [key: string]: RegExp } = {
      // Development servers
      'Vite': /^(npm|yarn|pnpm|bun)\s+(run\s+)?dev/,
      'Next.js': /^(npm|yarn|pnpm)\s+(run\s+)?dev.*next/,
      'React': /^(npm|yarn|pnpm)\s+start/,
      'Vue': /^(npm|yarn|pnpm)\s+(run\s+)?serve/,

      // Backend frameworks
      'Django': /^python\s+manage\.py\s+runserver/,
      'Flask': /^(python|flask)\s+(run|.*app\.py)/,
      'FastAPI': /^(uvicorn|python.*fastapi)/,
      'Express': /^node\s+.*server/,

      // Databases
      'Redis': /^redis-(server|cli)/,
      'MongoDB': /^(mongod|mongo)\b/,
      'PostgreSQL': /^(postgres|psql)\b/,
      'MySQL': /^mysql\b/,

      // Data & ML
      'Jupyter': /^jupyter\s+(notebook|lab)/,
      'Airflow': /^airflow\s+(webserver|scheduler|worker)/,
      'MLflow': /^mlflow\s+(ui|server)/,
      'TensorBoard': /^tensorboard/,

      // Build tools
      'Webpack': /^(npx\s+)?webpack(-dev-server)?/,
      'Rollup': /^(npx\s+)?rollup/,
      'Parcel': /^(npx\s+)?parcel/,

      // Container & orchestration
      'Docker': /^docker\s+(run|compose|up)/,
      'Docker Compose': /^docker-compose\s+up/,
      'Kubernetes': /^kubectl/,

      // Testing
      'Pytest': /^pytest/,
      'Jest': /^(npm|yarn|pnpm)\s+(run\s+)?test/,
      'Vitest': /^(npm|yarn|pnpm)\s+(run\s+)?test.*vitest/,

      // Other services
      'Nginx': /^nginx/,
      'Apache': /^(apache|httpd)/,
      'Celery': /^celery\s+worker/,
      'RabbitMQ': /^rabbitmq/,
      'Kafka': /^kafka/,
      'ElasticSearch': /^elasticsearch/,

      // Package managers & build commands
      'npm install': /^npm\s+install/,
      'pip install': /^pip\s+install/,
      'Build': /^(npm|yarn|pnpm)\s+(run\s+)?build/,

      // Tauri
      'Tauri Dev': /^(npm|yarn|pnpm)\s+run\s+tauri\s+dev/,
      'Tauri Build': /^(npm|yarn|pnpm)\s+run\s+tauri\s+build/,
    };

    for (const [service, pattern] of Object.entries(servicePatterns)) {
      if (pattern.test(cmd)) {
        return service;
      }
    }

    // Check for common long-running commands
    if (/^(watch|tail|top|htop|btop|less|vim|vi|nano|emacs)/.test(cmd)) {
      return cmd.split(/\s+/)[0].toUpperCase();
    }

    return null;
  };

  const updateTerminalTitle = (id: string, service: string | null) => {
    setTerminals(prev => prev.map(t => {
      if (t.id === id) {
        const newTitle = service ? `${t.baseTitle}: ${service}` : t.baseTitle;
        return { ...t, title: newTitle, detectedService: service };
      }
      return t;
    }));
  };

  const createTerminalInstance = (cwd: string, container: HTMLDivElement, terminalId: string): { xterm: XTerm; fitAddon: FitAddon } => {
    // Create terminal instance
    const xterm = new XTerm({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      allowTransparency: false,
      theme: {
        background: '#1e1e1e',
        foreground: '#d4d4d4',
        cursor: '#ffffff',
        black: '#000000',
        red: '#cd3131',
        green: '#0dbc79',
        yellow: '#e5e510',
        blue: '#2472c8',
        magenta: '#bc3fbc',
        cyan: '#11a8cd',
        white: '#e5e5e5',
        brightBlack: '#666666',
        brightRed: '#f14c4c',
        brightGreen: '#23d18b',
        brightYellow: '#f5f543',
        brightBlue: '#3b8eea',
        brightMagenta: '#d670d6',
        brightCyan: '#29b8db',
        brightWhite: '#e5e5e5',
      },
    });

    // Create fit addon
    const fitAddon = new FitAddon();
    xterm.loadAddon(fitAddon);

    // Create and load clipboard addon for copy/paste support
    const clipboardAddon = new ClipboardAddon();
    xterm.loadAddon(clipboardAddon);

    // Open terminal
    xterm.open(container);
    fitAddon.fit();

    // Welcome message
    xterm.writeln('Terminal ready. Type commands and press Enter.');
    xterm.writeln(`Working directory: ${cwd}`);
    xterm.write(`\r\n$ `);

    // Handle terminal input
    let currentLine = "";
    xterm.onData(async (data) => {
      const code = data.charCodeAt(0);

      // Handle Enter key
      if (code === 13) {
        xterm.write('\r\n');

        if (currentLine.trim()) {
          // Detect service and update title
          const detectedService = detectService(currentLine);
          if (detectedService) {
            updateTerminalTitle(terminalId, detectedService);
          }

          setTerminalState(terminalId, 'running');
          try {
            // Enhance ls command with colors and horizontal formatting
            let commandToExecute = currentLine;
            if (currentLine.trim().match(/^ls(\s|$)/)) {
              const lsArgs = currentLine.trim().substring(2).trim();
              commandToExecute = `ls --color=always -x ${lsArgs}`;
            }

            const output = await invoke<string>("execute_command", {
              command: commandToExecute,
              cwd: cwd,
            });

            if (output) {
              const formattedOutput = output.replace(/\n/g, '\r\n');
              xterm.write(formattedOutput);
              if (!output.endsWith('\n')) {
                xterm.write('\r\n');
              }
            }
            setTerminalState(terminalId, 'idle');
          } catch (error) {
            xterm.write(`Error: ${error}\r\n`);
            setTerminalState(terminalId, 'error');
            // Reset to idle after 3 seconds
            setTimeout(() => setTerminalState(terminalId, 'idle'), 3000);
          }
        }

        currentLine = "";
        xterm.write('$ ');
      }
      // Handle Backspace
      else if (code === 127) {
        if (currentLine.length > 0) {
          currentLine = currentLine.slice(0, -1);
          xterm.write('\b \b');
        }
      }
      // Handle Ctrl+C
      else if (code === 3) {
        xterm.write('^C\r\n$ ');
        currentLine = "";
      }
      // Regular character
      else {
        currentLine += data;
        xterm.write(data);
      }
    });

    return { xterm, fitAddon };
  };

  const createNewTerminal = () => {
    if (!initialCwd) return;

    const id = `terminal-${Date.now()}`;
    const element = document.createElement('div');
    element.style.width = '100%';
    element.style.height = '100%';
    element.style.display = 'none';

    if (containerRef.current) {
      containerRef.current.appendChild(element);
    }

    const { xterm, fitAddon } = createTerminalInstance(initialCwd, element, id);

    const baseTitle = `Terminal ${terminalCounter.current}`;
    const newTerminal: TerminalInstance = {
      id,
      title: baseTitle,
      xterm,
      fitAddon,
      cwd: initialCwd,
      element,
      state: 'idle',
      baseTitle,
      detectedService: null,
    };

    terminalCounter.current += 1;

    setTerminals(prev => [...prev, newTerminal]);
    setActiveTerminalId(id);
  };

  const closeTerminal = (id: string, event: React.MouseEvent) => {
    event.stopPropagation();

    const terminal = terminals.find(t => t.id === id);
    if (!terminal) return;

    // Dispose terminal
    terminal.xterm.dispose();
    terminal.element.remove();

    const newTerminals = terminals.filter(t => t.id !== id);
    setTerminals(newTerminals);

    // Switch to another terminal if closing active one
    if (activeTerminalId === id && newTerminals.length > 0) {
      setActiveTerminalId(newTerminals[newTerminals.length - 1].id);
    } else if (newTerminals.length === 0) {
      setActiveTerminalId(null);
    }
  };

  // Show/hide terminals based on active tab
  useEffect(() => {
    terminals.forEach(terminal => {
      if (terminal.id === activeTerminalId) {
        terminal.element.style.display = 'block';
        // Refit when shown
        setTimeout(() => {
          terminal.fitAddon.fit();
        }, 0);
      } else {
        terminal.element.style.display = 'none';
      }
    });
  }, [activeTerminalId, terminals]);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      const activeTerminal = terminals.find(t => t.id === activeTerminalId);
      if (activeTerminal && !isCollapsed) {
        activeTerminal.fitAddon.fit();
      }
    };

    window.addEventListener('resize', handleResize);

    const resizeObserver = new ResizeObserver(() => {
      if (!isCollapsed) {
        handleResize();
      }
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
    };
  }, [terminals, activeTerminalId, isCollapsed]);

  // Cleanup all terminals on unmount
  useEffect(() => {
    return () => {
      terminals.forEach(terminal => {
        terminal.xterm.dispose();
        terminal.element.remove();
      });
    };
  }, []);

  const handleToggle = () => {
    if (onToggleCollapse) {
      onToggleCollapse();
    }
  };

  // If collapsed, only show the header bar
  if (isCollapsed) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 0.5,
          height: '100%',
          bgcolor: 'background.paper',
          cursor: 'pointer',
        }}
        onClick={handleToggle}
      >
        <Typography variant="body2" fontWeight={600}>
          Terminal
        </Typography>
        <IconButton size="small">
          <ExpandLessIcon fontSize="small" />
        </IconButton>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: '#1e1e1e',
      }}
    >
      {/* Terminal Header with Tabs */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        {/* Tabs */}
        <Box sx={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0 }}>
          <Tabs
            value={activeTerminalId || false}
            onChange={(_, newValue) => setActiveTerminalId(newValue)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 35,
              '& .MuiTab-root': {
                minHeight: 35,
                py: 0.5,
                px: 2,
                minWidth: 100,
                textTransform: 'none',
              },
            }}
          >
            {terminals.map(terminal => (
              <Tab
                key={terminal.id}
                value={terminal.id}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {/* State Indicator Dot */}
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: getStateColor(terminal.state),
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="body2" noWrap>
                      {terminal.title}
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={(e) => closeTerminal(terminal.id, e)}
                      sx={{
                        p: 0.25,
                        ml: 0.5,
                        '&:hover': {
                          bgcolor: 'rgba(255, 255, 255, 0.1)',
                        },
                      }}
                    >
                      <CloseIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Box>
                }
              />
            ))}
          </Tabs>

          {/* New Terminal Button */}
          <IconButton
            size="small"
            onClick={createNewTerminal}
            sx={{
              mx: 1,
              '&:hover': {
                bgcolor: 'rgba(255, 255, 255, 0.1)',
              },
            }}
            title="New Terminal"
          >
            <AddIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Collapse Button */}
        <IconButton size="small" onClick={handleToggle} sx={{ mr: 1 }}>
          <ExpandMoreIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Terminal Content */}
      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          width: '100%',
          overflow: 'hidden',
          position: 'relative',
        }}
      />

      {/* Show message when no terminals */}
      {terminals.length === 0 && (
        <Box
          sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            color: '#888',
          }}
        >
          <Typography variant="body2">
            Click the + button to create a new terminal
          </Typography>
        </Box>
      )}
    </Box>
  );
}

export default Terminal;
