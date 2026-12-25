const nav=document.querySelector("#nav");
const menu=document.querySelector(".menu");
menu?.addEventListener("click",()=>{
  const open=nav?.classList.toggle("open")||false;
  menu.setAttribute("aria-expanded",String(open));
});
nav?.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>nav.classList.remove("open")));
const year=document.querySelector("#year");
if(year)year.textContent=String(new Date().getFullYear());
