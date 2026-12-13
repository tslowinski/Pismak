const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const icons={
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.2',
 eye:'M2 12Q12 -4 22 12Q12 28 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 down:'M6 9l6 6 6-6',left:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',
 right:'M4 12h16m-6-6 6 6-6 6',
 file:'M6 2h8l5 5v15H5V2h1M14 2v6h5M9 12h6M9 16h6',
 expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v6h16v-6'
}
all('[data-icon]').forEach(s=>s.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[s.dataset.icon]+'"/></svg>')
const latin='abcdefghijklmnopqrstuvwxyz'
const sets={
 Polski:latin+'ąćęłńóśźż',Angielski:latin,Niemiecki:latin+'äöüß',Francuski:latin+'àâæçéèêëîïôœùûüÿ',Hiszpański:latin+'áéíñóúü',Włoski:latin+'àèéìíîòóù',Portugalski:latin+'áâãàçéêíóôõúü',Czeski:latin+'áčďéěíňóřšťúůýž',Słowacki:latin+'áäčďéíĺľňóôŕšťúýž',Ukraiński:'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя',Grecki:'αβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ',Szwedzki:latin+'åäö',Norweski:latin+'æøå',Duński:latin+'æøå',Węgierski:latin+'áéíóöőúüű',Rumuński:latin+'ăâîșț'
}
const flags=['','🇬🇧','🇩🇪','🇫🇷','🇪🇸','🇮🇹','🇵🇹','🇨🇿','🇸🇰','🇺🇦','🇬🇷','🇸🇪','🇳🇴','🇩🇰','🇭🇺','🇷🇴']
let cols=5,page=0,total,letters,files=[],url
Object.keys(sets).forEach((name,i)=>{
 $('languages').insertAdjacentHTML('beforeend','<label><input type="checkbox" value="'+name+'" '+(i?'':'checked')+'>'+name+'</label>')
})
for(let c=4;c<=7;c++){
 const b=document.createElement('button')
 b.textContent=c*(c+1)
 b.onclick=()=>{cols=c;update()}
 $('density').append(b)
}
function menu(show){
 $('languages').hidden=!show
 $('select').setAttribute('aria-expanded',show)
}
$('select').onclick=()=>menu($('languages').hidden)
document.addEventListener('click',e=>{if(!e.target.closest('#languages,#select'))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
function enforce(q){
 const checked=all(q+' input:checked')
 all(q+' input').forEach(el=>el.disabled=el.checked&&checked.length===1)
 return checked.map(el=>el.value)
}
function invalidate(){
 all('nav button')[2].disabled=true
 if(url)URL.revokeObjectURL(url)
}
function update(){
 invalidate()
 const langs=enforce('#languages')
 $('selected').innerHTML=langs.map(name=>{
 const i=Object.keys(sets).indexOf(name)
 return (i?flags[i]:'<i class="flag"></i>')+' '+name
 }).join(' · ')
 enforce('#types')
 const [upper,lower,digits,marks]=all('#types input').map(el=>el.checked)
 const chars=new Set()
 for(const lang of langs)for(const ch of sets[lang]){
 if(upper)chars.add(ch==='ß'?'ẞ':ch.toUpperCase())
 if(lower)chars.add(ch)
 }
 if(digits)for(const ch of '0123456789')chars.add(ch)
 if(marks)for(const ch of '.,!?;:…-–—()„”«»"’\'¿¡/@&%#+=')chars.add(ch)
 letters=[...chars].join('')
 page=0
 total=Math.ceil(letters.length/(cols*(cols+1)))
 all('#density button').forEach((b,i)=>{
 b.classList.toggle('on',i+4===cols)
 b.setAttribute('aria-pressed',i+4===cols)
 })
 const plural=n=>n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)
 $('stats').innerHTML='<strong>'+letters.length+'</strong> '+(plural(letters.length)?'znaki':'znaków')+' &nbsp;·&nbsp; <strong>'+total+'</strong> '+(total===1?'strona':plural(total)?'strony':'stron')+' A4'
 $('download').href='/template?'+new URLSearchParams({letters,cols})
 render()
}
function render(){
 $('prev').disabled=!page
 $('next').disabled=page===total-1
 $('page').textContent='Strona '+(page+1)+' z '+total
 const paper=$('paper')
 paper.innerHTML='<div class="paperhead"><strong>Pismak</strong>Szablon pisma &nbsp; • &nbsp; '+(page+1)+' / '+total+'</div><div class="cells"></div><div class="paperfoot">Pisz ciemnym pisakiem. Zostaw odstęp od ramek i oznaczeń.</div>'
 for(const x of ['left','right'])for(const y of ['top','bottom']){
 const m=document.createElement('div')
 m.className='mark';m.style[x]='3%';m.style[y]='2.1%'
 paper.append(m)
 }
 const grid=paper.querySelector('.cells')
 grid.style.gridTemplate='repeat('+(cols+1)+',1fr) / repeat('+cols+',1fr)'
 grid.style.fontSize=18/(cols+1)+'cqw'
 const n=cols*(cols+1)
 for(const [i,ch] of [...letters.slice(page*n,page*n+n)].entries()){
 const cell=document.createElement('div')
 cell.className='cell';cell.textContent=ch
 if(!page&&i<cols+3&&/[a-zA-Z]/.test(ch)){
 const span=document.createElement('span')
 span.textContent=ch;cell.append(span)
 }
 grid.append(cell)
 }
}
$('languages').onchange=$('types').onchange=update
$('prev').onclick=()=>{page--;render()}
$('next').onclick=()=>{page++;render()}
$('zoom').onclick=()=>{
 const box=$('large').querySelector('div')
 box.className='sheet'
 box.innerHTML=$('paper').innerHTML
 $('large').showModal()
}
$('help').onclick=()=>$('guide').showModal()
all('.close').forEach(b=>b.onclick=()=>b.parentNode.close())
function step(n){
 all('.stage').forEach((s,i)=>s.hidden=n!==i)
 all('nav button').forEach((b,i)=>b.classList.toggle('active',i===n))
 window.scrollTo(0,0)
}
all('[data-step]').forEach(b=>b.onclick=()=>step(+b.dataset.step))
function fileList(){
 invalidate()
 $('list').replaceChildren()
 files.forEach((f,i)=>{
 const row=document.createElement('div'),b=document.createElement('button')
 b.textContent='Usuń'
 b.onclick=()=>{files.splice(i,1);fileList()}
 row.append(b,document.createTextNode(f.name))
 $('list').append(row)
 })
 const over=files.reduce((s,f)=>s+f.size,0)>=48*1024**2
 $('error').textContent=over?'Pliki przekraczają 48 MB.':''
 $('make').disabled=!files.length||over
}
$('files').onchange=e=>{files.push(...e.target.files);e.target.value='';fileList()}
$('name').oninput=invalidate
$('make').onclick=async()=>{
 const form=new FormData()
 form.append('letters',letters)
 form.append('cols',cols)
 form.append('name',$('name').value)
 for(const f of files)form.append('files',f)
 $('error').textContent=''
 $('make').textContent='Przetwarzanie…'
 const controls=all('button,input').filter(b=>!b.disabled)
 controls.forEach(b=>b.disabled=true)
 try{
 const r=await fetch('/font',{method:'POST',body:form})
 if(!r.ok)throw Error((await r.json()).error)
 const bytes=await r.arrayBuffer()
 const face=await new FontFace('sample',bytes).load()
 document.fonts.forEach(f=>{if(f.family==='sample')document.fonts.delete(f)})
 document.fonts.add(face)
 invalidate()
 url=URL.createObjectURL(new Blob([bytes],{type:'font/ttf'}))
 $('save').href=url
 $('save').download=($('name').value.trim()||'Pismak')+'.ttf'
 const codes=new Set(r.headers.get('X-Glyphs').split(',').map(Number))
 const found=[...letters].filter(ch=>codes.has(ch.codePointAt(0)))
 $('test').value=found.join(' ')
 $('missing').textContent=[...letters].filter(ch=>!found.includes(ch)).join(' ')||'Brak. Wszystkie znaki są gotowe.'
 $('result').textContent='Znaki w foncie: '+found.length+' z '+letters.length+'. Brakujące znaki w polu testowym zastąpi krój systemowy.'
 all('nav button')[2].disabled=false
 step(2)
 }catch(e){$('error').textContent=e.message.includes(' ' )&&e.name==='Error'?e.message:'Nie udało się utworzyć fontu. Sprawdź pliki i spróbuj ponownie.'}
 finally{controls.forEach(b=>b.disabled=false);$('make').textContent='Generuj font'}
}
const configInputs=all('#languages input,#types input')
$('download').onclick=()=>{
 try{
 localStorage.setItem('pismak-template-v1',JSON.stringify({cols,checked:configInputs.map(el=>el.checked)}))
 }catch{}
}
try{
 const config=JSON.parse(localStorage.getItem('pismak-template-v1'))
 if(config && [4,5,6,7].includes(config.cols) && config.checked.length===configInputs.length
    && config.checked.slice(-4).some(Boolean) && config.checked.slice(0,-4).some(Boolean)){
 cols=config.cols
 configInputs.forEach((el,i)=>el.checked=config.checked[i])
 }
}catch{}
update()
step(0)
