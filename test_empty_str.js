const dirtyHtml = '';
const sanitizeToJSX = (htmlStr) => {
  return (htmlStr || '')
    .replace(/\bclass=/g, 'className=')
    .replace(/<br(?!\s*\/)>/gi, '<br />')
    .replace(/<hr(?!\s*\/)>/gi, '<hr />')
    .replace(/\sstyle="[^"]*"/gi, '');
};

const original = '<span class="font-bold text-slate-800">Success Metrics:</span> Meeting Efficiency Gain; Team Engagement Improvement';
const newHtml = ''; // Deleted entirely

console.log('Search string:', sanitizeToJSX(original));
console.log('Replace string:', sanitizeToJSX(newHtml));

const code = '<div><span className="font-bold text-slate-800">Success Metrics:</span> Meeting Efficiency Gain; Team Engagement Improvement</div>';
console.log('Does code contain search string?', code.includes(sanitizeToJSX(original)));
