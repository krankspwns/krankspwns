using System;
using static MuseumWorld;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;
#endif

sealed partial class MuseumFloor {
    public readonly struct Beacon {
        public readonly Point at;
        public readonly bool delivery,near;
        public readonly int tint;
        public readonly float pulse,beam;
        public readonly string title;
        public Beacon(Point at,string symbol,double distance,string title,double time,bool calm){
            this.at=at;this.title=title;
            delivery=symbol=="Deliver";
            near=delivery||distance<130;
            tint=delivery||symbol=="↗"?0x9cf0c3:symbol=="II"?0xb9b0e6:0xe7ca82;
            pulse=calm?1:(float)(1+(delivery?.06:.12)*Math.Sin(time/(delivery?.3:.42)));
            beam=delivery?0:calm?.11f:(float)(.11+.04*Math.Sin(time/.5));
        }
    }
    public bool Marker(int index,double seconds,bool calm,out Beacon result){
        result=default;
        if(feed!=null||grip!=null||jobs==null||index<0||index>=jobs.Length)return false;
        var job=jobs[index];
        double distance=center.Distance(job.at);
        if(distance>vision)return false;
        for(int i=0;i<index;i++)if(jobs[i].at.Equals(job.at)&&jobs[i].symbol==job.symbol)return false;
        string title=job.symbol switch{"Deliver"=>"Deliver","↗"=>"Move Exhibit","II"=>"Move Statue",_=>null};
        if(title==null){
            foreach(var item in choices)
                if(!item.complete&&item.site!=null&&item.at.Equals(job.at)){title=item.title;break;}
            if(title==null)foreach(var spot in Stations)if(spot.at.Equals(job.at)){title=spot.name;break;}
        }
        result=new Beacon(job.at,job.symbol,distance,title,seconds,calm);
        return true;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class MuseumCanvas {
    Mesh jobRing,dropRing,column;
    Material beaconFinish;
    MaterialPropertyBlock beaconTint;
    readonly List<(MeshRenderer ring,MeshRenderer beam)> markers=new();
    internal int VisibleMarkers {get;private set;}
    static Mesh MarkerMesh(int sides,int tube,float radius,float thickness){
        // Two open edges form the column. The rings close around both axes.
        int rows=tube==0?2:tube;
        var verts=new Vector3[sides*rows];
        var faces=new int[sides*(tube==0?1:rows)*6];
        int n=0;
        for(int i=0;i<sides;i++){
            float a=2*Mathf.PI*i/sides;
            var ray=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a));
            for(int j=0;j<rows;j++){
                int p=i*rows+j;
                float b=2*Mathf.PI*j/rows;
                verts[p]=tube==0?ray*radius+Vector3.up*(7*j-.5f):
                    ray*(radius+thickness*Mathf.Cos(b))+Vector3.up*(thickness*Mathf.Sin(b));
                if(tube==0&&j==1)continue;
                int q=i*rows+(j+1)%rows,r=(p+rows)%verts.Length,s=(q+rows)%verts.Length;
                faces[n++]=p;faces[n++]=r;faces[n++]=q;
                faces[n++]=q;faces[n++]=r;faces[n++]=s;
            }
        }
        return new Mesh{name="Museum marker",vertices=verts,triangles=faces};
    }
    MeshRenderer MakeMarker(string title){
        var obj=new GameObject(title);
        obj.transform.SetParent(transform,false);
        obj.AddComponent<MeshFilter>();
        var renderer=obj.AddComponent<MeshRenderer>();
        renderer.sharedMaterial=beaconFinish;
        return renderer;
    }
    void Place(MeshRenderer piece,Mesh mesh,Vector3 pos,float scale,Color tint){
        var filter=piece.GetComponent<MeshFilter>();
        if(filter.sharedMesh!=mesh)filter.sharedMesh=mesh;
        piece.transform.localPosition=pos;
        piece.transform.localScale=Vector3.one*scale;
        beaconTint.SetColor("_Color",tint);
        piece.SetPropertyBlock(beaconTint);
        piece.gameObject.SetActive(true);
    }
    bool PrepareTint(){
        if(beaconFinish)return true;
        var shader=Resources.Load<Shader>("Museum/Impact");
        if(!shader||!shader.isSupported)return false;
        beaconFinish=new Material(shader);
        beaconTint=new MaterialPropertyBlock();
        return true;
    }
    internal void DrawMarkers(MuseumFloor f,bool calm){
        int count=0;
        for(int i=0;i<(f.jobs?.Length??0);i++){
            if(!f.Marker(i,Time.unscaledTime,calm,out var b))continue;
            if(!PrepareTint())break;
            if(!jobRing){
                jobRing=MarkerMesh(28,8,1.1f,.1f);
                dropRing=MarkerMesh(32,8,1.6f,.12f);
                column=MarkerMesh(12,0,.22f,0);
            }
            if(count==markers.Count)markers.Add((MakeMarker("Job ring"),MakeMarker("Job beam")));
            var pair=markers[count++];
            var pos=new Vector3((float)b.at.x*.1f,0,-(float)b.at.y*.1f);
            Color tint=new Color32((byte)(b.tint>>16),(byte)(b.tint>>8),(byte)b.tint,255);
            Place(pair.ring,b.delivery?dropRing:jobRing,pos+Vector3.up*(b.delivery?.2f:.15f),b.pulse,tint);
            if(b.delivery)pair.beam.gameObject.SetActive(false);
            else{
                tint.a=b.beam;
                Place(pair.beam,column,pos,1,tint);
            }
        }
        for(int i=count;i<VisibleMarkers;i++){
            markers[i].ring.gameObject.SetActive(false);
            markers[i].beam.gameObject.SetActive(false);
        }
        VisibleMarkers=count;
    }
    void DisposeMarkers(){
        if(jobRing)Destroy(jobRing);
        if(dropRing)Destroy(dropRing);
        if(column)Destroy(column);
        if(beaconFinish)Destroy(beaconFinish);
    }
}

partial class PartyStage {
    internal int VisibleMuseumMarkers=>interior&&interior.gameObject.activeInHierarchy?museumCanvas.VisibleMarkers:0;
    internal bool MarkerLabel(MuseumFloor f,MuseumFloor.Beacon b,out float x,out float y){
        x=y=0;
        if(!eye||!eye.isActiveAndEnabled||!b.near||b.title==null||!visitorMap.Line(f.center,b.at))return false;
        var world=interior.TransformPoint(InteriorPoint(b.at.x,b.delivery?30:34,b.at.y));
        var p=eye.WorldToViewportPoint(world);
        return p.z<eye.farClipPlane&&MuseumFloor.Tag(p.x,p.y,p.z,out x,out y);
    }
}
#endif
