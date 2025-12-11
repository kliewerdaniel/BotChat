#!/usr/bin/env python3
"""
Simple Gemma Chatbot using llama.cpp
A simplified version of mcbot01 chat functionality using only the Gemma model.
"""

import os
import sys
import json
from typing import List, Dict, Optional
from pathlib import Path

# Add the virtual environment to path if running from outside
if hasattr(sys, '_MEIPASS'):
    # Running as PyInstaller bundle
    pass
else:
    venv_path = Path(__file__).parent / ".." / "gemma_chat_env"
    if venv_path.exists():
        sys.path.insert(0, str(venv_path / "lib" / "python3.13" / "site-packages"))

def load_active_system_prompt() -> str:
    """Load the active system prompt from the JSON file"""
    try:
        # Try to find the prompts file in the project root
        script_dir = Path(__file__).parent
        prompts_file = script_dir / ".." / "data" / "system-prompts.json"

        if prompts_file.exists():
            with open(prompts_file, 'r') as f:
                prompts = json.load(f)

            # Find the active prompt
            active_prompt = next((p for p in prompts if p.get('isActive', False)), None)
            if active_prompt:
                return active_prompt.get('content', '')

        # Fallback to default prompt if file doesn't exist or no active prompt found
        return """You are a helpful AI assistant. You provide clear, accurate, and helpful responses.
Always be truthful and admit when you don't know something."""

    except Exception as e:
        print(f"Error loading system prompt: {e}")
        return """You are a helpful AI assistant. You provide clear, accurate, and helpful responses.
Always be truthful and admit when you don't know something."""

try:
    from llama_cpp import Llama
except ImportError:
    print("Error: llama-cpp-python not found. Please run:")
    print("cd gemma_chat_env && source bin/activate && pip install llama-cpp-python")
    sys.exit(1)

class SimpleBotChat:
    def __init__(self, model_path: str = None):
        """Initialize the Gemma chatbot"""
        if model_path is None:
            # Try to find the model file in common locations
            script_dir = Path(__file__).parent
            possible_paths = [
                script_dir / "gemma-3-27b-it-abliterated.q4_k_m.gguf",  # in python/
                script_dir / ".." / "gemma-3-27b-it-abliterated.q4_k_m.gguf",  # in root
                Path.cwd() / "gemma-3-27b-it-abliterated.q4_k_m.gguf",  # in cwd
            ]
            for path in possible_paths:
                if path.exists():
                    self.model_path = str(path.resolve())
                    break
            else:
                raise FileNotFoundError("Could not find Gemma model file. Please specify the path explicitly.")
        else:
            self.model_path = str(Path(model_path).resolve())
        self.model = None
        self.chat_history: List[Dict[str, str]] = []
        self.system_prompt = load_active_system_prompt()

        # Model parameters
        self.n_ctx = 4096  # Context window
        self.n_threads = 4  # CPU threads
        self.n_gpu_layers = 0  # Use CPU only for now

        self._load_model()

    def _load_model(self):
        """Load the Gemma model"""
        if not Path(self.model_path).exists():
            raise FileNotFoundError(f"Model file not found: {self.model_path}")

        print(f"Loading Gemma model: {self.model_path}")
        try:
            self.model = Llama(
                model_path=self.model_path,
                n_ctx=self.n_ctx,
                n_threads=self.n_threads,
                n_gpu_layers=self.n_gpu_layers,
                verbose=False  # Reduce output noise
            )
            print("✓ Model loaded successfully")
        except Exception as e:
            raise RuntimeError(f"Failed to load model: {e}")

    def _format_chat_history(self) -> str:
        """Format chat history for the model"""
        messages = []

        # Add system prompt
        messages.append(f"System: {self.system_prompt}")

        # Add conversation history
        for msg in self.chat_history[-10:]:  # Keep last 10 messages for context
            role = msg['role']
            content = msg['content']
            if role == 'user':
                messages.append(f"User: {content}")
            elif role == 'assistant':
                messages.append(f"Assistant: {content}")

        return "\n".join(messages)

    def generate_response(self, user_input: str) -> str:
        """Generate a response to user input"""
        if not self.model:
            raise RuntimeError("Model not loaded")

        # Add user message to history
        self.chat_history.append({"role": "user", "content": user_input})

        # Format the prompt
        chat_context = self._format_chat_history()
        prompt = f"{chat_context}\nAssistant:"

        try:
            # Generate response
            output = self.model(
                prompt,
                max_tokens=2048,  # Increased limit for longer responses
                temperature=0.7,  # Creativity level
                top_p=0.9,  # Nucleus sampling
                echo=False,  # Don't echo the prompt
                stop=["User:", "System:"]  # Stop tokens
            )

            response = output['choices'][0]['text'].strip()

            # Clean up response (remove any unwanted prefixes)
            if response.startswith("Assistant:"):
                response = response[10:].strip()

            # Add assistant response to history
            self.chat_history.append({"role": "assistant", "content": response})

            return response

        except Exception as e:
            error_msg = f"Error generating response: {e}"
            print(error_msg)
            return "I apologize, but I encountered an error while processing your request."

    def save_chat_history(self, filepath: str = "chat_history.json"):
        """Save chat history to file"""
        try:
            with open(filepath, 'w') as f:
                json.dump(self.chat_history, f, indent=2)
            print(f"✓ Chat history saved to {filepath}")
        except Exception as e:
            print(f"Error saving chat history: {e}")

    def load_chat_history(self, filepath: str = "chat_history.json"):
        """Load chat history from file"""
        try:
            if Path(filepath).exists():
                with open(filepath, 'r') as f:
                    self.chat_history = json.load(f)
                print(f"✓ Chat history loaded from {filepath}")
            else:
                print("No existing chat history found")
        except Exception as e:
            print(f"Error loading chat history: {e}")

    def clear_history(self):
        """Clear chat history"""
        self.chat_history = []
        print("✓ Chat history cleared")

    def get_stats(self) -> Dict:
        """Get chatbot statistics"""
        return {
            "model_path": self.model_path,
            "total_messages": len(self.chat_history),
            "context_window": self.n_ctx,
            "threads": self.n_threads
        }


