'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Send, Bot, User, Copy, Download, Upload, Trash2, Settings, Moon, Sun, Sparkles, Volume2, VolumeX, Edit3, Check, X, Menu, BookOpen } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import PromptManager from './PromptManager'
import NotebookManager from './NotebookManager'
import ConversationSidebar from './ConversationSidebar'
import {
  Message,
  Conversation,
  loadConversations,
  saveConversations,
  createNewConversation,
  addMessageToConversation,
  editMessageInConversation,
  deleteMessageFromConversation,
  getActiveConversationId,
  setActiveConversationId
} from '@/lib/conversations'

export default function BotChat() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isDark, setIsDark] = useState(false)
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null)
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null)
  const [autoPlayTTS, setAutoPlayTTS] = useState(true)
  const [showPromptManager, setShowPromptManager] = useState(false)
  const [showNotebookManager, setShowNotebookManager] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState('')
  const [useNotebookLM, setUseNotebookLM] = useState(false)
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Get messages from current conversation
  const messages = currentConversation?.messages || []

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    // Load conversations and set up initial state
    const loadedConversations = loadConversations()
    setConversations(loadedConversations)

    // Get active conversation or create new one
    const activeId = getActiveConversationId()
    let activeConversation = loadedConversations.find(conv => conv.id === activeId)

    if (!activeConversation) {
      // Create new conversation if none exists or active one not found
      activeConversation = createNewConversation()
      const updatedConversations = [activeConversation, ...loadedConversations]
      setConversations(updatedConversations)
      saveConversations(updatedConversations)
      setActiveConversationId(activeConversation.id)
    }

    setCurrentConversation(activeConversation)

    // Load theme preference
    const savedTheme = localStorage.getItem('theme')
    if (savedTheme === 'dark') {
      setIsDark(true)
      document.documentElement.classList.add('dark')
    }

    // Load auto-play TTS preference
    const savedAutoPlay = localStorage.getItem('autoPlayTTS')
    if (savedAutoPlay !== null) {
      setAutoPlayTTS(savedAutoPlay === 'true')
    }
  }, [])

  // Auto-play TTS for new assistant messages
  useEffect(() => {
    const lastMessage = messages[messages.length - 1]
    if (lastMessage && lastMessage.role === 'assistant' && autoPlayTTS && !isLoading) {
      // Small delay to ensure the message is fully rendered
      const timer = setTimeout(() => {
        speakMessage(lastMessage.id, lastMessage.content)
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [messages, autoPlayTTS, isLoading])

  const toggleTheme = () => {
    const newTheme = !isDark
    setIsDark(newTheme)
    if (newTheme) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('theme', 'light')
    }
  }

  const toggleAutoPlayTTS = () => {
    const newAutoPlay = !autoPlayTTS
    setAutoPlayTTS(newAutoPlay)
    localStorage.setItem('autoPlayTTS', newAutoPlay.toString())
  }

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!input.trim() || isLoading || !currentConversation) return

    const userMessage: Omit<Message, 'id' | 'timestamp'> = {
      role: 'user',
      content: input.trim()
    }

    // Add user message to conversation
    const conversationWithUserMessage = addMessageToConversation(currentConversation, userMessage)
    setCurrentConversation(conversationWithUserMessage)

    // Update conversations list
    const updatedConversations = conversations.map(conv =>
      conv.id === currentConversation.id ? conversationWithUserMessage : conv
    )
    setConversations(updatedConversations)
    saveConversations(updatedConversations)

    setInput('')
    setIsLoading(true)

    try {
      // For now, we'll simulate a response since we need to set up the backend API
      // In production, this would call the actual Gemma backend
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage.content,
          chatHistory: conversationWithUserMessage.messages.slice(-10), // Send last 10 messages for context
          use_notebooklm: useNotebookLM,
          notebook_id: useNotebookLM ? selectedNotebookId : null
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to get response')
      }

      const data = await response.json()
      const assistantMessage: Omit<Message, 'id' | 'timestamp'> = {
        role: 'assistant',
        content: data.response || 'I apologize, but I encountered an error processing your request.'
      }

      // Add assistant message to conversation
      const conversationWithAssistantMessage = addMessageToConversation(conversationWithUserMessage, assistantMessage)
      setCurrentConversation(conversationWithAssistantMessage)

      // Update conversations list again
      const finalConversations = conversations.map(conv =>
        conv.id === currentConversation.id ? conversationWithAssistantMessage : conv
      )
      setConversations(finalConversations)
      saveConversations(finalConversations)
    } catch (error) {
      console.error('Error:', error)
      const errorMessage: Omit<Message, 'id' | 'timestamp'> = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please make sure the Gemma backend is running.'
      }

      // Add error message to conversation
      const conversationWithErrorMessage = addMessageToConversation(currentConversation, errorMessage)
      setCurrentConversation(conversationWithErrorMessage)

      // Update conversations list
      const errorConversations = conversations.map(conv =>
        conv.id === currentConversation.id ? conversationWithErrorMessage : conv
      )
      setConversations(errorConversations)
      saveConversations(errorConversations)
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }

  const copyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  const clearChat = () => {
    if (!currentConversation) return

    const clearedConversation = {
      ...currentConversation,
      messages: [],
      updatedAt: new Date()
    }
    setCurrentConversation(clearedConversation)

    // Update conversations list
    const updatedConversations = conversations.map(conv =>
      conv.id === currentConversation.id ? clearedConversation : conv
    )
    setConversations(updatedConversations)
    saveConversations(updatedConversations)
  }

  const exportChat = () => {
    const chatData = {
      messages,
      exportedAt: new Date().toISOString(),
      version: '1.0'
    }
    const blob = new Blob([JSON.stringify(chatData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bot-chat-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const speakMessage = async (messageId: string, text: string) => {
    // Stop current audio if playing
    if (currentAudio) {
      currentAudio.pause()
      currentAudio.currentTime = 0
      setCurrentAudio(null)
    }

    // If clicking the same message that's currently speaking, just stop
    if (speakingMessageId === messageId) {
      setSpeakingMessageId(null)
      return
    }

    setSpeakingMessageId(messageId)

    try {
      // First try the SpeechT5 server
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
      })

      if (response.ok) {
        const audioBlob = await response.blob()
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)

        audio.onended = () => {
          setSpeakingMessageId(null)
          setCurrentAudio(null)
          URL.revokeObjectURL(audioUrl)
        }

        audio.onerror = () => {
          setSpeakingMessageId(null)
          setCurrentAudio(null)
          URL.revokeObjectURL(audioUrl)
          // Fallback to browser TTS
          fallbackToBrowserTTS(text)
        }

        setCurrentAudio(audio)
        audio.play().catch(() => {
          // If play fails, fallback to browser TTS
          setSpeakingMessageId(null)
          setCurrentAudio(null)
          URL.revokeObjectURL(audioUrl)
          fallbackToBrowserTTS(text)
        })
      } else {
        throw new Error('TTS server unavailable')
      }
    } catch (error) {
      console.log('SpeechT5 TTS failed, falling back to browser TTS')
      fallbackToBrowserTTS(text)
    }
  }

  const fallbackToBrowserTTS = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.onend = () => setSpeakingMessageId(null)
      utterance.onerror = () => setSpeakingMessageId(null)
      window.speechSynthesis.speak(utterance)
    } else {
      setSpeakingMessageId(null)
      console.error('Browser TTS not supported')
    }
  }

  const stopSpeaking = () => {
    if (currentAudio) {
      currentAudio.pause()
      currentAudio.currentTime = 0
      setCurrentAudio(null)
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeakingMessageId(null)
  }

  // Conversation management functions
  const handleConversationSelect = (conversation: Conversation) => {
    setCurrentConversation(conversation)
    setActiveConversationId(conversation.id)
  }

  const handleNewConversation = () => {
    const newConv = createNewConversation()
    setCurrentConversation(newConv)
    setConversations(prev => [newConv, ...prev])
    saveConversations([newConv, ...conversations])
    setActiveConversationId(newConv.id)
  }

  // Message editing functions
  const startEditingMessage = (messageId: string, content: string) => {
    setEditingMessageId(messageId)
    setEditingContent(content)
  }

  const saveEditedMessage = () => {
    if (!editingMessageId || !currentConversation) return

    const editedConversation = editMessageInConversation(currentConversation, editingMessageId, editingContent)
    setCurrentConversation(editedConversation)

    // Update conversations list
    const updatedConversations = conversations.map(conv =>
      conv.id === currentConversation.id ? editedConversation : conv
    )
    setConversations(updatedConversations)
    saveConversations(updatedConversations)

    setEditingMessageId(null)
    setEditingContent('')
  }

  const cancelEditingMessage = () => {
    setEditingMessageId(null)
    setEditingContent('')
  }

  // Message deletion function
  const deleteMessage = (messageId: string) => {
    if (!currentConversation) return

    const conversationWithoutMessage = deleteMessageFromConversation(currentConversation, messageId)
    setCurrentConversation(conversationWithoutMessage)

    // Update conversations list
    const updatedConversations = conversations.map(conv =>
      conv.id === currentConversation.id ? conversationWithoutMessage : conv
    )
    setConversations(updatedConversations)
    saveConversations(updatedConversations)
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Conversation Sidebar */}
      <ConversationSidebar
        conversations={conversations}
        onConversationSelect={handleConversationSelect}
        onNewConversation={handleNewConversation}
        currentConversationId={currentConversation?.id}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onConversationsUpdate={setConversations}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <motion.header
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm"
        >
          <div className="flex items-center space-x-2">
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
              {currentConversation?.title && currentConversation.title !== 'New Conversation' ? currentConversation.title : ''}
            </h1>
          </div>

          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setUseNotebookLM(!useNotebookLM)}
              className={`hover:bg-gray-100 dark:hover:bg-gray-800 ${useNotebookLM ? 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'text-gray-400'}`}
              title={useNotebookLM ? "NotebookLM enabled" : "NotebookLM disabled"}
            >
              <BookOpen className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowNotebookManager(true)}
              className="hover:bg-gray-100 dark:hover:bg-gray-800"
              title="Notebook Library"
            >
              <BookOpen className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowPromptManager(true)}
              className="hover:bg-gray-100 dark:hover:bg-gray-800"
              title="System Prompts"
            >
              <Settings className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleAutoPlayTTS}
              className={`hover:bg-gray-100 dark:hover:bg-gray-800 ${autoPlayTTS ? 'text-green-500' : 'text-gray-400'}`}
              title={autoPlayTTS ? "Auto-play TTS enabled" : "Auto-play TTS disabled"}
            >
              <Volume2 className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={exportChat}
              className="hover:bg-gray-100 dark:hover:bg-gray-800"
              title="Export Chat"
            >
              <Download className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={clearChat}
              className="hover:bg-gray-100 dark:hover:bg-gray-800 text-red-500 hover:text-red-600"
              title="Clear Chat"
            >
              <Trash2 className="w-5 h-5" />
            </Button>
          </div>
        </motion.header>

        {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && !isLoading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center h-full text-center"
          >
            <div className="relative">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-3xl flex items-center justify-center shadow-2xl animate-float">
                <Sparkles className="w-10 h-10 text-white" />
              </div>
              <div className="absolute inset-0 bg-gradient-to-br from-blue-400/30 to-purple-600/30 rounded-3xl blur-xl animate-pulse-glow"></div>
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {messages.map((message, index) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex space-x-3 max-w-[80%] ${message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                {/* Avatar */}
                <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                  message.role === 'user'
                    ? 'bg-gradient-to-br from-blue-500 to-blue-600'
                    : 'bg-gradient-to-br from-purple-500 to-pink-500'
                }`}>
                  {message.role === 'user' ? (
                    <User className="w-4 h-4 text-white" />
                  ) : (
                    <Bot className="w-4 h-4 text-white" />
                  )}
                </div>

                {/* Message Bubble */}
                <div className={`group relative px-4 py-3 rounded-2xl max-w-[80%] break-words ${
                  message.role === 'user'
                    ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg'
                    : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm'
                }`}>
                  {editingMessageId === message.id ? (
                    // Edit mode
                    <div className="space-y-2">
                      <textarea
                        value={editingContent}
                        onChange={(e) => setEditingContent(e.target.value)}
                        className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
                        rows={3}
                        autoFocus
                      />
                      <div className="flex space-x-2 justify-end">
                        <Button
                          size="sm"
                          onClick={saveEditedMessage}
                          className="bg-green-500 hover:bg-green-600 text-white"
                        >
                          <Check className="w-3 h-3 mr-1" />
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={cancelEditingMessage}
                          className="text-gray-600 dark:text-gray-400"
                        >
                          <X className="w-3 h-3 mr-1" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    // Normal display mode
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      {message.role === 'assistant' ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {message.content}
                        </ReactMarkdown>
                      ) : (
                        <p className="m-0">{message.content}</p>
                      )}
                      {message.edited && (
                        <span className="text-xs text-gray-400 dark:text-gray-500 ml-2 italic">
                          (edited)
                        </span>
                      )}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="absolute top-2 right-2 flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* Speak button for assistant messages */}
                    {message.role === 'assistant' && (
                      <button
                        onClick={() => speakingMessageId === message.id ? stopSpeaking() : speakMessage(message.id, message.content)}
                        className={`p-1 rounded transition-colors ${
                          speakingMessageId === message.id
                            ? 'bg-red-500/80 hover:bg-red-600/80'
                            : 'bg-black/20 hover:bg-black/40'
                        }`}
                        title={speakingMessageId === message.id ? "Stop speaking" : "Speak message"}
                      >
                        {speakingMessageId === message.id ? (
                          <VolumeX className="w-3 h-3 text-white" />
                        ) : (
                          <Volume2 className="w-3 h-3 text-white" />
                        )}
                      </button>
                    )}

                    {/* Edit button for user messages */}
                    {message.role === 'user' && (
                      <button
                        onClick={() => startEditingMessage(message.id, message.content)}
                        className="p-1 rounded bg-black/20 hover:bg-black/40"
                        title="Edit message"
                      >
                        <Edit3 className="w-3 h-3 text-white" />
                      </button>
                    )}

                    {/* Delete button */}
                    <button
                      onClick={() => deleteMessage(message.id)}
                      className="p-1 rounded bg-black/20 hover:bg-red-500/80"
                      title="Delete message"
                    >
                      <Trash2 className="w-3 h-3 text-white" />
                    </button>

                    {/* Copy button */}
                    <button
                      onClick={() => copyMessage(message.content)}
                      className="p-1 rounded bg-black/20 hover:bg-black/40"
                      title="Copy message"
                    >
                      <Copy className="w-3 h-3 text-white" />
                    </button>
                  </div>

                  {/* Timestamp */}
                  <div className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                    {message.timestamp.toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}

          {/* Typing Indicator */}
          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex justify-start"
            >
              <div className="flex space-x-3 max-w-[80%]">
                <div className="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="px-4 py-3 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm">
                  <div className="flex space-x-1 items-center">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                    <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">Bot is thinking...</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm"
      >
        <form onSubmit={sendMessage} className="flex space-x-3">
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message to Bot..."
              className="w-full px-4 py-3 pr-12 border border-gray-300 dark:border-gray-600 rounded-full bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              disabled={isLoading}
            />
          </div>
          <Button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-5 h-5" />
          </Button>
        </form>

        <div className="text-xs text-gray-500 dark:text-gray-400 text-center mt-2">
          Press Enter to send
        </div>
      </motion.div>
      </div>

      {/* Prompt Manager Modal */}
      <AnimatePresence>
        {showPromptManager && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowPromptManager(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-gray-900 rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">System Prompts</h2>
                <button
                  onClick={() => setShowPromptManager(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl leading-none"
                >
                  ×
                </button>
              </div>
              <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
                <PromptManager onPromptChange={() => {
                  // Optional: Add any refresh logic here if needed
                }} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notebook Manager Modal */}
      <AnimatePresence>
        {showNotebookManager && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowNotebookManager(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-gray-900 rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Notebook Library</h2>
                <button
                  onClick={() => setShowNotebookManager(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl leading-none"
                >
                  ×
                </button>
              </div>
              <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
                <NotebookManager />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
