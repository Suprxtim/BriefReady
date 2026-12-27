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

const stopWords=new Set('a an and are as at be been by can could do does for from get has have how i in is it its me my of on or our please should that the their them they this to us want we what when where which who will with would you your'.split(' '));
const equivalentWords:Record<string,string>={
 approvals:'approve', approval:'approve', approved:'approve', approving:'approve',
 bookings:'book', booking:'book', booked:'book', reservations:'book', reservation:'book', reserve:'book',
 cancellations:'cancel', cancellation:'cancel', cancelled:'cancel', canceled:'cancel',
 clients:'customer', client:'customer', customers:'customer', visitors:'customer', visitor:'customer',
 classes:'class', employees:'staff', team:'staff',
 immediately:'instant', instantly:'instant', automatic:'instant', automatically:'instant',
};

function meaningfulWords(text:string){
 const words=normalizeQuestion(text).match(/[\p{L}\p{N}]+/gu)??[];
 return new Set(words.filter(word=>!stopWords.has(word)).map(word=>Object.hasOwn(equivalentWords,word)?equivalentWords[word]:word));
}

export function findSimilarClientQuestion(text:string, question:string):string|undefined{
 const proposed=meaningfulWords(question);
 let bestMatch:string|undefined;
 let bestScore=0;
 for(const existing of questionLines(text)){
  const current=meaningfulWords(existing);
  const shared=[...proposed].filter(word=>current.has(word)).length;
  if(shared<3)continue;
  // Compare overlap relative to both questions so generic shared terms alone are insufficient.
  const score=2*shared/(proposed.size+current.size);
  if(score>=0.68&&score>bestScore){
   bestMatch=existing;
   bestScore=score;
  }
 }
 return bestMatch;
}

export function appendClientQuestion(text:string, question:string){
 if(hasClientQuestion(text,question))return text;
 const lastNumber=[...text.matchAll(/^[ \t]*(\d+)\.[ \t]+/gm)]
  .reduce((max,match)=>Math.max(max,Number(match[1])),0);
 const newline=text.includes('\r\n')?'\r\n':'\n';
 const separator=!text||text.endsWith(newline+newline)?'':text.endsWith(newline)?newline:newline+newline;
 return `${text}${separator}${lastNumber+1}. ${question}`;
}
