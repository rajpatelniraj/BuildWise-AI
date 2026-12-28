from unittest import TestCase
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
import sqlite3
from contextlib import closing
from backend import main

class AccountTests(TestCase):
    def setUp(self):
        tmp=self.enterContext(TemporaryDirectory())
        self.enterContext(patch.object(main,'DB',Path(tmp)/'db.sqlite'))
        self.a=self.enterContext(TestClient(main.app))
        self.b=self.enterContext(TestClient(main.app))
        self.login={'username':'demo_a','password':'test-only-login'}
        self.a.post('/api/account/register',json=self.login)
        self.plan=dict(name='घर',mode='fixed',values=dict.fromkeys(main.KEYS,1),done=['site','foundation'],note='private')
    def test_isolation(self):
        self.b.post('/api/account/register',json=dict(self.login,username='demo_b'))
        self.assertEqual(self.a.post('/api/projects',json=self.plan).status_code,201)
        self.assertEqual(self.b.get('/api/dashboard').json(),[])
        self.assertEqual(self.b.get('/api/projects/1').status_code,404)
        self.assertEqual(self.b.put('/api/projects/1',json=dict(self.plan,revision=1)).status_code,409)
        self.assertEqual(self.b.delete('/api/projects/1?revision=1').status_code,409)
        self.assertEqual(self.b.post('/api/projects',json=self.plan).status_code,201)
        self.assertEqual(self.a.get('/api/dashboard').json()[0]['completed'],2)
        self.assertEqual(self.a.get('/api/projects/1').json()['plan']['note'],'private')
    def test_login(self):
        self.assertEqual(self.b.get('/api/projects').status_code,401)
        self.assertEqual(self.b.post('/api/account/login',json=self.login).status_code,200)
        self.assertEqual(self.b.get('/api/dashboard',headers={'X-BuildWise-User':'demo_b'}).status_code,401)
        self.b.post('/api/account/logout',json={})
        self.assertEqual(self.b.get('/api/dashboard').status_code,401)
    def test_admin(self):
        self.b.post('/api/account/register',json=dict(self.login,username='demo_b'))
        base='/api/account/admin/users'
        self.assertEqual(self.b.get(base).status_code,403)
        with closing(sqlite3.connect(main.DB)) as db,db:
            db.execute('UPDATE users SET admin=1 WHERE id=1')
        self.assertEqual(set(self.a.get(base).json()[0]),{'id','username','admin','active'})
        self.assertEqual(self.a.patch(base+'/1',json={'active':False}).status_code,409)
        self.assertTrue(self.a.patch(base+'/2',json={'active':False}).is_success)
        self.assertEqual(self.b.get('/api/dashboard').status_code,401)
        self.a.patch(base+'/2',json={'active':True})
        self.assertEqual(self.b.get('/api/dashboard').status_code,401)
    def test_invalid(self):
        for done in [['fake'],['roof','roof']]:
            self.assertEqual(self.a.post('/api/projects',json=dict(self.plan,done=done)).status_code,422)
        r=self.b.post('/api/account/register',json=dict(self.login,admin=True))
        self.assertEqual(r.status_code,422)
        self.assertNotIn(self.login['password'],r.text)
