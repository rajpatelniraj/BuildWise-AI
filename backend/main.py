"""Per-account BuildWise project store."""
from contextlib import asynccontextmanager, closing
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
from pathlib import Path
from typing import Literal
import os
import sqlite3

from . import accounts
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import mimetypes
mimetypes.add_type("text/javascript", ".mjs")
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.middleware.trustedhost import TrustedHostMiddleware

ROOT = Path(__file__).resolve().parents[1]
DB = Path(os.getenv("BUILDWISE_DB", ROOT / "data/buildwise.sqlite3"))
KEYS = (['width','length','area','budget'] +
        [f'{p}{i}' for i in range(5) for p in 'qrab'] +
        ['labour','other','trips','fare','extra','aL','aO','aT','bL','bO','bT'])

class Model(BaseModel):
    model_config = ConfigDict(extra='forbid',str_strip_whitespace=True,allow_inf_nan=False)

class Expense(Model):
    date: date
    item: str = Field(min_length=1,max_length=60)
    amount: Decimal = Field(gt=0,le=10**9,decimal_places=2)

STAGES=['site','foundation','structure','walls','roof','plumbing','electrical','finishing']

class Plan(Model):
    done: list[Literal['site','foundation','structure','walls','roof','plumbing','electrical','finishing']] = Field(default_factory=list,max_length=8)
    target: date | None = None
    note: str = Field(default='',max_length=300)

    @field_validator('done')
    @classmethod
    def unique(cls,done):
        if len(done)!=len(set(done)):
            raise ValueError('Duplicate stage')
        return done

    name: str = Field(min_length=1,max_length=70)
    mode: Literal['factor','fixed']
    values: dict[str,Decimal]
    expenses: list[Expense] = Field(default_factory=list,max_length=3000)

    @field_validator('values')
    @classmethod
    def check(cls,v):
        if set(v)!=set(KEYS) or any(x<0 or x>10**9 for x in v.values()):
            raise ValueError("Please supply all fields in the permitted range")
        if min(v['width'],v['length'],v['area'])<Decimal('.01') or v['extra']>100 or v['trips']%1:
            raise ValueError("Check area, trips and reserve")
        return v

class Update(Plan):
    revision: int = Field(ge=1,strict=True)

def estimate(plan):
    v=plan.values
    totals=dict.fromkeys('rab',Decimal(0))
    quantities=[]
    for i in range(5):
        qty=v[f'q{i}']*(v['area'] if plan.mode=='factor' else 1)
        qty=qty.quantize(Decimal('.00000001'),rounding=ROUND_HALF_UP)
        if i in (0,2):
            qty=qty.to_integral_value(rounding=ROUND_CEILING)
        quantities.append(qty)
        for key in totals:
            totals[key]+=qty*v[f'{key}{i}']
    base=totals['r']+v['labour']+v['other']+v['trips']*v['fare']
    for k in 'ab':
        totals[k]+=sum(v[k+p] for p in 'LOT')
    total=base*(1+v['extra']/100)
    paid=sum((e.amount for e in plan.expenses),Decimal(0))
    return dict(quantities=quantities,estimate=total,contractorA=totals['a'],
                contractorB=totals['b'],paid=paid,remaining=v['budget']-paid)

@asynccontextmanager
async def lifespan(app):
    DB.parent.mkdir(exist_ok=True,parents=True)
    with closing(sqlite3.connect(DB)) as db,db:
        accounts.setup(db)
        db.execute("""CREATE TABLE IF NOT EXISTS owned_projects(
           id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER NOT NULL REFERENCES users(id), name TEXT COLLATE NOCASE,
           body TEXT NOT NULL, revision INTEGER DEFAULT 1, updated TEXT NOT NULL, UNIQUE(owner,name))""")
    yield

app=FastAPI(title='BuildWise AI',version='7.0',lifespan=lifespan,docs_url=None,redoc_url=None)
account_api,current=accounts.routes(lambda:DB)
app.include_router(account_api)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=['localhost','127.0.0.1','testserver'])

