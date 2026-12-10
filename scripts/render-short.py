"""Generate a silent 12-second vertical MP4 from a RoutinePick editorial draft."""
import argparse, json, math, pathlib, subprocess
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
W,H=720,1280
CREAM,GREEN,INK,LIME="#f8f6ed","#315d47","#17251d","#ddf3b1"
NAMES=dict(zip("paper wipes kitchen pet litter beauty laundry trash gloves dehumid lint sponge wrap filter toothpaste soap tissue petbags baby drywipes bodywash lotion handcream sunscreen".split(),"화장지 물티슈 주방세제 배변패드 고양이모래 샴푸 세탁세제 쓰레기봉투 고무장갑 제습제 돌돌이리필 수세미 주방랩 배수구거름망 치약 핸드워시 각티슈 배변봉투 기저귀 건티슈 바디워시 바디로션 핸드크림 선크림".split()))
TYPES=dict(zip(NAMES,"roll pack bottle pack bag bottle bottle bag glove box roll sponge roll mesh tube bottle box roll pack pack bottle bottle tube tube".split()))
@lru_cache(maxsize=32)
def font(size):
    return ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",size,index=1)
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
# Leave generous bottom/right margins for vertical-platform overlays.
CX=340
def fit_lines(p,text,width,max_height,start=54,min_size=30,max_lines=4):
    for size in range(start,min_size-1,-2):
        f=font(size);lines=[]
        for paragraph in text.split("\n"):
            line=""
            for word in paragraph.split():
                candidate=(line+" "+word).strip()
                if p.textlength(candidate,font=f)<=width:
                    line=candidate;continue
                if line:lines.append(line)
                line=""
                for ch in word:
                    if line and p.textlength(line+ch,font=f)>width:
                        lines.append(line);line=""
                    line+=ch
            if line:lines.append(line)
        if lines and len(lines)<=max_lines and len(lines)*size*1.35<=max_height:
            return size,lines
    raise ValueError("caption does not fit safe area")
def block(p,text,cy,width,height,color,start=54,min_size=30,max_lines=4):
    size,lines=fit_lines(p,text,width,height,start,min_size,max_lines)
    gap=size*1.35
    for j,line in enumerate(lines):
        p.text((CX,cy+(j-(len(lines)-1)/2)*gap),line,font=font(size),fill=color,anchor="mm")
PALETTES={
    "clean":("#315d47","#f8f6ed","#ddf3b1","#e6ebdc","#244533"),
    "kitchen":("#75502c","#fff7eb","#ffe0a2","#f3e5ce","#55371d"),
    "bath":("#24576c","#f1f8fa","#bdeaf5","#dcecf0","#193e50"),
    "pet":("#695244","#fbf5ee","#f5d9b5","#eee1d4","#4e392e"),
    "baby":("#6f506b","#fbf3f8","#f4d6ed","#f0dfec","#50394d"),
    "beauty":("#654c78","#f8f3fc","#e8d9ff","#ebe0f3","#493557")}
