/ @title Pocket cosmos
/ @level worlds
/ @blurb 120 stardust particles orbiting twin wells. Hold the canvas to pull the galaxy toward your thumb.

n:120
ang:tau*n?1f
rad:60+n?210f
p:center+polar[rad;ang]
v:(-1.6*sin ang;1.6*cos ang)

setup:{background 8 9 18}

draw:{
  glow 0; ink 8 9 18 26; rect[0 0;600 600];

  well:$[mousedown; mouse; center+polar[95;0.7*time]];
  d:well-p;
  dist2:900+sum d*d;
  v+:140*d%\:dist2;
  v*:0.992;
  p+:v;

  spd:sqrt sum v*v;
  glow 14; pen `none;
  ink hsb[0.58+0.16*spd;0.75;1];
  circle[p;2.2+0.6*spd];

  / Glowing attractor core
  glow 28; ink `lemon;
  circle[well;7]
 }
