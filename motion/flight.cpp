// QuotaPilot / light over the departure board. Offline software ray renderer.
// g++ -std=c++17 -fopenmp -O3 -ffast-math flight.cpp -o flight
#include <cstdio>
#include <vector>
#include <cmath>
#include <algorithm>
using namespace std;
struct V {
 float x,y,z;
 V operator*(float f)const{return {x*f,y*f,z*f};}
 V operator+(V v)const{return{x+v.x,y+v.y,z+v.z};}
 V operator-(V v)const{return{x-v.x,y-v.y,z-v.z};}
};
float sat(float a){return min(1.f,max(0.f,a));}
float ease(float a){a=sat(a);return a*a*(3-2*a);}
float sq(float a){return a*a;}
float rnd(int x,int y){unsigned i=(x*977u+197u*y+29871u);i=(i^(i>>16))*0x45d9f3bu;i=(i^(i>>16))*0x45d9f3bu;return (i^(i>>16))*.00000000023283064f;}
const int N=240;
struct Tile{float h,r,glow,heat,led;int size;};
Tile grid[N][N];
float tick,eye,zoom,angle,tilt; V pos,aim,up,right;
int track(int x){return x<-5?-4:x<5?1:5;}
float travel(int x,int y){return x+abs(y+4)*.43;}
void setCamera(float t){
 tick=t;
 eye=-17+34*ease(t*.97+.04);
 float x=eye-.45+1.2f*cos(t*6.28f);
 float y=-4+5*ease((x+9)/7)+4*ease((x-2)/7);
 zoom=7.1+5.8*sq(cos(t*3.14159))+24*ease((t-.76)/.24);
 tilt=.52+.42*ease(t*3)-.41*ease(t*4-1.9)+.91*ease(t*4-3);
 angle=-.45+.84*sin(t*4.35+.1);
 float ca=cos(angle),sa=sin(angle),ct=cos(tilt),st=sin(tilt);
 aim={-sa*ct,ca*ct,-st};right={ca,sa,0};up={-sa*st,ca*st,ct};
 pos=V{x,y,1.25f}-aim*zoom;
 for(int i=-N/2;i<N/2;i++)for(int j=-N/2;j<N/2;j++){
   int k=rnd((i+120)/4,(j+120)/4)>.84?4:rnd((i+120)/2,(j+120)/2)>.52?2:1;
   int a=((i+120)/k)*k-120,b=((j+120)/k)*k-120;
   if((b<=track(i)&&b+k>track(i))|| (a<=-5&&a+k>-5&&b<=1&&b+k>-4)||(a<=5&&a+k>5&&b<=5&&b+k>1)||abs(a-5)<4||abs(a+5)<4){k=1;a=i;b=j;}
   bool trace=j==track(i)||(i==-5&&j>=-4&&j<=1)||(i==5&&j>=1&&j<=5);
   float r=rnd(a,b),f=rnd(a-6,b+97);
   float d=eye-i-abs(j+4)*.38+abs(track(eye)+4)*.38;
   float ring=abs(sqrt(sq(a-eye)+sq(b-track(eye))));
   float wave=exp(-ring*.32);
   float h=.22+.82*r+.38*f+(k==4?.22:0)+wave*(1.08+.63*f)+.35*cos(t*5+a*.52+b*.66);
   float heat=exp(-.94*abs(j-track(i)))*ease(d*.48+1.2)+wave*.3;
   float led=f<.042? (.25f+wave*1.6f):0;
   float glow=0;
   if(trace){h=1.58+.1*ease(d*1.2);glow=ease(d*.81+.8)*(.6+1.65*exp(-.46*abs(d)));led=0;}
   if(i>=10&&i<=13&&j>=4&&j<=7){
     float rise=ease((t-.61)/.24);
     h=1.65+rise*2.17;glow=(i==10||i==13||j==4||j==7)?rise*.82:0;led=0;
   }
   grid[i+120][j+120]={max(.1f,h),r,glow,heat,led,k};
 }
}
V amber={1,.25f,.036f},white={1,.75f,.26f},sky={.50,.68,.77};
V render(float u,float v,float& blur){
 V D=aim+right*u+up*v;
 V back={.108,.177,.212};
 if(D.z>=-.03)return back;
 float z=(pos.z-4.3f)/(-D.z);
 V p=pos+D*z;
 int i=floor(p.x),j=floor(p.y),sx=D.x>=0?1:-1,sy=D.y>=0?1:-1;
 float dx=1/(abs(D.x)+1e-7),dy=1/(abs(D.y)+1e-7);
 float tx=z+abs(i+(sx>0)-p.x)*dx,ty=z+abs(j+(sy>0)-p.y)*dy;
 int side=0;
 for(int n=0;n<85;n++){
  if(i<-118||j<-118||i>=118||j>=118)return back;
  auto& tile=grid[i+120][j+120];
  float top=(pos.z-tile.h)/(-D.z);
  if(top<min(tx,ty)){
    if(top>z){side=0;z=top;}
    p=pos+D*z;
    int k=tile.size;
    float a=p.x-i+(i+120)%k,b=p.y-j+(j+120)%k;
    float A=min(a,k-a),B=min(b,k-b);
    float edge=side==1?B:side==2?A:min(A,B);
    float depth=max(0.f,tile.h-p.z);
    float val=tile.r;
    float spec=exp(-sq((u+.38+.2*sin(tick*6))/.42)-sq((v-.29)/.28));
    float ao=1;
    if(!side){
     float delta=grid[i+120-sx][j+120].h-tile.h;
     float delt=grid[i+120][j+120-sy].h-tile.h;
     ao-=.5f*sat(delta)*sat(1-A*2.5)+.39f*sat(delt)*sat(1-B*2.5);
    }
    V base=sky*((.088f+.14f*val+.033f*tile.h+(.6f+.3f*val)*spec)*ao);
    if(side)base=sky*((side==1?.12f:.077f)*(.6f+val)*exp(-depth*.9f));
    base=base+amber*(tile.heat*(.38f+.5f*spec)*(.18f+val));
    if(!side&&edge<.018)base=base*.38f;
    if((!side&&edge>.018&&edge<.038)||(side&&depth<.023))base=base+sky*(.12f+.18f*val+spec*.53f)+amber*(.57f*tile.heat);
    if(!side&&val>.55&&edge>.09&&edge<.1)base=base+sky*.12f;
    float g=tile.glow;
    if(g>0){
     float line=side?depth:edge;
     base=amber*(g*(.93+.16*sin((a+b)*82)))+white*(g*(.17+1.58*exp(-line*27)));
     if(side)base=base*(.35+.65*exp(-depth*1.3));
    }
    if(tile.led>0&&!side&&abs(a-.5)<.18&&abs(b-.5)<.18)base=white*(tile.led*2)+amber;
    if(!side&&val<.22&&a<.27&&a>.16&&b>.13&&b<.44)base=base+sky*.21;
    float fog=sat((z/zoom-1.1f)*.68f);
    blur=sat((abs(z/zoom-1.02f)-.22f)*2.65f);
    return base*(1-fog)+back*fog;
  }
  if(tx<ty){z=tx;tx+=dx;i+=sx;side=1;}else{z=ty;ty+=dy;j+=sy;side=2;}
 }
 return back;
}
int W=1280,H=720;
void box(vector<V>&a,vector<V>&b,int d){
 for(int i=0;i<2;i++){
  int m=i?W:H,n=i?H:W,str=i?W:1;
  #pragma omp parallel for
  for(int y=0;y<m;y++){
    int z=y*(i?1:W);V acc={};
    for(int x=-d;x<=d;x++)acc=acc+a[z+max(0,x)*str];
    for(int x=0;x<n;x++){
     b[z+x*str]=acc*(1.f/(2*d+1));
     acc=acc+a[z+min(n-1,x+d+1)*str]-a[z+max(0,x-d)*str];
    }
  }a.swap(b);
 }
}
unsigned char tone(float f){return 255*sat(f<.72?f:.72f+.28f*(1-exp(-3.57f*(f-.72f))));}
int main(int argc,char**argv){
 int len=W*H;
 vector<V> c(len),b(len),gl(len),temp(len);vector<float> f(len);vector<unsigned char> img(len*3);
 for(int frame=0;frame<180;frame++){
  if(argc>1&&frame!=atoi(argv[1]))continue;
  setCamera(frame/179.f);
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
   int i=y*W+x;float u=(x-W*.5f)/W,v=(H*.5f-y)/W;
   c[i]=(render(u,v,f[i])+render(u+.5f/W,v-.5f/W,f[i]))*.5f;
   gl[i]=c[i]*sat((c[i].x-.54f)*1.5f);
  }
  b=c;box(b,temp,3);box(b,temp,3);box(gl,temp,6);box(gl,temp,5);
  for(int i=0;i<len;i++)c[i]=c[i]*(1-f[i])+b[i]*f[i]+gl[i]*.39f;
  box(gl,temp,22);box(gl,temp,19);
  #pragma omp parallel for
  for(int i=0;i<len;i++){
    V col=(c[i]+gl[i]*.56f)*(1.13-.89*sq((i%W)/float(W)-.5f)-.72*sq(i/float(len)-.48f));
    float grain=(rnd(i,24)-.5)*.023;
    img[i*3]=tone(col.x+grain);img[i*3+1]=tone(col.y+grain);img[i*3+2]=tone(col.z+grain);
  }
  fwrite(img.data(),1,img.size(),stdout);
 }
}
