import hashlib, io, re, unicodedata
import cv2 as cv
import numpy as np
import pymupdf
from PIL import Image, ImageOps
from flask import Flask, request, send_file, abort, jsonify
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.units import mm
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 48*1024**2
pdfmetrics.registerFont(TTFont("Print","static/DejaVuSans.ttf"))
aruco = cv.aruco.getPredefinedDictionary(cv.aruco.DICT_5X5_1000)
corners = [(32,32),(568,32),(568,816),(32,816)]
scale = 3
Image.MAX_IMAGE_PIXELS = 32_000_000

@app.get('/')
def home():
    return app.send_static_file('index.html')

def layout():
    letters = request.values.get('letters','')
    columns = request.values.get('cols',type=int)
    if columns not in (4,5,6,7) or not 1 <= len(letters) <= 400 or not letters.isprintable():
        abort(400)
    count = columns*(columns+1)
    salt = int(hashlib.sha256(f'{columns}{letters}'.encode()).hexdigest()[:8],16)
    return letters, columns, count, salt

def markers(page,salt):
    return [page, 25+salt%300, 325+salt//300%300,625+salt//90000%300]

def cells(letters,columns,count,page):
    w,h = 520/columns, 702/(columns+1)
    for i,ch in enumerate(letters[page*count:(page+1)*count]):
        yield ch,40+i%columns*w,82+i//columns*h,w,h

@app.get('/template')
def template():
    letters,cols,count,salt = layout()
    total = (len(letters)+count-1)//count
    out = io.BytesIO()
    doc = Canvas(out,pagesize=(210*mm,297*mm))
    doc.setTitle("Pismak")
    for page in range(total):
        doc.scale(210*mm/600,297*mm/848)
        for (x,y),code in zip(corners,markers(page,salt)):
            pattern = cv.aruco.generateImageMarker(aruco,code,7)
            for row,col in zip(*np.where(pattern==0)):
                doc.rect(x-14+4*col,848-y+10-4*row,4.05,4.05,fill=1,stroke=0)
        doc.setFont('Print',20)
        doc.drawString(62,809,'Pismak')
        doc.setFont('Print',13)
        doc.drawRightString(538,811,f'Szablon pisma   •   {page+1} / {total}')
        for ch,x,y,w,h in cells(letters,cols,count,page):
            doc.setStrokeGray(.67)
            doc.setLineWidth(.9)
            doc.rect(x,848-y-h,w,h)
            doc.setFillGray(.12)
            doc.setFont('Print',h*.155)
            doc.drawString(x+5,848-y-h*.18,ch)
            doc.setStrokeGray(.79)
            for f in (.35,.56,.77):
                if f!=.77: doc.setDash(3,3)
                doc.line(x+3,848-y-h*f,x+w-3,848-y-h*f)
                doc.setDash()
        doc.setFont('Print',11)
        doc.drawCentredString(300,28,'Pisz ciemnym pisakiem. Zostaw odstęp od ramek i oznaczeń.')
        doc.showPage()
    doc.save()
    out.seek(0)
    return send_file(out,mimetype="application/pdf",download_name="Pismak.pdf",as_attachment=True)

def images():
    n=0
    for f in request.files.getlist('files'):
        raw=f.read()
        if raw.startswith(b'%PDF'):
            with pymupdf.open(stream=raw,filetype='pdf') as pdf:
                if n+len(pdf)>20: raise ValueError
                for p in pdf:
                    n+=1
                    factor=2700/max(p.rect.width,p.rect.height)
                    px=p.get_pixmap(matrix=pymupdf.Matrix(factor,factor),colorspace=pymupdf.csGRAY)
                    yield np.frombuffer(px.samples,np.uint8).reshape(px.height,px.width)
        else:
            n+=1
            if n>20: raise ValueError
            with Image.open(io.BytesIO(raw)) as im:
                if im.width*im.height>32000000: raise ValueError
                im.thumbnail((3300,3300))
                yield np.array(ImageOps.exif_transpose(im).convert('L'))

def align(gray,salt,total):
    boxes,ids,_=cv.aruco.ArucoDetector(aruco).detectMarkers(gray)
    if ids is None: return None
    points={int(i):b[0].mean(axis=0) for i,b in zip(ids.flatten(),boxes)}
    for page in range(total):
        codes=markers(page,salt)
        if all(i in points for i in codes):
            mat=cv.getPerspectiveTransform(np.float32([points[i] for i in codes]),np.float32(corners)*scale)
            return page,cv.warpPerspective(gray,mat,(600*scale,848*scale))

def trace(tile):
    h,w=tile.shape
    bg=cv.morphologyEx(tile,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(41,41)))
    ink=cv.divide(tile,bg,scale=255)<155
    ink[:int(.22*h)]=False
    ink[int(.96*h):]=False
    ink[:,:int(.04*w)]=False
    ink[:,int(.96*w):]=False
    mask=cv.medianBlur(ink.astype('uint8'),3)
    paths,_=cv.findContours(mask,cv.RETR_TREE,cv.CHAIN_APPROX_SIMPLE)
    paths=[cv.approxPolyDP(p,.75,True)[:,0] for p in paths if cv.contourArea(p)>h*h*.00028]
    if not paths: return
    left=np.vstack(paths)[:,0].min()
    factor=1450/h
    pen=TTGlyphPen(None)
    for path in paths:
        for i,(x,y) in enumerate(path[::-1]):
            point=(round(55+(x-left)*factor),round((.77*h-y)*factor))
            (pen.lineTo if i else pen.moveTo)(point)
        pen.closePath()
    glyph=pen.glyph()
    glyph.recalcBounds({})
    return glyph,(glyph.xMax+55,glyph.xMin)

