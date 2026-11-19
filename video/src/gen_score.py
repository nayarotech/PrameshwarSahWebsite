"""Writes src/score-full.abc and src/score-teaser.abc (ABC notation, performed by `om sound`).

Music world: lyrical piano and strings, D major, 72 bpm, 4/4 (one bar = 3.333 s). Restrained and warm:
a four-note rising motif (D–E–F#–A) opens the film, returns at the title, is carried by the strings at the
closing peak and ends the film on the piano as a sonic signature. Each section label in the film sits on a
bar line, and every section starts with a `!mark:<scene>!`, so the score lands exactly on the picture.

Run:  python3 src/gen_score.py   (then node build.mjs)
"""
from pathlib import Path

HERE = Path(__file__).parent
NAMES = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B']


def abc(m):
    """MIDI note → ABC pitch (key of C, explicit accidentals). 60 = C, 72 = c."""
    n = NAMES[m % 12]
    octv = m // 12 - 1
    if octv >= 5:
        return n.replace(n[-1], n[-1].lower()) + "'" * (octv - 5)
    return n + ',' * (4 - octv)


def chord(ms, d):
    return '[' + ''.join(abc(m) for m in ms) + ']' + str(d)


# chord → bass root (around octave 2), close triad (around octave 4), LH arpeggio root (octave 3), third type
CH = {
    'D':   (38, [62, 66, 69], 50, 4),
    'Bm':  (47, [59, 62, 66], 47, 3),
    'G':   (43, [59, 62, 67], 43, 4),
    'A':   (45, [61, 64, 69], 45, 4),
    'Asus': (45, [62, 64, 69], 45, 5),
    'A/C#': (37, [61, 64, 69], 49, 3),
    'Em':  (40, [59, 64, 67], 52, 3),
    'G/D': (38, [59, 62, 67], 50, 5),
}


def arp(name):
    """Piano left hand: an open, flowing eight-note arpeggio."""
    _, _, r, t = CH[name]
    if name == 'A/C#':
        seq = [49, 57, 61, 64, 69, 64, 61, 57]
    elif name == 'G/D':
        seq = [50, 55, 59, 62, 67, 62, 59, 55]
    else:
        third = r + 12 + (4 if t == 4 else 3 if t == 3 else 5)
        seq = [r, r + 7, r + 12, third, r + 19, third, r + 12, r + 7]
    return ' '.join(abc(m) for m in seq)


def half_chords(name):
    _, tri, r, _ = CH[name]
    return f'{abc(r)}2 {chord(tri, 2)} {abc(r + 7)}2 {chord(tri, 2)}'


def bars(text):
    return [b.strip() for b in text.strip().split('|') if b.strip()]


def write(path, title, sections, voices):
    """sections: list of (mark, n_bars); voices: list of (header, [bar strings])."""
    total = sum(n for _, n in sections)
    out = ['X:1', f'T:{title}', 'M:4/4', 'L:1/8', 'Q:1/4=72', 'K:D']
    for header, bs in voices:
        assert len(bs) == total, (header, len(bs), total)
        out.append(header)
        out.append(' | '.join(bs) + ' |')
    Path(path).write_text('\n'.join(out) + '\n')


def marked(bs, sections):
    """Put the section marks on the first bar of each section."""
    bs = list(bs)
    i = 0
    for mark, n in sections:
        bs[i] = f'!mark:{mark}! ' + bs[i]
        i += n
    return bs


