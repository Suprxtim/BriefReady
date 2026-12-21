"""Evidence validation and deterministic assembly. No network or persistence here."""
import hashlib
import re
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict

Slot = Literal['scope', 'features', 'deadline', 'content', 'budget', 'acceptance', 'hosting', 'payments', 'booking']
SLOTS = {
    'scope': ('Scope and deliverables', 'Which pages or concrete deliverables are included?'),
    'features': ('Feature behaviour', 'What should each requested feature let someone do?'),
    'deadline': ('Delivery date', 'What exact date is needed, and is it a hard deadline?'),
    'content': ('Content responsibility', 'Who supplies the text, images and other content, and when?'),
    'budget': ('Budget and constraints', 'What budget and technical constraints should the work fit?'),
    'acceptance': ('Definition of done', 'How will you approve the work, and how many revision rounds are included?'),
    'hosting': ('Hosting and domain', 'Who owns and pays for hosting and the domain?'),
    'payments': ('Payment rules', 'Which payment methods, refunds and failure rules are required?'),
    'booking': ('Booking rules', 'Is booking an enquiry or instant reservation, and how are clashes and cancellations handled?'),
}
VAGUE = re.compile(r'\b(modern|simple|quickly|asap|user[- ]friendly|beautiful|soon|fast|professional|intuitive)\b', re.I)
HEDGED = re.compile(r'\b(maybe|might|perhaps|possibly|if|unless|could|consider|optional|ideally)\b', re.I)
NEGATION = re.compile(r"\b(no|not|never|without|exclude|excluding|don.t|nahi|nahin)\b", re.I)
EXCLUSION = re.compile(r"\b(no\b(?!\s+(?:later|more|less|fewer|earlier)\b)|(?:do\s+not|don.t|must\s+not|will\s+not)\s+(?:include|add|build|support|use|change)|never\s+guess|without|exclude|excluded|excluding|(?:nahi|nahin)\s+chahiye)\b", re.I)
RELATIVE_DATE = re.compile(r'\b(asap|soon|quickly|next\s+\w+|tomorrow|today|in\s+(?:\w+|\d+)\s+(?:days?|weeks?|months?))\b', re.I)

# Individual decisions, rather than treating an entire category as settled.
DECISIONS = [
    ('scope_details','scope','Pages and deliverables',r'\b(pages?|screens?|one-page|deliverables?)\b','Which pages or concrete deliverables are included?'),
    ('behaviour','features','Feature behaviour',r'\b(form|email|submit|search|filter|upload|download|approve|request|reservation|signup|sign.up|login)\b','What should each requested feature let someone do?'),
    ('launch','deadline','Delivery date',r'.','What exact calendar date is needed for delivery?'),
    ('text_owner','content','Text responsibility',r'\b(text|copy|all content)\b','Who will supply the written content?'),
    ('images_owner','content','Image responsibility',r'\b(images?|photos?|photographs?|all content|all assets)\b','Who will supply images and other visual assets?'),
    ('content_due','content','Content delivery date',r'\b(by|before|on)\s+\d|\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b','By what date will the content be ready?'),
    ('budget_amount','budget','Budget',r'\d','What budget should the work fit?'),
    ('approval','acceptance','Approval criteria',r'\b(approve|approval|accepted|acceptance|sign.off|done when|complete when|test)\b','What must pass for the work to be accepted?'),
    ('revisions','acceptance','Revision rounds',r'\b(revision|revisions|rounds?)\b','How many revision rounds are included?'),
    ('domain','hosting','Domain responsibility',r'\bdomain\b','Who owns and pays for the domain?'),
    ('hosting','hosting','Hosting responsibility',r'\bhost(?:ing|ed)?\b','Who provides and pays for hosting?'),
    ('payment_methods','payments','Payment methods',r'\b(upi|stripe|paypal|razorpay|cards?|cash|bank transfer)\b','Which payment methods are required?'),
    ('refunds','payments','Refund and failure rules',r'\b(refund|refunds|failure|failed|declined)\b','How should failed payments and refunds be handled?'),
    ('booking_flow','booking','Booking confirmation',r'\b(manually|staff|approve|instant|instantly|request|requests|live|confirmed)\b','Should a booking be an enquiry, a staff-approved request, or an instant reservation?'),
    ('booking_conflicts','booking','Booking conflicts',r'\b(clash|clashes|conflict|conflicts|overlap|overlaps|double|capacity)\b','How should overlapping bookings and capacity limits be handled?'),
    ('cancellations','booking','Cancellation rules',r'\bcancel\w*\b','What cancellation and rescheduling rules apply?'),
]

