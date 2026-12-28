"""Lists every text people read or hear in the game, each with a short tag, for editing in a document.
python tools/words/extract.py   writes tools/words/words.json: tag -> [file, text as in the code, text as shown]"""
import re, glob, json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public'))
STR = re.compile(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|\"((?:[^\"\\\n]|\\.)*)\"")
SKIP = re.compile(r"ui-rounded|Emoji|btn |^ORBIT|^PITCH|^RADAR|^PWR|^Mm|YXZ|EXT_|^gl|Consolas|=>|^</|^<|\$\{q\.icon \|\||SFMono|BCDFGHJ|^s state|^AIR 04|^ZXY|can I walk|this is a pretend|^Enter$|^Escape$|^Space$|^Tab$|^Arrow|^Key|^Bearer|^Shift|^INPUT$|^BUTTON$|^GET$|^POST$|^Math|^Object|^NaN|^CANVAS$|^Date|^IMG$")
FILES = [('g','index.html'),('g2','play.html'),('lo','js/tv/lobby.js'),('ph','js/phone/main.js'),('me','js/phone/menus.js'),('pe','js/people.js'),('tr','js/tv/training.js'),('ya','js/yard.js'),('ca','js/tv/camp.js'),('in','js/tv/intro.js'),('st','js/tv/starmap.js'),('wo','js/worlds.js'),('vo','js/tv/voyage.js'),('fo','js/food.js'),('ap','js/tv/approach.js'),('en','js/tv/encounter.js'),('fk','js/folk.js'),('de','js/tv/descent.js'),('pl','js/tv/planet.js'),('wl','js/world.js'),('qu','js/tv/quests.js'),('si','js/signs.js'),('re','js/relics.js'),('cr','js/critters.js'),('ey','js/phone/eyes.js'),('wa','js/tv/walkabout.js'),('bi','js/tv/bigmap.js'),('be','js/tv/between.js'),('tb','js/tv/trouble.js'),('em','js/tv/emergency.js'),('fi','js/fittings.js'),('se','js/phone/seats.js'),('sc','js/tv/screens.js'),('vi','js/tv/victory.js'),('ho','js/tv/home.js'),('ma','js/tv/main.js')]
def reads(t):
    if len(t) > 240 or SKIP.search(t) or re.search(r'[{};=<]{2}|gl_|vec\d|px\b|rgba|url\(|^#|^\.|/js/|\.js', t): return False
    u = re.sub(r'\$\{[^}]*\}', ' X ', t)
    return bool(re.search(r"[A-Z][a-z’']+ [a-zA-Z]|[A-Z]{3,}|[a-z] [a-z]+ [a-z]+|^[A-Z][a-z’']+[!?.…,]*$|^[A-Z][A-Za-z’', ]* [A-Za-z’', ]+[!?.…]*$|^[A-Z][a-z]+-\d$", u))
def show(t):
    n = 0
    def f(m):
        nonlocal n; e = m[1]; n += 1
        return '{name}' if 'name' in e and 'r.name' not in e and 'n.name' not in e and 'S[' not in e and 'QUESTS' not in e else '{%d}' % n
    return re.sub(r'\$\{((?:[^{}]|\{[^}]*\})*)\}', f, t).replace("\\'", "'").replace('\\n', ' / ')
