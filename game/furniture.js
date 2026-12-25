// Original 24px furniture. All shapes use the same integer grid as the building cursor.
export function furniture(n,r,wood,seed){
  const black='#221d28',gold='#e1ae64',gray='#867d85',white='#ebe6d8',blue='#74adbe',low='#4a4452';
  const box=(x,y,w,h,c)=>{r(x,y,w,h,black);r(x+1,y+1,w-2,h-2,c);r(x+1,y+1,w-2,1,'#fff6dc70');r(x+1,y+h-3,w-2,2,'#120e2345')};
  const basin=(x,y,w,h)=>{box(x,y,w,h,white);r(x+2,y+2,w-4,h-5,'#6d777f');r(x+3,y+3,w-6,h-7,blue);r(x+4,y+3,3,1,white)};
  if(n==='ceramic'||n==='parquet'||n==='runner'){
    const a=n==='ceramic'?['#716e72','#a99c8c','#b3a999']:n==='runner'?['#24444d','#395762','#345460']:['#50322e','#895a41','#976344'];
    r(0,0,24,24,a[0]);
    for(let x=0;x<24;x+=12)for(let y=0;y<24;y+=12){
      r(x,y,11,11,a[1+(seed+x/12+y/12)%2]);
      r(x,y,11,1,'#fff9cc33');
      if(n==='parquet')for(let k=3;k<12;k+=4){
        if(x===y)r(x+k,y,1,12,a[0]);else r(x,y+k,12,1,a[0]);
      }else if(n==='runner'){r(x+5,y+3,1,5,gold);r(x+3,y+5,5,1,gold)}
    }
  }else if(n==='sofa'||n==='bench'){
    const base=n==='sofa'?'#337270':'#975331',light=n==='sofa'?'#64a59c':'#d0914c';
    box(0,4,24,17,base);box(1,11,22,9,light);box(0,9,4,11,base);box(20,9,4,11,base);
    if(n==='sofa')box(4,6,8,8,seed%2?gold:'#e69171');
    r(2,21,3,2,black);r(19,21,3,2,black);
  }else if(n==='bed'){
    wood(1,0,22,24);box(3,2,18,19,white);box(5,3,14,6,'#e9d6b4');box(3,10,18,13,'#487393');
    r(4,11,16,2,'#94bfd6');r(7,14,1,6,'#699bb0');
  }else if(['desk','counter','dresser','cupboard'].includes(n)){
    wood(0,1,24,23);
    for(const x of [2,12]){box(x,10,10,10,'#8e4c30');r(x+4,12,2,2,gold)}
    if(n==='desk'){r(4,4,10,7,white);r(6,6,5,1,gray);r(17,3,3,5,'#be644a')}
    if(n==='counter')box(0,1,24,10,'#a89f8c');
    if(n==='cupboard')for(const x of [3,13])box(x,3,8,7,blue);
  }else if(n==='tv'||n==='picture'||n==='mirror'){
    if(n==='tv'){r(10,16,4,5,black);r(6,20,12,2,black)}
    box(1,2,22,16,n==='picture'?gold:black);r(3,4,18,11,n==='tv'?'#394057':blue);
    if(n==='picture'){r(4,10,16,4,'#416e50');r(6,7,5,6,'#244c3e');r(15,6,3,3,'#f9df96')}
    else for(let i=0;i<8;i++)r(6+i,13-i,3,1,'#a6d9f83a');
  }else if(n==='fridge'||n==='washer'||n==='oven'){
    box(2,1,20,22,n==='oven'?gray:white);
    if(n==='fridge'){r(3,9,18,1,low);r(5,4,1,4,gray);r(5,11,1,7,gray);r(15,5,3,3,'#d46656')}
    if(n==='washer'){box(6,8,12,12,low);box(8,10,8,8,blue);r(16,4,3,2,low)}
    if(n==='oven'){box(4,11,16,9,low);for(const x of [5,14])box(x,3,5,5,low);r(5,12,14,1,white);r(8,16,7,1,'#e37d46')}
  }else if(n==='toilet'){
    box(5,1,14,8,white);r(15,3,2,1,gray);basin(6,9,12,13);
  }else if(n==='shower'||n==='bath'||n==='sink'){
    basin(2,n==='sink'?6:1,20,n==='sink'?15:22);r(10,2,3,8,gray);r(10,3,1,6,white);
    if(n==='shower')for(let x=7;x<19;x+=3)r(x,10+x%3,1,6,'#d3f4fc');
  }else if(n==='stool'){wood(6,8,13,14);box(4,4,17,11,'#c28148')}
  else if(n==='light'){
    box(7,19,10,4,gold);r(11,8,2,12,gold);box(5,3,14,10,'#f4b35c');r(6,8,12,2,'#fff1a6');
  }else if(n==='flowers'||n==='hedge'){
    if(n==='flowers')wood(3,12,18,11);
    for(let i=0;i<4;i++){box(i*5,6+(i%2)*3,9,10,i%2?'#498160':'#336044');if(n==='flowers')box(i*5+1,4+i%2*3,6,6,i%2?'#e58b93':gold)}
  }else if(n==='rail'){for(let x=1;x<24;x+=7)r(x,5,3,16,low);box(0,5,24,5,gray)}
  else if(n==='clock'){wood(4,0,16,24);box(6,2,12,12,white);r(11,4,1,6,black);r(12,9,3,1,black);r(11,14,1,5,gold);r(10,18,4,3,gold)}
}
