import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'

interface ChatResult {
  response: string
  processing_time: number
  model?: string
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { message, chatHistory = [], use_notebooklm = false, notebook_id = null } = body

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }

    let result;
    if (use_notebooklm) {
      // Try to use NotebookLM MCP server with specific notebook
      try {
        result = await callNotebookLM(message.trim(), notebook_id)
        result.model = 'notebooklm-gemini-2.5'
      } catch (error) {
        console.log('NotebookLM failed, falling back to Gemma:', error)
        try {
          result = await callGemmaChatbot(message.trim(), chatHistory)
          result.model = 'gemma-3-27b-it'
        } catch (gemmaError) {
          console.log('Gemma chatbot also failed, using fallback:', gemmaError)
          result = { response: generateContextualResponse(message.trim(), chatHistory), processing_time: 0.1, model: 'fallback' }
        }
      }
    } else {
      // Try to use the Python Gemma chatbot, fallback to contextual responses if it fails
      try {
        result = await callGemmaChatbot(message.trim(), chatHistory)
        result.model = 'gemma-3-27b-it'
      } catch (error) {
        console.log('Python chatbot failed, using fallback responses:', error)
        result = { response: generateContextualResponse(message.trim(), chatHistory), processing_time: 0.1, model: 'fallback' }
      }
    }

    return NextResponse.json({
      response: result.response,
      timestamp: new Date().toISOString(),
      model: result.model,
      processing_time: result.processing_time
    })

  } catch (error) {
    console.error('Chat API error:', error)

    return NextResponse.json({
      response: "I apologize, but I encountered an error while processing your request. Please make sure the Gemma model and Python environment are properly set up.",
      timestamp: new Date().toISOString(),
      model: 'gemma-3-27b-it',
      error: 'Backend error'
    }, { status: 500 })
  }
}

