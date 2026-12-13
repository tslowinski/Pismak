import io
import unittest
import cv2 as cv
import numpy as np
import pymupdf
from fontTools.ttLib import TTFont
from app import app

class TestFont(unittest.TestCase):
    def setUp(self):
        self.client=app.test_client()
        self.params=dict(letters=''.join(c.upper()+c for c in 'abcdefghijklmnopqrstuvwxyząćęłńóśźż')+'0123456789',cols='5')
        self.pdf=self.client.get('/template',query_string=self.params).data

    def send(self,content):
        return self.client.post('/font',data={**self.params,'files':(io.BytesIO(content),'scan.pdf')})

    def test_blank(self):
        r=self.send(self.pdf)
        self.assertEqual(r.status_code,400,r.data[:100])
        self.assertIn('Brak',r.json['error'])

    def test_scan(self):
        with pymupdf.open(stream=self.pdf,filetype='pdf') as doc:
            self.assertEqual(len(doc),3)
            for i,ch in [(0,'A'),(2,'Ń')]:
                page=doc[i]
                page.insert_text((68,170),ch,fontname='dejavu',fontfile='static/DejaVuSans.ttf',fontsize=56)
            r=self.send(doc.tobytes())
            self.assertEqual(r.status_code,200,r.data[:200])
            font=TTFont(io.BytesIO(r.data))
            self.assertEqual(set(font.getBestCmap()),{32,65,ord('Ń')})
            self.assertEqual(font['glyf']['uni0143'].numberOfContours,2)
            px=doc[0].get_pixmap(matrix=pymupdf.Matrix(3,3),colorspace=pymupdf.csGRAY)
            img=np.frombuffer(px.samples,np.uint8).reshape(px.height,px.width)
            h,w=img.shape
            mat=cv.getPerspectiveTransform(np.float32([(0,0),(w,0),(w,h),(0,h)]),np.float32([(72,95),(w-90,0),(w,h),(10,h-160)]))
            img=cv.warpPerspective(img,mat,(w,h),borderValue=100)
            r=self.send(cv.imencode('.jpg',cv.rotate(img,cv.ROTATE_90_CLOCKWISE))[1].tobytes())
            self.assertEqual(r.status_code,200,r.data[:200])
            self.assertEqual(set(TTFont(io.BytesIO(r.data)).getBestCmap()),{32,65})

if __name__=='__main__':
    unittest.main()
