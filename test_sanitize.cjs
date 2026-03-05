const fs = require('fs');
const content = fs.readFileSync('vite.config.js', 'utf8');

const regex = /const sanitizeToJSX = \(htmlStr\) => \{([\s\S]*?)\};/;
const match = content.match(regex);
const sanitizeBody = match[1];

const sanitizeToJSX = new Function('htmlStr', sanitizeBody);

const originalFrontend = '<span class="font-bold text-slate-800">Success Metrics:</span> Retrieval Accuracy; Knowledge Reuse Rate';
let searchStr = sanitizeToJSX(originalFrontend);
console.log('Sanitized searchStr:', searchStr);

let appCode = fs.readFileSync('src/App.jsx', 'utf8');

const occurrences = appCode.split(searchStr).length - 1;
console.log('Occurrences found:', occurrences);

// Let's test why it fails in vite.config.js
function testViteLogic() {
  const slidesStart = appCode.indexOf('const slides = [');
  const slidesEnd = appCode.indexOf('  if (isAudienceView) {');
  let slidesBlock = appCode.substring(slidesStart, slidesEnd);

  let slideIndices = [];
  let m;
  const slideRegex = /\{\s*id:/g;
  while ((m = slideRegex.exec(slidesBlock)) !== null) {
    slideIndices.push(m.index);
  }

  const slideIndex = 9; // Slide 10 in UI
  const start = slideIndices[slideIndex];
  const end = slideIndex + 1 < slideIndices.length ? slideIndices[slideIndex + 1] : slidesBlock.length;

  let slideCode = slidesBlock.substring(start, end);
  const occ = slideCode.split(searchStr).length - 1;
  console.log('Occurrences on Slide 10:', occ);
}
testViteLogic();
