#!/usr/bin/env node

/**
 * HTTP Server wrapper for NotebookLM MCP
 * Runs MCP server and exposes it via HTTP for Next.js integration
 */

import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json());

let mcpProcess = null;
let isAuthenticated = false;
let requestQueue = [];
let isProcessing = false;

// Start MCP server
function startMCPServer() {
  return new Promise((resolve, reject) => {
    console.log('Starting NotebookLM MCP server...');

    const mcpPath = path.join(__dirname, 'dist', 'index.js');
    mcpProcess = spawn(process.execPath, [mcpPath], {
      cwd: __dirname,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let initialized = false;

    // Handle MCP protocol
    const sendMessage = (message) => {
      const jsonMessage = JSON.stringify(message) + '\n';
      mcpProcess.stdin.write(jsonMessage);
    };

    // Initialize MCP
    sendMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        clientInfo: { name: 'notebooklm-http-server', version: '1.0.0' }
      }
    });

    mcpProcess.stdout.on('data', (data) => {
      const lines = data.toString().split('\n').filter(line => line.trim());
      for (const line of lines) {
        try {
          const response = JSON.parse(line);
          if (response.id === 1 && response.result) {
            initialized = true;
            console.log('MCP server initialized successfully');
            resolve();
          }
        } catch (error) {
          // Ignore non-JSON lines
        }
      }
    });

    mcpProcess.stderr.on('data', (data) => {
      console.error('MCP stderr:', data.toString());
    });

    mcpProcess.on('error', (error) => {
      console.error('MCP process error:', error);
      reject(error);
    });

    // Timeout
    setTimeout(() => {
      if (!initialized) {
        reject(new Error('MCP server initialization timeout'));
      }
    }, 10000);
  });
}

// Send MCP message and get response
function sendMCPMessage(message) {
  return new Promise((resolve, reject) => {
    let responseReceived = false;
    let messageId = Date.now(); // Simple ID

    const sendMessage = (msg) => {
      const jsonMessage = JSON.stringify(msg) + '\n';
      mcpProcess.stdin.write(jsonMessage);
    };

    // Set up response handler
    const responseHandler = (data) => {
      const output = data.toString();
      console.log('MCP Raw output:', output);

      const lines = output.split('\n').filter(line => line.trim());
      for (const line of lines) {
        try {
          const response = JSON.parse(line);
          console.log('Parsed MCP response:', response);

          // Check if this is a response to our message (by checking if it has result or error)
          if (response.result || response.error) {
            responseReceived = true;
            mcpProcess.stdout.removeListener('data', responseHandler);
            resolve(response);
            return;
          }
        } catch (error) {
          console.log('Failed to parse MCP line:', line, error);
          // Continue to next line
        }
      }
    };

    mcpProcess.stdout.on('data', responseHandler);

    // Send the message
    sendMessage({ ...message, id: messageId });
    console.log('Sent MCP message:', { ...message, id: messageId });

    // Timeout (increased for NotebookLM response time)
    setTimeout(() => {
      if (!responseReceived) {
        mcpProcess.stdout.removeListener('data', responseHandler);
        reject(new Error('MCP response timeout'));
      }
    }, 120000); // 2 minutes for NotebookLM
  });
}