def build(chords, sections, mel, mel_dyn, lh_mode, str_dyn, cello, pizz_on, harp_on, horn_on, vln, title, path):
    n = len(chords)
    # pad: always there, very soft
    pad = [chord(CH[c][1], 8) for c in chords]
    pad[0] = '!pp! ' + pad[0]
    pad = marked(pad, sections)
    # piano RH (melody)
    rh = [(mel_dyn.get(i, '') + ' ' + m).strip() for i, m in enumerate(mel)]
    # piano LH
    lh = []
    for i, c in enumerate(chords):
        mode = lh_mode[i]
        if mode == 'arp':
            lh.append(arp(c))
        elif mode == 'half':
            lh.append(half_chords(c))
        elif mode == 'whole':
            lh.append(f'[{abc(CH[c][2])}{abc(CH[c][2] + 7)}]8')
        else:
            lh.append('z8')
    # strings: sustained harmony, an octave below the pad's triad, with dynamics per section
    st = []
    for i, c in enumerate(chords):
        d = str_dyn.get(i)
        if d is None:
            st.append('z8')
        else:
            st.append((d + ' ' if d else '') + chord([m - 12 for m in CH[c][1]], 8))
    # basses: roots from the moment the strings enter
    bs = [('z8' if st[i] == 'z8' else f'{abc(CH[c][0])}8') for i, c in enumerate(chords)]
    # celli melody (social section)
    ce = [cello.get(i, 'z8') for i in range(n)]
    # pizzicato pulse
    pz = []
    for i, c in enumerate(chords):
        if pizz_on(i):
            r = CH[c][2]
            pz.append(' '.join(abc(m) for m in [r, r + 7, r + 12, r + 7, r, r + 7, r + 12, r + 7]))
        else:
            pz.append('z8')
    # harp: rolled chords rising, two octaves
    hp = []
    for i, c in enumerate(chords):
        if harp_on(i):
            tri = CH[c][1]
            seq = [tri[0] - 12, tri[1] - 12, tri[2] - 12, tri[0], tri[1], tri[2], tri[0] + 12, tri[1] + 12]
            hp.append(' '.join(abc(m) for m in seq))
        else:
            hp.append('z8')
    # horns: warm fifths
    hn = [(f'[{abc(CH[c][2])}{abc(CH[c][2] + 7)}]8' if horn_on(i) else 'z8') for i, c in enumerate(chords)]
    # violins: the melody in the political build and the closing
    vl = [vln.get(i, 'z8') for i in range(n)]
    voices = [
        ('V:PAD inst=warmpad gain=0.32', pad),
        ('V:RH inst=piano role=melody gain=0.9', rh),
        ('V:LH inst=piano gain=0.55', lh),
        ('V:STR inst=strings gain=0.5', st),
        ('V:BAS inst=basses gain=0.55', bs),
        ('V:CEL inst=celli role=melody gain=0.8', ce),
        ('V:PZ inst=pizz gain=0.35', pz),
        ('V:HP inst=harp gain=0.4', hp),
        ('V:HN inst=horn gain=0.4', hn),
        ('V:VL inst=violins role=melody gain=0.6', vl),
    ]
    write(path, title, sections, voices)


# ---------------- full documentary: 55 bars ----------------
F_SECTIONS = [('open', 6), ('background', 8), ('business', 9), ('social', 9), ('development', 7), ('political', 7), ('closing', 6), ('end', 3)]
F_CHORDS = ('D Bm G D Bm G '                       # open + title (bar 4 = 10 s)
            'D A/C# Bm G D A/C# G A '              # background
            'D G Bm A D G Em A Asus '              # business
            'Bm G D A Bm G Em A A '                # social
            'G D A Bm G D A '                      # development
            'Bm G D A Bm G A '                     # political
            'D A/C# Bm G Em A '                    # closing
            'D G/D D').split()                     # end card