def sentence_context(source: str, start: int, end: int) -> str:
    """Never let a neighbouring sentence's hedge negate an independent fact."""
    boundaries = list(re.finditer(r'[.!?;\n](?:\s|$)', source))
    left = max((m.end() for m in boundaries if m.end() <= start), default=0)
    right = min((m.start()+1 for m in boundaries if m.start() >= end-1), default=len(source))
    return source[left:right].strip()

def brief_quotes(items: list[dict]) -> list[str]:
    """Join adjacent 'and' fragments while retaining their exact quoted words."""
    quotes=[]
    previous=None
    for item in items:
        if item['status']!='Confirmed': continue
        quote=item['quote']
        if previous is not None and re.match(r'^and\s+',quote,re.I) and 0 <= item['start']-previous['end'] <= 2:
            quotes[-1] += ' '+quote
        elif quote not in quotes:
            quotes.append(quote)
        previous=item
    return quotes

def assemble_brief(items: list[dict]) -> str:
    lines = ['# Project brief', '', 'Draft — review with your client before committing.']
    for slot, (label, _) in SLOTS.items():
        group = [i for i in items if i['slot'] == slot and not (i.get('kind') == 'exclusion' and i['status']=='Confirmed')
                 and not (i.get('kind')=='constraint' and slot in ['scope','features'] and i['status']=='Confirmed')]
        if not group: continue
        lines.extend(['', f'## {label}'])
        confirmed = brief_quotes(group)
        lines.extend(f'- {quote}' for quote in confirmed)
        pending = list(dict.fromkeys(
            i['text'] if i['status']=='Missing' else f'Clarify “{i["quote"]}”'
            for i in group if i['status']!='Confirmed'))
        if pending:
            lines.append('To be confirmed:')
            lines.extend(f'- {text}' for text in pending)
    technical = list(dict.fromkeys(i['quote'] for i in items if i['status']=='Confirmed' and i.get('kind')=='constraint' and i['slot'] in ['scope','features']))
    if technical: lines.extend(['', '## Technical constraints', *(f'- {quote}' for quote in technical)])
    exclusions = list(dict.fromkeys(i['quote'] for i in items if i['status']=='Confirmed' and i.get('kind')=='exclusion'))
    if exclusions: lines.extend(['', '## Explicitly excluded', *(f'- {quote}' for quote in exclusions)])
    human=[i['quote'] for i in items if i.get('human_confirmed')]
    if human: lines.extend(['','## Human-confirmed labels','These labels were confirmed by the person reviewing this draft, not by a new client reply.',*(f'- {q}' for q in human)])
    return '\n'.join(lines)

class Proposal(BaseModel):
    model_config = ConfigDict(extra='forbid')
    text: str = Field(min_length=1, max_length=500)
    quote: str = Field(min_length=1, max_length=1000)
    status: Literal['Confirmed', 'Unclear']
    slot: Slot
    reason: str = Field(max_length=500)
    question: str = Field(default='', max_length=400)

class Extraction(BaseModel):
    items: list[Proposal] = Field(max_length=60)

def uid(*values: str) -> str:
    return hashlib.sha256('|'.join(values).encode()).hexdigest()[:12]

def local_extract(source: str) -> Extraction:
    """Offline review aid: never claims semantic confirmation without a model."""
    items = []
    for match in list(re.finditer(r'[^.!?\n]+[.!?]?', source))[:40]:
        quote = match.group().strip()
        if not quote:
            continue
        lower = quote.lower()
        slot = 'features'
        for key, pattern in [('scope', r'\b(page|website|app|deliverable)s?\b'), ('deadline', r'\b(deadline|asap|by|before|date)\b'), ('content', r'\b(content|images|text|copy)\b'), ('budget', r'\b(budget|cost|₹|rs)\b')]:
            if re.search(pattern, lower):
                slot = key
                break
        items.append(Proposal(text=quote[:500], quote=quote[:1000], status='Unclear', slot=slot, reason='Local review mode: human interpretation required. AI analysis is not configured.'))
    return Extraction(items=items)

