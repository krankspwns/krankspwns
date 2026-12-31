// Generated from the legacy accessory manifest and shop catalog by export.cjs --gear.
static class GearCatalog {
    public static readonly (string id,string name,int price,bool royal)[] Items={
        ("hat","Party Hat",10,false),
        ("shades","Cool Shades",20,false),
        ("crown","Royal Crown",40,false),
        ("headphones","Headphones",30,false),
        ("halo","Angel Halo",50,false),
        ("mustache","Mustache",20,false),
        ("horns","Devil Horns",30,false),
        ("flower","Blossom Flower",20,false),
        ("firewing","Flame Wings",50,true),
        ("icecrown","Frostspire",50,true),
        ("laurel","Jade Laurel",50,true),
        ("suncrest","Sun Crest",100,true),
        ("aureole","Aureole",100,true),
        ("tidehorns","Tide Horns",100,true),
    };
    public static int Wrap(int index)=>(index%Items.Length+Items.Length)%Items.Length;
}
