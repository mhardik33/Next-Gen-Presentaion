const fs = require('fs');
const content = fs.readFileSync('vite.config.js', 'utf8');

const regex = /const sanitizeToJSX = \(htmlStr\) => \{([\s\S]*?)\};/;
const match = content.match(regex);
const sanitizeBody = match[1];
const sanitizeToJSX = new Function('htmlStr', sanitizeBody);

let appCode = fs.readFileSync('src/App.jsx', 'utf8');
const slidesStart = appCode.indexOf('const slides = [');
const slidesEnd = appCode.indexOf('  if (isAudienceView) {');
let slidesBlock = appCode.substring(slidesStart, slidesEnd);

let slideIndices = [];
let m;
const slideRegex = /\{\s*id:/g;
while ((m = slideRegex.exec(slidesBlock)) !== null) {
  slideIndices.push(m.index);
}

const searchStr = sanitizeToJSX('<span class="font-bold text-slate-800">Success Metrics:</span> Meeting Efficiency Gain; Team Engagement Improvement');

for (let i=0; i<slideIndices.length; i++) {
  const start = slideIndices[i];
  const end = i + 1 < slideIndices.length ? slideIndices[i+1] : slidesBlock.length;
  let slideCode = slidesBlock.substring(start, end);
  if (slideCode.includes(searchStr)) {
    console.log('Found string on internal slide array index:', i, 'which means key should start with slide_v3_' + i);
  }
}
