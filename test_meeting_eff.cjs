const fs = require('fs');
const content = fs.readFileSync('vite.config.js', 'utf8');

const regex = /const sanitizeToJSX = \(htmlStr\) => \{([\s\S]*?)\};/;
const match = content.match(regex);
const sanitizeBody = match[1];

const sanitizeToJSX = new Function('htmlStr', sanitizeBody);

const originalFrontend = '<span class="font-bold text-slate-800">Success Metrics:</span> Meeting Efficiency Gain; Team Engagement Improvement';
let searchStr = sanitizeToJSX(originalFrontend);

let appCode = fs.readFileSync('src/App.jsx', 'utf8');
const occurrences = appCode.split(searchStr).length - 1;
console.log('Occurrences found globally:', occurrences);

const slidesStart = appCode.indexOf('const slides = [');
const slidesEnd = appCode.indexOf('  if (isAudienceView) {');
let slidesBlock = appCode.substring(slidesStart, slidesEnd);

let slideIndices = [];
let m;
const slideRegex = /\{\s*id:/g;
while ((m = slideRegex.exec(slidesBlock)) !== null) {
  slideIndices.push(m.index);
}

const slideIndex = 8; // Testing Slide Index 8 (Slide 9 in array) and 9 (Slide 10 in array)
const start8 = slideIndices[8];
const end8 = slideIndices[9];
let slideCode8 = slidesBlock.substring(start8, end8);
console.log('Occurrences on Slide Index 8:', slideCode8.split(searchStr).length - 1);

const slideIndex9 = 9; 
const start9 = slideIndices[9];
const end9 = slideIndices[10];
let slideCode9 = slidesBlock.substring(start9, end9);
console.log('Occurrences on Slide Index 9:', slideCode9.split(searchStr).length - 1);