function generateContextualResponse(message: string, chatHistory: any[] = []): string {
  // Convert to lowercase for easier matching
  const msg = message.toLowerCase()

  // Greeting responses
  if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey') || msg === 'hi') {
    return "Hello! I'm Gemma, an AI assistant created by Google. I'm here to help you with questions, provide information, and assist with various tasks. What would you like to know or discuss today?"
  }

  // How are you responses
  if ((msg.includes('how are you') || msg.includes('how do you do')) && !msg.includes('how do you')) {
    return "I'm doing well, thank you for asking! As an AI, I'm always ready to help and learn. How are you doing today?"
  }

  // Self-introduction and capability questions
  if (msg.includes('who are you') || msg.includes('what are you') || msg.includes('tell me about yourself')) {
    return "I'm Gemma, an advanced AI language model developed by Google. I can help you with a wide range of tasks including answering questions, providing explanations, assisting with coding, writing, research, and having thoughtful conversations about various topics. I'm designed to be helpful, truthful, and maximally informative."
  }

  // Coding/programming questions
  if (msg.includes('code') || msg.includes('programming') || msg.includes('python') || msg.includes('javascript') || msg.includes('react') || msg.includes('next.js')) {
    if (msg.includes('python')) {
      return "Python is a versatile programming language known for its simplicity and readability. It's great for beginners and widely used in data science, web development, automation, and AI. I can help you with Python syntax, libraries, best practices, or specific coding problems. What would you like to know about Python?"
    }
    if (msg.includes('javascript') || msg.includes('js')) {
      return "JavaScript is a powerful programming language primarily used for web development. It runs in browsers and can also be used server-side with Node.js. I can help you with JavaScript concepts, frameworks like React, debugging, or building web applications. What specific aspect of JavaScript interests you?"
    }
    if (msg.includes('react') || msg.includes('next.js')) {
      return "React is a popular JavaScript library for building user interfaces, and Next.js is a React framework that provides server-side rendering and other advanced features. They work great together for building modern web applications. I can help you with component design, state management, routing, or any other React/Next.js questions."
    }
    return "I'd be happy to help with coding! I can assist with various programming languages including Python, JavaScript, TypeScript, and web development frameworks. Whether you need help with syntax, algorithms, debugging, or best practices, I'm here to help. What specific coding challenge are you working on?"
  }

  // AI/ML questions
  if (msg.includes('ai') || msg.includes('artificial intelligence') || msg.includes('machine learning') || msg.includes('gemma') || msg.includes('google')) {
    if (msg.includes('gemma') || msg.includes('google')) {
      return "Gemma is a family of lightweight, open-source large language models developed by Google. I'm built to be helpful and truthful, with capabilities for understanding and generating human-like text. I can assist with coding, writing, research, analysis, and many other tasks. What would you like to explore with AI?"
    }
    return "Artificial Intelligence is a fascinating field! I'm an AI language model trained by Google, capable of understanding context, providing information, and assisting with various tasks. I can help explain AI concepts, discuss machine learning, or assist with AI-related projects. What aspect of AI interests you most?"
  }

  // Math questions
  if (msg.includes('math') || msg.includes('calculate') || msg.includes('equation') || /\d+\s*[+\-*/]\s*\d+/.test(msg)) {
    return "I can help with mathematical concepts, explanations, and problem-solving. While I can't perform real-time calculations in the same way as a calculator, I can guide you through mathematical reasoning, explain formulas, and help you understand mathematical concepts. What mathematical topic or problem would you like to explore?"
  }

  // Time/date questions
  if (msg.includes('time') || msg.includes('date') || msg.includes('today') || msg.includes('current')) {
    const now = new Date()
    return `Based on my last update, today is ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} and the current time is approximately ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}. Please note that as an AI, I don't have real-time access to current time, so this is based on when my training data was last updated.`
  }

  // Questions about capabilities
  if (msg.includes('can you') || msg.includes('do you') || msg.includes('are you able')) {
    return "I'm capable of helping with a wide range of tasks! I can answer questions, provide explanations, assist with coding, help with writing, offer research insights, and engage in thoughtful conversations. I can also help with problem-solving, creative tasks, and learning new concepts. What would you like help with?"
  }

  // Goodbye/farewell
  if (msg.includes('bye') || msg.includes('goodbye') || msg.includes('see you') || msg.includes('farewell')) {
    return "Goodbye! It was great chatting with you. Feel free to come back anytime if you have more questions or need assistance. Take care!"
  }

  // Thank you responses
  if (msg.includes('thank') || msg.includes('thanks')) {
    return "You're very welcome! I'm glad I could help. If you have any other questions or need assistance with anything else, don't hesitate to ask. I'm here to help!"
  }

  // Weather questions (can't actually check weather)
  if (msg.includes('weather') || msg.includes('temperature') || msg.includes('rain') || msg.includes('sunny')) {
    return "I don't have real-time access to current weather data, but I can give you general information about weather patterns, climate, and meteorology. I can also help you find weather-related information or explain weather phenomena. What specifically would you like to know about weather?"
  }

  // Food/cooking questions
  if (msg.includes('recipe') || msg.includes('cook') || msg.includes('food') || msg.includes('eat')) {
    return "I'd love to help with cooking and food-related questions! I can provide recipe ideas, cooking tips, ingredient substitutions, nutritional information, and guidance for various cuisines. Whether you're looking for healthy meals, desserts, or dietary advice, I can offer suggestions and explanations. What kind of dish or food topic interests you?"
  }

  // Sports questions
  if (msg.includes('sport') || msg.includes('game') || msg.includes('football') || msg.includes('basketball') || msg.includes('soccer')) {
    return "Sports are exciting! I can discuss various sports, rules, strategies, famous players, historical moments, and general sports knowledge. While I don't have real-time scores or live updates, I can provide analysis, explanations, and interesting facts about different sports. Which sport or aspect of sports interests you most?"
  }

  // Default contextual responses based on message characteristics
  if (msg.length < 10) {
    return "That's quite brief! I'd be happy to help, but could you provide a bit more detail about what you're asking? I'm here to assist with questions, explanations, coding help, writing assistance, and many other topics."
  }

  if (msg.includes('?')) {
    // It's a question
    if (msg.includes('why')) {
      return "That's a great question about causality! When asking 'why' questions, it's often helpful to consider multiple factors. I can help you explore the reasoning behind various topics, decisions, or phenomena. What specific 'why' question would you like to dive deeper into?"
    }
    if (msg.includes('how')) {
      return "Excellent question! 'How' questions are often about processes, methods, or mechanisms. I can explain how things work, provide step-by-step guidance, or help you understand complex procedures. What specific process or method would you like to learn about?"
    }
    if (msg.includes('what')) {
      return "Good question! I can help explain concepts, define terms, and provide information about a wide range of topics. Whether you're curious about science, technology, history, culture, or anything else, I'm here to help clarify and inform. What would you like to know more about?"
    }
    return "That's a thoughtful question! I can provide detailed answers, explanations, and insights on many topics. Based on what I know, I can help you understand complex subjects, provide guidance, and offer perspectives. What specific aspect would you like me to elaborate on?"
  }

  // Default response for statements or other inputs
  const thoughtfulResponses = [
    "That's an interesting point! I can help you explore that topic further or provide more information if you'd like. What specific aspect interests you most?",
    "I appreciate you sharing that. As an AI assistant, I can offer insights, explanations, or help you think through various topics. Is there a particular angle you'd like to discuss or question you'd like answered?",
    "Thanks for sharing that with me! I can provide information, analysis, or help you explore related concepts. What would you like to know or discuss next?",
    "That's a fascinating topic! I can offer explanations, historical context, current perspectives, or help you understand different viewpoints. What specific aspect would you like to focus on?",
    "I understand what you're getting at. As Gemma, I can help clarify concepts, provide examples, or offer detailed explanations. Would you like me to elaborate on any particular point?"
  ]

  return thoughtfulResponses[Math.floor(Math.random() * thoughtfulResponses.length)]
}