def main():
    """Main CLI interface"""
    print("🤖 Simple Gemma Chatbot")
    print("=" * 50)

    # Initialize chatbot
    try:
        chatbot = SimpleBotChat()
    except Exception as e:
        print(f"Failed to initialize chatbot: {e}")
        return

    print("Commands:")
    print("  /quit - Exit the chat")
    print("  /save - Save chat history")
    print("  /load - Load chat history")
    print("  /clear - Clear chat history")
    print("  /stats - Show statistics")
    print("  /help - Show this help")
    print()

    # Main chat loop
    while True:
        try:
            user_input = input("You: ").strip()

            if not user_input:
                continue

            # Handle commands
            if user_input.startswith('/'):
                command = user_input[1:].lower()

                if command == 'quit':
                    print("Goodbye!")
                    break
                elif command == 'save':
                    chatbot.save_chat_history()
                    continue
                elif command == 'load':
                    chatbot.load_chat_history()
                    continue
                elif command == 'clear':
                    chatbot.clear_history()
                    continue
                elif command == 'stats':
                    stats = chatbot.get_stats()
                    print("Statistics:")
                    for key, value in stats.items():
                        print(f"  {key}: {value}")
                    print()
                    continue
                elif command == 'help':
                    print("Available commands:")
                    print("  /quit - Exit the chat")
                    print("  /save - Save chat history")
                    print("  /load - Load chat history")
                    print("  /clear - Clear chat history")
                    print("  /stats - Show statistics")
                    print("  /help - Show this help")
                    print()
                    continue
                else:
                    print(f"Unknown command: {command}")
                    continue

            # Generate response
            print("Assistant: ", end="", flush=True)
            response = chatbot.generate_response(user_input)
            print(response)
            print()

        except KeyboardInterrupt:
            print("\nGoodbye!")
            break
        except Exception as e:
            print(f"Error: {e}")
            print()


if __name__ == "__main__":
    main()
