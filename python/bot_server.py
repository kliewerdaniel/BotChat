#!/usr/bin/env python3
"""
Gemma Chat API Server
Provides a REST API for the Gemma chat frontend.
"""

import os
import sys
import json
import time
from typing import List, Dict, Optional
from flask import Flask, request, jsonify
from flask_cors import CORS

# Add the virtual environment to path if running from outside
if hasattr(sys, '_MEIPASS'):
    # Running as PyInstaller bundle
    pass
else:
    venv_path = os.path.join(os.path.dirname(__file__), "..", "gemma_chat_env")
    if os.path.exists(venv_path):
        sys.path.insert(0, os.path.join(venv_path, "lib", "python3.13", "site-packages"))

try:
    from simple_bot_chat import SimpleBotChat
except ImportError:
    print("Error: Could not import SimpleBotChat. Make sure simple_bot_chat.py is in the same directory.")
    sys.exit(1)

app = Flask(__name__)
CORS(app)  # Enable CORS for the frontend

# Global chatbot instance
chatbot: Optional[SimpleBotChat] = None

def initialize_chatbot():
    """Initialize the Gemma chatbot"""
    global chatbot
    if chatbot is None:
        try:
            print("Initializing Bot chatbot...")
            chatbot = SimpleBotChat()
            print("✓ Chatbot initialized successfully")
            return True
        except Exception as e:
            print(f"Failed to initialize chatbot: {e}")
            return False
    return True

def get_chatbot_response(message: str, chat_history: List = None) -> str:
    """Get response from chatbot with error handling"""
    global chatbot

    if not initialize_chatbot():
        return "Sorry, I am unable to process your request at this time. The AI model failed to initialize."

    if chat_history is None:
        chat_history = []

    try:
        # Add chat history to chatbot if provided
        if chat_history and len(chat_history) > 0:
            # Convert frontend format to chatbot format
            formatted_history = []
            for msg in chat_history[-20:]:  # Limit to last 20 messages for context
                if isinstance(msg, dict) and 'role' in msg and 'content' in msg:
                    formatted_history.append({
                        'role': msg['role'],
                        'content': msg['content']
                    })
            chatbot.chat_history = formatted_history

        print(f"Processing message: {message[:50]}...")

        # Generate response
        start_time = time.time()
        response = chatbot.generate_response(message)
        processing_time = time.time() - start_time

        print(".2f")
        return response

    except Exception as e:
        print(f"Error generating response: {e}")
        return "I apologize, but I encountered an error while processing your request. Please try again."

@app.route('/api/chat', methods=['POST'])
def chat():
    """Handle chat requests"""
    global chatbot

    if not initialize_chatbot():
        return jsonify({
            'error': 'Chatbot initialization failed',
            'response': 'Sorry, I am unable to process your request at this time.'
        }), 500

    try:
        data = request.get_json()

        if not data or 'message' not in data:
            return jsonify({
                'error': 'Missing message parameter',
                'response': 'Please provide a message to chat with.'
            }), 400

        user_message = data['message'].strip()
        if not user_message:
            return jsonify({
                'error': 'Empty message',
                'response': 'Please enter a message.'
            }), 400

        # Get chat history if provided
        chat_history = data.get('chatHistory', [])

        # Add chat history to chatbot if provided
        if chat_history and len(chat_history) > 0:
            # Convert frontend format to chatbot format
            formatted_history = []
            for msg in chat_history[-20:]:  # Limit to last 20 messages for context
                if isinstance(msg, dict) and 'role' in msg and 'content' in msg:
                    formatted_history.append({
                        'role': msg['role'],
                        'content': msg['content']
                    })
            chatbot.chat_history = formatted_history

        print(f"Processing message: {user_message[:50]}...")

        # Generate response
        start_time = time.time()
        response = chatbot.generate_response(user_message)
        processing_time = time.time() - start_time

        print(".2f")

        return jsonify({
            'response': response,
            'timestamp': time.time(),
            'model': 'gemma-3-27b-it',
            'processing_time': processing_time
        })

    except Exception as e:
        print(f"Error processing chat request: {e}")
        return jsonify({
            'error': 'Processing failed',
            'response': 'I apologize, but I encountered an error while processing your request.'
        }), 500

@app.route('/api/stats', methods=['GET'])
def stats():
    """Get chatbot statistics"""
    global chatbot

    if chatbot is None:
        return jsonify({
            'error': 'Chatbot not initialized'
        }), 500

    return jsonify(chatbot.get_stats())

@app.route('/api/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': time.time(),
        'chatbot_initialized': chatbot is not None
    })

@app.route('/api/clear', methods=['POST'])
def clear_history():
    """Clear chat history"""
    global chatbot

    if chatbot:
        chatbot.clear_history()
        return jsonify({'message': 'Chat history cleared'})
    else:
        return jsonify({'error': 'Chatbot not initialized'}), 500

if __name__ == '__main__':
    print("🤖 Gemma Chat API Server")
    print("=" * 50)
    print("Starting server on http://localhost:8001")
    print("Frontend should be running on http://localhost:3000")
    print()

    # Initialize chatbot on startup
    initialize_chatbot()

    # Start server
    app.run(
        host='0.0.0.0',
        port=8001,
        debug=False,  # Disable debug mode for production
        threaded=False  # Disable threading to avoid issues with llama-cpp-python
    )
