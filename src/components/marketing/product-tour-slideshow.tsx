"use client";

import Image from "next/image";
import {useCallback,useEffect,useRef,useState} from "react";
import type {WheelEvent} from "react";

type Slide={src:string;title:string;text:string;alt:string};

const desktopSlides=[
 {src:"/images/product-tour/dashboard-sidebar.webp",title:"Start with the whole school",text:"See scheduling work, invoice progress, the calendar, and student activity from the dashboard. The sidebar keeps every major area close by.",alt:"Common Time dashboard with sidebar navigation, invoice status, calendar, and school activity"},
 {src:"/images/product-tour/calendar-week.webp",title:"See the teaching week clearly",text:"Review students, teachers, times, and open space together. Switch between day, week, and month without rebuilding the schedule elsewhere.",alt:"Common Time weekly calendar populated with piano lessons across several teachers and students"},
 {src:"/images/product-tour/school-matrix.webp",title:"Understand the student list at a glance",text:"Compare families, regular lesson times, teachers, places, and recent attendance in one adjustable view.",alt:"Common Time school matrix comparing students, payers, teachers, times, and lesson activity"},
 {src:"/images/product-tour/lesson-details.webp",title:"Handle the lesson from the calendar",text:"Open a lesson to check its teacher, place, payment status, rescheduling options, and attendance without leaving the schedule.",alt:"Common Time lesson detail panel opened beside the weekly calendar"},
 {src:"/images/product-tour/find-opening.webp",title:"Find an opening without comparing calendars",text:"Choose the teacher, lesson length, day, and time range to see the school’s available teaching windows.",alt:"Common Time opening finder showing teacher filters and available times"},
 {src:"/images/product-tour/invoice-queue.webp",title:"Keep invoices moving",text:"See drafts, approvals, balances, and paid invoices together, then open the record that needs attention.",alt:"Common Time invoice page with the invoice queue opened from the sidebar"},
 {src:"/images/product-tour/add-student-payer.webp",title:"Connect students and payers as you add them",text:"Add a student to an existing family or create the payer at the same time. The relationship remains editable in the family record.",alt:"Common Time form for adding a student and connecting an existing payer"},
 {src:"/images/product-tour/school-settings.webp",title:"Keep the studio details together",text:"Manage the school identity, contact details, teaching setup, policies, payments, notifications, and appearance from one settings area.",alt:"Common Time school settings showing the school identity and contact sections with private contact details blurred"},
 {src:"/images/product-tour/appearance-controls.webp",title:"Make the workspace feel like your studio",text:"Choose the palette and typography used throughout the school workspace without changing how the tools work.",alt:"Common Time appearance settings with palette and font choices"},
] as const satisfies readonly Slide[];

type TourView="desktop"|"mobile";