// Call NotebookLM via HTTP API (avoids subprocess issues)
async function callNotebookLM(message: string, notebookId: string | null = null): Promise<ChatResult> {
  try {
    const requestBody: any = {
      question: message
    }

    // Add notebook_id if provided
    if (notebookId) {
      requestBody.notebook_id = notebookId
    }

    const response = await fetch('http://localhost:3001/ask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    if (data.success && data.response) {
      return {
        response: data.response,
        processing_time: 2.0 // Estimated time
      };
    } else {
      throw new Error(data.error || 'NotebookLM returned an error');
    }
  } catch (error) {
    console.error('NotebookLM HTTP error:', error);
    throw error;
  }
}

// Call the actual Gemma chatbot via subprocess
async function callGemmaChatbot(message: string, chatHistory: any[] = []): Promise<ChatResult> {
  return new Promise((resolve, reject) => {
    const startTime = Date.now()

    // Create a temporary Python script that will handle the chat
    const tempScript = `
import os
import sys
import json
import time
from typing import List, Dict

# Add the python directory to path so we can import the modules
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "python"))

# Add virtual environment to path
venv_path = os.path.join(os.path.dirname(__file__), "gemma_chat_env")
if os.path.exists(venv_path):
    sys.path.insert(0, os.path.join(venv_path, "lib", "python3.13", "site-packages"))

try:
    from simple_bot_chat import SimpleBotChat

    # Initialize chatbot with explicit model path
    model_path = os.path.join(os.path.dirname(__file__), "gemma-3-27b-it-abliterated.q4_k_m.gguf")
    chatbot = SimpleBotChat(model_path)

    # Get the message and chat history from command line args
    import sys
    message = sys.argv[1] if len(sys.argv) > 1 else ""
    chat_history_json = sys.argv[2] if len(sys.argv) > 2 else "[]"

    # Parse chat history
    try:
        chat_history = json.loads(chat_history_json)
        if chat_history:
            # Convert to format expected by chatbot
            formatted_history = []
            for msg in chat_history[-20:]:  # Limit to last 20 messages
                if isinstance(msg, dict) and 'role' in msg and 'content' in msg:
                    formatted_history.append({
                        'role': msg['role'],
                        'content': msg['content']
                    })
            chatbot.chat_history = formatted_history
    except:
        pass  # Ignore chat history parsing errors

    # Generate response
    response = chatbot.generate_response(message)

    # Output result as JSON
    result = {
        "response": response,
        "processing_time": time.time() - time.time()  # Will be calculated by Node.js
    }
    print(json.dumps(result))

except Exception as e:
    error_result = {
        "error": str(e),
        "response": "I apologize, but I encountered an error while processing your request."
    }
    print(json.dumps(error_result))
    sys.exit(1)
`

    // Write temp script to file
    const tempScriptPath = path.join(process.cwd(), 'temp_gemma_script.py')
    fs.writeFileSync(tempScriptPath, tempScript)

    // Get the project root directory (parent of the Next.js app)
    const projectRoot = path.resolve(process.cwd(), '..')

    // Build environment variables dynamically to avoid bundling issues
    const envVars = { ...process.env }

    // Runtime path resolution - only set these if paths exist
    const venvPath = path.join(projectRoot, 'gemma_chat_env')
    const sitePackagesPath = path.join(venvPath, 'lib', 'python3.13', 'site-packages')

    try {
      if (fs.existsSync(sitePackagesPath)) {
        envVars.PYTHONPATH = sitePackagesPath
      }
      if (fs.existsSync(venvPath)) {
        envVars.VIRTUAL_ENV = venvPath
        envVars.PATH = `${path.join(venvPath, 'bin')}:${process.env.PATH}`
      }
    } catch (e) {
      // Ignore path resolution errors during runtime
    }

    // Spawn Python process
    const pythonProcess = spawn('python3', [tempScriptPath, message, JSON.stringify(chatHistory)], {
      cwd: projectRoot,
      env: envVars
    })

    let stdout = ''
    let stderr = ''

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString()
    })

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString()
    })

    pythonProcess.on('close', (code) => {
      // Clean up temp file
      try {
        fs.unlinkSync(tempScriptPath)
      } catch (e) {
        // Ignore cleanup errors
      }

      const processingTime = (Date.now() - startTime) / 1000

      console.log('Python process exited with code:', code)
      console.log('Python stdout:', stdout)
      console.log('Python stderr:', stderr)

      if (code === 0) {
        try {
          // Extract JSON from stdout (ignore debug output before JSON)
          const jsonMatch = stdout.trim().match(/\{[\s\S]*\}/)
          if (jsonMatch) {
            const result = JSON.parse(jsonMatch[0])
            resolve({
              response: result.response || "I apologize, but I couldn't generate a response.",
              processing_time: processingTime
            })
          } else {
            console.error('No JSON found in Python output:', stdout)
            reject(new Error('No JSON response from Python script'))
          }
        } catch (error) {
          console.error('Failed to parse Python output:', stdout)
          reject(error)
        }
      } else {
        console.error('Python process error:', stderr)
        reject(new Error(`Python process failed: ${stderr}`))
      }
    })

    pythonProcess.on('error', (error) => {
      // Clean up temp file
      try {
        fs.unlinkSync(tempScriptPath)
      } catch (e) {
        // Ignore cleanup errors
      }

      console.error('Failed to start Python process:', error)
      reject(error)
    })
  })
}
