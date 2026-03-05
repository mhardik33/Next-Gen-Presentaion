async function testSave() {
  const originalFrontend = '<span class="font-bold text-slate-800">Success Metrics:</span> Retrieval Accuracy; Knowledge Reuse Rate';

  try {
    const res2 = await fetch('http://127.0.0.1:5173/api/save-all-edits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        edits: [{
          key: 'slide_v3_9_txt_hash123',
          original: originalFrontend,
          newHtml: ''
        }]
      })
    });
    console.log('Response 2 (Delete all to empty string):', await res2.text());
  } catch (e) {
    console.log('Fetch error:', e.message);
  }
}

testSave();