const mobileSlides=[
 {src:"/images/product-tour/mobile/welcome-today.webp",title:"Start the day with the essentials",text:"Open to a friendly summary of today’s lessons, invoices needing attention, and scheduling work—without digging through several screens.",alt:"Common Time mobile daily welcome showing lessons, invoices, and scheduling work"},
 {src:"/images/product-tour/mobile/dashboard.webp",title:"Run the studio from your phone",text:"The mobile dashboard keeps the same schedule, invoice, and student information available when you are away from the desk.",alt:"Common Time mobile dashboard with scheduling and invoice sections"},
 {src:"/images/product-tour/mobile/navigation-drawer.webp",title:"Everything stays within reach",text:"Open the bottom navigation drawer to move between students, families, staff, settings, invoices, and everyday shortcuts.",alt:"Common Time mobile navigation drawer with main areas and shortcuts"},
 {src:"/images/product-tour/mobile/lesson-details.webp",title:"Handle a lesson wherever you are",text:"Check the time, teacher, instrument, location, payment options, and rescheduling tools from one focused lesson view.",alt:"Common Time mobile lesson details with schedule and payment information"},
 {src:"/images/product-tour/mobile/find-opening.webp",title:"Find the next available time",text:"Filter the school’s real availability by teacher, lesson, day, and time range without comparing separate calendars.",alt:"Common Time mobile opening finder with teacher, lesson, day, and time filters"},
 {src:"/images/product-tour/mobile/families.webp",title:"Keep families and students connected",text:"Search payer accounts and see their students, contact details, invoices, and payment readiness from a compact family record.",alt:"Common Time mobile family directory showing a family, students, and payment status"},
 {src:"/images/product-tour/mobile/family-calendar.webp",title:"Give families a clear calendar",text:"Families can review each student’s lessons and find another time from a phone-friendly calendar of their own.",alt:"Common Time mobile family lesson calendar with scheduled lessons"},
 {src:"/images/product-tour/mobile/prepare-invoice.webp",title:"Prepare an invoice in a few steps",text:"Choose the family and month, bring in that month’s lessons, or begin with an empty invoice when you need full control.",alt:"Common Time mobile invoice preparation showing a family and service month"},
 {src:"/images/product-tour/mobile/invoice-adjustment.webp",title:"Make precise invoice adjustments",text:"Add a charge, credit, or lesson with a clear explanation before the invoice is approved and sent.",alt:"Common Time mobile invoice adjustment form for adding a charge, credit, or lesson"},
] as const satisfies readonly Slide[];
const slideSets:Record<TourView,readonly Slide[]>={desktop:desktopSlides,mobile:mobileSlides};

