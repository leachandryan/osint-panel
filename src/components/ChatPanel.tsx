import { Box, Typography } from "@mui/material";

interface ChatPanelProps {
  username: string;
}

function ChatPanel({ username }: ChatPanelProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.paper',
        p: 2,
      }}
    >
      <Typography variant="h6" gutterBottom>
        AI Assistant
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Chat panel will be integrated here. This will show the same conversation from the Chat tab.
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 2 }}>
        User: {username}
      </Typography>
    </Box>
  );
}

export default ChatPanel;
