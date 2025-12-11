'use client'

import { useState, useEffect } from 'react'
import { SystemPrompt } from '@/lib/prompts'

interface PromptManagerProps {
  onPromptChange?: () => void
}

export default function PromptManager({ onPromptChange }: PromptManagerProps) {
  const [prompts, setPrompts] = useState<SystemPrompt[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingPrompt, setEditingPrompt] = useState<SystemPrompt | null>(null)
  const [formData, setFormData] = useState({ name: '', content: '' })

  // Load prompts on component mount
  useEffect(() => {
    loadPrompts()
  }, [])

  const loadPrompts = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/prompts')
      if (!response.ok) throw new Error('Failed to load prompts')
      const data = await response.json()
      setPrompts(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    if (!formData.name.trim() || !formData.content.trim()) return

    try {
      const response = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (!response.ok) throw new Error('Failed to create prompt')

      await loadPrompts()
      setFormData({ name: '', content: '' })
      setShowCreateForm(false)
      onPromptChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    }
  }

  const handleUpdate = async () => {
    if (!editingPrompt || !formData.name.trim() || !formData.content.trim()) return

    try {
      const response = await fetch(`/api/prompts/${editingPrompt.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (!response.ok) throw new Error('Failed to update prompt')

      await loadPrompts()
      setEditingPrompt(null)
      setFormData({ name: '', content: '' })
      onPromptChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this prompt?')) return

    try {
      const response = await fetch(`/api/prompts/${id}`, {
        method: 'DELETE'
      })

      if (!response.ok) throw new Error('Failed to delete prompt')

      await loadPrompts()
      onPromptChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    }
  }

  const handleActivate = async (id: string) => {
    try {
      const response = await fetch(`/api/prompts/${id}/activate`, {
        method: 'POST'
      })

      if (!response.ok) throw new Error('Failed to activate prompt')

      await loadPrompts()
      onPromptChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    }
  }

  const startEdit = (prompt: SystemPrompt) => {
    setEditingPrompt(prompt)
    setFormData({ name: prompt.name, content: prompt.content })
  }

  const cancelEdit = () => {
    setEditingPrompt(null)
    setFormData({ name: '', content: '' })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">System Prompts</h2>
        <button
          onClick={() => setShowCreateForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Create New Prompt
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
          <button
            onClick={() => setError(null)}
            className="float-right ml-4 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Create/Edit Form */}
      {(showCreateForm || editingPrompt) && (
        <div className="mb-6 p-4 border rounded-lg bg-gray-50">
          <h3 className="text-lg font-semibold mb-4">
            {editingPrompt ? 'Edit Prompt' : 'Create New Prompt'}
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
                placeholder="Enter prompt name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Content
              </label>
              <textarea
                value={formData.content}
                onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 h-32 resize-vertical text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
                placeholder="Enter system prompt content"
              />
            </div>
            <div className="flex space-x-2">
              <button
                onClick={editingPrompt ? handleUpdate : handleCreate}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                {editingPrompt ? 'Update' : 'Create'}
              </button>
              <button
                onClick={() => {
                  setShowCreateForm(false)
                  cancelEdit()
                }}
                className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Prompts List */}
      <div className="space-y-4">
        {prompts.map((prompt) => (
          <div key={prompt.id} className="border rounded-lg p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">{prompt.name}</h3>
                  {prompt.isActive && (
                    <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-gray-700 text-sm mb-2 whitespace-pre-wrap">
                  {prompt.content.length > 200
                    ? `${prompt.content.substring(0, 200)}...`
                    : prompt.content
                  }
                </p>
                <div className="text-xs text-gray-500">
                  Created: {new Date(prompt.createdAt).toLocaleDateString()}
                  {prompt.updatedAt !== prompt.createdAt && (
                    <span> • Updated: {new Date(prompt.updatedAt).toLocaleDateString()}</span>
                  )}
                </div>
              </div>
              <div className="flex space-x-2 ml-4">
                {!prompt.isActive && (
                  <button
                    onClick={() => handleActivate(prompt.id)}
                    className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
                  >
                    Activate
                  </button>
                )}
                <button
                  onClick={() => startEdit(prompt)}
                  className="px-3 py-1 bg-yellow-600 text-white text-sm rounded hover:bg-yellow-700 transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(prompt.id)}
                  className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
                  disabled={prompts.length === 1}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {prompts.length === 0 && !loading && (
        <div className="text-center py-8 text-gray-500">
          No prompts found. Create your first prompt to get started.
        </div>
      )}
    </div>
  )
}
