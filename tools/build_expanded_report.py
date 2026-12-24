from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import re
from pathlib import Path

doc=Document()
sec=doc.sections[0]; sec.top_margin=sec.bottom_margin=Inches(.85); sec.left_margin=sec.right_margin=Inches(1)
normal=doc.styles['Normal']; normal.font.name='Times New Roman'; normal.font.size=Pt(11); normal.paragraph_format.line_spacing=1.25; normal.paragraph_format.space_after=Pt(6)
for name,size in [('Title',20),('Heading 1',15),('Heading 2',12)]:
 s=doc.styles[name]; s.font.name='Times New Roman'; s.font.size=Pt(size); s.font.color.rgb=RGBColor(0,0,0); s.font.bold=True
footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
field=OxmlElement('w:fldSimple'); field.set(qn('w:instr'),'PAGE'); footer._p.append(field)
lines=Path('PROJECT_REPORT.md').read_text(encoding='utf-8-sig').splitlines(); i=0
while i<len(lines):
 line=lines[i].strip(); i+=1
 if not line: continue
 if line=='<!-- PAGEBREAK -->': doc.add_page_break(); continue
 if line.startswith('|'):
  rows=[line];
  while i<len(lines) and lines[i].strip().startswith('|'): rows.append(lines[i].strip()); i+=1
  rows=[r for r in rows if not re.match(r'^\|[\s:|\-]+\|$',r)]
  cells=[[c.strip() for c in r.strip('|').split('|')] for r in rows]
  t=doc.add_table(rows=0,cols=len(cells[0])); t.style='Table Grid'
  for n,row in enumerate(cells):
   c=t.add_row().cells
   for j,val in enumerate(row):
    c[j].text=val
    if n==0:
     for run in c[j].paragraphs[0].runs: run.bold=True
  continue
 if line.startswith('!['):
  path=re.search(r'\]\((.*?)\)',line).group(1); p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run().add_picture(path,width=Inches(5)); continue
 if line.startswith('# '):
  text=line[2:]; p=doc.add_paragraph(text,style='Title' if len(doc.paragraphs)==0 else 'Heading 1');
  if len(doc.paragraphs)==1: p.alignment=WD_ALIGN_PARAGRAPH.CENTER
  continue
 if line.startswith('## '): doc.add_paragraph(line[3:],style='Heading 2'); continue
 style='List Bullet' if line.startswith('- ') else None
 if style: line=line[2:]
 p=doc.add_paragraph(style=style)
 for part in re.split(r'(\*\*.*?\*\*)',line):
  r=p.add_run(part[2:-2] if part.startswith('**') and part.endswith('**') else part); r.bold=part.startswith('**') and part.endswith('**')
 if line.startswith('Figure ') or line.startswith('Table '): p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.runs[0].italic=True

doc.save('PROJECT_REPORT.docx')
