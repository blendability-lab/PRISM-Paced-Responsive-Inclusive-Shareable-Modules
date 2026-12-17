"""Write the quick notes Word file (../out/downloads/<FN>_Quick_Notes.docx). run.py converts it to a tagged PDF."""
import os
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
NAVY=RGBColor(0x00,0x1E,0x62); RED=RGBColor(0xB0,0x00,0x29)
d=Document()
for s in d.sections: s.left_margin=s.right_margin=Inches(0.8); s.top_margin=s.bottom_margin=Inches(0.7)
st=d.styles['Normal']; st.font.name='Arial'; st.font.size=Pt(11); st.element.rPr.rFonts.set(qn('w:eastAsia'),'Arial')
st.paragraph_format.space_after=Pt(4); st.paragraph_format.line_spacing=1.15
for name,size in [('Heading 1',22),('Heading 2',15),('Heading 3',12.5),('Heading 4',11),('Title',22),('Subtitle',12)]:
    h=d.styles[name]; h.font.name='Arial'; h.font.size=Pt(size); h.font.bold=True; h.font.color.rgb=NAVY
    rpr=h.element.get_or_add_rPr(); rf=rpr.find(qn('w:rFonts'))
    if rf is None: rf=OxmlElement('w:rFonts'); rpr.append(rf)
    for a in ('w:ascii','w:hAnsi','w:cs','w:eastAsia'): rf.set(qn(a),'Arial')
    for a in ('w:asciiTheme','w:hAnsiTheme','w:cstheme','w:eastAsiaTheme'):
        if rf.get(qn(a)) is not None: del rf.attrib[qn(a)]
    h.paragraph_format.space_before=Pt(10 if name!='Heading 1' else 0); h.paragraph_format.space_after=Pt(4)
cp=d.core_properties; import json as _j; _M=_j.load(open('meta.json')); cp.title='Quick Notes: '+_M['title']; cp.subject=_M['subject']; cp.author=_M.get('author') or os.environ.get('EXPLAINER_AUTHOR',''); cp.language='en-US'
def H(t,l=2): d.add_heading(t,level=l)
def P(*runs):
    p=d.add_paragraph()
    for t in runs:
        if isinstance(t,tuple): r=p.add_run(t[0]); r.bold=True
        else: p.add_run(t)
    return p
def B(*runs,style='List Bullet'):
    p=P(*runs); p.style=d.styles[style]; return p
def TBL(rows,cap,fs=9.5):
    t=d.add_table(rows=len(rows),cols=len(rows[0])); t.style='Table Grid'; t.alignment=WD_TABLE_ALIGNMENT.CENTER
    for i,row in enumerate(rows):
        for j,v in enumerate(row):
            c=t.cell(i,j); c.text=''; r=c.paragraphs[0].add_run(v); r.bold=(i==0 or j==0); r.font.size=Pt(fs)
            if i==0:
                shd=OxmlElement('w:shd'); shd.set(qn('w:val'),'clear'); shd.set(qn('w:color'),'auto'); shd.set(qn('w:fill'),'E6EAF3'); c._tc.get_or_add_tcPr().append(shd)
    for row in t.rows:
        cs=OxmlElement('w:cantSplit'); cs.set(qn('w:val'),'true'); row._tr.get_or_add_trPr().append(cs)
    trPr=t.rows[0]._tr.get_or_add_trPr(); th=OxmlElement('w:tblHeader'); th.set(qn('w:val'),'true'); trPr.append(th)
    tblPr=t._tbl.tblPr; cp_=OxmlElement('w:tblCaption'); cp_.set(qn('w:val'),cap); tblPr.append(cp_)
    return t
import json
M=json.load(open('meta.json'))
d.add_heading('Quick Notes: '+M['title'],level=1)
p=d.add_paragraph(); r=p.add_run('Goes with the narrated explainer  |  '+M['tco']); r.font.size=Pt(10); r.font.color.rgb=RGBColor(0x34,0x33,0x33)
H('The goal')
P(M['goal']+' By the end, you will be able to:')
for t in M['obj']: B(t,style='List Number')
P(('The question to carry: ',),M['carry'])
for b in M['notes']:
    k=b[0]
    if k=='H': H(b[1])
    elif k=='P': P(b[1])
    elif k=='T': P((b[1],),b[2])
    elif k=='N':
        for t in b[1]: B(t,style='List Number')
    elif k=='B':
        for t in b[1]: B(t)
    elif k=='TBL': TBL(b[1],b[2],b[3] if len(b)>3 else 9.5); d.add_paragraph()
H('References',3)
from refs import REFS
for a,ti,b in REFS:
    p=d.add_paragraph(); p.paragraph_format.left_indent=Inches(0.4); p.paragraph_format.first_line_indent=Inches(-0.4)
    for txt,it in ((a,0),(ti,1),(b,0)):
        r=p.add_run(txt); r.italic=bool(it); r.font.size=Pt(10)
rpr=d.styles['Normal'].element.get_or_add_rPr(); lang=OxmlElement('w:lang'); lang.set(qn('w:val'),'en-US'); rpr.append(lang)
d.save('../out/downloads/'+M['FN']+'_Quick_Notes.docx')
print('docx ok')