export function ProductTourSlideshow(){
 const [view,setView]=useState<TourView>("desktop");
 const [active,setActive]=useState(0);
 const [paused,setPaused]=useState(false);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const wheelDistance=useRef(0);
 const wheelLocked=useRef(false);
 const wheelResetTimer=useRef<number|null>(null);
 const slides=slideSets[view];
 const hasViewToggle=desktopSlides.length>0&&mobileSlides.length>0;
 const show=useCallback((index:number)=>setActive((index+slides.length)%slides.length),[slides.length]);

 const chooseView=(nextView:TourView)=>{
  if(slideSets[nextView].length===0)return;
  setView(nextView);
  setActive(0);
 };

 const finishSwipe=(x:number,y:number)=>{
  const start=touchStart.current;
  touchStart.current=null;
  if(!start)return;
  const horizontal=x-start.x;
  const vertical=y-start.y;
  if(Math.abs(horizontal)<50||Math.abs(horizontal)<=Math.abs(vertical))return;
  show(active+(horizontal<0?1:-1));
 };

 const handleWheel=(event:WheelEvent<HTMLDivElement>)=>{
  if(Math.abs(event.deltaX)<=Math.abs(event.deltaY)||wheelLocked.current)return;
  event.preventDefault();
  wheelDistance.current+=event.deltaX;
  if(wheelResetTimer.current)window.clearTimeout(wheelResetTimer.current);
  wheelResetTimer.current=window.setTimeout(()=>{wheelDistance.current=0},140);
  if(Math.abs(wheelDistance.current)<55)return;
  show(active+(wheelDistance.current>0?1:-1));
  wheelDistance.current=0;
  wheelLocked.current=true;
  window.setTimeout(()=>{wheelLocked.current=false},650);
 };

 useEffect(()=>{
  if(paused||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const timer=window.setInterval(()=>setActive(current=>(current+1)%slides.length),8000);
  return()=>window.clearInterval(timer);
 },[paused,slides.length]);

 return <div className="relative mt-10 px-0 sm:px-14" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)} onFocusCapture={()=>setPaused(true)} onBlurCapture={(event)=>{if(!event.currentTarget.contains(event.relatedTarget))setPaused(false)}}>
  {hasViewToggle?<div className="mb-5 flex justify-center" role="group" aria-label="Choose screenshot size"><div className="inline-flex rounded-full border border-line bg-canvas p-1">{(["desktop","mobile"] as const).map(option=><button key={option} type="button" onClick={()=>chooseView(option)} aria-pressed={view===option} className={`rounded-full px-4 py-2 text-xs uppercase tracking-[0.12em] transition ${view===option?"bg-ink text-canvas":"text-muted hover:text-ink"}`}>{option}</button>)}</div></div>:null}
  <button type="button" onClick={()=>show(active-1)} className="absolute left-0 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-2xl text-ink shadow-lg transition hover:border-brand hover:text-brand sm:flex" aria-label="Show previous product screen">‹</button>
  <button type="button" onClick={()=>show(active+1)} className="absolute right-0 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-2xl text-ink shadow-lg transition hover:border-brand hover:text-brand sm:flex" aria-label="Show next product screen">›</button>
  <div className="touch-pan-y overflow-hidden rounded-card border border-line bg-ink shadow-2xl shadow-ink/15" onWheel={handleWheel} onTouchStart={(event)=>{const touch=event.changedTouches[0];touchStart.current={x:touch.clientX,y:touch.clientY}}} onTouchEnd={(event)=>{const touch=event.changedTouches[0];finishSwipe(touch.clientX,touch.clientY)}} onTouchCancel={()=>{touchStart.current=null}}>
   <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3" aria-hidden="true"><span className="h-2.5 w-2.5 rounded-full bg-brand"/><span className="h-2.5 w-2.5 rounded-full bg-canvas/35"/><span className="h-2.5 w-2.5 rounded-full bg-canvas/20"/><span className="ml-3 text-[0.65rem] uppercase tracking-[0.14em] text-canvas/55">Common Time</span></div>
   <div className="flex transition-transform duration-700 ease-in-out" style={{transform:`translateX(-${active*100}%)`}}>
    {slides.map((slide,index)=><article key={slide.src} className="w-full shrink-0" aria-hidden={index!==active}>{view==="mobile"?<div className="flex justify-center bg-canvas/10 px-4 py-6 sm:px-8 sm:py-8"><div className="relative aspect-[1080/2340] w-full max-w-[24rem] overflow-hidden rounded-[1.75rem] border border-white/15 bg-black shadow-2xl"><Image src={slide.src} alt={slide.alt} fill sizes="(min-width: 640px) 384px, calc(100vw - 2rem)" priority={index===0} draggable={false} className="select-none object-contain"/></div></div>:<div className="relative aspect-[1440/941] bg-canvas/10"><Image src={slide.src} alt={slide.alt} fill sizes="(min-width: 1200px) 1056px, 100vw" priority={index===0} draggable={false} className="select-none object-contain"/></div>}<div className="grid gap-3 border-t border-white/10 px-5 py-5 text-canvas sm:grid-cols-[auto_1fr] sm:gap-6 sm:px-7"><p className="text-xs uppercase tracking-[0.14em] text-brand">{String(index+1).padStart(2,"0")} / {String(slides.length).padStart(2,"0")}</p><div><h3 className="font-display text-2xl sm:text-3xl">{slide.title}</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-canvas/65">{slide.text}</p></div></div></article>)}
   </div>
  </div>
  <div className="mt-5 flex items-center justify-between gap-4"><button type="button" onClick={()=>show(active-1)} className="text-2xl text-ink sm:hidden" aria-label="Show previous product screen">‹</button><div className="flex flex-wrap justify-center gap-2" aria-label="Choose a product screen">{slides.map((slide,index)=><button key={slide.title} type="button" onClick={()=>show(index)} aria-label={`Show ${slide.title}`} aria-current={index===active?"true":undefined} className={`h-2.5 rounded-full transition-all duration-300 ${index===active?"w-10 bg-brand":"w-2.5 bg-line hover:bg-brand/50"}`}/>)}</div><button type="button" onClick={()=>show(active+1)} className="text-2xl text-ink sm:hidden" aria-label="Show next product screen">›</button></div>
  <p className="sr-only" aria-live="polite">Showing {slides[active].title}</p>
 </div>;
}
