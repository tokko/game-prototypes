// The dock and the action sheets share the same small set of painted signs.
const face=(x,y,color,hat,skin='#ffc18a')=>'<g transform="translate('+x+' '+y+')"><path fill="'+color+'" d="M-9 10Q-9 3 0 2T9 10Z"/><circle cy="-3" r="6.3" fill="'+skin+'"/><path fill="'+hat+'" d="M-6-4Q-7-12 0-11Q7-11 6-4L2-7Q-2-4-6-4Z"/><path d="M-2-3v.8M2-3v.8M-1 0q1 1 2 0" fill="none" stroke-width="1"/></g>'
const signs={
 jobs:'<g transform="rotate(-8 20 20)"><rect x="6" y="6" width="28" height="31" rx="4" fill="#c47b3d"/><rect x="9" y="8" width="22" height="26" rx="2" fill="#fff2cf"/><path fill="#becbc2" d="M13 11V6h4a3 3 0 0 1 6 0h4v5Z"/><path stroke="#3b9062" d="m12 17 2 2 3-4m-5 9 2 2 3-4" fill="none" stroke-width="2.2"/><path d="M20 17h8m-8 7h8m-16 6h16" stroke="#996838"/></g>',
 team:face(10,25,'#eb7954','#b74e29','#d99161')+face(30,25,'#55b6da','#327894')+'<g transform="translate(20 21) scale(1.34)">'+face(0,0,'#2fb8a7','#603a2d')+'<path d="M-3-.5 0-1l3 1" stroke-width="1.7"/></g>',
 rooms:'<g transform="rotate(18 20 20)"><path fill="#fd7055" d="M6 14 15 8l9 6v22H6Z"/><circle cx="15" cy="14" r="2" fill="#fff3cd"/><path d="m15 13q-4-12 8-11 8 1 6 9" fill="none" stroke="#ffcb5b" stroke-width="2.6"/><path d="M15 31q2-6 0-10-4 0-5 3 0-5 5-5t5 4q-3-3-5-2" stroke="#fff1b1" fill="none"/></g><path fill="#ffc638" d="m26 20 7 11 4-2 2 4-6 4-11-15a7 7 0 1 1 4-2"/><circle cx="23" cy="15" r="2.6" fill="#905338"/>',
 build:'<path d="m4 31 21-8 12 4-21 10-12-3Z" fill="#d5833d"/><path d="m4 28 20-9 13 5-21 9Z" fill="#ffc275"/><path d="m16 33 1 4m8-16L7 29" stroke="#b7713e"/><g transform="rotate(40 20 20)"><rect x="15" y="8" width="7" height="29" rx="2.5" fill="#e78c3c"/><path d="M7 5h16q8 0 10 8l-8-3-4 4h-7l-4-3v2H6V5Z" fill="#bdd5d8"/><path d="M9 6h14" stroke="#fff"/></g>',
 books:'<g transform="skewX(-11) translate(5 0)"><rect x="5" y="6" width="28" height="31" rx="3" fill="#b14d3a"/><rect x="6" y="29" width="25" height="6" rx="2" fill="#ffe2a9"/><rect x="5" y="4" width="27" height="27" rx="3" fill="#ec7553"/><path d="M10 5v25"/><rect x="14" y="9" width="14" height="15" fill="#ffe8b7"/><path d="M17 21v-4m4 4v-7m4 7V11" stroke-width="2.2" stroke="#227968"/></g>',
 bell:'<circle cx="20" cy="8" r="3" fill="#ffbf29"/><path d="M6 28q0-17 14-17t14 17Z" fill="#ffa817"/><rect x="3" y="27" width="34" height="6" rx="3" fill="#ffca30"/><path d="M10 23q1-7 7-8" stroke="#fff2ae" stroke-width="3" fill="none"/><path d="m29 7 2-4m2 8 4-2" stroke="#e3782b" stroke-width="2.5"/>',
 coin:'<g fill="#eb9625"><ellipse cx="16" cy="28" rx="13" ry="7"/><ellipse cx="16" cy="24" rx="13" ry="7" fill="#ffdf4f"/><ellipse cx="24" cy="19" rx="13" ry="7"/><ellipse cx="24" cy="15" rx="13" ry="7" fill="#ffdd4f"/><ellipse cx="24" cy="10" rx="13" ry="7" fill="#ffc023"/><ellipse cx="24" cy="10" rx="9" ry="4" fill="none" stroke="#fff395"/></g>',
 sun:'<path stroke="#ffcc42" stroke-width="3.5" d="M20 2v3m0 30v3M2 20h3m30 0h3M7 7l2 2m22 22 2 2M7 33l2-2M31 9l2-2"/><circle cx="20" cy="20" r="11" fill="#ffbe19" stroke="#ffda54" stroke-width="2"/>',
 moon:'<path d="M27 3A17 17 0 1 0 37 27 16 16 0 0 1 27 3" fill="#ffeba7"/>',
 clean:'<path d="m17 24 16-21 4 3-17 21" fill="#c5813a"/><path d="M14 18 25 26 18 37 2 26Z" fill="#ffbd30"/><path d="m12 31 4-6m0 8 3-5M10 21l13 9" stroke="#b67733"/>',
 star:'<path d="m20 2 5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1Z" fill="#ffbf28"/>',
 bed:'<path d="M3 10v23m34-15v15M3 26h34" stroke="currentColor" stroke-width="4"/><circle cx="10" cy="17" r="4" fill="#fff0d6"/><path d="M16 21v-8h14q6 0 6 8Z" fill="#76d5c9"/>',
 cup:'<path d="M26 16h7a6 6 0 1 1 0 12h-7M6 14h23v10q0 11-11 11T6 24Z" fill="#f59051"/><path d="M12 9q-4-3 1-6m9 6q-4-3 1-6" fill="none"/>',
 bear:'<g fill="#e29a50"><circle cx="8" cy="9" r="6"/><circle cx="32" cy="9" r="6"/><circle cx="20" cy="21" r="15"/><ellipse cx="20" cy="25" rx="8" ry="6" fill="#ffdd9b"/><path d="M13 16v2m14-2v2m-9 5h4" stroke-width="3"/></g>',
 home:'<g stroke="currentColor" stroke-width="3" fill="none"><circle cx="20" cy="20" r="12"/><path d="M20 2v9m0 18v9M2 20h9m18 0h9"/></g>',
 play:'<path fill="currentColor" stroke="none" d="M10 6q0-3 3-1l21 13q3 2 0 4L13 35q-3 2-3-1Z"/>',
 pause:'<path stroke="currentColor" stroke-width="8" d="M12 9v22M28 9v22"/>',
 close:'<path stroke="currentColor" stroke-width="4" d="m9 9 22 22m0-22L9 31"/>',
 clock:'<circle cx="20" cy="20" r="16" fill="#ffe8a4"/><path d="M20 9v12l8 3" fill="none" stroke-width="3"/>'
}
signs.floors='<path d="M3 25 20 34 37 25v5L20 39 3 30Z" fill="#ef8c45"/><path d="M3 16 20 25 37 16v5L20 30 3 21Z" fill="#65c8b7"/><path d="M3 11 20 2 37 11 20 20Z" fill="#ffda74"/><path d="M10 11 20 6 30 11" stroke="#fff1ba" stroke-width="2"/>'
signs.fix=signs.build
signs.ghost='<path d="M7 35V19Q7 4 20 4t13 15v16l-5-4-4 4-4-4-4 4-4-4Z" fill="#d9f4ea"/><path d="M11 30V19q0-10 8-11" stroke="#fff" stroke-width="2.4"/><ellipse cx="15.5" cy="18" rx="2.3" ry="3.4" fill="#234b57"/><ellipse cx="24.5" cy="18" rx="2.3" ry="3.4" fill="#234b57"/><path d="M17 26q3 3 6 0" stroke="#234b57" stroke-width="2"/>'
signs.ward='<path d="M13 9q7-9 14 0" stroke-width="2.6"/><path d="M11 13h18l-3-5H14Z" fill="#37a092"/><rect x="12" y="13" width="16" height="18" rx="2" fill="#ffe89a"/><path d="M20 27q-6-3 0-11 6 8 0 11Z" fill="#ff8a3c"/><path d="M16 13v18m8-18v18" stroke-width="1.2"/><rect x="9" y="31" width="22" height="5" rx="2" fill="#37a092"/>'
signs.spill=signs.clean
signs.desk=signs.bell
signs.laundry='<rect x="5" y="3" width="30" height="34" rx="4" fill="#c6d6d5"/><rect x="6" y="4" width="28" height="9" rx="3" fill="#fff5da"/><path d="M10 8h7"/><circle cx="29" cy="8" r="2" fill="#ec7752"/><circle cx="20" cy="24" r="10" fill="#50889a"/><circle cx="20" cy="24" r="7" fill="#244654"/><path d="M13 24q3-3 7 0t7 0a7 7 0 0 1-14 0Z" fill="#76d8e2" stroke="none"/>'
export function icon(name){
  return '<svg class="icon" aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="#552e21" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+signs[name]+'</svg>'
}
