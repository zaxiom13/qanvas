/ @title Neon horizon
/ @level moving
/ @blurb A retro synthwave sunset and endless glowing grid. Tap the sky for a bass-drop pulse.

bars:14
speed:1.2
pulse:0f
stars:(60?600f;60?290f)

draw:{
  background 14 8 28;
  if[clicked; pulse::1f; note 48; buzz 16];
  pulse*:0.9;

  / Twinkling stars
  glow 0; ink 255 240 255 150;
  circle[stars;1.4+sin time+til 60];

  / Striped glowing sun
  glow 32; ink `coral;
  circle[300 265;115+16*pulse];
  glow 0; ink 14 8 28;
  s:til 7;
  rect[(170;228+19*s);(260;2+1.6*s)];

  / Horizon glow line
  glow 18; pen `rose; weight 3;
  line[0 310;600 310];

  / Scrolling perspective grid
  z:((til[bars]+speed*time) mod bars)%bars;
  gy:310+290*z*z;
  pen `cyan; weight 1.5;
  line[(0;gy);(600;gy)];

  / Perspective rays fanning from the vanishing point
  k:-6+til 13;
  line[(300+k*35;310);(300+k*150;600)]
 }
