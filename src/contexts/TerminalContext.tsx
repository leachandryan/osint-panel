import { createContext, useContext, useRef, useCallback, ReactNode } from "react";

export interface TerminalContextType {
  // Execute a command in the terminal and return the output
  executeCommand: (command: string, cwd?: string) => Promise<string>;
  // Register the terminal's execute function (called by Terminal component)
  registerExecuteCommand: (fn: (command: string, cwd?: string) => Promise<string>) => void;
  // Check if terminal is ready
  isReady: () => boolean;
}

const TerminalContext = createContext<TerminalContextType | null>(null);

export function TerminalProvider({ children }: { children: ReactNode }) {
  const executeCommandRef = useRef<((command: string, cwd?: string) => Promise<string>) | null>(null);

  const registerExecuteCommand = useCallback((fn: (command: string, cwd?: string) => Promise<string>) => {
    executeCommandRef.current = fn;
  }, []);

  const executeCommand = useCallback(async (command: string, cwd?: string): Promise<string> => {
    if (!executeCommandRef.current) {
      throw new Error("Terminal not ready. Please wait for the terminal to initialize.");
    }
    return executeCommandRef.current(command, cwd);
  }, []);

  const isReady = useCallback(() => {
    return executeCommandRef.current !== null;
  }, []);

  return (
    <TerminalContext.Provider value={{ executeCommand, registerExecuteCommand, isReady }}>
      {children}
    </TerminalContext.Provider>
  );
}

export function useTerminal() {
  const context = useContext(TerminalContext);
  if (!context) {
    throw new Error("useTerminal must be used within a TerminalProvider");
  }
  return context;
}
