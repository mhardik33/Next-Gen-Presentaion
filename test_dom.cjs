const fs = require('fs');
const JSDOM = require('jsdom').JSDOM;

const sourceCode = `<div><span className="font-bold text-slate-800">Success Metrics:</span> Retrieval Accuracy; Knowledge Reuse Rate</div>`;
const htmlStr = sourceCode.replace('className=', 'class=');

const dom = new JSDOM(htmlStr);
const div = dom.window.document.querySelector('div');
const originalText = div.innerHTML;

console.log('originalText from DOM:', originalText);

let searchStr = originalText.replace(/\bclass=/g, 'className=');
console.log('searchStr for backend:', searchStr);

console.log('Match found in source?', sourceCode.includes(searchStr));

// Test what happens if we look at App.jsx directly
let appCode = fs.readFileSync('src/App.jsx', 'utf8');
console.log('Match found in App.jsx?', appCode.includes(searchStr));
