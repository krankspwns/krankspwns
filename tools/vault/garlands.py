# Hanging heart leaves. Split the folded blade into sun and shade halves.
def garland(batch,p,seed,n,size,palette,flowers):
 def ribbon(m,rows):
  pts,faces=batch.setdefault(m,([],[]))
  for i,(a,b) in enumerate(rows):
   j=len(pts)
   pts.extend([a,b])
   if i:faces.append((j-2,j,j+1,j-1))
 def root(j):
  return (p[0]+size*(.15*sin(seed+j*.91)+j*.027*cos(seed*4)),
          p[1]-size*(.11+.13*sin(j*.73+seed)+.033*j),p[2]-.345*size*j)
 def span(q,w):return [(q[0]+s*w,q[1],q[2]) for s in (-1,1)]
 ribbon(palette[0],[span(root(j),.028*size) for j in range(n+1)])
 for j in range(n+1):
  x,y,z=root(j)
  d=size*(1-.47*j/n)*(.95+.21*cos(j*4+seed))
  angle=(-1 if (j+seed)%2 else 1)*(.79+.34*sin(j+seed*3))
  for s in [-1,1]:
   rows=[]
   for u,w in [(0,.02),(.11,.18),(.36,.235),(.54,.16),(.74,0)]:
    def pt(v):
     return (x+d*(u*sin(angle)+v*cos(angle)),y-d*(u*.32+.132*sin(pi*u/.74)-abs(v)*.51),z+d*(v*sin(angle)-u*cos(angle)+.47*abs(v)*(1-u)))
    rows.append((pt(0),pt(s*w))[::s])
   ribbon(palette[1+((j+seed)%2)+(s>0)],rows)
  if (j+seed)%5==1:
   for k in range(5):
    a=k*tau/5+j
    def petal(r,w):
     return (x+d*(r*cos(a)-w*sin(a)),y-d*(.18+r*.51),z+d*(r*sin(a)-.06+w*cos(a)))
    ribbon(flowers[(seed+j)%len(flowers)],[(petal(r,-w),petal(r,w)) for r,w in [(0,.02),(.111,.067),(.16,.027)]])
