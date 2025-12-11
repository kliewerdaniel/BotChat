import { NextRequest, NextResponse } from 'next/server'
import { loadPrompts, createPrompt, updatePrompt, deletePrompt, setActivePrompt } from '@/lib/prompts'

// GET /api/prompts - Get all prompts
export async function GET() {
  try {
    const prompts = loadPrompts()
    return NextResponse.json(prompts)
  } catch (error) {
    console.error('Error loading prompts:', error)
    return NextResponse.json({ error: 'Failed to load prompts' }, { status: 500 })
  }
}

// POST /api/prompts - Create a new prompt
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, content } = body

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    if (!content || typeof content !== 'string' || content.trim() === '') {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    }

    const prompt = createPrompt(name.trim(), content.trim())
    return NextResponse.json(prompt, { status: 201 })
  } catch (error) {
    console.error('Error creating prompt:', error)
    return NextResponse.json({ error: 'Failed to create prompt' }, { status: 500 })
  }
}
