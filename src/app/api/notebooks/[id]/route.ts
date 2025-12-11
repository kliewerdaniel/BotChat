import { NextRequest, NextResponse } from 'next/server'

// MCP server URL (adjust if running on different port)
const MCP_BASE_URL = 'http://localhost:3001'

// DELETE /api/notebooks/[id] - Remove a notebook
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params

    if (!id) {
      return NextResponse.json({ error: 'Notebook ID is required' }, { status: 400 })
    }

    // Remove notebook via MCP server
    const deleteResponse = await fetch(`${MCP_BASE_URL}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'remove_notebook',
          arguments: { id }
        }
      })
    })

    if (!deleteResponse.ok) {
      throw new Error('Failed to remove notebook via MCP server')
    }

    const deleteData = await deleteResponse.json()
    const deleteResult = deleteData.result?.content?.[0]?.text

    if (deleteResult) {
      const parsed = JSON.parse(deleteResult)
      if (parsed.success) {
        return NextResponse.json({ success: true })
      } else if (parsed.error) {
        return NextResponse.json({ error: parsed.error }, { status: 404 })
      }
    }

    return NextResponse.json({ error: 'Failed to remove notebook' }, { status: 500 })
  } catch (error) {
    console.error('Error removing notebook:', error)
    return NextResponse.json({ error: 'Failed to remove notebook' }, { status: 500 })
  }
}