def font(data,name):
    fb=FontBuilder(1000,isTTF=True)
    blank=TTGlyphPen(None).glyph()
    glyphs={'.notdef':blank,'space':blank}
    metrics={'.notdef':(500,0),'space':(330,0)}
    cmap={32:'space'}
    for ch,(g,m) in data.items():
        key=f'uni{ord(ch):04X}'
        glyphs[key],metrics[key],cmap[ord(ch)]=g,m,key
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=850,descent=-300)
    ps=re.sub('[^A-Za-z0-9]','',unicodedata.normalize('NFKD',name)) or 'Pismak'
    fb.setupNameTable(dict(familyName=name,styleName='Regular',fullName=name,psName=ps+'-Regular'))
    fb.setupOS2(sTypoAscender=850,sTypoDescender=-300,usWinAscent=850,usWinDescent=300)
    fb.setupPost()
    result=io.BytesIO()
    fb.save(result)
    result.seek(0)
    return result

@app.post('/font')
def convert():
    letters,cols,count,salt=layout()
    name=''.join(c for c in request.form.get('name','') if c.isalnum() or c==' ')[:40].strip() or 'Pismak'
    data={}
    try:
        for img in images():
            match=align(img,salt,(len(letters)+count-1)//count)
            if match is None:
                return jsonify(error='Sprawdź, czy widać wszystkie cztery znaczniki i czy ustawienia odpowiadają pobranemu szablonowi.'),400
            page,sheet=match
            for ch,x,y,w,h in cells(letters,cols,count,page):
                result=trace(sheet[round(y*scale):round((y+h)*scale),round(x*scale):round((x+w)*scale)])
                if result: data[ch]=result
    except (ValueError,OSError,RuntimeError,cv.error,Image.DecompressionBombError):
        return jsonify(error='Sprawdź pliki. Użyj do 20 stron PDF lub zdjęć JPG/PNG do 32 Mpix.'),400
    if not data: return jsonify(error='Brak odręcznych znaków. Wypełnij pola ciemnym pisakiem.'),400
    response=send_file(font(data,name),mimetype='font/ttf',download_name="Pismak.ttf",as_attachment=True)
    response.headers['X-Glyphs']=','.join(str(ord(ch)) for ch in data)
    response.headers['Cache-Control']='no-store'
    return response

if __name__=='__main__':
    app.run(host='0.0.0.0',port=3000)