GROUPS={"clean":"laundry trash gloves dehumid lint","kitchen":"kitchen sponge wrap filter","bath":"paper toothpaste soap tissue","pet":"pet litter petbags","baby":"wipes baby drywipes","beauty":"beauty bodywash lotion handcream sunscreen"}
KEY_GROUP={k:g for g,keys in GROUPS.items() for k in keys.split()}
def scene_image(d,i,t=0):
    theme,bg,highlight,panel,deep=PALETTES[KEY_GROUP[d["key"]]]
    dark=i>=2;fg=bg if dark else INK;accent=highlight if dark else theme
    im=Image.new("RGB",(W,H),theme if dark else bg);p=ImageDraw.Draw(im)
    rr=lambda rect,r,col:p.rounded_rectangle(rect,radius=r,fill=col)
    p.text((58,124),"routinepick",font=font(34),fill=fg,anchor="lm")
    p.text((610,124),f"0{i+1} / 04",font=font(22),fill=accent,anchor="rm")
    rr((58,166,622,177),5,deep if dark else panel)
    rr((58,166,58+max(4,int(564*min(1,(t+0.1)/d["duration"]))),177),5,accent)
    rr((58,205,622,270),20,deep if dark else panel)
    block(p,NAMES[d["key"]],237,520,50,accent,32,24,1)
    sc=d["scenes"][i]
    if i==0:
        block(p,sc["caption"],415,550,240,fg,60,38,3)
        # Keep original non-branded illustration in the safe zone.
        art(p,TYPES[d["key"]],730+int(8*math.sin(t*2.2)))
        block(p,"구매 전에 꼭 확인하세요",905,540,70,accent,28,24,2)
    elif i in (1,2):
        rr((58,325,622,775),28,deep if dark else panel)
        p.text((CX,380),"비교 기준" if i==1 else "확인 사항",font=font(27),fill=accent,anchor="mm")
        block(p,sc["caption"],555,490,280,accent if dark else fg,54,32,4)
        block(p,"같은 조건에서 비교하세요",867,535,90,fg,30,24,2)
    else:
        block(p,"상품 비교는",410,550,110,highlight,52,38,2)
        rr((58,500,622,665),30,highlight)
        block(p,"루틴픽에서",570,520,100,INK,57,38,2)
        block(p,"routinepick.com",752,540,100,bg,44,30,1)
        block(p,"영상 관련 상품의 단가를 확인하세요",865,535,100,bg,29,24,2)
    rr((58,962,622,1054),16,deep if dark else panel)
    block(p,d["disclosure"],1008,520,78,fg,22,17,2)
    scene_progress=max(0,min(1,(t-sc['start'])/(sc['end']-sc['start'])))
    rr((58,940,622,945),2,deep if dark else panel)
    rr((58,940,58+max(4,int(564*scene_progress)),945),2,accent)
    return im
def validate(d):
    if d.get("key") not in TYPES or d.get("duration")!=12 or [(x["start"],x["end"]) for x in d["scenes"]]!=[(0,2),(2,5),(5,10),(10,12)] or not d.get("disclosure"):raise ValueError("invalid draft")
    for i,sc in enumerate(d["scenes"]):
        scene_image(d,i,sc["start"])
def main():
    ap=argparse.ArgumentParser();ap.add_argument("draft");ap.add_argument("output");args=ap.parse_args()
    d=json.loads(pathlib.Path(args.draft).read_text());out=pathlib.Path(args.output);out.parent.mkdir(parents=True,exist_ok=True)
    validate(d)
    # Smooth progress and gentle artwork motion; the text itself stays still.
    fps=12
    cmd=["ffmpeg","-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(fps),"-i","-","-an","-vf","fps=30","-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",str(out)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        for n in range(12*fps):
            t=n/fps;i=3 if t>=10 else 2 if t>=5 else 1 if t>=2 else 0
            proc.stdin.write(scene_image(d,i,t).tobytes())
        proc.stdin.close()
        if proc.wait()!=0:raise RuntimeError("video encoding failed")
    except BaseException:
        proc.kill();proc.wait();raise
    info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(out)]))
    v=[s for s in info["streams"] if s["codec_type"]=="video"]
    if len(v)!=1 or v[0]["codec_name"]!="h264" or (v[0]["width"],v[0]["height"])!=(W,H) or abs(float(info["format"]["duration"])-12)>0.15 or int(info["format"]["size"])>5_000_000:raise ValueError("output validation failed")
    print(json.dumps({"key":d["key"],"date":d["date"],"duration":float(info["format"]["duration"]),"width":W,"height":H,"bytes":int(info["format"]["size"]),"audio":False,"status":"technical-pass","layout":"safe-area-v3","renderFps":30},ensure_ascii=False))
if __name__=="__main__":main()
