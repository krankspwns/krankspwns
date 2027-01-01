using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

// Emits the social tables, rules and timings as {"social":...} lines.
// Tests/social.cjs replays each against the legacy JavaScript sources.
partial class Parity {
    static void Emit(object o)=>Console.WriteLine(JsonSerializer.Serialize(o));
    static void CheckSocial(){
        Emit(new{social="tables",emotes=CrownSocial.Emotes,tray=CrownSocial.Tray,gifts=CrownSocial.Gifts,kinds=CrownSocial.GiftKinds,
            colors=CrownSocial.GiftColors,prices=CrownSocial.GiftPrices,showMs=CrownSocial.GiftShowMs,uses=CrownSocial.GiftUses,
            gaps=new Dictionary<string,int>{["emoteGap"]=CrownSocial.EmoteGapMs,["emoteLife"]=CrownSocial.EmoteLifeMs,["emoteAnim"]=CrownSocial.EmoteAnimMs,
                ["emoteReplay"]=CrownSocial.EmoteReplayMs,["lanes"]=CrownSocial.EmoteLanes,["giftGap"]=CrownSocial.GiftGapMs,["giftReplay"]=CrownSocial.GiftReplayMs,
                ["queueMax"]=CrownSocial.GiftQueueMax,["queueGap"]=CrownSocial.GiftQueueGap,["mini"]=CrownSocial.GiftMiniMs,["volley"]=CrownSocial.GiftVolleyStep,
                ["banner"]=CrownSocial.GiftBannerMs,["bannerOut"]=CrownSocial.GiftBannerOut,["banners"]=CrownSocial.GiftBanners,["projectile"]=CrownSocial.GiftProjectile,
                ["trail"]=CrownSocial.GiftTrail,["volleyTrail"]=CrownSocial.GiftVolleyTrail,["trailMs"]=CrownSocial.GiftTrailMs,["nameMax"]=CrownSocial.NameMax},
            sounds=new[]{"splat","petals","confetti","boom","rocket","fireworks","splash","kiss","ghost","zap","disco","cash"}.ToDictionary(k=>k,CrownSocial.ImpactSound)});
        foreach(string key in CrownSocial.TextKeys)
            Emit(new{social="text",key,copy=Enumerable.Range(0,3).Select(l=>CrownSocial.Text(key,l)).ToArray()});
        // Names: control and zero-width characters, runs of spaces, emoji and CJK counted as one.
        var names=new[]{"  Ann  ","Bo\u200bb","a\tb\n c","\u00a0Kira\u3000","ＡＢＣ","e\u0301clair","12345678901234","😀😀😀😀😀😀😀😀😀😀😀😀😀","王小明王小明王小明王小明王",
            "   ","\u202eevil","x\u0000y\u007fz","Long name with   spaces in it","\ud83d","a\u2028b","Benny"};
        foreach(string s in names)Emit(new{social="name",input=s,output=CrownSocial.CleanName(s)});
        Check(CrownSocial.NameError("",null,new (string,string)[0])=="e_name");
        Check(CrownSocial.NameError("bo","a",new[]{("a","Ann"),("b","Bo")})=="e_taken");
        Check(CrownSocial.NameError("ann","a",new[]{("a","Ann"),("b","Bo")})==null);
        Check(CrownSocial.CanRename("a","h","a",false)&&CrownSocial.CanRename("h","h","a",false)&&!CrownSocial.CanRename("a","h","b",false)&&!CrownSocial.CanRename("a","a","a",true));
        // Floating reactions: keyframes and sampled poses.
        object F(CrownSocial.Frames f)=>new{f.at,f.x,f.y,f.scale,f.rotate,f.opacity,f.ease,f.blurAt,f.blur};
        Emit(new{social="keyframes",lane=F(CrownSocial.Lane),seat=F(CrownSocial.Seat)});
        var poses=new List<object>();
        foreach(bool seat in new[]{false,true})for(int ms=0;ms<=2700;ms+=45){
            var p=CrownSocial.Float(ms,seat);
            poses.Add(new{seat,ms,p.x,p.y,p.scale,p.rotate,p.opacity,p.blur});
        }
        Emit(new{social="poses",poses});
        // Projectile flights between a few seat pairs.
        var flights=new List<object>();
        var pts=new[]{(60f,300f),(420f,137f),(780f,320f),(422f,60f),(20f,30f),(800f,380f)};
        foreach(var a in pts)foreach(var b in pts){
            if(a==b)continue;
            float dist=(float)Math.Sqrt((b.Item1-a.Item1)*(b.Item1-a.Item1)+(b.Item2-a.Item2)*(b.Item2-a.Item2));
            var steps=Enumerable.Range(0,11).Select(i=>{var f=CrownSocial.Flight(a.Item1,a.Item2,b.Item1,b.Item2,i/10f);return new[]{f.x,f.y,f.scale,f.rotate};}).ToArray();
            flights.Add(new{x0=a.Item1,y0=a.Item2,x1=b.Item1,y1=b.Item2,dur=CrownSocial.FlightMs(dist),arc=CrownSocial.Arc(dist,a.Item2,b.Item2),steps});
        }
        Emit(new{social="flights",flights});
        // Impact bit counts per item, normal and in a volley.
        foreach(string item in CrownSocial.Gifts){
            var a=CrownSocial.Impact(item,false,7);var b=CrownSocial.Impact(item,true,7);
            Emit(new{social="impact",item,dots=a.Count(x=>x.kind==0),rings=a.Where(x=>x.kind==1).Select(x=>new[]{x.color,(int)x.size,(int)x.life}).ToArray(),
                blobs=a.Where(x=>x.kind==2).Select(x=>new[]{x.color,(int)x.size,(int)x.life}).ToArray(),volleyDots=b.Count(x=>x.kind==0),
                colors=a.Where(x=>x.kind==0).Select(x=>x.color).Distinct().OrderBy(c=>c).ToArray()});
            foreach(var bit in a)for(float t=0;t<=bit.life;t+=bit.life/8){var s=CrownSocial.BitAt(bit,t);Check(s.opacity>=-.001f&&s.opacity<=1.001f);}
        }
        // Queue scenarios: the same arrivals are replayed through src/gifts.js runGiftQ.
        var scenarios=new List<object>();
        var seats=new[]{"me","ann","bo","cy"};
        var rng=new Random(5);
        for(int s=0;s<40;s++){
            var q=new GiftQueue{me="me",players=()=>seats};
            var leads=seats.ToDictionary(p=>p,p=>rng.Next(3)==0?0:440+rng.Next(321));
            q.flight=(g,to)=>leads[to]>0?leads[to]:(int?)null;
            var arrivals=new List<object>();long t=0;
            int n=1+rng.Next(8);
            for(int i=0;i<n;i++){
                t+=rng.Next(4)==0?0:rng.Next(200,6000);
                string from=seats[rng.Next(seats.Length)];
                string to=rng.Next(4)==0?"all":seats[rng.Next(seats.Length)];
                var g=new SocialGift{from=from,to=to,item=CrownSocial.Gifts[rng.Next(CrownSocial.Gifts.Length)],n=i+1,at=t};
                q.Tick(t);q.Enqueue(g,t);
                arrivals.Add(new{g.from,g.to,g.item,g.n,at=t});
            }
            q.Tick(t+60000);
            scenarios.Add(new{leads,arrivals,plays=q.started.Select(p=>new{n=p.gift.n,show=p.show.ToString(),p.to,p.at}).ToArray(),
                banners=q.banners.Select(b=>new{n=b.gift.n,b.at}).ToArray()});
        }
        Emit(new{social="queues",scenarios});
        // Feeds: first look replays nothing; only fresh items from others play.
        var feeds=new List<object>();
        for(int s=0;s<30;s++){
            var feed=new SocialFeed();var polls=new List<object>();int en=rng.Next(5),gn=rng.Next(5);long now=100000;
            var shownE=new List<int>();var shownG=new List<int>();
            for(int p=0;p<6;p++){
                now+=rng.Next(300,4000);
                var emotes=new List<SocialEmote>();var gifts=new List<SocialGift>();
                int add=rng.Next(3);for(int i=0;i<add;i++){en++;emotes.Add(new SocialEmote{id=seats[rng.Next(4)],e="gg",n=en,at=now-rng.Next(9000)});}
                add=rng.Next(3);for(int i=0;i<add;i++){gn++;gifts.Add(new SocialGift{from=seats[rng.Next(4)],to="all",item="rose",n=gn,at=now-rng.Next(11000)});}
                shownE.AddRange(feed.Emotes(emotes,en,"me",now).Select(x=>x.n));
                shownG.AddRange(feed.Gifts(gifts,gn,"me",now).Select(x=>x.n));
                polls.Add(new{now,emoteN=en,giftN=gn,emotes=emotes.Select(x=>new{x.id,x.e,x.n,x.at}),gifts=gifts.Select(x=>new{x.from,x.to,x.item,x.n,x.at})});
            }
            feeds.Add(new{polls,shownE,shownG});
        }
        Emit(new{social="feeds",feeds});
        // Every combination of the flip rule.
        var flips=new List<object>();
        foreach(bool dealt in new[]{false,true})foreach(bool guessing in new[]{false,true})foreach(bool card in new[]{false,true})
        foreach(bool up in new[]{false,true})foreach(bool ready in new[]{false,true})for(int slot=0;slot<7;slot++)for(int row=0;row<=4;row++)
        for(int drink=-1;drink<4;drink++)foreach(bool late in new[]{false,true})
            flips.Add(new object[]{dealt,guessing,card,up,ready,slot,row,drink,late,CrownFlip.Check(dealt,guessing,card,up,ready,slot,row,drink,late)});
        Emit(new{social="flips",flips});
        for(int slot=0;slot<7;slot++)Check(CrownFlip.First(CrownFlip.RowOf(slot))<=slot);
        Check(CrownFlip.Offered(true,false,true)&&!CrownFlip.Offered(false,false,true)&&!CrownFlip.Offered(true,true,true));
        // The gift tray.
        var wallet=new Dictionary<string,int>{["rose"]=3,["bomb"]=1,["tomato"]=0};
        Check(string.Join(",",GiftQueue.Owned(wallet).Select(x=>x.item))=="rose,bomb");
        Check(!GiftQueue.Visible(0,3,false)&&GiftQueue.Visible(1,2,false)&&!GiftQueue.Visible(1,1,false)&&GiftQueue.Visible(1,1,true));
        Check(GiftQueue.CanThrow(3,"all",3,2000,0)&&!GiftQueue.CanThrow(2,"all",3,2000,0)&&!GiftQueue.CanThrow(3,"x",3,1000,0));
    }
}
