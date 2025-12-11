# 🤖 Bot Chat UI

A modern, full-stack AI chat application that combines Google's Gemma language model with NotebookLM integration via MCP (Model Context Protocol). Built with Next.js, TypeScript, and Python backends.

[![Next.js](https://img.shields.io/badge/Next.js-15.x-black.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.13-yellow.svg)](https://www.python.org/)
[![Gemma](https://img.shields.io/badge/Gemma-3--27B-orange.svg)](https://ai.google.dev/gemma)
[![MCP](https://img.shields.io/badge/MCP-2025-green.svg)](https://modelcontextprotocol.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.x-blue.svg)](https://tailwindcss.com/)

## ✨ Features

### Core Chat Interface
- **Modern UI**: Clean, responsive design with dark/light theme support
- **Real-time Chat**: Streaming conversations with typing indicators
- **Message Management**: Edit, delete, and copy messages
- **Conversation History**: Persistent chat sessions with sidebar navigation
- **Auto-save**: Conversations automatically saved to local storage

### AI Integration
- **Gemma 3-27B**: Local inference using llama-cpp-python
- **NotebookLM Integration**: Query Google's zero-hallucination knowledge base
- **Intelligent Routing**: Automatic fallback between AI models
- **Context Preservation**: Maintains conversation history across models

### Advanced Features
- **Text-to-Speech**: High-quality voice synthesis with auto-play options
- **Prompt Management**: Custom system prompts and templates
- **Notebook Library**: Manage and query personal knowledge bases
- **Export Functionality**: Download chat history as JSON
- **Multi-model Support**: Switch between local Gemma and cloud NotebookLM

### MCP Server Integration
- **CLI Agent Support**: Works with Claude Code, Cursor, Codex, and other MCP clients
- **NotebookLM Queries**: Direct access to your NotebookLM knowledge bases
- **Zero Hallucinations**: Citations and source references for all answers
- **Library Management**: Tag and organize multiple notebooks

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Next.js UI    │    │  Python Flask   │    │  MCP Server     │
│   (React/TS)    │◄──►│   Backends      │    │ (Node.js)       │
│                 │    │                 │    │                 │
├─────────────────┤    ├─────────────────┤    ├─────────────────┤
│ • Chat UI       │    │ • Gemma Server  │    │ • NotebookLM    │
│ • Conversations │    │ • TTS Server    │    │ • CLI Agents    │
│ • Notebooks     │    │ • API Routes    │    │ • MCP Protocol  │
│ • Prompts       │    │                 │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              ▲                        ▲
                              │                        │
                       ┌──────┴────────────────────────┴──────┐
                       │           Gemma 3-27B Model          │
                       │       NotebookLM Knowledge Bases     │
                       └───────────────────────────────────────┘
```

### Services

| Service | Technology | Port | Purpose |
|---------|------------|------|---------|
| **Frontend** | Next.js + React | 3000 | Chat interface and user experience |
| **Gemma API** | Python Flask | 8001 | Local AI model inference |
| **TTS Server** | Python Flask | 5003 | Text-to-speech synthesis |
| **MCP Server** | Node.js | 3001 | Model Context Protocol for CLI agents |

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ and npm
- **Python** 3.13+
- **Git LFS** (for model files)
- **Chrome** (for NotebookLM automation)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd bot-chat-ui
   ```

2. **Download the Gemma model**
   ```bash
   # Download Gemma 3-27B quantized model (requires ~15GB)
   wget https://huggingface.co/ggml-org/gemma-3-27b-it-abliterated-Q4_K_M-GGUF/resolve/main/gemma-3-27b-it-abliterated.q4_k_m.gguf
   ```

3. **Set up Python environment**
   ```bash
   python3 -m venv gemma_chat_env
   source gemma_chat_env/bin/activate
   pip install -r requirements.txt  # You'll need to create this
   ```

4. **Install dependencies**
   ```bash
   npm install
   cd notebooklm-mcp && npm install && cd ..
   ```

5. **Start all services**
   ```bash
   chmod +x start.sh
   ./start.sh
   ```

The application will be available at:
- **Frontend**: http://localhost:3000
- **Gemma API**: http://localhost:8001
- **TTS Server**: http://localhost:5003

## 📖 Usage

### Chat Interface

1. **Basic Chat**: Type messages and receive responses from Gemma
2. **NotebookLM Mode**: Toggle the book icon to query your knowledge bases
3. **Voice Responses**: Click the speaker icon to hear responses
4. **Manage Conversations**: Use the sidebar to create, switch, or delete chats
5. **System Prompts**: Customize AI behavior with the settings menu

### NotebookLM Integration

1. **Create Knowledge Base**: Visit [notebooklm.google.com](https://notebooklm.google.com)
2. **Upload Documents**: Add PDFs, docs, websites, or GitHub repos
3. **Share Notebook**: Generate a shareable link
4. **Add to Library**: Use the notebook manager in the UI to save links
5. **Query**: Toggle NotebookLM mode and ask questions

### MCP Server Setup

Configure your MCP client to use the NotebookLM server:

**Claude Code:**
```bash
claude mcp add notebooklm npx notebooklm-mcp@latest
```

**Cursor:**
Add to `~/.cursor/mcp.json`:
```json
{
  "mcpServers": {
    "notebooklm": {
      "command": "npx",
      "args": ["-y", "notebooklm-mcp@latest"]
    }
  }
}
```

**Other MCP clients:**
```json
{
  "mcpServers": {
    "notebooklm": {
      "command": "npx",
      "args": ["notebooklm-mcp@latest"]
    }
  }
}
```

## 🔧 Configuration

### Environment Variables

Create a `.env.local` file:

```env
# API Endpoints
NEXT_PUBLIC_GEMMA_API_URL=http://localhost:8001
NEXT_PUBLIC_TTS_API_URL=http://localhost:5003
NEXT_PUBLIC_MCP_API_URL=http://localhost:3001

# Model Configuration
GEMMA_MODEL_PATH=./gemma-3-27b-it-abliterated.q4_k_m.gguf
GEMMA_CONTEXT_SIZE=4096

# TTS Configuration
TTS_MODEL=speecht5
TTS_VOICE=en-US

# NotebookLM Configuration
NOTEBOOKLM_HEADLESS=true
NOTEBOOKLM_TIMEOUT=30000
```

### Python Dependencies

Key packages (create `requirements.txt`):

```
flask
flask-cors
llama-cpp-python
numpy
torch
transformers
speecht5
```

### MCP Server Profiles

Choose the appropriate tool profile:

```bash
# Minimal (query only)
npx notebooklm-mcp config set profile minimal

# Standard (with library management)
npx notebooklm-mcp config set profile standard

# Full (all features)
npx notebooklm-mcp config set profile full
```

## 🛠️ Development

### Project Structure

```
bot-chat-ui/
├── src/
│   ├── app/                 # Next.js app router
│   │   ├── api/            # API routes
│   │   └── page.tsx        # Main chat interface
│   ├── components/         # React components
│   │   ├── BotChat.tsx     # Main chat component
│   │   ├── PromptManager.tsx
│   │   └── NotebookManager.tsx
│   └── lib/               # Utilities and types
├── python/                # Python backends
│   ├── bot_server.py     # Flask API for Gemma
│   ├── vibevoice_server.py # TTS server
│   └── simple_bot_chat.py # Gemma wrapper
├── notebooklm-mcp/        # MCP server
│   ├── src/
│   │   ├── index.ts       # MCP server implementation
│   │   └── tools/         # MCP tools
│   └── http-server.js     # HTTP API wrapper
├── public/                # Static assets
└── start.sh              # Startup script
```

### Development Commands

```bash
# Start development servers
npm run dev                    # Frontend only
python python/bot_server.py   # Gemma API only
python python/vibevoice_server.py # TTS only
cd notebooklm-mcp && node http-server.js # MCP only

# Build for production
npm run build
npm run start

# Lint and format
npm run lint
npx prettier --write .
```

### Adding New Features

1. **UI Components**: Add to `src/components/`
2. **API Routes**: Create in `src/app/api/`
3. **Python Services**: Add to `python/` directory
4. **MCP Tools**: Extend `notebooklm-mcp/src/tools/`

## 📊 API Reference

### Chat API

```typescript
POST /api/chat
{
  "message": "Hello, how are you?",
  "chatHistory": [...],
  "use_notebooklm": false,
  "notebook_id": null
}
```

### TTS API

```typescript
POST /api/tts
{
  "text": "Hello, world!",
  "voice": "en-US"
}
```

### NotebookLM MCP API

```typescript
POST http://localhost:3001/ask
{
  "question": "What is machine learning?",
  "notebook_id": "optional-notebook-id"
}
```

## 🔍 Troubleshooting

### Common Issues

**"Model file not found"**
- Ensure you've downloaded the Gemma model file
- Check the path in `start.sh` and Python scripts

**"Python import errors"**
- Activate the virtual environment: `source gemma_chat_env/bin/activate`
- Install dependencies: `pip install -r requirements.txt`

**"MCP server not connecting"**
- Check that the MCP HTTP server is running on port 3001
- Verify MCP client configuration

**"NotebookLM authentication failed"**
- Clear browser data: `npx notebooklm-mcp cleanup`
- Re-authenticate with `npx notebooklm-mcp auth`

**"TTS not working"**
- Check VibeVoice server on port 5003
- Verify audio permissions in browser

### Logs and Debugging

```bash
# View all service logs
tail -f /tmp/gemma-server.log
tail -f /tmp/tts-server.log

# MCP server logs
cd notebooklm-mcp && npm run logs

# Debug mode
DEBUG=* ./start.sh
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Development Guidelines

- **TypeScript**: Strict type checking enabled
- **ESLint**: Code linting and formatting
- **Prettier**: Consistent code formatting
- **Testing**: Unit tests for critical components

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Google**: For Gemma model and NotebookLM
- **Meta**: For Llama.cpp library
- **Anthropic**: For Model Context Protocol
- **Vercel**: For Next.js framework

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-repo/discussions)
- **Documentation**: See `notebooklm-mcp/docs/` for detailed MCP usage

---

**Built with ❤️ using cutting-edge AI technology**

*Zero hallucinations, infinite possibilities*
