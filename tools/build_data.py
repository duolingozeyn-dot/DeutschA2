import json, sys
src, dst = sys.argv[1], sys.argv[2]
levels = []
for ln in open(src, encoding='utf-8'):
    ln = ln.rstrip('\n')
    if not ln.strip():
        continue
    if ln.startswith('#'):
        levels.append({'title': ln[1:].strip(), 'words': []})
        continue
    a, w, ru, s, sr = ln.split('|')
    levels[-1]['words'].append({'a': a, 'w': w, 'ru': ru, 's': s, 'sr': sr})
with open(dst, 'w', encoding='utf-8') as f:
    f.write('const LEVELS = ' + json.dumps(levels, ensure_ascii=False, indent=1) + ';\n')
print('levels', len(levels), 'words', sum(len(l['words']) for l in levels))
