"""Align four rendered captions to four synthesized WAV files, then mux AAC."""
import argparse, array, importlib.util, json, math, pathlib, subprocess, tempfile
spec=importlib.util.spec_from_file_location("render",pathlib.Path(__file__).with_name("render-short.py"))
render=importlib.util.module_from_spec(spec)
spec.loader.exec_module(render)
FPS=12
RATE=24000

def pcm(source):
    b=subprocess.check_output(["ffmpeg","-v","error","-xerror","-i",str(source),"-map","0:a:0","-ac","1","-ar",str(RATE),"-f","s16le","-"])
    samples=array.array("h")
    samples.frombytes(b)
    if not 0.2*RATE<=len(samples)<=8*RATE or max(map(abs,samples),default=0)<300 or sum(s*s for s in samples)/len(samples)<10000:
        raise ValueError("missing, silent or out-of-bounds scene narration")
    return b

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("draft")
    ap.add_argument("voice_dir")
    ap.add_argument("output")
    args=ap.parse_args()
    source=pathlib.Path(args.voice_dir)
    d=json.loads(pathlib.Path(args.draft).read_text())
    render.validate(d)
    chunks=[]
    frame=0
    for i,sc in enumerate(d["scenes"]):
        b=pcm(source/f"scene-{i}.wav")
        count=len(b)//2
        n=max(FPS,math.ceil((count/RATE+(0.55 if i==3 else 0.16))*FPS))
        sc.update(start=frame/FPS,end=(frame+n)/FPS)
        chunks.append(b+b"\0"*(2*(n*(RATE//FPS)-count)))
        frame+=n
    d["duration"]=frame/FPS
    if not 4<=d["duration"]<=36:
        raise ValueError("video duration outside allowed bounds")
    with tempfile.TemporaryDirectory() as td:
        audio=pathlib.Path(td)/"voice.pcm"
        audio.write_bytes(b"".join(chunks))
        cmd=["ffmpeg","-hide_banner","-loglevel","error","-y","-threads","2",
             "-f","rawvideo","-pix_fmt","rgb24","-s",f"{render.W}x{render.H}","-r",str(FPS),"-i","-",
             "-f","s16le","-ac","1","-ar",str(RATE),"-i",str(audio),
             "-map","0:v:0","-map","1:a:0","-vf","fps=30","-c:v","libx264","-threads","2","-preset","fast","-crf","20",
             "-pix_fmt","yuv420p","-c:a","aac","-b:a","80k","-movflags","+faststart",args.output]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            try:
                i=0
                for n in range(frame):
                    t=n/FPS
                    if i<3 and t>=d["scenes"][i]["end"]:
                        i+=1
                    proc.stdin.write(render.scene_image(d,i,t).tobytes())
                proc.stdin.close()
                if proc.wait()!=0: raise RuntimeError("encoding failed")
            except BaseException:
                proc.kill()
                raise
    print(json.dumps({"key":d["key"],"date":d["date"],"duration":round(d["duration"],3),
          "sceneEnds":[round(s["end"],3) for s in d["scenes"]],"audio":True,
          "status":"technical-pass"},ensure_ascii=False))

if __name__=="__main__":
    main()
