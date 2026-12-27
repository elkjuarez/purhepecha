import {writeFileSync} from 'node:fs';
const save=(name,body,box='0 0 360 224')=>writeFileSync('public/art/'+name+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'">'+body+'</svg>');
const path=(d,fill,attrs='')=>'<path d="'+d+'" fill="'+fill+'" '+attrs+'/>';
const line=(d,stroke,width=2)=>path(d,'none','stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"');
const circ=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
const group=(t,body,attrs='')=>'<g transform="'+t+'" '+attrs+'>'+body+'</g>';
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const star=(x,y,s,c)=>group('translate('+x+' '+y+') scale('+s+')',path('M0-10Q1-1 8 0Q1 1 0 10Q-1 1 -8 0Q-1-1 0-10',c));
const maize=(dark=false)=>{
  const base=dark?'#372065':'#bd7c0e',light=dark?'#f6db5b':'#ffd34b';
  const cob=path('M-19 23C-21 4 -19-32 -10-40Q-4-47 5-43C19-40 22 0 18 21Q0 40 -19 23',base);
  let kernels=times(9,j=>times(5,i=>{
    if(j===0&&(i===0||i===4)||j===1&&i===4)return '';
    const x=(i-2)*(j===0?6:7.4)+.6*Math.sin(j),y=-39+7*j+Math.abs(i-2)*1.2;
    return group('translate('+x+' '+y+') rotate('+((i-2)*3)+')',path('M-3-2Q-1-3.8 2-2.8Q3.5-2 3 2Q2 3.5-2 3Q-3.7 2-3-2',((i+j*2)%4===2?'#fff29a':(i+j)%3===1?'#efa916':light)));
  }));
  return cob+kernels+path('M-4 44Q-33 31-34-16Q-10-7-4 44',dark?'#52b981':'#468346')+
  path('M-5 44Q-3-3 35-25C27-6 38 28-5 44',dark?'#b9d963':'#8ac351')+
  path('M-6 44C12 24 19-6 35-25C26 2 39 27-6 44',dark?'#4ab589':'#337344')+
  line('M-4 42Q-14 8-30-10M1 36Q15 4 22-2',dark?'#195959':'#245e37',1.35);
};
const pine=(x,y,s,f)=>group('translate('+x+' '+y+') scale('+s+')',path('M-1 0v-9h-12l8-12h-6l9-14h-5l7-17 8 18h-5l8 13H6l8 12H1v9Z',f));
const birds=(x,y,c)=>group('translate('+x+' '+y+')',line('M0 0q6-2 10 3q1-5 8-7m6 12q4-1 6 3q2-4 6-4',c,1.8));
const sky=(c)=>group('translate(0 0)',path('M157 103Q157 97 166 97Q170 87 179 92Q184 86 192 95Q206 94 207 103ZM293 68Q295 60 306 60Q314 43 331 58Q345 56 348 68Z',c),'opacity=".26"');
const leaves=(x,y,angle,scale,c,c2)=>group('translate('+x+' '+y+') rotate('+angle+') scale('+scale+')',path('M0 0C-39-60-20-93-17-103C7-71 13-37 0 0',c)+path('M0 0Q-15-52-17-103C7-71 13-37 0 0',c2));
const ground=(a,b,c)=>path('M0 193L85 167 125 172 193 140Q208 133 219 135L266 143 344 90 360 88V224H0Z',a)+
 path('M0 200Q131 150 219 169Q256 178 291 154L360 130V224H0',b)+path('M0 212Q70 187 157 199T360 162V224H0',c);
const field=sky('#d0baf1')+star(216,47,1,'#fff1a6')+star(185,70,.55,'#eee0ff')+star(320,19,.56,'#fff3c1')+circ(257,20,2,'#fff')+
 ground('#8b60ce','#4b288c','#351672')+
 times(10,i=>line('M260 181Q'+(155+i*15)+' 200 '+(62+i*37)+' 236','#6541aa',2.2))+
 leaves(294,222,-56,1.12,'#8555c7','#a67bda')+leaves(313,210,42,1.17,'#8c5dcc','#ab84df')+
 leaves(280,225,-30,1.35,'#177355','#329655')+leaves(291,245,43,1.43,'#398454','#78ad48')+
 group('translate(275 120) rotate(16) scale(1.93)',maize(true))+
 leaves(256,238,-42,.92,'#39875f','#86c458')+leaves(295,263,32,1.24,'#12674d','#4ba46a')+star(344,86,.92,'#fbeec0')+star(211,113,.5,'#fff');
save('lessons',field);
const lake=sky('#bcece0')+circ(284,90,48,'#ffe48b')+circ(284,90,40,'#ffdb59')+
 birds(206,56,'#c5f0ee')+birds(292,36,'#e4fbeb')+
 path('M80 155Q120 143 174 105Q187 91 206 99L243 123Q255 132 277 115L316 89Q332 71 360 67V161H85','#48b1b1')+
 path('M84 159L176 124Q189 119 209 126L259 144Q280 129 304 116T362 106V155Z','#177f85')+
 path('M0 164Q100 162 193 148L295 142L365 132V224H0Z','#3aa8aa')+
 path('M170 168L206 166L299 168L359 156V224H0V198L142 188Z','#158a90')+
 times(8,i=>line('M'+(257+(i%3)*8-i*2)+' '+(148+i*6)+'h'+(37-(i%2)*16),'#b2e1bb',i%2?2:3))+
 times(6,i=>pine(320+i*9,148,.46+i*.24+Math.sin(i)*.25,'#075962'))+
 path('M307 151Q326 137 360 134V151Z','#075962')+path('M0 201Q123 166 211 213Q280 226 360 188V224H0','#06636e')+
 path('M202 166Q234 178 309 165L292 181Q242 190 217 181Z','#123947')+line('M209 167Q243 176 308 165','#f6db82',2)+
 line('M272 155L300 195','#532e43',3)+line('M294 187L300 195','#f6c65c',5)+
 line('M213 188h34m19 7h17m-40 8h38m-108-46h24m117 5h18','#7ed7cd',2)+
 times(5,i=>pine(304+i*15,239,i*.46+.5,'#104454'))+star(186,81,.55,'#dcfdee');
