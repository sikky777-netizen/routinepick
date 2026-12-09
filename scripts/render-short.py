"""Generate a silent 12-second vertical MP4 from a RoutinePick editorial draft."""
import argparse, json, math, pathlib, subprocess, tempfile
from PIL import Image, ImageDraw, ImageFont
W,H=720,1280
CREAM,GREEN,INK,LIME="#f8f6ed","#315d47","#17251d","#ddf3b1"
NAMES=dict(zip("paper wipes kitchen pet litter beauty laundry trash gloves dehumid lint sponge wrap filter toothpaste soap tissue petbags baby drywipes bodywash lotion handcream sunscreen".split(),"화장지 물티슈 주방세제 배변패드 고양이모래 샴푸 세탁세제 쓰레기봉투 고무장갑 제습제 돌돌이리필 수세미 주방랩 배수구거름망 치약 핸드워시 각티슈 배변봉투 기저귀 건티슈 바디워시 바디로션 핸드크림 선크림".split()))
TYPES=dict(zip(NAMES,"roll pack bottle pack bag bottle bottle bag glove box roll sponge roll mesh tube bottle box roll pack pack bottle bottle tube tube".split()))
def font(size):
    return ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",size)
def center(draw,text,y,size,color):
    draw.text((W//2,y),text,font=font(size),fill=color,anchor="mm")
def wrap(draw,text,y,size,color,width=600):
    f=font(size)
    lines=[]
    for paragraph in text.split("\n"):
        line=""
        for word in paragraph.split():
            candidate=(line+" "+word).strip()
            if draw.textlength(candidate,font=f)<=width:
                line=candidate
            else:
                if line:lines.append(line)
                line=""
                for ch in word:
                    if line and draw.textlength(line+ch,font=f)>width:
                        lines.append(line);line=""
                    line+=ch
        if line:lines.append(line)
    for i,line in enumerate(lines):center(draw,line,y+int(i*size*1.4),size,color)
    return len(lines)
def art(draw,kind,y):
    x=360
    a,b,d="#73a789","#d3e6c9",GREEN
    draw.ellipse((x-130,y+135,x+130,y+165),fill="#d4ddc9")
    rr=lambda rect,r,col:draw.rounded_rectangle(rect,radius=r,fill=col)
    if kind=="bottle":
        rr((x-80,y-90,x+80,y+135),28,a);rr((x-36,y-145,x+36,y-78),8,d);rr((x-52,y-170,x+52,y-140),7,d);rr((x-55,y-22,x+55,y+62),10,CREAM);center(draw,"DAILY",y+20,24,d)
    elif kind=="roll":
        rr((x-135,y-90,x+135,y+90),35,b);draw.ellipse((x+5,y-90,x+135,y+90),fill=CREAM);draw.ellipse((x+48,y-33,x+92,y+33),fill=d)
    elif kind=="tube":
        rr((x-64,y-118,x+64,y+108),20,a);rr((x-67,y+88,x+67,y+125),8,d);center(draw,"CARE",y-10,24,CREAM)
    elif kind=="sponge":
        rr((x-132,y-48,x+132,y+65),20,"#eacb72");rr((x-132,y-65,x+132,y-32),10,d)
    elif kind=="glove":
        rr((x-68,y-10,x+68,y+125),24,a)
        for i in range(4):rr((x-68+i*35,y-95,x-40+i*35,y+25),12,a)
        rr((x-103,y-20,x-52,y+65),20,a);rr((x-70,y+90,x+70,y+128),10,d)
    elif kind=="mesh":
        rr((x-110,y-94,x+110,y+94),24,b)
        for i in range(-75,76,25):
            draw.line((x+i,y-72,x+i,y+72),fill=d,width=3);draw.line((x-90,y+i,x+90,y+i),fill=d,width=3)
    else:
        rr((x-130,y-86,x+130,y+86),24,a);rr((x-95,y-50,x+95,y+50),14,b);center(draw,"DAILY",y,28,d)
def frame(d,i,path):
    dark=i>=2
    fg=CREAM if dark else INK
    accent=LIME if dark else GREEN
    im=Image.new("RGB",(W,H),GREEN if dark else CREAM);p=ImageDraw.Draw(im)
    center(p,"routinepick.",100,40,fg);center(p,f"DAILY GUIDE / {i+1} OF 4",166,21,accent)
    p.rounded_rectangle((55,205,665,214),4,fill="#52735e" if dark else "#e0e3d7")
    p.rounded_rectangle((55,205,55+int(610*(i+1)/4),214),4,fill=accent)
    center(p,NAMES[d["key"]],278,30,accent)
    sc=d["scenes"][i]
    if i==0:
        wrap(p,sc["caption"],370,52,fg);art(p,TYPES[d["key"]],790)
        center(p,"비교하는 습관이 생활비를 바꿉니다",1035,26,accent)
    elif i==1 or i==2:
        p.rounded_rectangle((55,340,665,810),28,fill="#224533" if dark else "#e6ebdc")
        n=wrap(p,sc["caption"],455,43,accent if dark else fg,535)
        if n>5:raise ValueError("caption overflow")
        center(p,"구매 전에 비교 기준을 확인하세요",955,26,fg)
    else:
        center(p,"routinepick.com",500,47,LIME);wrap(p,"생활비 절약은 루틴픽",610,39,CREAM);art(p,TYPES[d["key"]],850)
    p.rounded_rectangle((50,1110,670,1200),16,fill="#244533" if dark else "#e7eadf")
    if wrap(p,d["disclosure"],1140,21,fg,575)>2:raise ValueError("disclosure overflow")
    im.save(path)
def main():
    ap=argparse.ArgumentParser();ap.add_argument("draft");ap.add_argument("output");args=ap.parse_args()
    d=json.loads(pathlib.Path(args.draft).read_text());out=pathlib.Path(args.output);out.parent.mkdir(parents=True,exist_ok=True)
    if d.get("key") not in TYPES or d.get("duration")!=12 or [(x["start"],x["end"]) for x in d["scenes"]]!=[(0,2),(2,5),(5,10),(10,12)] or not d.get("disclosure"):raise ValueError("invalid draft")
    with tempfile.TemporaryDirectory() as tmp:
        tmp=pathlib.Path(tmp);cmd=["ffmpeg","-hide_banner","-loglevel","error","-y"]
        for i,sc in enumerate(d["scenes"]):
            p=tmp/f"{i}.png";frame(d,i,p);cmd+=["-loop","1","-framerate","30","-t",str(sc["end"]-sc["start"]),"-i",str(p)]
        cmd+=["-filter_complex","[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0[v]","-map","[v]","-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p","-r","30","-movflags","+faststart",str(out)]
        subprocess.run(cmd,check=True)
    info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(out)]))
    v=[s for s in info["streams"] if s["codec_type"]=="video"]
    if len(v)!=1 or v[0]["codec_name"]!="h264" or (v[0]["width"],v[0]["height"])!=(W,H) or abs(float(info["format"]["duration"])-12)>0.15 or int(info["format"]["size"])>5_000_000:raise ValueError("output validation failed")
    print(json.dumps({"key":d["key"],"date":d["date"],"duration":float(info["format"]["duration"]),"width":W,"height":H,"bytes":int(info["format"]["size"]),"audio":False,"status":"technical-pass"},ensure_ascii=False))
if __name__=="__main__":main()
