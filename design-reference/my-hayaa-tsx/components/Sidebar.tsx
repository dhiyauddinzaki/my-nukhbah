"use client";
const items = [
 {label:"Utama"},
 {id:"admin",text:"Dasbor Admin",href:"/admin",icon:"i-dash"},
 {id:"master",text:"Master Data",href:"/admin/master",icon:"i-database"},
 {label:"Program"},
 {id:"asrama",text:"Asrama",href:"/asrama",icon:"i-house"},
 {id:"pembinaan",text:"Pembinaan Al-Quran",href:"/pembinaan",icon:"i-book"},
 {id:"mutamayyizun",text:"Mutamayyizun",href:"/mutamayyizun",icon:"i-spark"},
 {id:"ekstra",text:"Program Ekstra",href:"/ekstra",icon:"i-cap"},
 {id:"portfolio",text:"Portfolio Santri",href:"/portfolio",icon:"i-user"},
 {id:"kalender",text:"Kalender",href:"/kalender",icon:"i-cal"},
 {id:"rekap-admin",text:"Rekap Admin",href:"/rekap-admin",icon:"i-chart"},
];
export function Sidebar({active="admin"}: {active?:string}) { return (<nav className={"hy col"} aria-label={"Menu utama"} style={{"width": "264px", "height": "900px", "padding": "24px 16px 20px", "background": "var(--surface)", "position": "sticky", "top": "0"}}><a href={"/admin"} className={"row g12"} style={{"padding": "0 6px 8px"}}><svg width={"44"} height={"44"} viewBox={"0 0 44 44"} role={"img"} aria-label={"Logo My-HAYAA"}><rect width={"44"} height={"44"} rx={"13"} fill={"#0f766e"} /><path d={"M28 11a12 12 0 1 0 0 22a9.5 9.5 0 1 1 0-22z"} fill={"#e8b95a"} /><circle cx={"30"} cy={"15"} r={"1.8"} fill={"#fff"} /></svg><div><p className={"serif t20 w7"} style={{"lineHeight": "1.1"}}>{"My-HAYAA"}</p><p className={"t11 muted w6"}>{"Pesantren Hidayatullah"}</p></div></a><div className={"orn"} style={{"margin": "12px 6px 0"}}></div><div className={"col"} style={{"gap": "2px", "flex": "1"}}>{items.map(item => item.label ? <p key={item.label} className="navlabel">{item.label}</p> : <a key={item.href} href={item.href} className={`navitem ${active===item.id?"on":""}`}><i className={`ic ${item.icon}`} />{item.text}</a>)}</div><div className={"panel col g12 nav-profile"} style={{"padding": "14px"}}><div className={"row g12"}><span className={"av tone-teal"}>{"UF"}</span><div className={"grow"}><p className={"w7 t13"} style={{"lineHeight": "1.25"}}>{"Ust. Fulan Hakim"}</p><span className={"badge tone-indigo"} style={{"marginTop": "4px"}}>{"Admin"}</span></div></div><div className={"row g8"}><button className={"btn btn-outline btn-sm grow"} type={"button"}><i className={"ic i-moon s16"}></i>{"Gelap"}</button><button className={"btn btn-ghost btn-sm"} type={"button"} aria-label={"Keluar"}><i className={"ic i-out s16"}></i>{"Keluar"}</button></div></div></nav>); }