save('reviews',lake);
const flower=(x,y,s,color)=>group('translate('+x+' '+y+') scale('+s+')',times(8,i=>group('rotate('+(i*45)+')',path('M0 2Q-13-12-4-20Q5-25 8-16Q9-7 0 2',color)))+circ(0,0,6,'#3b2260')+circ(-1,-1,3,'#ffdf63'));
const hum=group('translate(252 99) rotate(-11)',path('M-8 0C21-12 22 35 62 43L40 45Q-10 47-16 6','#06636e')+
 path('M31 35Q75 41 103 64Q76 59 51 52L96 78Q52 68 24 36','#351672')+
 path('M41 38Q70 48 95 69Q39 52 19 34','#126572')+
 path('M11 28Q-1 18 23-16Q41-42 94-60Q82-28 39-4Q67-19 84-17Q58 0 28 10L57 7Q43 22 11 28','#414076')+
 path('M12 24Q0-10 81-55Q57-23 12 24','#247e80')+
 path('M17 18Q35-7 73-22Q43 1 17 18','#55b9ad')+
 path('M-1 20Q9-12 38-35Q46-40 62-41Q50-22 26 2','#19a59a')+
 path('M-13 22Q-23 17-23 6Q-27-10-11-12Q6-14 16 19Q20 30 39 37Q5 47-13 22','#07948d')+
 path('M-18 14Q-3 17 3 27L22 39Q-4 40-18 14','#f9f3d2')+
 path('M-20 13Q-11 13-5 9Q-6 21 5 29Q-15 25-20 13','#63359c')+
 path('M-20-6Q-9-16 2-5Q-10-7-20-1','#67d5bb')+
 circ(-14,0,3.5,'#281747')+circ(-15,-1,1.1,'#fff')+path('M-21 2L-86 24L-21 6','#352349'));
save('listening',ground('#f3c52d','#e0ac15','#c39018')+
 times(6,i=>leaves(287+14*i,243,-51+i*21,.87+Math.sin(i*5)*.37,'#4f8a43','#7cb344'))+hum+
 line('M203 230Q185 185 179 138M262 241Q258 213 278 190M337 230Q346 217 344 156','#335939',3)+
 leaves(194,211,27,.52,'#176f58','#469758')+leaves(268,236,-40,.5,'#176f58','#469758')+
 flower(176,136,.94,'#fff7d6')+flower(277,189,1.13,'#8255b5')+flower(345,160,.84,'#fff4ca')+
 flower(213,216,.87,'#f9e287')+star(188,67,.87,'#fffce6')+star(232,46,.58,'#fff9ce')+star(328,99,.8,'#fff7dc'));
const sprout=path('M16 77Q45 62 80 77L75 81H20Z','#c19a47')+line('M48 75Q52 52 42 39M49 60Q56 50 64 47','#336238',4)+
 path('M46 50Q15 49 13 21Q48 18 46 50','#6ea942')+path('M46 50L14 21Q43 20 46 50','#9acb5b')+
 path('M50 57Q52 27 84 29Q78 56 50 57','#328349')+path('M50 57Q51 28 84 29Z','#65b750');
const stalk=line('M48 84V28M48 27L38 16M48 27L58 14M48 29V9','#608634',4)+
 times(4,i=>group('translate(48 '+(38+i*12)+') scale('+(i%2?1:-1)+' 1)',path('M0 7Q3-20 37-15Q17-11 11 3Q7 11 0 7','#388045')+path('M1 6Q9-21 37-15Q11-9 1 6','#9bc748')));
const harvest=group('translate(48 51) scale(.93)',line('M-31 0C-31-55 31-55 31 0','#a66921',7)+times(3,i=>group('translate('+(-18+18*i)+' -5) rotate('+((i-1)*23)+') scale(.56)',maize()))+
 path('M-42 0H42L33 33Q0 45-33 33','#ae6f29')+times(6,i=>line('M'+(i*12-30)+' 4l'+(5-i*2)+' 29','#735125',3))+
 times(4,i=>line('M'+(-38+i*2)+' '+(5+i*8)+'q'+(38-i*2)+' 8 '+(76-i*4)+' 0','#e7b961',3.5))+line('M-43 0H43','#915e23',7));
const kernel=group('translate(46 49) rotate(-19)',path('M-16 22Q-31 4-27-12Q-24-31 2-29Q30-27 28-7Q25 10 14 25Q0 34-16 22','#d89413')+
 path('M-17 19Q-31-6-21-19Q-8-32 15-24Q30-20 21 1Q15 23 4 24Q-9 26-17 19','#ffcf30')+
 path('M-6 23Q-10 4 2-5Q13 4 7 24Q-1 30-6 23','#ffeb88')+line('M-16-10Q-13-18-5-18','#fff4bc',5));
[kernel,sprout,stalk,group('translate(47 48) rotate(22) scale(.97)',maize()),harvest].forEach((g,i)=>save('stage'+i,g,'0 0 96 96'));
save('logo',group('translate(45 47) rotate(21)',maize(true)),'0 0 92 96');
