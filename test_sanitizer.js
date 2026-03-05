const dirtyHtml = 'Some text <br> and <span class="foo" style="color: red;">more</span> text <hr>';
let clean = dirtyHtml
  .replace(/<br(?!\s*\/)>/gi, '<br />')
  .replace(/<hr(?!\s*\/)>/gi, '<hr />')
  .replace(/\bclass=/gi, 'className=')
  .replace(/\sstyle="[^"]*"/gi, '');

console.log(clean);