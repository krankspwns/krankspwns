using UnityEngine;

// A separate, preview-only model. Never send accessory choices to a room.
partial class PartyTable {
    AvatarRig gear;
    int gearIndex;
    float gearYaw;
    bool gearTurning,gearSpin;
    void CloseGear(){
        if(gear==null)return;
        gear.root.gameObject.SetActive(false);
        gear.Dispose();gear=null;gearTurning=false;
        if(seats!=null&&seats.Length==1)seats[0].root.gameObject.SetActive(true);
    }
    void InspectGear(int index){
        CloseGear();
        turning=false;gearIndex=GearCatalog.Wrap(index);
        gear=AvatarRig.Accessory(gearIndex);
        seats[0].root.gameObject.SetActive(false);
        gear.root.position=new Vector3(TableDisplay.FittingX,-.35f,-3);
        gearYaw=.33f;gearSpin=true;
        RotateGear(0);
    }
    void RotateGear(float seconds){
        if(gearSpin&&!reduce&&!privacy.Hidden)gearYaw-=seconds*.85f;
        gear.root.rotation=Quaternion.Euler(18.78f,0,0)*Quaternion.AngleAxis(gearYaw*Mathf.Rad2Deg,Vector3.up);
    }
    void DrawGear(){
        string T(string en,string zh,string tw)=>language.Pick(en,zh,tw);
        var e=Event.current;
        if(e.type==EventType.MouseDown&&e.button==0&&new Rect(20,130,866,415).Contains(e.mousePosition)){
            gearTurning=true;gearSpin=false;e.Use();
        }
        if(e.rawType==EventType.MouseUp||e.rawType==EventType.Ignore)gearTurning=false;
        if(gearTurning&&e.type==EventType.MouseDrag){
            gearYaw-=e.delta.x*Mathf.PI*1.6f/866;
            RotateGear(0);e.Use();
        }
        Box(new Rect(18,65,870,63),Ink);
        Label(new Rect(25,71,855,49),GearCatalog.Items[gearIndex].name+"    /    "+(gearIndex+1)+" of "+GearCatalog.Items.Length,24,Gold);
        Box(new Rect(18,551,870,237),Ink);
        Label(new Rect(28,560,850,56),T("Preview only. Your balance and inventory stay unchanged.",
            "仅供预览，不会更改余额或物品。","僅供預覽，不會變更餘額或物品。"),20,Color.white);
        Label(new Rect(30,634,259,50),Caption("Drag to turn"),18,Gold);
        if(Button(new Rect(300,630,275,53),Caption("Face forward"))){gearSpin=false;gearYaw=0;RotateGear(0);}
        if(!reduce&&Button(new Rect(590,630,272,53),gearSpin?T("Pause","暂停","暫停"):T("Rotate","旋转","旋轉")))
            gearSpin=!gearSpin;
        if(Button(new Rect(38,709,204,56),Caption("Previous")))InspectGear(gearIndex-1);
        if(Button(new Rect(253,709,204,56),Caption("Next")))InspectGear(gearIndex+1);
        if(Button(new Rect(468,709,394,56),Caption("Back")+"    /    "+state.names[0],true)){CloseGear();return;}
        Box(new Rect(898,65,364,723),Ink);
        Label(new Rect(906,77,348,42),Caption("Accessories"),22,Gold);
        for(int i=0;i<GearCatalog.Items.Length;i++){
            var rect=new Rect(910+172*(i%2),136+90*(i/2),165,78);
            if(Button(rect,GearCatalog.Items[i].name,i==gearIndex))InspectGear(i);
        }
    }
}
