from unittest import TestCase
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend import main

class GraphTests(TestCase):
    def setUp(self):
        tmp=self.enterContext(TemporaryDirectory())
        self.enterContext(patch.object(main,'DB',Path(tmp)/'test.db'))
        self.client=self.enterContext(TestClient(main.app))
        self.client.post("/api/account/register",json={"username":"test_user","password":"test-password-only"})
        self.v=dict.fromkeys(main.KEYS,1)
        self.plan=dict(name='घर',mode='fixed',values=self.v,expenses=[])

    def report(self):
        response=self.client.post('/api/analyze',json=self.plan)
        self.assertEqual(response.status_code,200)
        return response.json()

    def test_totals(self):
        self.plan['mode']='factor'
        self.v.update(area=900,q0=.4,q1=3.5,q2=8,q3=1.5,q4=1.2,extra=5,
                      aL=250000,bO=452000,aT=25,trips=8,fare=2400,r0=390,a0=410,b0=385)
        got=self.report()
        expected=self.client.post('/api/estimate',json=self.plan).json()['summary']
        self.assertEqual(len(got),5)
        self.assertEqual([r['qty'] for r in got['materials']['rows']],expected['quantities'])
        self.assertEqual(got['budget']['total'],expected['estimate'])
        for row in got['offers']['rows']:
            self.assertEqual(row['total'],expected['contractor'+row['label']])
        self.assertEqual(self.client.get('/api/projects').json(),[])

    def test_offer_increases(self):
        self.v.update(a0=30,aL=10,aT=20)
        a=self.report()['offers']['rows'][0]
        self.assertEqual([x['amount'] for x in a['increases']],[29,19,9])
        self.assertEqual(a['difference'],57)

    def test_equal(self):
        r=self.report()
        self.assertEqual(r['offers']['spread'],0)
        self.assertEqual(len(r['freight']['lowest']),3)

    def test_spending(self):
        self.v.update(budget=100)
        self.plan['expenses']=[dict(date='2026-12-28',item='test',amount=150)]
        r=self.report()
        self.assertEqual(r['spending']['left'],-50)
        self.assertEqual(r['spending']['percent'],150)
        self.assertGreater(r['budget']['gap'],0)

    def test_zero(self):
        self.v.update(budget=0,r2=0,trips=0)
        r=self.report()
        self.assertIsNone(r['spending']['percent'])
        self.assertTrue(r['freight']['check'])
        self.assertTrue(r['materials']['rows'][2]['check'])
