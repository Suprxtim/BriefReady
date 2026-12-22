export type Example={id:string;name:string;source:string;items:{label:string;status:'Confirmed'|'Unclear'|'Missing';quote?:string;note:string}[];scope:string[];open:string[];questions:string[]};
export const examples:Example[]=[
 {id:'gym',name:'A vague request',source:'Build a modern website for my gym with booking. Need it ASAP.',items:[
  {label:'Gym website with booking requested',status:'Confirmed',quote:'website for my gym with booking',note:'The feature is requested; its behaviour still needs agreement.'},
  {label:'Design direction',status:'Unclear',quote:'modern',note:'A style preference needs concrete references.'},
  {label:'Launch date',status:'Unclear',quote:'ASAP',note:'Urgency does not establish an agreed date.'},
  {label:'Page list and content ownership',status:'Missing',note:'These decisions are not stated in the message.'},
 ],scope:['A gym website with a booking feature requested.'],open:['Booking behaviour and design direction need agreement.','Page list, content ownership and launch date are to be confirmed.'],questions:['Should bookings be requests or instant reservations?','Which design references match “modern”?','What exact date should the website launch?','Which pages are needed, and who supplies the content?']},
 {id:'clear',name:'A clearer request',source:'Build Home, About and Contact pages. Include a contact form that emails our team. We will supply all copy and photos by 10 January 2027. Launch by 25 January 2027. No online payments.',items:[
  {label:'Three named pages',status:'Confirmed',quote:'Home, About and Contact',note:'The page list is explicitly stated.'},
  {label:'Contact form emails the team',status:'Confirmed',quote:'contact form that emails our team',note:'The requested behaviour is stated.'},
  {label:'Online payments excluded',status:'Confirmed',quote:'No online payments',note:'An exclusion, kept outside the deliverables.'},
  {label:'Approval criteria',status:'Missing',note:'The message does not explain who approves the finished work.'},
 ],scope:['Home, About and Contact pages.','Contact form that emails the team.','Client supplies copy and photos by 10 January 2027.','Launch by 25 January 2027.'],open:['Online payments are excluded.','Approval criteria and budget are to be confirmed.'],questions:['Who approves the finished website, and what must pass their review?','What budget has been agreed for this scope?']},
];
