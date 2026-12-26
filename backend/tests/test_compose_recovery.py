from backend.engine import Extraction
from backend.review import ReviewAction, compose


def test_follow_up_can_replace_deadline_without_losing_original_evidence():
    old='Launch by 20 February 2027.'
    reply='Launch by 27 February 2027.'
    def proposal(quote):
        return dict(text=quote,quote=quote,status='Confirmed',slot='deadline',reason='Exact date')
    original=compose(old,Extraction(items=[proposal(old)]),[],'Gemini')
    source=old+'\n\nClient follow-up:\n'+reply
    updated=compose(source,Extraction(items=[proposal(old),proposal(reply)]),[
        ReviewAction(id=original['items'][0]['id'],action='omit')],'Gemini')
    deadlines=[i for i in updated['items'] if i['slot']=='deadline' and i.get('included',True)]
    assert len(deadlines)==1 and deadlines[0]['quote']==reply
    assert old in updated['source']
    assert updated['items'][0]['included'] is False


def test_rejected_recovered_phrase_stays_out_of_brief_and_questions():
    original = 'Build a website with three pages: Home, About and Contact.'
    launch = 'Launch by 27 February 2027.'
    follow_up = launch + ' Make it modern.'
    source = original + '\n\nClient follow-up:\n' + follow_up
    deadline = dict(text=launch, quote=launch, status='Confirmed', slot='deadline', reason='Exact date')
    scope = dict(text=original, quote=original, status='Confirmed', slot='scope', reason='Explicit scope')
    separate = compose(follow_up, Extraction(items=[deadline]), [], 'Gemini')
    combined = compose(source, Extraction(items=[scope, deadline]), [], 'Gemini')
    reply_item = next(item for item in separate['items'] if item['quote'] == 'modern')
    combined_item = next(item for item in combined['items'] if item['quote'] == 'modern')
    assert reply_item['id'] != combined_item['id']
    resolved = compose(source, Extraction(items=[scope, deadline]), [
        ReviewAction(id=combined_item['id'], action='omit'),
    ], 'Gemini')
    assert original in resolved['brief']
    assert launch in resolved['brief']
    assert 'modern' not in resolved['brief']
    assert all('modern' not in question['text'] for question in resolved['all_questions'])
    dismissed = next(item for item in resolved['items'] if item['id'] == combined_item['id'])
    assert dismissed['included'] is False
    assert resolved['source'][dismissed['start']:dismissed['end']] == 'modern'
