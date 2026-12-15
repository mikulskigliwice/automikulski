(function(global){
  'use strict';
  const limits=Object.freeze({files:5,fileBytes:5*1024*1024,totalBytes:20*1024*1024});
  const imageTypes=new Set(['image/jpeg','image/png','image/webp']);
  function validEndpoint(endpoint){
    try{const u=new URL(endpoint);return u.protocol==='https:'&&u.hostname==='formspree.io'&&/^\/f\/[a-zA-Z0-9]+$/.test(u.pathname)&&!u.search&&!u.hash&&!u.username&&!u.password;}
    catch{return false;}
  }
  function canSend(config={}){
    const notice=config.privacyNoticeUrl||'';
    const formspree=config.provider==='formspree'&&validEndpoint(config.endpoint);
    const google=config.provider==='googleAppsScript'&&/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{20,}\/exec$/.test(config.endpoint||'');
    return config.enabled===true&&(formspree||google)&&config.privacyNoticeApproved===true&&/^\/(?!\/)[a-zA-Z0-9/_-]+\/$/.test(notice);
  }
  function validateFiles(files=[]){
    if(files.length>limits.files)return 'Dodaj maksymalnie 5 zdjęć.';
    let total=0;
    for(const file of files){
      if(!imageTypes.has(file.type))return 'Wybierz zdjęcia JPG, PNG lub WebP.';
      if(!Number.isFinite(file.size)||file.size<=0||file.size>limits.fileBytes)return 'Każde zdjęcie musi mieć od 1 bajta do 5 MB.';
      total+=file.size;
    }
    return total>limits.totalBytes?'Łączny rozmiar zdjęć nie może przekroczyć 20 MB.':'';
  }
  function payloadError(data,files=[]){
    if(String(data.website||'').trim())return {message:'Nie można przygotować tego zgłoszenia. Zadzwoń: 517 936 676.'};
    if(!validPhone(data.phone))return {field:'phone',message:'Podaj poprawny numer telefonu.'};
    for(const [key,field] of [['city','city'],['brand','brand'],['model','car']])if(!data[key]?.trim())return {field,message:'Podaj miejscowość odbioru, markę i model auta.'};
    if(data.year&&(!/^\d{4}$/.test(data.year)||Number(data.year)<1886||Number(data.year)>new Date().getFullYear()+1))return {field:'yearOfCar',message:'Sprawdź rok produkcji lub pozostaw to pole puste.'};
    const lengths={contact:100,city:100,brand:80,model:160,condition:1500};
    for(const [field,max] of Object.entries(lengths))if(String(data[field]||'').length>max)return {field:({contact:'contactName',model:'car'})[field]||field,message:'Skróć zbyt długie dane w formularzu.'};
    if(!['skup','demontaz'].includes(data.service))return {field:'serviceRequest',message:'Wybierz skup auta lub organizację przekazania do stacji.'};
    const message=validateFiles(files);return message?{field:'photos',message}:null;
  }
  function validatePayload(data,files=[]){return payloadError(data,files)?.message||'';}
  function validPhone(value=''){const digits=value.replace(/\D/g,'');return digits.length>=7&&digits.length<=15&&/^[+\d\s().-]+$/.test(value);}
  function draft(data){
    const services={skup:'Proszę o wycenę auta',demontaz:'Proszę o przekazanie auta do uprawnionej stacji demontażu'};
    if(!Object.hasOwn(services,data.service))throw new Error('Nieobsługiwany rodzaj zgłoszenia.');
    return [
      services[data.service]+'.',
      [data.brand,data.model,data.year].filter(Boolean).join(' ')+', '+data.city+'.',
      data.state, data.condition, data.source?'Źródło: '+data.source:'', 'Kontakt: '+[data.contact,data.phone].filter(Boolean).join(', ')
    ].filter(Boolean).join('\n');
  }
  // The receiving web app only accepts images, with no user-specified recipient.
  function readPhoto(file){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onerror=()=>reject(new Error('Nie udało się odczytać zdjęcia. Wybierz inny plik.'));
      reader.onload=()=>resolve({type:file.type,content:reader.result.split(',')[1]});
      reader.readAsDataURL(file);
    });
  }
  async function sendToGoogle(data,files,config,fetchImpl,signal){
    const requestId=global.crypto.randomUUID();
    const photos=await Promise.all(files.map(readPhoto));
    const sent={requestId,photos};
    for(const key of ['contact','phone','city','brand','model','year','state','service','condition','source','website'])sent[key]=data[key]||'';
    const failure='Brak potwierdzenia odbioru. Zadzwoń pod numer 517 936 676 lub skorzystaj z WhatsAppa.';
    try{
      const response=await fetchImpl(config.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(sent),signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'follow'});
      if(!response.ok)throw new Error(failure);
      const ack=await response.json();
      if(ack?.accepted!==true||ack.requestId!==requestId)throw new Error(failure);
      return {accepted:true};
    }catch(error){if(error.name==='AbortError')throw error;throw new Error(failure);}
  }
  async function sendSubmission(data,files,config,{fetchImpl=global.fetch,signal}={}){
    if(!canSend(config))throw new Error('Wysyłanie formularza nie zostało uruchomione. Zadzwoń lub przygotuj wiadomość e-mail.');
    const error=validatePayload(data,files);if(error)throw new Error(error);
    if(config.provider==='googleAppsScript')return sendToGoogle(data,files,config,fetchImpl,signal);
    const payload=new FormData();
    for(const key of ['contact','phone','city','brand','model','year','state','service','condition','source'])payload.append(key,data[key]||'');
    payload.append('_subject','Zgłoszenie auta — Auto Mikulski');
    payload.append('_gotcha',data.website||'');
    for(const file of files)payload.append('photos',file,file.name);
    const response=await fetchImpl(config.endpoint,{method:'POST',headers:{Accept:'application/json'},body:payload,signal,credentials:'omit',redirect:'error'});
    // The adapter uses HTTP acceptance, without assuming a JSON "ok" field.
    // Current provider documentation: https://help.formspree.io/articles/building-your-form/submit-forms-with-javascript-ajax/
    // Live account acceptance/delivery must still be verified before activation.
    if(!response.ok){
      if(response.status===429)throw new Error('Wysyłka jest chwilowo ograniczona. Zachowaj dane i zadzwoń lub spróbuj później.');
      if(response.status===413)throw new Error('Zdjęcia są zbyt duże dla usługi formularza. Zmniejsz pliki i spróbuj ponownie.');
      throw new Error('Zgłoszenie nie zostało potwierdzone. Zachowaj dane i skontaktuj się telefonicznie.');
    }
    return {accepted:true};
  }
  function init({trackEvent=()=>{}}={}){
    const doc=global.document,form=doc.getElementById('leadForm');if(!form)return;
    const get=id=>doc.getElementById(id),config=global.AUTO_MIKULSKI_FORM||{},live=canSend(config),photoPreview=config.previewPhotoUI===true;
    const submit=get('valuation-submit'),status=get('form-status'),message=get('message-text'),photos=get('photos');
    let pending=false,accepted=false,lastPreparedDraft='';
    const value=id=>get(id)?.value.trim()||'';
    const collect=()=>({contact:value('contactName'),phone:value('phone'),city:value('city'),brand:value('brand'),model:value('car'),year:value('yearOfCar'),state:value('carState'),service:value('serviceRequest')||'skup',condition:value('condition'),source:value('lead-source')});
    let processed=null,revision=0,preparing=false;
    const files=()=>processed??Array.from(photos?.files||[]);
    async function shrink(file){
      if(!imageTypes.has(file.type)||file.size<=1024*1024||file.size>25*1024*1024)return file;
      let img;
      try{
        img=await createImageBitmap(file);
        const scale=Math.min(1,1920/Math.max(img.width,img.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.84));
        if(blob&&blob.size>0&&blob.size<file.size)return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
      }catch{ /* Validate the original if decoding fails. */ }
      finally{img?.close();}
      return file;
    }
    get('phone').addEventListener('input',()=>get('phone').setCustomValidity(validPhone(value('phone'))?'':'Podaj poprawny numer telefonu.'));
    get('photo-fields').hidden=!(live||photoPreview);
    get('valuation-intro').textContent=live?'Podaj podstawowe informacje i dodaj zdjęcia. Potwierdzenie zobaczysz po przyjęciu zgłoszenia.':'Wypełnij cztery pola z gwiazdką. Sprawdź treść i wyślij ją w aplikacji SMS lub w poczcie.';
    submit.textContent=live?'Wyślij zgłoszenie':'Przygotuj SMS lub e-mail';
    get('valuation-mode-note').textContent=live?'* Pola wymagane. Zdjęcia są opcjonalne.':'Samo przygotowanie tekstu niczego nie wysyła. Zdjęcia możesz dodać w poczcie.';
    if(photoPreview&&!live)get('photos-help').textContent='Podgląd wersji ze zdjęciami. Wybrane pliki pozostają na urządzeniu i nie są przesyłane. W kontakcie e-mailowym dołącz je ręcznie.';
    if(live){get('form-privacy').hidden=false;get('form-privacy-link').href=config.privacyNoticeUrl;}
    function onFieldChange(event){
      if(event.target===message)return; // Keep the editable draft when the user changes its text.
      event.target?.removeAttribute('aria-invalid');
      if(!live&&!get('message-preview').hidden){
        get('message-preview').hidden=true;message.value='';
        status.textContent='Dane samochodu zostały zmienione. Przygotuj wiadomość ponownie, aby zawierała aktualne informacje.';
      }
      if(accepted){status.textContent='';accepted=false;submit.disabled=false;submit.textContent=live?'Wyślij zgłoszenie':'Przygotuj SMS lub e-mail';}
    }
    form.addEventListener('input',onFieldChange);
    form.addEventListener('change',onFieldChange);
    photos?.addEventListener('change',async ()=>{
      const ticket=++revision,raw=Array.from(photos.files||[]);
      processed=null;
      preparing=live&&raw.length<=limits.files&&raw.some(f=>f.size>1024*1024);
      if(preparing){
        submit.disabled=true;
        get('photo-list').textContent='Przygotowujemy zdjęcia na Twoim urządzeniu…';
        const result=[];
        for(const file of raw){
          result.push(await shrink(file));
          if(ticket!==revision)return;
        }
        processed=result;
      }
      preparing=false;
      submit.disabled=pending;
      const error=validateFiles(files());photos.setCustomValidity(error);
      get('photo-list').textContent=error||files().map(f=>f.name+' ('+Math.ceil(f.size/1024)+' KB)').join(' · ');
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(pending||accepted||preparing)return;
      if(value('website')){status.textContent='Nie można przygotować tego zgłoszenia. Zadzwoń: 517 936 676.';return;}
      const data=collect(),selected=files(),error=payloadError(data,selected);
      if(error){status.textContent=error.message;const field=get(error.field);if(field){if(['yearOfCar','contactName','condition'].includes(error.field))get('vehicle-extra').open=true;field.setAttribute('aria-invalid','true');field.focus();}return;}
      if(!form.reportValidity())return;
      if(!live){
        message.value=draft(data);get('message-preview').hidden=false;
        status.textContent='Wiadomość jest gotowa, ale jeszcze niewysłana. Wybierz SMS lub e-mail.';
        if(message.value!==lastPreparedDraft){trackEvent('valuation_draft');lastPreparedDraft=message.value;}
        get('message-preview').focus();return;
      }
      const locked=Array.from(form.querySelectorAll('input:enabled,select:enabled,textarea:enabled'));
      for(const field of locked)field.disabled=true;
      pending=true;submit.disabled=true;submit.textContent='Wysyłanie…';status.textContent='Przesyłamy zgłoszenie. Poczekaj na potwierdzenie.';form.setAttribute('aria-busy','true');
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),config.provider==='googleAppsScript'?65000:20000);
      try{
        await sendSubmission(data,selected,config,{signal:controller.signal});accepted=true;
        status.textContent='Zgłoszenie zostało przyjęte. W pilnej sprawie odbioru zadzwoń: 517 936 676.';submit.textContent='Zgłoszenie przyjęte';
        trackEvent('valuation_received');
      }catch(error){
        status.textContent=error.name==='AbortError'?'Nie udało się potwierdzić przyjęcia. Zachowaliśmy dane w formularzu — zadzwoń lub spróbuj później.':error.message;
      }finally{for(const field of locked)field.disabled=false;clearTimeout(timer);pending=false;form.setAttribute('aria-busy','false');if(!accepted){submit.disabled=false;submit.textContent='Wyślij zgłoszenie';}}
    });
    get('copy-message').addEventListener('click',async()=>{
      try{await global.navigator.clipboard.writeText(message.value);status.textContent='Skopiowano. Wklej tekst do e-maila lub SMS-a i wyślij wiadomość.';}
      catch{message.focus();message.select();status.textContent='Zaznaczono tekst. Skopiuj go, wklej do wiadomości i wyślij.';}
    });
    // Expose the form only after all submission/fallback handlers are installed.
    form.hidden=false;
  }
  const api={limits,validPhone,validEndpoint,canSend,validateFiles,validatePayload,draft,sendSubmission,init};
  global.AutoMikulskiValuation=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
