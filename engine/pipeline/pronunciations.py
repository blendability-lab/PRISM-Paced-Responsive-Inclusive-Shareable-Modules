"""Shared pronunciation fixes for the Kokoro narration voice.

Captions and on-screen text always keep the normal spelling. These fixes change
only what the voice is fed. There are three layers, applied in this order:

1. TEXT: plain find-and-replace respellings (abbreviations, numbers, names).
   Order matters: earlier entries run first.
2. WORDS: whole-word respellings (matched with \\b...\\b), for short
   acronyms that would otherwise match inside longer words.
3. PHONEMES: swaps on Kokoro's own phoneme string. Use these when a
   respelling still gets the stress wrong. To find the phonemes Kokoro makes
   for a word, run:  python pipeline/voicelib.py --phonemes "Catrone"
   CHECKS lists words whose default phonemes must appear before a swap, so a
   change in the phonemizer fails loudly instead of mispronouncing silently.

A module can add its own lists in modules/<slug>/pronunciations.py
(same names: TEXT, WORDS, PHONEMES, CHECKS). Module entries run before the
shared ones, so a module can override a shared fix.
"""

TEXT = [
    ('–', ' '), ('RBT', 'R B T'), ('ableism', 'able-ism'), ('50-minute', 'fifty-minute'),
    ('12-year-olds', 'twelve-year-olds'), ('Section 504', 'Section five oh four'),
    ('504 team', 'five oh four team'),
    ('ADA', 'A D A'), ('IDEA', 'I D E A'), ('minute-20', 'minute twenty'), ('CBS', 'C B S'),
    ('B. F. Skinner', 'B F Skinner'), ('John B. Watson', 'John B Watson'),
    ('Renée', 'Renay'), ('René', 'Renay'), ('Descartes', 'Day-kart'), ('AAC', 'A A C'),
    ('Ten a.m.', 'Ten A M'), ('ten a.m.', 'ten A M'), ('stimulus-stimulus', 'stimulus stimulus'),
    ('¡', ''),
    ('1:00 to 1:20', "one o'clock to one twenty"), ('1:20', 'one twenty'), ('1:12', 'one twelve'),
    ('1:00', "one o'clock"), ('0.15', 'zero point one five'), ('0.65', 'zero point six five'),
    ('0.30', 'zero point three oh'), ('0.27', 'zero point two seven'), ('0.25', 'zero point two five'),
    ('0.2 ', 'zero point two '), ('0.4', 'zero point four'), ('0.3 ', 'zero point three '),
    ('0.2.', 'zero point two.'), ('A.4', 'A point four'), ('A.5', 'A point five'), ('A.6', 'A point six'),
    ('2nd', 'second'), ('Tue ', 'Tuesday '), ('Tue:', 'Tuesday:'), ('min,', 'minutes,'), ('min ', 'minutes '),
    ('IRT', 'I R T'), ('MTS', 'M T S'), ('1:05', 'one oh five'), ('1:07:30', 'one oh seven thirty'),
    ('MSWO', 'M S W O'), ('%', ' percent'), (' AI ', ' A I '), ('FA ', 'F A '),
    ('40-hour', 'forty-hour'), ('a.m.', 'A M'), ('p.m.', 'P M'),
]

WORDS = [
    ('FCT', 'F C T'), ('DRA', 'D R A'), ('DRO', 'D R O'), ('DRI', 'D R I'), ('DRL', 'D R L'),
    ('ASL', 'A S L'), ('VB-MAPP', 'V B map'), ('BACB', 'B A C B'), ('CTA', 'C T A'),
    ('DCFS', 'D C F S'), ('DTT', 'D T T'),
    # RBT Task List item codes, read as "E one", "C three", and so on
    ('E.1', 'E one'), ('E.2', 'E two'), ('F.2', 'F two'), ('C.3', 'C three'), ('C.6', 'C six'),
]

# (Kokoro's phonemes, the phonemes we want)
PHONEMES = [
    ('dˈɛnɛɡɹi', 'dˈɛnɛɡɹiː'),        # Denegri (citation)
    ('sˈɪhɑːn', 'ʃˈiːɛn'),             # Cihon (citation): "shee-enn"
    ('kˈætɹoʊn', 'kətɹˈoʊni'),         # Catrone (citation): "kuh-TROH-nee"
    ('jɔːɹˈuːbə', 'jˈɔːɹʊbə'),          # Yoruba
    ('bˈiː ɐ sˈiː bˈiː', 'bˈiː ˈeɪ sˈiː bˈiː'),  # B A C B
]

CHECKS = {'Catrone': 'kˈætɹoʊn'}
