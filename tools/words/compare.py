"""python tools/words/compare.py SAVED_READ.txt   shows which words in the Google Doc differ from words.json"""
import json, re, sys, os
sys.stdout.reconfigure(encoding='utf-8')
t = json.load(open(sys.argv[1], encoding='utf-8'))['fileContent']; w = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'words.json'), encoding='utf-8')); got = {}
for l in t.split('\n'):
    c = [re.sub(r'\\(.)', r'\1', x.strip()) for x in l.strip().strip('|').split(' | ')]
    if l.startswith('|') and c[-1] in w: got[c[-1]] = c[-2]
for k, v in w.items():
    if re.sub(r'\s+', ' ', v['show']).strip() != got.get(k): print(k, v['files'], '\n  was:', v['show'], '\n  now:', got.get(k))
print(len(got), 'of', len(w), 'rows found')
