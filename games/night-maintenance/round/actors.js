import * as T from '../vendor/three.module.min.js';
import {group,ball,cyl,box,rod,ring,bake} from './craft.js';
const ash=0xb6b6a8,hair=0x151312,dark=0x161715;
const PI=Math.PI;
// Faces look down local -Z. Eyes, jaws and palms remain separate from the spine.
function face(g,kind){
 const head=group(g),pale=kind==='glass',normal=kind==='warden',child=kind==='child';
 const skin=pale?0xe7ded1:normal?0xad7857:child?0xd7b499:0xb39c84;
 ball(head,skin,0,.032,0,.249,.305,.236,7);
 ball(head,skin,0,-.049,-.036,.19,.207,.172,7);
 for(const side of [-1,1]){
  const x=side*.054;
  ball(head,normal?0x483a2d:0x372c29,x,.009,-.107,.085,pale?.084:.052,.048).rotation.z=side*.13;
  ball(head,0x0e0b0c,x,.005,-.131,.059,.038,.03);
  ball(head,pale?0xffead1:0xddcbb0,x,.006,-.149,pale?.013:.008,.011,.006,6);
  if(!normal&&!child)for(let i=0;i<3;i++)rod(head,0x59493f,[x+.011*i,-.012,-.12],[x+.009*i,-.063-i*.013,-.106],.004,7,.2);
  if(normal)ball(head,0x52443c,x,.033,-.114,.088,.018,.02).rotation.z=side*.18;
 }
 ball(head,skin,0,-.023,-.117,.035,.063,.048,7);
 ball(head,0x391819,0,-.094,-.106,.084,pale?.111:.019,.039);
 if(pale)ball(head,0x0d090a,0,-.099,-.125,.071,.092,.032);
 if(normal){
  ball(head,0x433832,0,-.068,-.116,.122,.034,.045);
  ball(head,0x272d26,0,.128,.004,.279,.155,.264,7);
  box(head,0x272d26,0,.092,-.107,.258,.019,.19,7);
 }else{
  ball(head,hair,0,.075,.045,.276,.286,.238,7);
  for(let i=0;i<26;i++){
   const a=.87+i*.181,x=.13*Math.sin(a),z=-.116*Math.cos(a);
   const length=(child?.23:pale?.34:.59)+.12*Math.sin(i*9)**2;
   rod(head,hair,[x*.63,.151,z*.73],[x,.014,z],.026,7,1.12);
   const mid=[x*1.12,-length*.58,z+.027*Math.sin(i)+.015];
   rod(head,i%3?hair:0x251f1a,[x,.025,z],mid,.028,7,.73);
   rod(head,i%3?hair:0x251f1a,mid,[x*1.13,-length,z+.055*Math.sin(i)+.08],.021,7,.04);
  }
  for(let i=0;i<6;i++)rod(head,hair,[-.08+i*.031,.155,-.091],[-.117+i*.024,.011-.08*Math.cos(i),-.151],.012,7,.08)
 }
 bake(head);return head
}
function hand(parent,color){
 const palm=group(parent);
 ball(palm,color,0,0,0,.123,.156,.06,7);
 for(let i=0;i<5;i++){
  const x=(i-2)*.026,h=[.087,.139,.161,.148,.119][i];
  rod(palm,color,[x,.028,0],[x*1.82,h,-.023],.016,7,.63);
  rod(palm,color,[x*1.82,h,-.023],[x*2.03,h+.041,-.052],.011,7,.54)
 }
 bake(palm);return palm
}
export {crawler} from './crawler.js';
export function figure(parent,kind){
 const root=group(parent),torso=group(root),shade=kind==='shade',child=kind==='child',normal=kind==='warden';
 const cloth=normal?0x374957:child?0xc18932:shade?0x151920:0x3e3938;
 const head=shade?group(root):face(root,kind);
 if(shade){
  ball(head,0x12141a,0,0,0,.249,.413,.321,7);
  for(const a of [-1,1])ball(head,0xd4e6d9,a*.044,-.035,-.146,.017,.013,.01,6)
 }
 const arms=[];
 for(const a of [-1,1]){
  const limb=group(root,a*.22,1.36,0);
  rod(limb,cloth,[0,0,0],[a*.088,-.347,.02],.105,7,.72);
  rod(limb,shade?cloth:normal||child?cloth:ash,[a*.088,-.333,.02],[a*.096,shade?-.963:-.647,-.095],.075,7,.59);bake(limb);
  const palm=hand(root,shade?dark:normal||child?0x282320:0xf0dfcf);
  arms.push({palm,limb,a});
  if(!shade){
   cyl(torso,0x252327,a*.127,.467,0,.107,.82,7);
   ball(torso,child?0xa63321:dark,a*.127,.11,-.048,.213,.231,.34,4)
  }
 }
 cyl(torso,cloth,0,shade?.78:1.034,0,shade?.316:.244,shade?1.31:.867,7,shade?.66:.97).scale.z*=.74;
 ball(torso,cloth,0,1.363,0,.58,.319,.352,7);
 if(shade)for(let i=0;i<15;i++){
  const a=i*PI/7.5;
  rod(torso,0x17181c,[.18*Math.cos(a),1.31,.15*Math.sin(a)],[.336*Math.cos(a),.016+.24*Math.cos(i)**2,.222*Math.sin(a)],.052,7,.21)
 }
 if(child||normal){
  for(let i=0;i<3;i++)box(torso,child?0xddb36b:0x242421,0,1.27-i*.18,-.202,child?.17:.038,.035,.038);
  if(child)ball(torso,0x8e2719,0,1.472,-.015,.505,.188,.42,7);
  else box(torso,0xddd4b5,0,1.243,-.182,.45,.048,.045,7)
 }
 bake(torso);
 return {root,head,pose(t,reach=0,tilt=0){
  head.position.set(.033*Math.sin(t),1.633+.022*Math.sin(t*3),-.046-reach*.12);
  head.rotation.z=tilt;head.scale.setScalar(child?1.55:shade?1.07:1.24);
  for(const {palm,limb,a} of arms){
   limb.rotation.x=reach*1.21+.068*Math.sin(t*3)*a;
   const y=shade?.391:.715;
   palm.position.set(a*.32,y+reach*.59,-.106-reach*.533);
   palm.rotation.x=reach?0:PI;
   if(reach>0)palm.scale.setScalar(1.26)
  }
 }};
}