@app.middleware('http')
async def local(request:Request,call_next):
    if request.headers.get('origin') not in (None,'http://'+request.headers.get('host','')):
        return Response(status_code=403)
    if request.method in ('POST','PUT') and request.headers.get('content-type','').split(';')[0]!='application/json':
        return Response(status_code=415)
    response=await call_next(request)
    response.headers['Cache-Control']='no-store'
    response.headers['X-Frame-Options']='SAMEORIGIN' if request.url.path in ('/assets/drawing/index.html','/assets/quote/index.html') else 'DENY'
    return response

@app.get('/')
def home():
    return FileResponse(ROOT/'frontend/index.html')

app.mount('/assets',StaticFiles(directory=ROOT/'frontend'),name='assets')

@app.get('/api/health')
def health():
    return {'app':'buildwise-v7'}

@app.post('/api/estimate')
def preview(body:Plan):
    return dict(plan=body,summary=estimate(body))

@app.get('/api/projects')
def projects(user=Depends(current)):
    with closing(sqlite3.connect(DB)) as db:
        return [dict(id=i,name=n,revision=r,updated=u) for i,n,r,u in
                db.execute('SELECT id,name,revision,updated FROM owned_projects WHERE owner=? ORDER BY updated DESC',(user['id'],))]

@app.get('/api/projects/{pid}')
def lookup(pid:int,user=Depends(current)):
    with closing(sqlite3.connect(DB)) as db:
        row=db.execute('SELECT body,revision,updated FROM owned_projects WHERE id=? AND owner=?',(pid,user['id'])).fetchone()
    if not row:
        raise HTTPException(404,'missing')
    plan=Plan.model_validate_json(row[0])
    return dict(id=pid,revision=row[1],updated=row[2],plan=plan,summary=estimate(plan))

def write(plan,owner,pid=None,revision=0):
    stamp=datetime.now(timezone.utc).isoformat()
    args=(plan.name,plan.model_dump_json(),stamp)
    try:
        with closing(sqlite3.connect(DB)) as db,db:
            if pid is None:
                pid=db.execute('INSERT INTO owned_projects(name,body,updated,owner) VALUES(?,?,?,?)',(*args,owner)).lastrowid
            elif not db.execute('UPDATE owned_projects SET name=?,body=?,updated=?,revision=revision+1 WHERE id=? AND revision=? AND owner=?',
                                (*args,pid,revision,owner)).rowcount:
                raise HTTPException(409,'stale')
    except sqlite3.IntegrityError:
        raise HTTPException(409,'duplicate')
    return dict(id=pid,revision=revision+1,updated=stamp,summary=estimate(plan))

@app.post('/api/projects',status_code=201)
def create(body:Plan,user=Depends(current)):
    return write(body,user['id'])

@app.put('/api/projects/{pid}')
def update(pid:int,body:Update,user=Depends(current)):
    return write(Plan(**body.model_dump(exclude={'revision'})),user['id'],pid,body.revision)

@app.delete('/api/projects/{pid}')
def remove(pid:int,revision:int,user=Depends(current)):
    with closing(sqlite3.connect(DB)) as db,db:
        if not db.execute('DELETE FROM owned_projects WHERE id=? AND revision=? AND owner=?',(pid,revision,user['id'])).rowcount:
            raise HTTPException(409,'stale')
    return {'deleted':True}

from .workflow import analyze

@app.post('/api/analyze')
def report(body:Plan):
    return analyze(body.values,estimate(body),len(body.expenses))


@app.get('/api/dashboard')
def dashboard(user=Depends(current)):
    results=[]
    with closing(sqlite3.connect(DB)) as db:
        for pid,body,updated in db.execute('SELECT id,body,updated FROM owned_projects WHERE owner=? ORDER BY updated DESC',(user['id'],)):
            plan=Plan.model_validate_json(body)
            paid=sum((e.amount for e in plan.expenses),Decimal(0))
            results.append(dict(id=pid,name=plan.name,budget=plan.values['budget'],paid=paid,
                                completed=len(plan.done),stages=len(STAGES),target=plan.target,updated=updated))
    return results

from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.responses import JSONResponse

@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    if request.url.path.startswith('/api/account/'):
        return JSONResponse({'detail':'Invalid account input'},status_code=422)
    return await request_validation_exception_handler(request,exc)
