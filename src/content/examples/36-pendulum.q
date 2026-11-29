/ @title Wave pendulum
/ @level arrays
/ @blurb Eighteen harmonic pendulums swinging in and out of phase, braiding into spirals and waves.

n:18
spread:0.14
fade:28

setup:{background 10 10 18}

draw:{
  / Soft fade leaves luminous harmonic trails
  glow 0; ink (10;10;18;fade); rect[0 0;600 600];

  i:til n;
  freq:0.8+spread*i;
  ang:0.75*sin freq*time;
  r:90+24*i;
  px:300+r*sin ang;
  py:40+r*cos ang;

  / Subtle anchor strings
  pen 255 255 255 22; weight 1;
  line[(300;40);(px;py)];

  / Glowing pendulum bobs
  glow 18; pen `none;
  ink hsb[(i%n)+0.05*time;0.82;1];
  circle[(px;py);8+0.35*i]
 }
