using UnityEngine;

partial class PartyTable {
    bool compareLooks,closeLook,turning;
    float turnAngle,previewAge;
    int previewClip;
    static readonly string[] previewLabels={"Idle","Walk","Celebrate","Jump"};
    readonly Texture2D[] photos=new Texture2D[2];
    void ClearPhotos(){
        for(int i=0;i<photos.Length;i++){
            if(photos[i])Destroy(photos[i]);
            photos[i]=null;
        }
    }
    void Photo(int i,string id){
        if(!photos[i]){
            var asset=Resources.Load<TextAsset>("Fitting/"+id+(i==0?"-before":"-after"));
            if(!asset)return;
            var texture=new Texture2D(2,2,TextureFormat.RGBA32,true);
            bool loaded=texture.LoadImage(asset.bytes,true);
            Resources.UnloadAsset(asset);
            if(!loaded){Destroy(texture);return;}
            photos[i]=texture;
        }
        float x=36+i*426;
        Box(new Rect(x,145,414,414),new Color(.1f,.15f,.24f));
        float width=closeLook?1f/1.86f:1f;
        var crop=new Rect((1-width)*.5f,(1-width)*.17f,width,width);
        GUI.DrawTextureWithTexCoords(new Rect(x,145,414,414),photos[i],crop);
        Label(new Rect(x,564,414,36),Caption(i==0?"Original":"In game"),21,i==0?Color.white:Gold);
    }
    void DrawFitting(){
        if(gear!=null){DrawGear();return;}
        string id=state.actors[0],look=FittingCatalog.Look(id);
        bool paired=look!=null&&compareLooks;
        var e=Event.current;
        var frame=new Rect(20,130,866,paired?470:415);
        if(paired){
            Box(frame,Ink);
            Photo(0,id);Photo(1,id);
        }else{
            if(!waiting&&e.type==EventType.MouseDown&&e.button==0&&frame.Contains(e.mousePosition)){
                turning=true;e.Use();
            }
            if(turning&&e.type==EventType.MouseDrag){
                turnAngle-=e.delta.x*5*Mathf.Rad2Deg/frame.width;e.Use();
            }
            if(e.rawType==EventType.MouseUp)turning=false;
            Label(new Rect(23,548,278,50),Caption(reduce?"Motion off • Drag to turn":"Drag to turn"),18,Gold);
            for(int i=0;i<previewLabels.Length;i++)
                if(Button(new Rect(304+i*144,550,135,44),Caption(previewLabels[i]),previewClip==i)){
                    previewClip=i;previewAge=0;
                }
        }
        Box(new Rect(18,65,870,63),Ink);
        Label(new Rect(25,71,855,49),(offline?.CollectionHeading(language,state.phase)??state.phase)+(look==null?"":"    /    "+look),23,Gold);
        Box(new Rect(18,603,870,185),Ink);
        Label(new Rect(35,608,836,63),offline?.CollectionCopy(language,state.detail)??state.detail,19,Color.white);
        if(look!=null&&Button(new Rect(35,674,270,44),Caption(paired?"View in 3D":"Compare outfits"))){
            compareLooks=!compareLooks;turning=false;
        }
        if(Button(new Rect(315,674,270,44),Caption(paired?(closeLook?"Full view":"Close-up"):"Face forward"))){
            if(paired)closeLook=!closeLook;else turnAngle=0;
        }
        if(Button(new Rect(595,674,275,44),Caption("Accessories"))&&!waiting){InspectGear(0);return;}
        int first=state.fitting;
        float w=844f/first;
        for(int i=0;i<first;i++)
            if(Button(new Rect(35+i*w,730,w-9,46),Caption(state.options[i]),state.options[i]=="Equip")&&!waiting)Send(i);
        Box(new Rect(898,65,364,723),Ink);
        Label(new Rect(906,77,348,42),Caption("Choose a character"),22,Gold);
        for(int i=first;i<state.options.Length;i++){
            int cell=i-first;
            var rect=new Rect(910+172*(cell%2),133+64*(cell/2),165,54);
            if(Button(rect,state.options[i],state.options[i]==state.names[0])&&!waiting)Send(i);
        }
    }
}
