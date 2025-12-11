import { NextRequest, NextResponse } from 'next/server'

// MCP server URL (adjust if running on different port)
const MCP_BASE_URL = 'http://localhost:3001'

// GET /api/notebooks - List all notebooks
export async function GET() {
  try {
    // Get notebooks from MCP server
    const listResponse = await fetch(`${MCP_BASE_URL}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'list_notebooks',
          arguments: {}
        }
      })
    })

    if (!listResponse.ok) {
      throw new Error('Failed to fetch notebooks from MCP server')
    }

    const listData = await listResponse.json()
    const notebooks = listData.result?.content?.[0]?.text

    if (notebooks) {
      const parsed = JSON.parse(notebooks)
      if (parsed.success && parsed.data?.notebooks) {
        return NextResponse.json({
          notebooks: parsed.data.notebooks,
          active_notebook_id: null // We'll get this separately if needed
        })
      }
    }

    return NextResponse.json({
      notebooks: [],
      active_notebook_id: null
    })
  } catch (error) {
    console.error('Error listing notebooks:', error)
    return NextResponse.json({ error: 'Failed to list notebooks' }, { status: 500 })
  }
}

// POST /api/notebooks - Add a new notebook
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { url, name, description, topics = [], content_types = ['documentation', 'examples'], use_cases = [], tags = [] } = body

    if (!url || !name || !description) {
      return NextResponse.json({ error: 'URL, name, and description are required' }, { status: 400 })
    }

    // Add notebook via MCP server
    const addResponse = await fetch(`${MCP_BASE_URL}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'add_notebook',
          arguments: {
            url,
            name,
            description,
            topics,
            content_types,
            use_cases,
            tags
          }
        }
      })
    })

    if (!addResponse.ok) {
      throw new Error('Failed to add notebook via MCP server')
    }

    const addData = await addResponse.json()
    const notebookResult = addData.result?.content?.[0]?.text

    if (notebookResult) {
      const parsed = JSON.parse(notebookResult)
      if (parsed.success && parsed.data?.notebook) {
        return NextResponse.json(parsed.data.notebook)
      }
    }

    return NextResponse.json({ error: 'Failed to add notebook' }, { status: 500 })
  } catch (error) {
    console.error('Error adding notebook:', error)
    return NextResponse.json({ error: 'Failed to add notebook' }, { status: 500 })
  }
}
