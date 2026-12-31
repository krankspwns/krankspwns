using System;

static class PracticeSeats {
    // Only assign a character already selected by the caller. Keep the displaced
    // default on the bot that would otherwise duplicate the local player.
    public static void Equip(string[] actors,string selected){
        if(string.IsNullOrEmpty(selected))return;
        int bot=Array.IndexOf(actors,selected);
        if(bot>0)actors[bot]=actors[0];
        actors[0]=selected;
    }
}
