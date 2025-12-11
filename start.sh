#!/bin/bash

# Gemma Chat UI Startup Script
# This script starts the Python backend, Next.js frontend, and MCP server

set -e  # Exit on any error

# Configuration
VENV_DIR="gemma_chat_env"
MODEL_FILE="gemma-3-27b-it-abliterated.q4_k_m.gguf"
GEMMA_CHAT_MODULE="python/simple_bot_chat.py"
GEMMA_SERVER="python/bot_server.py"
VIBEVOICE_SERVER="python/vibevoice_server.py"
MCP_DIR="notebooklm-mcp"
FRONTEND_PORT=3000
GEMMA_PORT=8001
VIBEVOICE_PORT=5003
MAX_WAIT_TIME=60

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Function to check if a port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null ; then
        return 0
    else
        return 1
    fi
}

# Function to wait for a service to be ready
wait_for_service() {
    local port=$1
    local service_name=$2
    local timeout=$3

    log_info "Waiting for $service_name to be ready on port $port..."

    local count=0
    while ! check_port $port; do
        if [ $count -ge $timeout ]; then
            log_error "$service_name failed to start within $timeout seconds"
            return 1
        fi
        sleep 1
        ((count++))
    done

    log_success "$service_name is ready on port $port"
    return 0
}

# Function to check if virtual environment is properly set up
check_virtual_env() {
    if [ ! -d "$VENV_DIR" ]; then
        log_error "Virtual environment '$VENV_DIR' not found."
        log_info "Run setup script first or create virtual environment manually."
        exit 1
    fi

    if [ ! -f "$VENV_DIR/bin/activate" ]; then
        log_error "Virtual environment activation script not found."
        exit 1
    fi

    log_success "Virtual environment found"
}

# Function to check if model file exists
check_model_file() {
    if [ ! -f "$MODEL_FILE" ]; then
        log_error "Gemma model file '$MODEL_FILE' not found."
        log_info "Please download the model file and place it in the project root."
        exit 1
    fi

    log_success "Model file found"
}

# Function to check if required Python modules exist
check_python_modules() {
    if [ ! -f "$GEMMA_CHAT_MODULE" ]; then
        log_error "Required Python module '$GEMMA_CHAT_MODULE' not found."
        log_info "Please ensure all required Python files are in the project directory."
        exit 1
    fi

    log_success "Required Python modules found"
}

# Function to start Python servers
start_python_servers() {
    log_info "Activating virtual environment..."
    source "$VENV_DIR/bin/activate"

    # Set PYTHONPATH to ensure proper imports
    export PYTHONPATH="$PWD:$PYTHONPATH"

    log_info "Starting Gemma server..."
    python "$GEMMA_SERVER" &
    GEMMA_PID=$!

    log_info "Starting VibeVoice TTS server..."
    python "$VIBEVOICE_SERVER" &
    VIBEVOICE_PID=$!

    # Wait for both servers to be ready
    if ! wait_for_service $GEMMA_PORT "Gemma server" $MAX_WAIT_TIME; then
        log_error "Failed to start Gemma server"
        cleanup
        exit 1
    fi

    # Wait for VibeVoice server to be ready
    if ! wait_for_service $VIBEVOICE_PORT "VibeVoice TTS server" $MAX_WAIT_TIME; then
        log_error "Failed to start VibeVoice TTS server"
        cleanup
        exit 1
    fi
}

# Function to start Next.js frontend
start_frontend() {
    log_info "Starting Next.js frontend..."

    # Check if port is already in use
    if check_port $FRONTEND_PORT; then
        log_warning "Port $FRONTEND_PORT is already in use. Attempting to continue..."
    fi

    npm run dev &
    NEXTJS_PID=$!

    if ! wait_for_service $FRONTEND_PORT "Next.js frontend" $MAX_WAIT_TIME; then
        log_error "Failed to start Next.js frontend"
        cleanup
        exit 1
    fi
}

# Function to start MCP server
start_mcp_server() {
    log_info "Starting NotebookLM MCP server..."

    # Check if MCP directory exists
    if [ ! -d "$MCP_DIR" ]; then
        log_error "MCP directory '$MCP_DIR' not found."
        exit 1
    fi

    # Check if http-server.js exists
    if [ ! -f "$MCP_DIR/http-server.js" ]; then
        log_error "MCP HTTP server '$MCP_DIR/http-server.js' not found."
        exit 1
    fi

    # Start MCP HTTP server in background
    cd "$MCP_DIR"
    node http-server.js &
    MCP_PID=$!
    cd - > /dev/null

    log_success "MCP HTTP server started (PID: $MCP_PID)"
}

# Cleanup function
cleanup() {
    log_info "Stopping servers..."

    # Kill processes if they exist
    if [ ! -z "$GEMMA_PID" ] && kill -0 $GEMMA_PID 2>/dev/null; then
        log_info "Stopping Gemma server (PID: $GEMMA_PID)"
        kill $GEMMA_PID 2>/dev/null || true
    fi

    if [ ! -z "$VIBEVOICE_PID" ] && kill -0 $VIBEVOICE_PID 2>/dev/null; then
        log_info "Stopping VibeVoice server (PID: $VIBEVOICE_PID)"
        kill $VIBEVOICE_PID 2>/dev/null || true
    fi

    if [ ! -z "$NEXTJS_PID" ] && kill -0 $NEXTJS_PID 2>/dev/null; then
        log_info "Stopping Next.js frontend (PID: $NEXTJS_PID)"
        kill $NEXTJS_PID 2>/dev/null || true
    fi

    if [ ! -z "$MCP_PID" ] && kill -0 $MCP_PID 2>/dev/null; then
        log_info "Stopping MCP server (PID: $MCP_PID)"
        kill $MCP_PID 2>/dev/null || true
    fi

    # Deactivate virtual environment if active
    if [ ! -z "$VIRTUAL_ENV" ]; then
        deactivate 2>/dev/null || true
    fi

    log_success "Cleanup completed"
}

# Main startup sequence
main() {
    echo "🤖 Starting Gemma Chat UI"
    echo "=========================="

    # Set up cleanup on exit
    trap cleanup EXIT SIGINT SIGTERM

    # Perform pre-flight checks
    check_virtual_env
    check_model_file
    check_python_modules

    # Start services
    start_python_servers
    start_frontend
    start_mcp_server

    echo ""
    log_success "All services started successfully!"
    echo ""
    echo "📱 Frontend:    http://localhost:$FRONTEND_PORT"
    echo "🤖 Gemma API:   http://localhost:$GEMMA_PORT"
    echo "🔊 VibeVoice:   http://localhost:$VIBEVOICE_PORT"
    echo "🧠 MCP Server:  Running (NotebookLM integration)"
    echo ""
    echo "Press Ctrl+C to stop all services"

    # Wait for user interrupt
    wait
}

# Run main function
main "$@"
