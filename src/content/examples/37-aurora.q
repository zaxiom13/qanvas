/ @title Aurora curtains
/ @level big ideas
/ @blurb Shimmering northern lights driven by Perlin noise. Move across the sky to bend the solar wind.

ribbons:5
pts:44
stars:(80?600f;80?380f)

draw:{
  background 7 11 22;
  glow 0; ink 230 242 255 130;
  circle[stars;1.2];

  xs:600*(til pts)%pts-1;
  pull:(mouse[0]-300)%300;

  i:0;
  while[i<ribbons;
    u:i%ribbons;
    nv:noise ((xs%210)+0.18*time+pull; (pts#1.7*i)+0.12*time);
    ys:(130+55*i)+(120*nv-60)+24*sin (xs%95)+time+i;
    hue:0.36+0.26*u+0.06*sin time*0.4;
    glow 26;
    pen hsb[hue;0.78;0.95];
    weight 14-1.5*i;
    ink `none;
    path (xs;ys);
    i+:1];

  / Dark mountain ridge silhouette at the bottom
  glow 0; ink 9 12 20; pen `none;
  mx:0 90 190 310 430 530 600 600 0;
  my:500 440 485 415 475 435 490 600 600;
  poly (mx;my)
 }
