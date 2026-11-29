/ @title Tube pulse
/ @level worlds
/ @blurb Live neon trains racing along glowing underground lines. Tap to send an express surge.

lines:7
stops:6
speed:0.35
surge:0f

/ Build octilinear tracks (horizontal, vertical, 45 degrees)
ys:75+75*til lines
xs:60+96*til stops

draw:{
  background 10 11 18;
  if[clicked; surge::1f; buzz 14; note 64];
  surge*:0.93;
  cols:palette `metro;

  / Draw each line track and station roundels
  i:0;
  while[i<lines;
    c:cols i mod count cols;
    y:ys i;
    bend:22*sin (i*1.1)+xs%140;
    pts:(xs;y+bend);
    glow 10; pen c; weight 5; ink `none; path pts;
    / Station roundels
    glow 0; pen c; weight 3; ink 16 18 28;
    circle[pts;8];
    / Express train racing along the line
    t:((time*speed*(0.7+0.15*i))+0.17*i+0.5*surge) mod 1f;
    tx:60+480*t;
    ty:y+22*sin (i*1.1)+tx%140;
    glow 24; ink c; pen `none;
    circle[(tx;ty);7+5*surge];
    ink 255; circle[(tx;ty);3.5];
    i+:1]
 }
