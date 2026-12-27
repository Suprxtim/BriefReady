const stripListMarker = (text:string) => text.replace(/^\s*(?:\d+[.)]|[-*])\s+/, '').trim();
const normalizeQuestion = (text:string) => stripListMarker(text).normalize('NFKC')
 .replace(/\s+/g, ' ').replace(/[?.!]+$/, '').toLowerCase();

function questionLines(text:string){
 return text.split(/\r?\n/).map(stripListMarker).filter(Boolean);
}

export function hasClientQuestion(text:string, question:string){
 const normalized=normalizeQuestion(question);
 return questionLines(text).some(line=>normalizeQuestion(line)===normalized);
}

export function appendClientQuestion(text:string, question:string){
 if(hasClientQuestion(text,question))return text;
 const lastNumber=[...text.matchAll(/^[ \t]*(\d+)\.[ \t]+/gm)]
  .reduce((max,match)=>Math.max(max,Number(match[1])),0);
 const newline=text.includes('\r\n')?'\r\n':'\n';
 const separator=!text||text.endsWith(newline+newline)?'':text.endsWith(newline)?newline:newline+newline;
 return `${text}${separator}${lastNumber+1}. ${question}`;
}
