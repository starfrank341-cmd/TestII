"""Original loop scores for Scarlet Ronin. Run with numpy, scipy and ffmpeg."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve

SR=32000
TAU=2*np.pi
OUT=Path(__file__).parent
rng=np.random.default_rng(413)
def sine(x):
    return np.sin(TAU*x)
def noise(t,lo,hi):
    return sosfilt(butter(2,[lo,hi],fs=SR,btype="bandpass",output="sos"),rng.standard_normal(len(t)))
def voice(kind,n,d):
    f=440*2**((n-69)/12)
    t=np.arange(round(SR*d))/SR
    fade=np.minimum(1,(d-t)*30)
    def env(attack,decay):
        return np.minimum(t/attack,1)*np.exp(-t/decay)*fade
    if kind=="pluck":
        # Coupled, slightly detuned strings, and a short plectrum transient.
        a=f*(t-.0007*np.exp(-47*t))
        return (sum(sine(a*k*(1+.00013*k*k)+.11*k)*np.exp(-t*k*2.7)/k**.75 for k in range(1,8))*.72+
                .32*sine(a*1.003)*np.exp(-3.1*t)+noise(t,800,5500)*.43*np.exp(-110*t))*env(.002,1.8)
    if kind=="bell":
        return sum(sine(f*t*k)*np.exp(-t*k)*v for k,v in [(1,.8),(2.01,.22),(3.96,.14),(5.4,.09)])*env(.004,2)
    if kind=="reed":
        a=f*(t+.0018*np.exp(-t*24)+.000135*sine(4.7*t)*(1-np.exp(-4*t)))
        return (sine(a)+.21*sine(2*a)+.08*sine(3*a)+noise(t,1000,4400)*.14)*env(.085,3)*np.minimum(1,(d-t)/.17)
    if kind=="haze":
        return (sine(t*f)+.54*sine(t*f*1.005)+.3*sine(t*f*2.002))*np.sin(np.pi*t/d)**1.5
    if kind=="bass":
        return (sine(t*f)+.35*sine(t*f*2)+.18*sine(t*f*3))*env(.013,.52)
    if kind=="drum":
        return (sine(f*t-1.6*np.exp(-40*t))+.37*sine(1.59*f*t)*np.exp(-8*t)+
                .24*sine(2.12*f*t)*np.exp(-12*t)+noise(t,180,2900)*1.8*np.exp(-47*t))*env(.0015,.235)
    if kind=="rim":
        return (sine(f*t)+.64*sine(f*t*1.53)+.8*noise(t,900,5200))*env(.001,.036)
    return noise(t,5300,12500)*env(.002,.047)

# Each pair of bars uses eighth-note positions, with explicit rests and ties.
scores={
 "dawn":(76,[50,46,53,48,50,43,46,45],
 [[(0,69,4),(5,72,1),(6,74,5),(12,69,3)],[(2,65,3),(6,67,2),(8,69,4),(14,64,2)],
  [(0,62,5),(6,65,2),(9,69,3),(13,72,3)],[(0,67,4),(5,65,2),(8,64,4),(13,62,3)]]),
 "maple":(112,[50,48,46,48,50,53,43,45],
 [[(0,74,2),(3,72,1),(4,69,3),(8,65,2),(10,67,2),(12,69,3)],
  [(0,70,3),(4,69,2),(7,65,2),(10,67,2),(13,72,3)],
  [(0,74,4),(5,77,2),(8,76,2),(11,72,1),(12,69,3)],
  [(0,67,3),(4,65,3),(8,64,2),(11,61,2),(14,64,2)]]),
 "moon":(88,[52,48,43,50,52,48,45,47],
 [[(0,71,6),(7,74,1),(8,76,4),(13,79,3)],[(0,78,3),(4,74,4),(10,69,3),(14,71,2)],
  [(1,67,3),(5,71,2),(8,76,5),(14,74,2)],[(0,72,3),(4,71,2),(6,69,3),(10,66,5)]]),
 "gate":(138,[38,38,34,36,38,41,39,33],
 [[(0,62,3),(3,63,1),(4,62,2),(7,57,3),(12,65,2),(14,63,2)],
  [(0,58,4),(5,62,2),(8,60,3),(12,67,3)],
  [(0,69,3),(4,67,2),(7,65,3),(11,69,1),(12,72,4)],
  [(0,70,4),(5,67,3),(8,64,3),(11,61,1),(12,57,4)]])
}
def render(name,bpm,roots,motifs,route=None):
    beat=60/bpm
    N=round(64*beat*SR)
    mix=np.zeros((N,2))
    def add(bar,pos,kind,n,vol,duration,pan=0):
        i=round((bar*4+pos/2)*beat*SR)%N
        v=voice(kind,n,duration)*vol
        data=np.outer(v,np.sqrt([1-pan,1+pan]))
        split=min(N-i,len(v))
        mix[i:i+split]+=data[:split]
        mix[:len(v)-split]+=data[split:]
    boss=name=="gate" or bool(route and route[2]>=6)
    calm=name in ("dawn","moon","snow","garden","eclipse")
    for bar in range(16):
        root=roots[bar%8]
        base=root+12 if boss else root
        # Fifth drones and moving inner voices.
        for j,k in enumerate([0,7,12]):
            add(bar,0,"haze",base+k,.061 if calm else .046,beat*5.2,(j-1)*.52)
        rhythm=[0,5] if calm else [0,3,6] if not boss else [0,2,3,5,6]
        for j,p in enumerate(rhythm):
            add(bar,p,"bass",base-12+(7 if j==2 and bar%2 else 0),.21 if not calm else .115,beat*(1.9 if calm else .89))
        seq=[0,7,12,19,12,7,19,12] if bar%2==0 else [12,7,0,12,7,19,12,7]
        for p in ([0,3,5,7] if calm else [0,1,3,4,6,7]):
            add(bar,p,"pluck",base+seq[p]+(12 if name=="moon" else 0),(.12 if p%2 else .174)*(.8 if calm else 1),1.6,-.41 if p%2 else .38)
        if not bar%2:
            for j,(p,n,length) in enumerate(motifs[(bar//2)%4]):
                key=n+(12 if boss and not route else 0)
                if bar>=8 and j==0 and name!="moon":
                    add(bar,p,"bell",key+12,.105,2.4,.35)
                instrument=route[0] if route and bar<8 else ("reed" if not boss or bar>=8 else "pluck")
                add(bar,p,instrument,key,.19 if not boss else .23,beat*length/2+.065,.1)
                if bar>=8:
                    add(bar,p+.07,"pluck",key-12,.16,1.5,-.28)
        if name=="moon" or (name=="dawn" and bar%4==3):
            add(bar,4.5,"bell",base+31,.089,2.3,-.48)
        if name=="dawn" and bar<8:continue
        hits=[0] if calm else [0,3,4.5,6] if boss else [0,3,5.5]
        if route: hits=route[1]
        for j,p in enumerate(hits):
            add(bar,p,"drum",35 if j==0 else 41,.43 if j==0 else .27,.96,.08*(-1)**j)
        if not calm:
            for p in [2,6]:
                add(bar,p,"rim",75,.105,.2,-.25)
            for p in ([1,3,5,7] if boss else [1,5,7]):
                add(bar,p,"air",0,.095,.31,.4)
        if bar%4==3:
            for j in range(4):
                add(bar,6+j*.5,"drum",46-j,.065*(j+1),.6,.45-.3*j)
    # Circular delay and room response preserve the decay across the loop point.
    for ch in range(2):
        t=np.arange(2*SR)/SR
        ir=noise(t,270,6500)*np.exp(-3.2*t)
        ir*=.26/np.linalg.norm(ir)
        ir[round(beat*.75*SR)]+=.2
        tail=fftconvolve(mix[:,ch],ir)
        mix[:,ch]+=tail[:N];mix[:len(tail)-N,ch]+=tail[N:]
    mix=np.tanh(mix*1.12)
    mix*=.145/np.sqrt(np.mean(mix**2))
    if route: mix*=min(1,.96/np.abs(mix).max())
    assert np.abs(mix).max()<1
    subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar",str(SR),"-ac","2","-i","pipe:0","-b:a","96k",str(OUT/(name+".mp3"))],input=(mix*32767).astype("<i2").tobytes(),check=True)
if __name__=="__main__":
    for name,args in scores.items():
        render(name,*args)
