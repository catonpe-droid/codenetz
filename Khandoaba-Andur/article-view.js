(()=>{
const id=new URLSearchParams(location.search).get("id")||"";
const entries=Object.entries(window.templeArticles||{});
const item=entries.find(([path])=>path.split("/").pop().replace(/\.html$/,"")===id);
const body=document.querySelector("#article-body"),heading=document.querySelector("#article-title");
if(!item){heading.textContent="लेख उपलब्ध नाही";body.textContent="कृपया बातम्या किंवा इतिहास विभागातून लेख निवडा.";return}
const [path,article]=item;heading.textContent=article.title;document.title=article.title+" | श्री खंडोबा देवस्थान ट्रस्ट";
const months=["जानेवारी","फेब्रुवारी","मार्च","एप्रिल","मे","जून","जुलै","ऑगस्ट","सप्टेंबर","ऑक्टोबर","नोव्हेंबर","डिसेंबर"];const [,year,month]=path.split("/");document.querySelector("#article-date").textContent=months[Number(month)-1]+" "+year+" • संग्रहित लेख";
function safeImage(url){try{const u=new URL(url);return u.protocol==="https:"&&(/(^|\.)googleusercontent\.com$/.test(u.hostname)||u.hostname==="i.ytimg.com")}catch{return false}}
function addImage(url,alt){if(!safeImage(url)||/InShot_20251226_134500128\.jpg/i.test(url))return;const img=document.createElement("img");img.loading="lazy";img.alt=alt||article.title;img.src=url;img.onerror=()=>img.remove();body.append(img)}
function addText(text){text=text.trim();if(!text)return;const p=document.createElement("p");const pieces=text.split(/(\*\*[^*]+\*\*)/g);for(let s of pieces){const strong=s.startsWith("**")&&s.endsWith("**");if(strong)s=s.slice(2,-2);s=s.replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/\\([\\*#_\->[\]])/g,"$1").replace(/^#{1,6}\s+/,"").replace(/^\s*>\s*/gm,"");if(strong){const b=document.createElement("strong");b.textContent=s;p.append(b)}else p.append(document.createTextNode(s))}body.append(p)}
for(const block of article.markdown.split(/\n\s*\n/)){let cursor=0;const re=/\[!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\]\((https?:\/\/[^)\s]+)\)|!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;let match;while((match=re.exec(block))){addText(block.slice(cursor,match.index));addImage(safeImage(match[3])?match[3]:(match[2]||match[5]),match[1]||match[4]);cursor=re.lastIndex}addText(block.slice(cursor))}
const related=archive.filter(r=>articleURL(r[3])!=="article.html?id="+encodeURIComponent(id)).slice(0,3);buildCards("#related-articles",related,true);
})();