def questions_for(items: list[dict]) -> list[dict]:
    questions = []
    seen = set()
    for slot in ['deadline', 'scope', 'booking', 'payments', 'features', 'content', 'acceptance', 'budget', 'hosting']:
        unresolved = [i for i in items if i['slot'] == slot and i['status'] != 'Confirmed']
        for item in unresolved:
            text = item.get('question') or (f'What should “{item["quote"]}” mean for this project?' if item.get('quote') else SLOTS[slot][1])
            key = text.strip().casefold()
            if key in seen: continue
            seen.add(key)
            questions.append({'id':uid('question',slot,item['id']),'text':text,'slot':slot})
    return questions

def validate(source: str, extraction: Extraction, provider: str) -> dict:
    items, rejected, seen = [], [], set()
    for proposal in extraction.items:
        p = proposal.model_dump()
        start = source.find(p['quote'])
        if start < 0:
            rejected.append({'text': p['text'], 'quote': p['quote'], 'reason': 'Quote does not exactly occur in the original request.'})
            continue
        key = (p['slot'], p['quote'])
        if key in seen:
            continue
        seen.add(key)
        status = p['status']
        context = sentence_context(source, start, start + len(p['quote']))
        if p['slot']=='payments' and re.search(r'\b(?:your fee|paid\s+\d+%\s+upfront)\b',context,re.I):
            p['slot']='budget'
        # A short quote must not erase surrounding conditions or negation.
        hedge_context=re.sub(r'\bcould\s+(?:you|we|your team)\b','',context,flags=re.I)
        # A specified failure response is behaviour, not optional inclusion.
        if p['slot']=='features' and re.match(r'\s*if\s+(?:the\s+)?(?:form|payment|upload|request)\s+fails\b',context,re.I) and re.search(r'\b(show|retain|retry|display)\b',context,re.I):
            hedge_context=re.sub(r'^\s*if\b','',hedge_context,flags=re.I)
        if VAGUE.search(p['quote']) or HEDGED.search(hedge_context):
            status = 'Unclear'
            p['reason'] = 'Vague or conditional wording needs a client answer.'
        if NEGATION.search(context) and not NEGATION.search(p['quote']):
            status = 'Unclear'
            p['reason'] = 'This quote leaves out nearby negation. Review the complete sentence.'
        if p['slot']=='deadline' and RELATIVE_DATE.search(p['quote']):
            status = 'Unclear'
            p['reason'] = 'Agree on an exact calendar date; relative timing needs an agreed reference date.'
        if p['slot']=='deadline' and not re.search(r'\b20\d{2}\b',p['quote']):
            status='Unclear'
            p['reason']='Confirm the complete delivery date, including the year and any reference date.'
        if p['slot']=='content' and re.search(r'\b(next\s+\w+|not ready|not decided)\b',p['quote'],re.I):
            status = 'Unclear'
            p['reason'] = 'Content timing or responsibility still needs agreement.'
        kind = 'exclusion' if EXCLUSION.search(p['quote']) and status=='Confirmed' else 'constraint' if p['slot'] in ['deadline','budget','hosting','acceptance','content'] or re.match(r'\s*(?:use|built? (?:in|with))\b',p['quote'],re.I) else 'requirement'
        # The compiled requirement uses the original phrase, never an AI paraphrase.
        items.append({**p, 'text': p['quote'], 'status': status, 'kind': kind, 'id': uid(p['slot'], p['quote']), 'start': start, 'end': start + len(p['quote'])})
    # Narrow syntactic recovery: a style adjective must not erase an explicitly
    # requested website type. No promotion for hedged/negated or local-mode input.
    if provider!='Local review':
        pattern=r'\b(?:build|create|develop|need|want)\s+(?:a|an)\s+(?:(?:modern|simple|professional|beautiful|intuitive)\s+)+(website(?:\s+for\s+[^.!?;\n]*?)?)(?=\s+with\b|[.!?;]|$)'
        for match in re.finditer(pattern,source,re.I):
            quote=match.group(1)
            if HEDGED.search(sentence_context(source,match.start(),match.end())) or NEGATION.search(sentence_context(source,match.start(),match.end())): continue
            if any(i['status']=='Confirmed' and i['quote']==quote for i in items): continue
            items.append({'id':uid('scope',quote),'text':quote,'quote':quote,'status':'Confirmed','slot':'scope','kind':'requirement','reason':'Explicitly requested project type; subjective style remains unresolved.','start':match.start(1),'end':match.end(1)})
    # Never lose a second explicit launch date when the model mentions only one.
    for match in re.finditer(r'[^.!?;\n]+[.!?;]?', source):
        quote=match.group().strip()
        if not re.search(r'\b(launch|live|deadline)\b',quote,re.I) or not re.search(r'\d+\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b|\d{4}-\d{2}-\d{2}',quote,re.I): continue
        start=source.find(quote,match.start())
        if any(i['slot']=='deadline' and i['start']>=start and i['end']<=start+len(quote) for i in items): continue
        items.append({'id':uid('deadline',quote),'text':quote,'quote':quote,'status':'Unclear','slot':'deadline','kind':'constraint','reason':'A launch date was not represented in the extraction. Review it alongside the other timing statements.','question':'Which stated launch date should the brief use?','start':start,'end':start+len(quote)})
    deadline_items=[i for i in items if i['slot']=='deadline']
    if any(i['status']=='Unclear' for i in deadline_items) and len(deadline_items)>1:
        for item in deadline_items:
            item['status']='Unclear'
            item['reason']='Multiple timing statements need a consistent client-approved deadline.'
    # Remove nested repeats of the same uncertain phrase within a category.
    items=[item for item in items if not any(
        other is not item and other['slot']==item['slot'] and other['status']==item['status']
        and other['start']<=item['start'] and other['end']>=item['end']
        and len(other['quote'])>len(item['quote']) for other in items)]
    for match in VAGUE.finditer(source):
        if any(i['start'] <= match.start() and i['end'] >= match.end() and i['status'] == 'Unclear' for i in items):
            continue
        quote = match.group()
        items.append({'id': uid('vague', str(match.start())), 'text': quote, 'quote': quote, 'status': 'Unclear', 'slot': 'deadline' if quote.lower() in ['asap', 'quickly', 'soon'] else 'features', 'reason': 'Subjective wording: agree on measurable meaning.', 'start': match.start(), 'end': match.end()})
    relevant = ['scope', 'features', 'deadline', 'content', 'budget', 'acceptance']
    positive_scope = ' '.join(i['quote'] for i in items if i['status']=='Confirmed' and i['slot']=='scope' and i.get('kind')!='exclusion')
    project_context = positive_scope or source
    nonsoftware = bool(re.search(r'\b(logo|business card|product descriptions?|copywriting|brochure|poster|illustration|photograph|photography|video|CSV|spreadsheet)\b',project_context,re.I)) and not re.search(r'\b(website|site|app|application|software|dashboard|platform)\b',project_context,re.I)
    writing = nonsoftware and bool(re.search(r'\b(write|writing|descriptions?|copywriting)\b',source,re.I))
    maintenance = bool(re.search(r'\bexisting\b',project_context,re.I) and re.search(r'\b(fix|update)\b',project_context,re.I))
    if nonsoftware: relevant.remove('features')
    if not nonsoftware and re.search(r'\b(website|web site|site|landing page)\b', source, re.I): relevant.append('hosting')
    if not nonsoftware and re.search(r'\b(payment|payments|checkout|refund|upi|cards)\b', source, re.I): relevant.append('payments')
    if re.search(r'\b(booking|bookings|reservation|reservations)\b', source, re.I): relevant.append('booking')
    for domain, pattern in [('payments',r'\b(payment|payments|checkout|cards?)\b'),('booking',r'\b(booking|bookings|reservation|reservations)\b')]:
        excluded = any(i['status']=='Confirmed' and i.get('kind')=='exclusion' and re.search(pattern,i['quote'],re.I) for i in items)
        positive = any(i['slot']==domain and i.get('kind')!='exclusion' for i in items)
        if excluded and not positive and domain in relevant: relevant.remove(domain)
        # Optional features need an inclusion decision before detailed rules.
        optional = any(i['status']=='Unclear' and re.search(pattern,i['quote'] or '',re.I) and HEDGED.search(i['quote'] or '') for i in items)
        if optional and not any(i['status']=='Confirmed' and i.get('kind')!='exclusion' and re.search(pattern,i['quote'] or '',re.I) for i in items) and domain in relevant:
            relevant.remove(domain)
    for decision, slot, title, pattern, question in DECISIONS:
        if slot not in relevant: continue
        if decision=='behaviour' and not any(i['slot']=='features' and i['status']=='Confirmed' and i.get('kind')!='exclusion' for i in items): continue
        if maintenance and slot=='hosting': continue
        if maintenance and decision=='scope_details' and any(i['status']=='Confirmed' and re.search(r'\b(?:pages?|screens?)\b',i['quote'] or '',re.I) for i in items): continue
        if maintenance and decision in ['text_owner','images_owner','content_due'] and not re.search(r'\b(copy|text|images?|photos?|photographs?)\b',source,re.I): continue
        if decision=='behaviour' and any(i.get('kind')=='exclusion' and i['status']=='Confirmed' and re.search(r'\bnew features\b',i['quote'],re.I) for i in items): continue
        if nonsoftware and decision=='scope_details' and any(i['slot']=='scope' and i['status']=='Confirmed' for i in items): continue
        if writing and decision in ['text_owner','images_owner']: continue
        if nonsoftware and decision in ['text_owner','images_owner','content_due']: continue
        # Supplied design files already settle visual assets for a prototype.
        if decision=='images_owner' and any(i['status']=='Confirmed' and re.search(r'\b(?:supplied|provide\w*)\s+(?:Figma|designs?|brand guide)\b',i['quote'] or '',re.I) for i in items): continue
        group = [i for i in items if i['slot']==slot and i.get('kind')!='exclusion']
        # Broad ambiguity is already visible; specific missing subdecisions can
        # still coexist with known facts within the same category.
        if any(re.search(pattern,i['quote'] or '',re.I) for i in group): continue
        if slot=='features' and any(i['slot']=='booking' and i['status']=='Confirmed' for i in items): continue
        if decision=='behaviour' and any(i['slot']=='features' and i['status']=='Confirmed' and re.search(r'\bkeyboard navigation\b',i['quote'],re.I) for i in items): continue
        items.append({'id':uid('missing',decision),'text':title,'quote':None,'status':'Missing','kind':'decision','slot':slot,'reason':'This decision is not stated in the verified evidence. Review whether it applies.','question':question,'start':None,'end':None})
    if nonsoftware and not writing:
        content = [i for i in items if i['slot']=='content' and i.get('quote')]
        for decision,title,question,pattern in [
            ('source_materials','Source materials','Who supplies the source files or materials?',r'\b(suppl\w*|provid\w*)\b'),
            ('materials_due','Source materials delivery date','By what date will the source files or materials be available?',r'\b(by|before|on)\s+\d|\b\d{4}-\d{2}-\d{2}\b')]:
            if any(re.search(pattern,i['quote'],re.I) for i in content): continue
            items.append({'id':uid('missing',decision),'text':title,'quote':None,'status':'Missing','kind':'decision','slot':'content','reason':'Source materials need agreement for this project.','question':question,'start':None,'end':None})
    questions = questions_for(items)
    # Browsers index strings in UTF-16 units, Python in Unicode code points.
    # Convert only at the API boundary so emoji never shift highlighted evidence.
    for item in items:
        if item['start'] is not None:
            item['start'] = len(source[:item['start']].encode('utf-16-le')) // 2
            item['end'] = len(source[:item['end']].encode('utf-16-le')) // 2
    return {'source': source, 'items': items, 'rejected': rejected, 'questions': questions[:7], 'all_questions': questions, 'extraction': extraction.model_dump(), 'brief':assemble_brief(items), 'provider': provider, 'notice': 'Exact quotes verify provenance, not meaning. Review all labels and conditions before sharing.'}
