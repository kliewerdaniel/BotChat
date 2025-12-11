'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Plus, MessageSquare, Trash2, Edit3, MoreVertical, Search } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Conversation,
  loadConversations,
  saveConversations,
  createNewConversation,
  deleteConversation,
  setActiveConversationId,
  getActiveConversationId
} from '@/lib/conversations'

interface ConversationSidebarProps {
  conversations: Conversation[]
  onConversationSelect: (conversation: Conversation) => void
  onNewConversation: () => void
  currentConversationId?: string
  isOpen: boolean
  onToggle: () => void
  onConversationsUpdate: (conversations: Conversation[]) => void
}

export default function ConversationSidebar({
  conversations,
  onConversationSelect,
  onNewConversation,
  currentConversationId,
  isOpen,
  onToggle,
  onConversationsUpdate
}: ConversationSidebarProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')

  const handleNewConversation = () => {
    const newConv = createNewConversation()
    const updatedConversations = [newConv, ...conversations]
    onConversationsUpdate(updatedConversations)
    saveConversations(updatedConversations)
    setActiveConversationId(newConv.id)
    onNewConversation()
    onToggle() // Close sidebar on mobile after creating
  }

  const handleSelectConversation = (conversation: Conversation) => {
    setActiveConversationId(conversation.id)
    onConversationSelect(conversation)
    onToggle() // Close sidebar on mobile after selecting
  }

  const handleDeleteConversation = (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const updatedConversations = deleteConversation(conversations, conversationId)
    onConversationsUpdate(updatedConversations)
    saveConversations(updatedConversations)

    // If we deleted the current conversation, create a new one
    if (conversationId === currentConversationId) {
      handleNewConversation()
    }
  }

  const handleStartEdit = (conversation: Conversation, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingId(conversation.id)
    setEditingTitle(conversation.title)
  }

  const handleSaveEdit = (conversationId: string) => {
    const updatedConversations = conversations.map(conv =>
      conv.id === conversationId
        ? { ...conv, title: editingTitle, updatedAt: new Date() }
        : conv
    )
    onConversationsUpdate(updatedConversations)
    saveConversations(updatedConversations)
    setEditingId(null)
    setEditingTitle('')
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditingTitle('')
  }

  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const formatDate = (date: Date) => {
    const now = new Date()
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60)

    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      })
    } else if (diffInHours < 168) { // 7 days
      return date.toLocaleDateString('en-US', {
        weekday: 'short'
      })
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      })
    }
  }

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={onToggle}
        />
      )}

      {/* Sidebar */}
      <motion.div
        initial={{ x: -320 }}
        animate={{
          x: isOpen ? 0 : -280, // Show 40px peek when closed
        }}
        transition={{ type: 'tween', duration: 0.3 }}
        className={`fixed left-0 top-0 h-full w-80 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 z-40 shadow-xl md:shadow-none md:border-r-0 md:border-gray-200 md:dark:border-gray-700 cursor-pointer transition-colors ${
          isOpen ? '' : 'md:bg-white/20 md:dark:bg-gray-800/20 hover:bg-gray-50 dark:hover:bg-gray-800'
        }`}
        onClick={() => !isOpen && onToggle()}
      >
        {/* Collapsed state - just show icon */}
        {!isOpen && (
          <div className="flex flex-col items-center justify-center h-full py-4">
            <MessageSquare className="w-6 h-6 text-gray-500 dark:text-gray-400 mb-2" />
            <div className="w-1 h-8 bg-gradient-to-b from-blue-500 to-purple-600 rounded-full"></div>
          </div>
        )}

        {/* Expanded state - show full content */}
        {isOpen && (
          <div className="flex flex-col h-full relative">
            {/* Close button - semi-transparent in top right */}
            <button
              onClick={onToggle}
              className="absolute top-4 right-4 z-50 p-2 bg-black/10 dark:bg-white/10 backdrop-blur-sm rounded-lg border border-black/20 dark:border-white/20 hover:bg-black/20 dark:hover:bg-white/20 transition-all duration-200"
              title="Close sidebar"
            >
              <svg
                className="w-5 h-5 text-gray-700 dark:text-gray-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>

            {/* Header */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Conversations
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onToggle}
                  className="lg:hidden"
                >
                  <MoreVertical className="w-5 h-5" />
                </Button>
              </div>

              <Button
                onClick={handleNewConversation}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white mb-3"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Conversation
              </Button>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search conversations..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto">
              <AnimatePresence>
                {filteredConversations.length === 0 ? (
                  <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                    {searchTerm ? 'No conversations found' : 'No conversations yet'}
                  </div>
                ) : (
                  filteredConversations.map((conversation) => (
                    <motion.div
                      key={conversation.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`p-3 border-b border-gray-100 dark:border-gray-800 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                        conversation.id === currentConversationId ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-500' : ''
                      }`}
                      onClick={() => handleSelectConversation(conversation)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          {editingId === conversation.id ? (
                            <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="text"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleSaveEdit(conversation.id)
                                  } else if (e.key === 'Escape') {
                                    handleCancelEdit()
                                  }
                                }}
                                className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                autoFocus
                              />
                              <Button
                                size="sm"
                                onClick={() => handleSaveEdit(conversation.id)}
                                className="px-2 py-1 text-xs"
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={handleCancelEdit}
                                className="px-2 py-1 text-xs"
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center space-x-2">
                                <MessageSquare className="w-4 h-4 text-gray-400 flex-shrink-0" />
                                <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                  {conversation.title}
                                </h3>
                              </div>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  {conversation.messages.length} messages
                                </span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  {formatDate(conversation.updatedAt)}
                                </span>
                              </div>
                            </>
                          )}
                        </div>

                        {editingId !== conversation.id && (
                          <div className="flex items-center space-x-1 ml-2">
                            <button
                              onClick={(e) => handleStartEdit(conversation, e)}
                              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded"
                              title="Edit title"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => handleDeleteConversation(conversation.id, e)}
                              className="p-1 text-gray-400 hover:text-red-500 rounded"
                              title="Delete conversation"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </motion.div>
    </>
  )
}
