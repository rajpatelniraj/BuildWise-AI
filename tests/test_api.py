from unittest import TestCase
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend import main

class ProjectTests(TestCase):
    def setUp(self):
        tmp=self.enterContext(TemporaryDirectory())
        self.enterContext(patch.object(main,'DB',Path(tmp)/'db.sqlite'))
        self.c=self.enterContext(TestClient(main.app))
        self.c.post("/api/account/register",json={"username":"test_user","password":"test-password-only"})
        self.url='/api/projects'
        self.p=dict(name='घर',values=dict.fromkeys(main.KEYS,1),mode='fixed',expenses=[dict(date='2026-12-28',item='test',amount=1)])
    def test_crud(self):
        saved=self.c.post(self.url,json=self.p).json()
        u=self.url+'/'+str(saved['id'])
        self.assertEqual(self.c.get(u).json()['summary']['paid'],1)
        data=dict(self.p,revision=1,name='घर 2')
        self.assertEqual(self.c.put(u,json=data).json()['revision'],2)
        self.assertEqual(self.c.put(u,json=data).status_code,409)
        self.assertEqual(self.c.delete(u+'?revision=1').status_code,409)
        self.assertEqual(self.c.delete(u+'?revision=2').status_code,200)
        self.assertEqual(self.c.get(u).status_code,404)
    def test_duplicate(self):
        for code in [201,409]:
            self.assertEqual(self.c.post(self.url,json=self.p).status_code,code)
    def test_validation(self):
        for key,n in [('area',0),('other',-1),('trips',1.5),('extra',101)]:
            self.p['values'][key]=n
            self.assertEqual(self.c.post(self.url,json=self.p).status_code,422)
            self.p['values'][key]=1
    def test_estimate(self):
        self.p['mode']='factor'
        self.p['values'].update(area=3,q0=.45,extra=0)
        s=self.c.post('/api/estimate',json=self.p).json()['summary']
        self.assertEqual(s['quantities'],[2,3,3,3,3])
        self.assertEqual(s['estimate'],17)
        self.assertEqual(self.c.get(self.url).json(),[])
    def test_origin(self):
        self.assertEqual(self.c.post(self.url,json=self.p,headers={'Origin':'https://example.org'}).status_code,403)
