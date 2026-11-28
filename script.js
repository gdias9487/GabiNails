// Replace the image paths below with the nail artist's own photographs.
// Set one shared placeholder here, or add individual file paths in photoOverrides.
const sharedPhoto = 'assets/placeholder.svg';
const photoOverrides = {
  hero: 'assets/home1.png',
  detail: 'assets/home2.png',
  artist: 'assets/gabi.png',
  gallery1: 'assets/galeria1.png',
  gallery2: 'assets/galeria2.png',
  gallery3: 'assets/galeria3.png',
  gallery4: 'assets/galeria4.png',
};
document.querySelectorAll('[data-photo]').forEach(img => {
  img.src = photoOverrides[img.dataset.photo] || sharedPhoto;
});
const nav = document.querySelector('#navigation');
const menu = document.querySelector('.menu-toggle');
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open menu');}
menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu');});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
const bookingForm=document.querySelector('#booking-form');
if(bookingForm){
  const dateInput=bookingForm.querySelector('#date');
  const result=bookingForm.querySelector('#booking-result');
  const daysEl=bookingForm.querySelector('#cal-days');
  const labelEl=bookingForm.querySelector('#cal-label');
  const prevBtn=bookingForm.querySelector('#cal-prev');
  const nextBtn=bookingForm.querySelector('#cal-next');
  const months=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const today=new Date();
  today.setHours(0,0,0,0);
  const maxMonth=new Date(today.getFullYear(),today.getMonth()+6,1);
  let viewYear=today.getFullYear();
  let viewMonth=today.getMonth();
  const levelStep=bookingForm.querySelector('#art-levels');
  const levelInputs=bookingForm.querySelectorAll('input[name="art-level"]');
  const totalEl=bookingForm.querySelector('#booking-total');
  const aliases={classic:'esmaltacao',gel:'aplicacao'};
  const mainIds=['aplicacao','banho','esmaltacao','manutencao-gel','manutencao-banho','art'];
  const extraIds=['remocao','remocao-aplicacao','recolocacao','long'];
  const chosen=new URLSearchParams(location.search).get('servico');
  const serviceId=aliases[chosen]||chosen;
  if(mainIds.includes(serviceId)){
    const preset=bookingForm.querySelector(`input[name="service"][value="${serviceId}"]`);
    if(preset)preset.checked=true;
  }
  if(extraIds.includes(serviceId)){
    const preset=bookingForm.querySelector(`input[name="extra"][value="${serviceId}"]`);
    if(preset)preset.checked=true;
  }
  function brl(value){return `R$ ${value}`;}
  function selectedService(){return bookingForm.querySelector('input[name="service"]:checked');}
  function selectedLevel(){return bookingForm.querySelector('input[name="art-level"]:checked');}
  function selectedExtras(){return [...bookingForm.querySelectorAll('input[name="extra"]:checked')];}
  function extraQty(input){
    if(!input.dataset.per)return 1;
    const field=input.closest('.extra-check').querySelector('.qty input');
    const qty=Math.min(10,Math.max(1,Math.round(Number(field.value)||1)));
    field.value=String(qty);
    return qty;
  }
  function extraAmount(input){return Number(input.dataset.price)*extraQty(input);}
  function extraLine(input){
    const title=input.closest('.extra-check').querySelector('strong').textContent.trim();
    const amount=extraAmount(input);
    if(input.dataset.per){
      const qty=extraQty(input);
      return `${title}: ${qty} ${qty===1?'unha':'unhas'} · ${brl(amount)}`;
    }
    return `${title}: ${input.value==='long'?'+ ':''}${brl(amount)}`;
  }
  function quote(){
    const service=selectedService();
    const extras=selectedExtras();
    const isArt=Boolean(service&&service.dataset.levels==='true');
    const level=isArt?selectedLevel():null;
    if(isArt&&!level)return null;
    if(!service&&!extras.length)return null;
    const base=service?Number(isArt?level.dataset.price:service.dataset.price):0;
    const extraTotal=extras.reduce((sum,input)=>sum+extraAmount(input),0);
    return {service,level,extras,total:base+extraTotal};
  }
  function syncService(){
    const service=selectedService();
    const isArt=Boolean(service&&service.dataset.levels==='true');
    levelStep.hidden=!isArt;
    levelInputs.forEach(input=>{
      input.required=isArt;
      if(!isArt)input.checked=false;
    });
    bookingForm.querySelectorAll('input[data-per]').forEach(input=>{
      const price=input.closest('.extra-check').querySelector('.pick-price');
      const qty=extraQty(input);
      const unit=Number(input.dataset.price);
      price.textContent=input.checked?brl(unit*qty):`${brl(unit)} / unha`;
    });
    const priced=quote();
    totalEl.hidden=!priced;
    if(priced)totalEl.textContent=`Total ${brl(priced.total)}`;
  }
  bookingForm.querySelectorAll('input[name="service"],input[name="art-level"],input[name="extra"]').forEach(input=>{
    input.addEventListener('change',syncService);
  });
  bookingForm.querySelectorAll('.qty button').forEach(button=>{
    button.addEventListener('click',()=>{
      const row=button.closest('.extra-check');
      const field=row.querySelector('.qty input');
      const box=row.querySelector('input[type="checkbox"]');
      field.value=String(Math.min(10,Math.max(1,Number(field.value)+Number(button.dataset.step))));
      box.checked=true;
      syncService();
    });
  });
  bookingForm.querySelectorAll('.qty input').forEach(field=>{
    field.addEventListener('input',()=>{
      const box=field.closest('.extra-check').querySelector('input[type="checkbox"]');
      if(Number(field.value)>0)box.checked=true;
      syncService();
    });
  });
  syncService();
  function isoFrom(y,m,d){return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;}
  function todayIso(){return isoFrom(today.getFullYear(),today.getMonth(),today.getDate());}
  function refreshSlots(){
    const now=new Date();
    const isToday=dateInput.value===todayIso();
    bookingForm.querySelectorAll('input[name="time"]').forEach(input=>{
      const [h,min]=input.value.split(':').map(Number);
      const past=isToday&&(h<now.getHours()||(h===now.getHours()&&min<=now.getMinutes()));
      input.disabled=past;
      if(past&&input.checked)input.checked=false;
    });
  }
  function render(){
    labelEl.textContent=`${months[viewMonth]} ${viewYear}`;
    const startPad=new Date(viewYear,viewMonth,1).getDay();
    const count=new Date(viewYear,viewMonth+1,0).getDate();
    daysEl.replaceChildren();
    for(let i=0;i<startPad;i++){
      const blank=document.createElement('span');
      blank.className='cal-blank';
      daysEl.append(blank);
    }
    for(let day=1;day<=count;day++){
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='cal-day';
      btn.textContent=String(day);
      const value=isoFrom(viewYear,viewMonth,day);
      btn.disabled=new Date(viewYear,viewMonth,day)<today;
      btn.setAttribute('aria-pressed',String(dateInput.value===value));
      btn.setAttribute('aria-label',`${day} de ${months[viewMonth]} de ${viewYear}`);
      if(value===todayIso())btn.classList.add('is-today');
      if(dateInput.value===value)btn.classList.add('is-selected');
      btn.addEventListener('click',()=>{
        dateInput.value=value;
        result.hidden=true;
        render();
        refreshSlots();
      });
      daysEl.append(btn);
    }
    const viewStart=new Date(viewYear,viewMonth,1);
    prevBtn.disabled=viewStart<=new Date(today.getFullYear(),today.getMonth(),1);
    nextBtn.disabled=viewStart>=maxMonth;
  }
  prevBtn.addEventListener('click',()=>{
    viewMonth-=1;
    if(viewMonth<0){viewMonth=11;viewYear-=1;}
    render();
  });
  nextBtn.addEventListener('click',()=>{
    viewMonth+=1;
    if(viewMonth>11){viewMonth=0;viewYear+=1;}
    render();
  });
  render();
  bookingForm.addEventListener('submit',e=>{
    e.preventDefault();
    if(!dateInput.value){
      result.hidden=false;
      result.textContent='Escolhe um dia no calendário pra continuar.';
      bookingForm.querySelector('.time-panel').scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    if(!bookingForm.reportValidity())return;
    const priced=quote();
    if(!priced){
      result.hidden=false;
      const art=selectedService()&&selectedService().dataset.levels==='true';
      result.textContent=art?'Escolhe o nível da nail art pra continuar.':'Escolhe um serviço ou um extra pra continuar.';
      (art?levelStep:bookingForm.querySelector('.service-picker')).scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    const data=new FormData(bookingForm);
    const label=priced.service?priced.service.closest('.pick-card').querySelector('strong').textContent.trim():'';
    const levelLabel=priced.level?priced.level.closest('.pick-card').querySelector('strong').textContent.trim():'';
    const extraLines=priced.extras.map(extraLine);
    const note=String(data.get('note')||'').trim();
    const email=String(data.get('email')||'').trim();
    const when=String(data.get('date')).split('-').reverse().join('/');
    const message=[
      'Oi, Gabi! Quero agendar um horário.',
      label?`Serviço: ${label}`:'',
      levelLabel?`Nível: ${levelLabel}`:'',
      ...extraLines,
      `Valor: ${brl(priced.total)}`,
      `Data: ${when}`,
      `Horário: ${data.get('time')}`,
      `Nome: ${data.get('name')}`,
      `WhatsApp: ${data.get('phone')}`,
      email?`E-mail: ${email}`:'',
      note?`Observação: ${note}`:''
    ].filter(Boolean).join('\n');
    result.hidden=false;
    result.textContent=`Pedido pronto para a Gabi.\n${[label,levelLabel,...extraLines,brl(priced.total)].filter(Boolean).join('\n')}\n${when} às ${data.get('time')}\n${data.get('name')}\nO WhatsApp abre com essa mensagem. O horário só fica reservado depois que ela confirmar.`;
    window.open(`https://wa.me/5581982122921?text=${encodeURIComponent(message)}`,'_blank','noopener');
  });
}
document.querySelector('#year').textContent=new Date().getFullYear();
