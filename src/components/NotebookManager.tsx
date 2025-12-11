'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Plus, BookOpen, Trash2, CheckCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface Notebook {
  id: string
  url: string
  name: string
  description: string
  topics: string[]
  content_types: string[]
  use_cases: string[]
  added_at: string
  last_used: string
  use_count: number
  tags: string[]
}

export default function NotebookManager() {
  const [notebooks, setNotebooks] = useState<Notebook[]>([])
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)

  // Form state for adding notebooks
  const [newNotebook, setNewNotebook] = useState({
    url: '',
    name: '',
    description: '',
    topics: '',
    content_types: 'documentation,examples',
    use_cases: '',
    tags: ''
  })

  // Load notebooks on mount
  useEffect(() => {
    loadNotebooks()
  }, [])

  const loadNotebooks = async () => {
    try {
      const response = await fetch('/api/notebooks')
      if (response.ok) {
        const data = await response.json()
        setNotebooks(data.notebooks || [])
        setActiveNotebookId(data.active_notebook_id)
      }
    } catch (error) {
      console.error('Failed to load notebooks:', error)
    }
  }

  const addNotebook = async () => {
    if (!newNotebook.url || !newNotebook.name || !newNotebook.description) {
      alert('Please fill in URL, name, and description')
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch('/api/notebooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: newNotebook.url,
          name: newNotebook.name,
          description: newNotebook.description,
          topics: newNotebook.topics.split(',').map(t => t.trim()).filter(t => t),
          content_types: newNotebook.content_types.split(',').map(t => t.trim()).filter(t => t),
          use_cases: newNotebook.use_cases.split(',').map(t => t.trim()).filter(t => t),
          tags: newNotebook.tags.split(',').map(t => t.trim()).filter(t => t)
        })
      })

      if (response.ok) {
        await loadNotebooks()
        setShowAddDialog(false)
        setNewNotebook({
          url: '',
          name: '',
          description: '',
          topics: '',
          content_types: 'documentation,examples',
          use_cases: '',
          tags: ''
        })
      } else {
        alert('Failed to add notebook')
      }
    } catch (error) {
      console.error('Error adding notebook:', error)
      alert('Error adding notebook')
    } finally {
      setIsLoading(false)
    }
  }

  const selectNotebook = async (notebookId: string) => {
    try {
      const response = await fetch('/api/notebooks/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notebookId })
      })

      if (response.ok) {
        setActiveNotebookId(notebookId)
      } else {
        alert('Failed to select notebook')
      }
    } catch (error) {
      console.error('Error selecting notebook:', error)
      alert('Error selecting notebook')
    }
  }

  const removeNotebook = async (notebookId: string) => {
    if (!confirm('Are you sure you want to remove this notebook?')) return

    try {
      const response = await fetch(`/api/notebooks/${notebookId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        await loadNotebooks()
      } else {
        alert('Failed to remove notebook')
      }
    } catch (error) {
      console.error('Error removing notebook:', error)
      alert('Error removing notebook')
    }
  }

  const activeNotebook = notebooks.find(n => n.id === activeNotebookId)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Notebook Library</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage your NotebookLM notebooks for enhanced conversations
          </p>
        </div>

        <button
          onClick={() => setShowAddDialog(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Notebook</span>
        </button>
      </div>

      {/* Add Notebook Form */}
      {showAddDialog && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="mb-6 p-4 border rounded-lg bg-gray-50 dark:bg-gray-800"
        >
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Add New Notebook</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                NotebookLM URL *
              </label>
              <input
                type="text"
                value={newNotebook.url}
                onChange={(e) => setNewNotebook(prev => ({ ...prev, url: e.target.value }))}
                placeholder="https://notebooklm.google.com/notebook/..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Name *
              </label>
              <input
                type="text"
                value={newNotebook.name}
                onChange={(e) => setNewNotebook(prev => ({ ...prev, name: e.target.value }))}
                placeholder="My Awesome Notebook"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description *
              </label>
              <textarea
                value={newNotebook.description}
                onChange={(e) => setNewNotebook(prev => ({ ...prev, description: e.target.value }))}
                placeholder="What knowledge is in this notebook?"
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700 resize-vertical"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Topics (comma-separated)
              </label>
              <input
                type="text"
                value={newNotebook.topics}
                onChange={(e) => setNewNotebook(prev => ({ ...prev, topics: e.target.value }))}
                placeholder="React, JavaScript, Web Development"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Use Cases (comma-separated)
              </label>
              <textarea
                value={newNotebook.use_cases}
                onChange={(e) => setNewNotebook(prev => ({ ...prev, use_cases: e.target.value }))}
                placeholder="Building React components, Debugging JavaScript, Learning web development"
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700 resize-vertical"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={newNotebook.tags}
                onChange={(e) => setNewNotebook(prev => ({ ...prev, tags: e.target.value }))}
                placeholder="tutorial, reference, personal"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-4">
              <button
                onClick={() => setShowAddDialog(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={addNotebook}
                disabled={isLoading}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Adding...' : 'Add Notebook'}
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Active Notebook Status */}
      {activeNotebook && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4"
        >
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-5 h-5 text-blue-500" />
            <div>
              <h3 className="font-semibold text-blue-900 dark:text-blue-100">
                Active Notebook: {activeNotebook.name}
              </h3>
              <p className="text-sm text-blue-700 dark:text-blue-300">
                {activeNotebook.description}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Notebooks List */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          Your Notebooks ({notebooks.length})
        </h3>

        {notebooks.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No notebooks added yet</p>
            <p className="text-sm">Add your first NotebookLM notebook to get started</p>
          </div>
        ) : (
          <AnimatePresence>
            {notebooks.map((notebook) => (
              <motion.div
                key={notebook.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className={`border rounded-lg p-4 transition-all ${
                  activeNotebookId === notebook.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/10'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <h4 className="font-semibold text-gray-900 dark:text-white">
                        {notebook.name}
                      </h4>
                      {activeNotebookId === notebook.id && (
                        <span className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full">
                          Active
                        </span>
                      )}
                    </div>

                    <p className="text-gray-600 dark:text-gray-400 text-sm mb-2">
                      {notebook.description}
                    </p>

                    {notebook.topics.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {notebook.topics.map((topic, index) => (
                          <span
                            key={index}
                            className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center space-x-4 text-xs text-gray-500 dark:text-gray-400">
                      <span>Used {notebook.use_count} times</span>
                      <span>Last used: {new Date(notebook.last_used).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {activeNotebookId !== notebook.id && (
                      <Button
                        size="sm"
                        onClick={() => selectNotebook(notebook.id)}
                        className="text-xs"
                      >
                        Select
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => removeNotebook(notebook.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}
