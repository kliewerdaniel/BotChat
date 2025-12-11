// Test script for NotebookLM integration
async function testNotebookLM() {
  try {
    console.log('Testing NotebookLM integration...');

    const response = await fetch('http://localhost:3001/ask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'What is the capital of France?',
        use_notebooklm: true
      })
    });

    if (!response.ok) {
      console.error('API request failed:', response.status);
      return;
    }

    const data = await response.json();
    console.log('Response:', data);
    console.log('Model used:', data.model);
    console.log('Processing time:', data.processing_time);

  } catch (error) {
    console.error('Test failed:', error);
  }
}

testNotebookLM();