EMO = re.compile(r'^(?:[\u2190-\u21ff\u2300-\u27bf\u2b00-\u2bff\ufe0f\u200d\U0001f000-\U0001faff\s]|\{\d+\}(?=\s[A-Z]))+|[\u2190-\u21ff\u2300-\u27bf\u2b00-\u2bff\ufe0f\u200d\U0001f000-\U0001faff\s]+$')
TITLES = {'lo':'The first screen on the TV','ph':'Phone: joining and connection messages','me':'Phone: choosing your character','pe':'Character names and team colors','tr':'Training','ca':'Signs around the launch site','in':'The opening','st':'Choosing a planet','wo':'Planet names and descriptions','vo':'Life on board','fo':'Breakfast menu','ap':'Coming closer and scanning','en':'Meeting aliens, talking and fighting','fk':'Alien names, gifts and answers','de':'Landing','pl':'On a planet','wl':'On a planet: phone','qu':'Planet missions','si':'The riddles of the Wise One','re':'Ruins','cr':'Stowaway names','ey':'Phone: buttons and tools','be':'Takeoff, filling a tube, losing the ship','tb':'Stowaway trouble','em':'Catching the stowaway','fi':'Jobs and the five things Earth needs','se':'Phone: levers and buttons in the seats','sc':'Screens on the bridge','vi':'The ending and the medals','ma':'The menu on the TV'}
SCENES = {'on the ice world': 'On the planets', 'coming closer': 'Coming closer, and landing', 'leaving': 'Taking off', 'something got in': 'Stowaways', 'missions': 'Planet missions', 'somebody in space': 'Meeting aliens in space', 'gliding through space': 'Life on board'}
INTRO = '<h1>How to edit</h1><p>Change anything in the Words column. The changes go into the game from here.</p><ul><li>Leave the Tag column alone. It shows where the words belong in the game.</li><li>Curly brackets are filled in by the game: {name} is a player or an alien, and {1} is a number or another word. Keep them in the sentence, wherever they fit best.</li><li>Labels have little room, so keep them about as long as they are now. A slash means a new line.</li><li>To remove a line, write DELETE in its place.</li><li>The first part is spoken dialogue. The second part is everything written on the TV and the phones.</li></ul>'
if __name__ == '__main__':
    out, first, doc = {}, {}, [('h1', 'What people say')]
    L = open('js/lines.js', encoding='utf-8').read(); WHO = {'robin': 'Robin', 'okafor': 'Okafor', 'alien': 'Alien'}
    for row in L.split('\n'):
        c = re.match(r"  // (.*)", row)
        if c: h = c[1].split('.')[0]; h = SCENES.get(h, h[0].upper() + h[1:]); doc.append(('h', h)); continue
        m = re.match(r"  (\w+): \['(\w+)', (?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")\]", row)
        if m: t = m[3] or m[4]; assert m[1] not in out, m[1]; out[m[1]] = {'text': t, 'show': show(t), 'files': ['js/lines.js']}; who = WHO[m[2]]; f = re.match(r'folk_([a-z]+)_', m[1]); who = {'blub': 'Admiral Blub', 'inka': 'Madame Inka', 'pinch': 'Duke Pinch', 'wobble': 'Wobble Sisters', 'gloom': 'Captain Gloom', 'snips': 'Officer Snips'}[f[1]] if f else 'Any alien' if who == 'Alien' else who; doc.append((who, show(t), m[1]))
    doc.append(('h1', 'Labels and messages on the screens'))
    for k, f in FILES:
        if not os.path.exists(f): continue
        s = open(f, encoding='utf-8').read(); n = 0; rows = []
        s = re.sub(r'(?m)^\s*//.*$|(?<=[;{}] )// .*$', '', s)
        if k == 'cr': s = '\n'.join(re.findall(r"\['[^'\n]{1,6}', '([a-z][a-z ]+)'\]", s)); s = '\n'.join("'" + q + "'" for q in s.split('\n'))
        for m in STR.finditer(s):
            t = next(x for x in m.groups() if x is not None)
            if k != 'cr' and not reads(t): continue
            w = EMO.sub('', show(t)).strip()
            if len(w) < 2: continue
            if w in first: q = out[first[w]]; q['files'].append(f) if f not in q['files'] else 0; continue
            n += 1; tag = f'{k}{n}'; first[w] = tag; out[tag] = {'text': t, 'show': w, 'files': [f]}; rows.append((None, w, tag))
        if rows: doc += ([('h', TITLES[k])] if k in TITLES else []) + rows
    json.dump(out, open('../tools/words/words.json', 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=0)
    esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'); h = [INTRO]; kind = 0
    for d in doc + [('h1', '')]:
        if d[0] in ('h', 'h1'):
            if kind: h.append('</table>')
            kind = 0
            if d[1]: h.append(f"<{'h1' if d[0] == 'h1' else 'h2'}>{esc(d[1])}</{'h1' if d[0] == 'h1' else 'h2'}>")
            continue
        if not kind: kind = 1; h.append('<table border="1" style="width:100%;border-collapse:collapse"><tr style="background-color:#dfe8f7">' + ('<td style="width:20%"><b>Who</b></td><td style="width:64%"><b>Words</b></td>' if d[0] else '<td style="width:84%"><b>Words</b></td>') + '<td style="width:16%"><b>Tag</b></td></tr>')
        h.append('<tr>' + (f'<td>{esc(d[0])}</td>' if d[0] else '') + f'<td>{esc(d[1])}</td><td style="color:#8a8a8a;font-size:8pt">{d[2]}</td></tr>')
    open('../tools/words/words.html', 'w', encoding='utf-8', newline='\n').write('<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:11pt">' + '\n'.join(h) + '</body></html>'); print(len(out), 'texts')
