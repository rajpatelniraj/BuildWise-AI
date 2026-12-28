"""Local deterministic construction cost analysis. No LLM or project persistence."""
from decimal import Decimal
from typing import TypedDict

from langgraph.graph import START, END, StateGraph
from langsmith import tracing_context

NAMES = ['सीमेंट','सरिया','ईंट','बालू','गिट्टी']
UNITS = ['बैग','kg','नग','घन फ़ुट','घन फ़ुट']

class State(TypedDict, total=False):
    values: dict
    summary: dict
    entries: int
    materials: dict
    freight: dict
    budget: dict
    offers: dict
    spending: dict

def materials(s):
    v=s['values']
    rows=[]
    for i,q in enumerate(s['summary']['quantities']):
        rates=[v[f'{x}{i}'] for x in 'rab']
        rows.append(dict(name=NAMES[i],qty=q,unit=UNITS[i],cost=q*rates[0],
                         check=bool(q and min(rates)==0)))
    return {'materials':dict(rows=rows,total=sum(r['cost'] for r in rows))}

def freight(s):
    v=s['values']
    costs={'स्थानीय':v['fare']*v['trips'],'A':v['aT'],'B':v['bT']}
    lowest=min(costs.values())
    return {'freight':dict(costs=costs,trips=v['trips'],fare=v['fare'],
                           lowest=[k for k,n in costs.items() if n==lowest],
                           spread=max(costs.values())-lowest,
                           check=min(costs.values())==0)}

def budget(s):
    v=s['values']
    base=s['materials']['total']+s['freight']['costs']['स्थानीय']+v['labour']+v['other']
    reserve=base*v['extra']/100
    return {'budget':dict(base=base,reserve=reserve,total=base+reserve,
                          gap=v['budget']-base-reserve,limit=v['budget'])}

def offers(s):
    v=s['values']
    rows=[]
    for x in ['a','b']:
        items=[(r['name'],r['qty']*(v[f'{x}{i}']-v[f'r{i}'])) for i,r in enumerate(s['materials']['rows'])]
        items += [('मज़दूरी',v[x+'L']-v['labour']),('अन्य',v[x+'O']-v['other']),
                  ('ढुलाई',s['freight']['costs'][x.upper()]-s['freight']['costs']['स्थानीय'])]
        diff=sum(n for _,n in items)
        rows.append(dict(label=x.upper(),total=s['budget']['base']+diff,difference=diff,
                         increases=[dict(name=k,amount=n) for k,n in sorted(items,key=lambda t:-t[1]) if n>0]))
    return {'offers':dict(rows=rows,spread=abs(rows[0]['total']-rows[1]['total']))}

def spending(s):
    paid=s['summary']['paid']
    limit=s['budget']['limit']
    return {'spending':dict(paid=paid,count=s['entries'],left=limit-paid,
                            above_estimate=max(Decimal(0),paid-s['budget']['total']),
                            percent=paid*100/limit if limit else None)}

graph=StateGraph(State)
for key,node in [('materials',materials),('freight',freight),('budget',budget),
                 ('offers',offers),('spending',spending)]:
    graph.add_node(key,node)
graph.add_edge(START,'materials')
graph.add_edge(START,'freight')
graph.add_edge(['materials','freight'],'budget')
graph.add_edge('budget','offers')
graph.add_edge('budget','spending')
graph.add_edge('offers',END)
graph.add_edge('spending',END)
pipeline=graph.compile()

def analyze(values,summary,entries):
    with tracing_context(enabled=False):
        state=pipeline.invoke(dict(values=values,summary=summary,entries=entries))
    return {key:state[key] for key in ['materials','budget','offers','freight','spending']}
