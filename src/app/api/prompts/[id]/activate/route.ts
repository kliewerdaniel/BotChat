import { NextRequest, NextResponse } from 'next/server'
import { setActivePrompt, loadPrompts } from '@/lib/prompts'

// POST /api/prompts/[id]/activate - Set a prompt as active
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const success = setActivePrompt(id)

    if (!success) {
      return NextResponse.json({ error: 'Prompt not found' }, { status: 404 })
    }

    // Return the updated active prompt
    const prompts = loadPrompts()
    const activePrompt = prompts.find(p => p.isActive)

    return NextResponse.json({
      message: 'Prompt activated successfully',
      activePrompt
    })
  } catch (error) {
    console.error('Error activating prompt:', error)
    return NextResponse.json({ error: 'Failed to activate prompt' }, { status: 500 })
  }
}
