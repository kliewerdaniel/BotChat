import { NextRequest, NextResponse } from 'next/server'

// MCP server URL (adjust if running on different port)
const MCP_BASE_URL = 'http://localhost:3001'

// POST /api/notebooks/select - Select active notebook
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: 'Notebook ID is required' }, { status: 400 })
    }

    // Select notebook via MCP server
    const selectResponse = await fetch(`${MCP_BASE_URL}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'select_notebook',
          arguments: { id }
        }
      })
    })

    if (!selectResponse.ok) {
      throw new Error('Failed to select notebook via MCP server')
    }

    const selectData = await selectResponse.json()
    const selectResult = selectData.result?.content?.[0]?.text

    if (selectResult) {
      const parsed = JSON.parse(selectResult)
      if (parsed.success && parsed.data?.notebook) {
        return NextResponse.json({
          success: true,
          notebook: parsed.data.notebook
        })
      }
    }

    return NextResponse.json({ error: 'Failed to select notebook' }, { status: 500 })
  } catch (error) {
    console.error('Error selecting notebook:', error)
    return NextResponse.json({ error: 'Failed to select notebook' }, { status: 500 })
  }
}