// Process requests sequentially
async function processQueue() {
  if (isProcessing || requestQueue.length === 0) {
    return;
  }

  isProcessing = true;
  const { question, notebook_id, res } = requestQueue.shift();

  try {
    console.log('Processing question:', question, notebook_id ? `(notebook: ${notebook_id})` : '(using active notebook)');

    // Prepare args for ask_question
    const args = {
      question: question
    };

    // Add notebook_id if provided, otherwise MCP will use active notebook
    if (notebook_id) {
      args.notebook_id = notebook_id;
    }
    // If no notebook_id provided, MCP will automatically use the active notebook

    // Send ask_question to MCP
    const response = await sendMCPMessage({
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        name: 'ask_question',
        arguments: args
      }
    });

    console.log('MCP Response received:', JSON.stringify(response, null, 2));

    if (response.result) {
      const result = response.result.content?.[0]?.text;
      console.log('MCP Result text:', result);

      if (result) {
        try {
          const parsed = JSON.parse(result);
          console.log('Parsed MCP result:', parsed);

          if (parsed.success && (parsed.response || parsed.data?.answer)) {
            const answer = parsed.response || parsed.data.answer;
            res.json({
              success: true,
              response: answer,
              model: 'notebooklm-gemini-2.5'
            });
          } else if (parsed.error && (parsed.error.toLowerCase().includes('auth') || parsed.error.toLowerCase().includes('login'))) {
            // Try setup_auth
            console.log('Not authenticated, trying setup_auth...');
            try {
              await sendMCPMessage({
                jsonrpc: '2.0',
                method: 'tools/call',
                params: {
                  name: 'setup_auth',
                  arguments: { show_browser: true }
                }
              });

              // Wait a bit then retry question
              setTimeout(async () => {
                try {
                  const retryResponse = await sendMCPMessage({
                    jsonrpc: '2.0',
                    method: 'tools/call',
                    params: {
                      name: 'ask_question',
                      arguments: {
                        question: question,
                        notebook_url: 'https://notebooklm.google.com/notebook/3d8e9173-1fc8-4bbf-a900-b8d24323208b'
                      }
                    }
                  });

                  if (retryResponse.result) {
                    const retryResult = retryResponse.result.content?.[0]?.text;
                    const retryParsed = JSON.parse(retryResult);
                    res.json({
                      success: true,
                      response: retryParsed.response,
                      model: 'notebooklm-gemini-2.5'
                    });
                  }
                } catch (retryError) {
                  res.json({
                    success: false,
                    error: 'Authentication required. Please complete browser login.',
                    model: 'notebooklm-gemini-2.5'
                  });
                }
              }, 5000);

            } catch (authError) {
              res.json({
                success: false,
                error: 'Authentication setup failed',
                model: 'notebooklm-gemini-2.5'
              });
            }
          } else {
            res.json({
              success: false,
              error: parsed.error || 'NotebookLM error',
              model: 'notebooklm-gemini-2.5'
            });
          }
        } catch (parseError) {
          res.json({
            success: false,
            error: 'Failed to parse response',
            model: 'notebooklm-gemini-2.5'
          });
        }
      }
    } else {
      res.json({
        success: false,
        error: 'No response from MCP',
        model: 'notebooklm-gemini-2.5'
      });
    }

  } catch (error) {
    console.error('HTTP server error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      model: 'notebooklm-gemini-2.5'
    });
  } finally {
    isProcessing = false;
    // Process next request in queue
    processQueue();
  }
}

// HTTP endpoints
app.post('/ask', (req, res) => {
  const { question, notebook_id } = req.body;

  if (!question) {
    return res.status(400).json({ error: 'Question required' });
  }

  console.log('Queueing question:', question, notebook_id ? `(notebook: ${notebook_id})` : '');

  // Add to queue with notebook_id
  requestQueue.push({ question, notebook_id, res });

  // Start processing if not already
  processQueue();
});

// MCP endpoint for direct tool calls
app.post('/mcp', (req, res) => {
  const mcpMessage = req.body;

  if (!mcpMessage || !mcpMessage.method || !mcpMessage.params) {
    return res.status(400).json({ error: 'Invalid MCP message' });
  }

  console.log('Processing MCP message:', mcpMessage.method);

  // Send MCP message directly
  sendMCPMessage(mcpMessage).then(response => {
    console.log('MCP Response:', JSON.stringify(response, null, 2));
    res.json(response);
  }).catch(error => {
    console.error('MCP Error:', error);
    res.status(500).json({
      jsonrpc: '2.0',
      id: mcpMessage.id,
      error: {
        code: -32000,
        message: error.message
      }
    });
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'running',
    authenticated: isAuthenticated,
    mcp_process: mcpProcess ? 'active' : 'inactive'
  });
});

// Start server
async function startServer() {
  try {
    await startMCPServer();
    console.log('NotebookLM MCP HTTP server starting on port 3001...');
    app.listen(3001, () => {
      console.log('HTTP server ready at http://localhost:3001');
      console.log('Endpoints:');
      console.log('  POST /ask - Ask questions');
      console.log('  GET /health - Health check');
    });
  } catch (error) {
    console.error('Failed to start MCP server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down...');
  if (mcpProcess) {
    mcpProcess.kill();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down...');
  if (mcpProcess) {
    mcpProcess.kill();
  }
  process.exit(0);
});

startServer();
