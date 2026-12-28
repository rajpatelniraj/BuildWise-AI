const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
function on(a,b,p){
 return Math.abs(orient(a,b,p))<1e-8&&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);
}
function crosses(a,b,c,d){
 return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||
  (orient(a,b,c)*orient(a,b,d)<0 && orient(c,d,a)*orient(c,d,b)<0);
}
function area(points){
 const n=points.length;
 return Math.abs(points.reduce((s,p,i)=>s+p.x*points[(i+1)%n].y-p.y*points[(i+1)%n].x,0))/2;
}
function valid(points){
 const n=points.length;
 if(n<3||area(points)<1)return false;
 for(let i=0;i<n;i++){
  const a=points[i],b=points[(i+1)%n],c=points[(i+2)%n];
  if(dist(a,b)<1||on(a,b,c)||on(b,c,a))return false;
  for(let j=i+2;j<n;j++){
   if(i===0&&j===n-1)continue;
   if(crosses(a,b,points[j],points[(j+1)%n]))return false;
  }
 }
 return true;
}
function measure(mark,ratio){
 const p=mark.points;
 if(['outline','room'].includes(mark.type))return area(p)*ratio**2;
 if(mark.type==='wall')return dist(p[0],p[1])*ratio;
 return 1;
}
if(typeof module!=='undefined')module.exports={area,valid,dist,measure};
