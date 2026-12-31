// Generated from the legacy accessory manifest by export.cjs --gear.
static class GearCatalog {
    public static readonly (string id,string name)[] Items={
        ("hat","Party Hat"),
        ("shades","Cool Shades"),
        ("crown","Royal Crown"),
        ("headphones","Headphones"),
        ("halo","Angel Halo"),
        ("mustache","Mustache"),
        ("horns","Devil Horns"),
        ("flower","Blossom Flower"),
        ("firewing","Flame Wings"),
        ("icecrown","Frostspire"),
        ("laurel","Jade Laurel"),
        ("suncrest","Sun Crest"),
        ("aureole","Aureole"),
        ("tidehorns","Tide Horns"),
    };
    public static int Wrap(int index)=>(index%Items.Length+Items.Length)%Items.Length;
}