F_MEL = bars('''
z2 d e ^f2 a2 | a4 ^f2 e2 | d6 z2 | z2 d e ^f2 a2 | b4 a2 ^f2 | g4 e4 |
^f4 e d e2 | e6 z2 | d2 ^c d ^f4 | d4 B4 | z2 d e ^f2 a2 | a2 g ^f e4 | d4 e2 g2 | ^f4 e4 |
a3 ^f a2 d'2 | b4 g4 | ^f3 d ^f2 b2 | a4 e4 | a3 ^f a2 d'2 | d'2 b2 g2 b2 | g4 e2 g2 | ^f2 e2 ^c2 e2 | d4 ^c4 |
z8 | z8 | z8 | z8 | z2 d' e' ^f'4 | z8 | z8 | z4 a4 | ^c'8 |
d2 g2 b4 | a4 ^f4 | e2 ^c2 e2 a2 | ^f6 d2 | g2 b2 d'4 | ^c'2 d'2 a4 | e4 ^f4 |
z8 | z8 | z8 | z8 | z8 | z8 | z8 |
d'2 e'2 ^f'2 a'2 | a'4 e'4 | ^f'2 d'2 b4 | b2 a2 g2 d'2 | e'2 ^f'2 g'4 | ^f'4 e'4 |
z2 d e ^f2 a2 | a4 g2 e2 | ^f8 |
''')
F_MEL_DYN = {0: '!mp!', 6: '!mp!', 14: '!mf!', 23: '!pp!', 32: '!mp!', 46: '!f!', 52: '!mp!'}
F_LH = (['whole'] * 3 + ['arp'] * 3 + ['arp'] * 8 + ['arp'] * 9 + ['whole'] * 9 + ['arp'] * 7 + ['half'] * 7 + ['arp'] * 6 + ['whole'] * 3)
F_STR = {}
for i in range(3, 6): F_STR[i] = '!p!' if i == 3 else ''
for i in range(6, 14): F_STR[i] = '!p!' if i == 6 else ''
for i in range(14, 23): F_STR[i] = '!mp!' if i == 14 else ''
for i in range(23, 32): F_STR[i] = '!pp!' if i == 23 else ''
for i in range(32, 39): F_STR[i] = '!mp!' if i == 32 else ''
for i in range(39, 46): F_STR[i] = '!mp! !crescendo(!' if i == 39 else ('!crescendo)!' if i == 45 else '')
for i in range(46, 52): F_STR[i] = '!ff!' if i == 46 else ('!diminuendo(!' if i == 50 else ('!diminuendo)!' if i == 51 else ''))
F_STR[52] = '!p!'; F_STR[53] = ''; F_STR[54] = ''
F_CELLO = dict(zip(range(23, 32), bars('''
!p! ^F,4 B,2 D2 | D4 B,4 | A,4 ^F,2 A,2 | E,6 z2 | ^F,4 B,2 D2 | E4 D2 B,2 | B,4 G,4 | A,4 ^C2 E2 | E8 |
''')))
F_VLN = dict(zip(range(39, 52), bars('''
!mp! ^f4 d2 ^f2 | g6 b2 | a4 ^f2 d2 | e6 ^c2 | d2 ^f2 b4 | b2 a2 g4 | a6 z2 |
!ff! d2 e2 ^f2 a2 | a4 e4 | ^f2 d2 B4 | B2 A2 G2 d2 | e2 ^f2 g4 | ^f4 e4 |
''')))
build(F_CHORDS, F_SECTIONS, F_MEL, F_MEL_DYN, F_LH, F_STR, F_CELLO,
      pizz_on=lambda i: 14 <= i < 23 or 32 <= i < 39,
      harp_on=lambda i: i == 3 or 32 <= i < 39 or i in (46, 52),
      horn_on=lambda i: 39 <= i < 52,
      vln=F_VLN, title='Prameshwar Prasad Sah · documentary score', path=HERE / 'score-full.abc')

# ---------------- teaser: 18 bars (60 s) ----------------
T_SECTIONS = [('open', 4), ('business', 3), ('social', 4), ('development', 2), ('political', 2), ('closing', 3)]
T_CHORDS = 'D Bm G A D G A Bm G D A G A Bm A D G/D D'.split()
T_MEL = bars('''
z2 d e ^f2 a2 | b4 a2 ^f2 | g4 e4 | ^f4 e4 |
a3 ^f a2 d'2 | b4 g4 | ^f2 e2 ^c2 e2 |
z8 | z8 | z2 d' e' ^f'4 | z4 a4 |
d2 g2 b4 | ^c'2 e'2 a4 |
z8 | z8 |
d'2 e'2 ^f'2 a'2 | a'4 g'2 e'2 | ^f'8 |
''')
T_MEL_DYN = {0: '!mp!', 4: '!mf!', 7: '!p!', 11: '!mp!', 15: '!f!'}
T_LH = ['arp'] * 4 + ['arp'] * 3 + ['whole'] * 4 + ['arp'] * 2 + ['half'] * 2 + ['arp'] * 3
T_STR = {i: '' for i in range(18)}
T_STR[0] = '!p!'; T_STR[4] = '!mp!'; T_STR[7] = '!p!'; T_STR[11] = '!mp!'; T_STR[13] = '!mp! !crescendo(!'; T_STR[14] = '!crescendo)!'; T_STR[15] = '!f!'
T_CELLO = dict(zip(range(7, 11), bars('!mp! ^F,4 B,2 D2 | D4 B,4 | A,4 ^F,2 A,2 | E,6 z2 |')))
T_VLN = dict(zip(range(13, 18), bars('!mp! d2 ^f2 b4 | a6 z2 | !f! d2 e2 ^f2 a2 | a4 g2 e2 | ^f8 |')))
build(T_CHORDS, T_SECTIONS, T_MEL, T_MEL_DYN, T_LH, T_STR, T_CELLO,
      pizz_on=lambda i: 4 <= i < 7 or 11 <= i < 13,
      harp_on=lambda i: i in (0, 11, 12, 15),
      horn_on=lambda i: 13 <= i < 18,
      vln=T_VLN, title='Prameshwar Prasad Sah · teaser score', path=HERE / 'score-teaser.abc')
print('wrote score-full.abc and score-teaser.abc')
