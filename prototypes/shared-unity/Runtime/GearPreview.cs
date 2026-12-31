using UnityEngine;

// A separate, preview-only model. Never send accessory choices to a room.
partial class PartyTable {
    AvatarRig gear;
    int gearIndex;
    float gearYaw;
    bool gearSpin;
    void CloseGear(){
        if(gear==null)return;
        RemoveTryOn();
        gear.root.gameObject.SetActive(false);
        gear.Dispose();gear=null;CancelRotation();
        if(seats!=null&&seats.Length==1)seats[0].root.gameObject.SetActive(true);
    }
    void InspectGear(int index)=>InspectGear(index,tryingOn);
    void InspectGear(int index,bool wear){
        if(!wear||!tryingOn)wornMotion=default;
        CloseGear();
        CancelRotation();gearIndex=GearCatalog.Wrap(index);
        gear=AvatarRig.Accessory(gearIndex);
        seats[0].root.gameObject.SetActive(false);
        gear.root.position=new Vector3(TableDisplay.FittingX,-.35f,-3);
        gearYaw=wear?0:.33f;gearSpin=!wear;
        if(wear)TryGear();else RotateGear(0);
    }
    void RotateGear(float seconds){
        if(gearSpin&&!reduce&&!privacy.Hidden)gearYaw-=seconds*.85f;
        if(tryingOn){
            seats[0].Wear(wornFit,ref wornMotion,seconds,privacy.Hidden,reduce);
            seats[0].root.rotation=Quaternion.AngleAxis(gearYaw*Mathf.Rad2Deg,Vector3.up);
        }
        else gear.root.rotation=Quaternion.Euler(18.78f,0,0)*Quaternion.AngleAxis(gearYaw*Mathf.Rad2Deg,Vector3.up);
    }
    void DrawGear(){
        string T(string en,string zh,string tw)=>language.Pick(en,zh,tw);
        ReadRotation();
        Box(new Rect(18,65,870,63),Ink);
        var item=GearCatalog.Items[gearIndex];
        string cost=item.price+" "+(item.royal?T("Royals","皇家币","皇家幣"):T("Crowns","皇冠","皇冠"));
        Label(new Rect(25,71,855,49),item.name+"    /    "+cost+"    /    "+(gearIndex+1)+" of "+GearCatalog.Items.Length,24,Gold);
        Box(new Rect(18,551,870,237),Ink);
        if(offline?.OwnsAccessory(gearIndex)==true&&state.actors[0]==offline.SelectedAvatar){
            bool worn=offline.Accessory==gearIndex;
            if(Button(new Rect(38,560,520,56),worn?T("Remove for practice","练习时取下","練習時取下"):
                T("Equip for practice","练习时佩戴","練習時佩戴"),worn))offline.SetAccessory(worn?-1:gearIndex);
        }else Label(new Rect(28,560,540,56),T("Preview only. Your balance and inventory stay unchanged.",
            "仅供预览，不会更改余额或物品。","僅供預覽，不會變更餘額或物品。"),20,Color.white);
        if(Button(new Rect(590,560,272,56),tryingOn?T("Item only","仅看饰品","僅看飾品"):
            T("Try on","试戴","試戴")+"    /    "+state.names[0],true)){
            InspectGear(gearIndex,!tryingOn);return;
        }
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
            var rect=new Rect(910+172*(i%2),132+(tryingOn?72:90)*(i/2),165,tryingOn?62:78);
            if(Button(rect,GearCatalog.Items[i].name,i==gearIndex))InspectGear(i);
        }
        if(tryingOn){
            Box(new Rect(910,646,337,2),Gold);
            for(int i=0;i<previewLabels.Length;i++){
                var rect=new Rect(910+172*(i%2),665+57*(i/2),165,49);
                if(Button(rect,Caption(previewLabels[i]),wornMotion.clip==i)){
                    wornMotion.Select(i);
                    RotateGear(0);
                }
            }
        }
    }
}
