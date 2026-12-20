export function BriefPreview({text}:{text:string}){
 return <div className="brief-preview" tabIndex={0} role="region" aria-label="Project brief preview">{text.split('\n').map((line,index)=>{
  if(line.startsWith('# '))return <h2 key={index}>{line.slice(2)}</h2>;
  if(line.startsWith('## '))return <h3 key={index}>{line.slice(3)}</h3>;
  if(line.startsWith('- '))return <p className="preview-point" key={index}><span aria-hidden="true">•</span>{line.slice(2)}</p>;
  if(!line.trim())return null;
  return <p className={line==='To be confirmed:'?'preview-pending':''} key={index}>{line}</p>;
 })}</div>
}
